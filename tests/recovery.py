"""Fault injection with disposable browser profiles. No repository assets are changed."""
import json
import sys
from playwright.sync_api import expect
from practice import Handler, run_browser_test


class Faults(Handler):
    failure = ""
    service_worker = False

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if self.failure == "all":
            return self.send_error(503)
        if self.path.startswith("/sw.js") and not self.service_worker:
            return self.send_error(404)
        if self.failure and self.path.startswith("/"+self.failure+".js?"):
            if self.failure != "bank":
                return self.send_error(503)
            self.send_response(200)
            self.send_header("Content-Type","application/javascript")
            self.end_headers()
            self.wfile.write(b"window.executed=true; const papers=[]")
            return
        super().do_GET()


def check(browser, url):
    engine = browser.browser_type.name
    context = browser.new_context(service_workers="block", viewport={"width":320,"height":568})
    p = context.new_page()
    p.set_default_timeout(7000)
    js, click = p.evaluate, p.click
    p.goto(url)
    p.locator(".overview").wait_for()
    js("setNote(all[0].id,'PRIVATE-NOTE')")
    stored = "localStorage.getItem('xuece-v1')"
    saved = js(stored)

    def backup(selector):
        with p.expect_download() as download:
            click(selector)
        return download.value.path().read_text()

    def recovery():
        expect(p.locator("#recoveryRetry")).to_be_visible()
        assert js("document.body.scrollWidth<=innerWidth && !document.querySelector('dialog[open]')")
        assert "PRIVATE" not in p.inner_text("#loading")

    def cold_failure(script):
        # Keep the progress but eliminate WebKit's in-memory resource reuse.
        nonlocal context, p, js, click
        data = context.storage_state()
        context.close()
        Faults.failure = script
        context = browser.new_context(service_workers="block", storage_state=data,
                                      viewport={"width":320,"height":568})
        p = context.new_page()
        p.set_default_timeout(7000)
        js, click = p.evaluate, p.click
        p.goto(url)
        recovery()
        assert js(stored)==saved
        Faults.failure = ""

    # Reject even syntactically valid replacement code before it can execute.
    cold_failure("bank")
    assert js("!window.executed")
    assert backup("#recoveryBackup")==saved
    click("#recoveryRetry")
    p.locator(".overview").wait_for()
    for script in ["boot","app"]:
        cold_failure(script)
        click("#recoveryHome")
        p.locator(".overview").wait_for()
    print("Corrupt bank blocked before execution, raw backup, missing boot and app recovered")

    # Corrupt the current render after saving a grade. Retry must not replay it.
    js("""()=>{
      start([byId['ceec_115_math_a-1']], 'test')
      choose(0)
      const normal=quiz
      quiz=()=>{quiz=normal; main.replaceChildren(); throw Error('PRIVATE-DETAILS')}
    }""")
    click(".submit")
    recovery()
    assert js("state.log.length===1")
    click("#recoveryRetry")
    assert js("page===5 && state.log.length===1 && run.answers.length===1")
    js("next();go(0)")
    js("""()=>{
      window.previousSet = Storage.prototype.setItem
      Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')}
      setNote(all[0].id,'PRIVATE-LATEST')
      document.querySelector('#config').click()
      Promise.reject(Error('PRIVATE-PROMISE'))
    }""")
    recovery()
    assert "已滿" in p.inner_text("#storage")
    assert "PRIVATE-LATEST" not in js(stored)
    assert "PRIVATE-LATEST" in json.loads(backup("#recoveryBackup"))["notes"].values()
    assert js("!dispatchEvent(new Event('beforeunload',{cancelable:true}))")
    click("#recoveryHome")
    p.locator(".overview").wait_for()
    assert js("state.notes[all[0].id]==='PRIVATE-LATEST'")
    js("()=>{Storage.prototype.setItem=window.previousSet}")
    click("#retrySave")
    assert js("dispatchEvent(new Event('beforeunload',{cancelable:true}))")
    assert "PRIVATE-LATEST" in js(stored) and p.is_hidden("#storage")
    print("Render fault, rejected promise, quota, in-memory backup and retry without regrading OK")

    js("""()=>{
      start([byId['ceec_115_math_a-1'],byId['ceec_115_math_a-2']], 'exam',10,true)
      choose(0);jump(1);choose(0)
      const gradeAnswer=isCorrect
      isCorrect=(q,c)=>{
        if(q.n===2){isCorrect=gradeAnswer; throw Error('PRIVATE-GRADE')}
        return gradeAnswer(q,c)
      }
      setTimeout(()=>finish(),0)
    }""")
    recovery()
    assert js("run.exam && state.log.length===1")
    deadline = js("run.end")
    p.keyboard.press("1")
    click("#recoveryRetry")
    assert js("page===5 && run.end")==deadline
    js("finish()")
    assert js("page===6 && state.log.length===3 && state.lastResult.items.length===2")
    print("Interrupted submission preserves deadline and avoids partial or duplicate grades")
    context.close()

    # A recovered storage permission must not silently replace a previously hidden record.
    p = browser.new_page(service_workers="block")
    p.add_init_script("""{
      const real = window.localStorage
      real.setItem('xuece-v1','{"goal":99}')
      Object.defineProperty(window,'localStorage',{configurable:true,get(){
        if(!window.permitted) throw new DOMException('Denied','SecurityError')
        return real
      }})
    }""")
    p.goto(url)
    p.evaluate("setNote(all[0].id,'unsaved'); window.permitted=true")
    p.click("#retrySave")
    assert p.evaluate(stored)=='{"goal":99}' and p.is_visible("#storage")
    p.close()
    print(engine,"permission restoration does not overwrite existing records")

    if engine != "chromium":
        return
    Faults.service_worker = True
    context = browser.new_context()
    p = context.new_page()
    p.set_default_timeout(7000)
    p.goto(url)
    js = p.evaluate
    for _ in range(120):
        if js("!!navigator.serviceWorker.controller"):
            break
        p.wait_for_timeout(50)
    assert js("!!navigator.serviceWorker.controller")
    js("""async()=>{
        setNote(all[0].id, 'offline-note')
        const shell=(await caches.keys()).find(k=>k.includes(':shell:'))
        const cache=await caches.open(shell)
        const bank=(await cache.keys()).find(req=>req.url.includes('bank.js'))
        await cache.put(bank,new Response('window.bad=true',{headers:{'Content-Type':'application/javascript'}}))
    }""")
    saved = js(stored)
    Faults.failure = "bank"
    context.set_offline(True)
    expect(p.locator("#connection")).to_be_visible()
    p.reload()
    recovery()
    assert js(stored)==saved and js("!window.bad")
    p.click("#recoveryRetry")
    expect(p.locator("#loading [role=status]")).to_contain_text("離線")
    Faults.failure = ""
    context.set_offline(False)
    expect(p.locator("#connection")).to_be_hidden()
    p.click("#recoveryRetry")
    p.locator(".overview").wait_for()
    context.set_offline(True)
    p.reload()
    p.locator(".overview").wait_for()
    assert js("all.length===3031 && state.notes[all[0].id]==='offline-note'")
    # An installed worker can still provide a retry page after cache eviction.
    Faults.failure = "all"
    js("""async()=>{
      const shell=(await caches.keys()).find(k=>k.includes(':shell:'))
      await caches.delete(shell)
    }""")
    p.reload()
    expect(p.locator("h1")).to_have_text("離線檔案無法使用")
    assert js(stored)==saved and js("document.querySelector('a').href")==url
    Faults.failure = ""
    context.set_offline(False)
    p.click("a")
    p.locator(".overview").wait_for()
    assert js(stored)==saved
    context.close()
    print("Offline partial cache, reconnect, repair and second offline launch OK")


if __name__ == "__main__":
    run_browser_test(check,Faults,engine="webkit" if "--webkit" in sys.argv else "chromium")
