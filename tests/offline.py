"""Real service worker at a Pages subpath, with controlled server revisions."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import re
import subprocess
import sys

from practice import Handler, run_browser_test

root = Path(__file__).resolve().parents[1]
docs = root / "docs"
prefix = "/ceec-prep-releases/"
requests = Counter()
revision = "original"
css = (docs / "style.css").read_bytes()
updated = css + b"\nbody{--revision:updated}"


class Server(Handler):
    def do_GET(self):
        if not self.path.startswith(prefix):
            return self.send_error(404)
        self.path = self.path[len(prefix)-1:]
        requests[self.path] += 1
        if self.path.startswith("/images/") and sum(
                n for path, n in requests.items() if path.startswith("/images/")) == 1:
            return self.send_error(503)
        if revision != "original" and self.path == "/sw.js":
            sw = (docs / "sw.js").read_text()
            sw = re.sub(r'const release = ".*?"', f'const release = "{revision}"', sw)
            sw = re.sub(r'const imageVersion = ".*?"', 'const imageVersion = "changed"', sw)
            sw = sw.replace(sha256(css).hexdigest(), sha256(updated).hexdigest())
            return self.serve("text/javascript", sw.encode())
        if revision == "updated" and self.path.startswith("/style.css?"):
            return self.serve("text/css", updated)
        super().do_GET()

    def serve(self, kind, body):
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        self.send_header("Cache-Control", "max-age=600")
        super().end_headers()


def check(browser, base):
    global revision
    url = base.rstrip("/") + prefix
    context = browser.new_context()
    p = context.new_page()
    p.set_default_timeout(7000)
    p.goto(url)
    js = p.evaluate
    for _ in range(120):
        if js("!!navigator.serviceWorker.controller"):
            break
        p.wait_for_timeout(50)
    assert js("!!navigator.serviceWorker.controller"), requests
    assert sum(n for path,n in requests.items() if path.startswith('/bank.js')) == 1, requests
    assert not any(path.startswith('/images/') for path in requests)
    p.click("#config")
    assert "離線題庫已啟用" in p.inner_text("#offlineStatus")
    p.keyboard.press("Escape")
    js("caches.open('xuece:another-site:shell:keep').then(()=>true)")
    js("start([byId['ceec_115_math_a-1']], '離線練習')")
    p.locator(".figure.failed").wait_for()
    p.click(".figure.failed")
    js("$('.figure img').decode()")
    path = js("$('.figure img').getAttribute('src')")
    assert requests["/" + path.removeprefix(url)] == 2, (path, requests)
    assert js("async path=>!!(await caches.match(path))", path)
    assert js("async path=>!(await caches.match(path+'?v=other'))", path)
    js("choose(0)")
    saved = js("localStorage.getItem('xuece-v1')")
    print("Single bank download, no bulk images, 503 retry and exact image cache OK")

    update = """async () => {
      const reg = await navigator.serviceWorker.ready
      await reg.update()
      const sw = reg.installing || reg.waiting
      if (!sw) return 'redundant'
      while(sw.state === 'installing')
        await new Promise(resolve=>sw.addEventListener('statechange',resolve,{once:true}))
      return sw.state
    }"""
    revision = "incomplete"
    assert js(update) == "redundant"
    assert p.is_hidden("#updateNotice")
    context.set_offline(True)
    p.goto(url+"index.html?offline")
    assert js("all.length===3031 && run.choice.length===1")
    js("go(5)")
    js("$('.figure img').decode()")
    assert js("localStorage.getItem('xuece-v1')") == saved
    assert js("fetch('bank.js?v=obsolete').then(()=>false,()=>true)")
    p.goto(url+"missing/deep/link")
    assert "尚未離線儲存" in p.inner_text("h1")
    assert js("document.querySelector('a').href") == url
    p.click("a")
    p.locator(".overview").wait_for()
    assert js("localStorage.getItem('xuece-v1')") == saved
    js("go(5)")
    context.set_offline(False)
    print("Incomplete update rejected, offline reload, draft and image OK")

    revision = "updated"
    assert js(update) == "installed"
    assert p.is_hidden("#updateNotice") and js("run.choice.length===1 && page===5")
    js("go(0)")
    p.locator("#updateNotice").wait_for()
    assert "新版已備妥" in p.inner_text("#updateNotice")
    assert not js("getComputedStyle(document.body).getPropertyValue('--revision')")
    p.set_viewport_size({"width":320,"height":568})
    js("document.documentElement.style.fontSize='200%'")
    assert js("""document.documentElement.scrollWidth<=320 &&
      [...document.querySelectorAll('#updateNotice button')].every(b=>b.offsetHeight>=44)""")
    p.click("#deferUpdate")
    assert p.is_hidden("#updateNotice")
    p.reload()
    p.locator("#applyUpdate").wait_for()
    assert js("document.documentElement.scrollWidth<=320 && run.choice.length===1")
    js("run.end=Date.now()+60000")
    p.click("#applyUpdate")
    assert "交卷" in p.inner_text("#updateText")
    js("run.end=0;document.querySelector('#storage').hidden=false")
    p.click("#applyUpdate")
    assert "備份" in p.inner_text("#updateText")
    js("document.querySelector('#storage').hidden=true;guestDrafts[0]=['草稿','','']")
    p.click("#applyUpdate")
    assert "草稿" in p.inner_text("#updateText")
    js("guestDrafts.length=0")
    other = context.new_page()
    other.goto(url)
    other.evaluate("go(5)")
    p.bring_to_front()
    p.click("#applyUpdate")
    p.locator("#updateText",has_text="關閉其他分頁").wait_for()
    assert other.evaluate("page===5 && run.choice.length===1")
    other.close()
    with p.expect_navigation():
        p.click("#applyUpdate")
    assert js("getComputedStyle(document.body).getPropertyValue('--revision')==='updated'")
    p.locator(".overview").wait_for()
    assert p.is_hidden("#updateNotice") and js("run.choice.length===1")
    assert js("localStorage.getItem('xuece-v1')") == saved
    p.reload()
    p.locator(".overview").wait_for()
    assert p.is_hidden("#updateNotice") and js("run.choice.length===1")
    print("Guarded update, multiple tabs, saved answer and banner lifecycle OK")
    p.close()
    p = context.new_page()
    p.goto(url+"?fresh")
    assert p.evaluate("getComputedStyle(document.body).getPropertyValue('--revision')==='updated'")
    assert p.is_hidden("#updateNotice")
    keys = p.evaluate("caches.keys()")
    assert sorted(keys) == sorted(["xuece:another-site:shell:keep", "xuece:"+url+":shell:updated"]), keys
    assert p.evaluate("localStorage.getItem('xuece-v1')") == saved
    context.set_offline(True)
    p.reload()
    assert p.evaluate("all.length===3031 && getComputedStyle(document.body).getPropertyValue('--revision')==='updated'")
    context.set_offline(False)
    p.once("dialog", lambda dialog: dialog.accept())
    p.evaluate("""() => {
      Object.defineProperty(navigator.connection, 'saveData', {value:true, configurable:true})
      start([byId['ceec_115_math_a-1'], byId['ceec_115_math_a-18']], '省流量')
      choose(0)
      grade()
    }""")
    assert p.evaluate("run.ids.length === 2 && run.answers.length === 1 && upcomingImages.length === 0")
    p.evaluate("delete navigator.connection.saveData; warmNextQuestion()")
    assert p.evaluate("upcomingImages.length === 2 && upcomingImages.every(i=>i.fetchPriority==='low')")
    p.evaluate("Promise.all(upcomingImages.map(i=>i.decode()))")
    context.close()
    print("Waiting update, stale HTTP cache replaced, scope cleanup and offline new release OK")


if __name__ == "__main__":
    subprocess.run([sys.executable, "-B", root / "tools/offline.py", "--check"], check=True)
    run_browser_test(check, Server)
