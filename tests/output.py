"""Run python -B tests/output.py with Chromium and Poppler. Also supports --webkit."""
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from playwright.sync_api import expect
from practice import Handler, run_browser_test

prefix = "/ceec-prep-releases/"
one = "ceec_115_math_a-1"
two = "ceec_115_math_a-18"


class Pages(Handler):
    unavailable = False
    missing = False

    def do_GET(self):
        if self.unavailable or (self.missing and "/images/" in self.path):
            return self.send_error(503)
        if not self.path.startswith(prefix):
            return self.send_error(404)
        self.path = self.path[len(prefix)-1:]
        super().do_GET()


def check(browser, base):
    url = base.rstrip("/") + prefix
    context = browser.new_context(viewport={"width":320, "height":568})
    p = context.new_page()
    p.set_default_timeout(7000)
    errors, external = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: external.append(r.url) if not r.url.startswith(base) else None)
    p.add_init_script("""{
      window.print = () => {window.printed = true}
      Object.defineProperty(navigator, 'share', {value:async data=>{window.sent=data}, configurable:true})
      Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text=>{window.copied=text}}})
    }""")
    p.goto(url+"index.html?token=PRIVATE_URL#PRIVATE_HASH")
    js, click = p.evaluate, p.click
    js("""ids=>{
      state.dark=state.large=true
      state.wrong=ids
      state.notes[ids[1]]='PRIVATE_NOTE'
      state.lastResult={name:'PRIVATE_NAME',timeout:false,items:ids.map(id=>({
        id, day:date(), answer:'PRIVATE_ANSWER', ok:false
      }))}
      save(); appearance(); go(2)
    }""", [one,two])
    p.fill("#reviewSearch","PRIVATE_NOTE")
    assert p.locator("#reviewList .paper").count()==1

    def action(name):
        click('[data-action="'+name+'"]')

    def print_check(review):
        js("window.printed=false")
        action("printSheet")
        expect(p.locator('[data-action="printSheet"]')).to_be_enabled()
        assert js("window.printed")
        assert js("!document.querySelector('#worksheet').textContent.includes('PRIVATE')")
        assert js("!document.querySelector('#worksheet :is(textarea,input,button)')")
        assert js("document.querySelectorAll('#worksheet article').length")== (2 if review else 1)
        assert js("document.querySelectorAll('#worksheet img').length")== (3 if review else 2)
        assert js("[...document.querySelectorAll('#worksheet img')].every(i=>i.naturalWidth>0)")
        assert js("!!document.querySelector('#worksheet .solution')")==review
        assert js("!!document.querySelector('#worksheet .blank')")!=review
        p.emulate_media(media="print")
        assert not p.is_visible("main") and p.is_visible("#worksheet")
        assert not p.is_visible("#worksheet .stem")
        assert p.locator("#worksheet .scanned").count()==(2 if review else 1)
        assert js("""[...document.querySelectorAll('#worksheet img')].every(i=>
          Math.abs(i.offsetWidth*i.naturalHeight/i.naturalWidth-i.offsetHeight)<2)""")
        if browser.browser_type.name == "chromium":
            with TemporaryDirectory() as directory:
                path = Path(directory)/"sheet.pdf"
                p.pdf(path=path,prefer_css_page_size=True,print_background=True)
                text = subprocess.check_output(["pdftotext",str(path),"-"]).decode()
                assert "PRIVATE" not in text and "18" in text and "參考答案" in text,text[:300]
                images = subprocess.check_output(["pdfimages","-list",str(path)]).decode()
                assert images.count(" image ") >= (3 if review else 2), images
                if not review:
                    assert "參考答案" not in text.split("\f")[0]
        js("dispatchEvent(new Event('afterprint'))")
        p.emulate_media(media="screen")
        assert p.locator("#worksheet").count()==0

    print_check(False)
    # Missing scans must not suppress text or print silently.
    Pages.missing = True
    js("""()=>{
      window.printed=false
      state.wrong=['ceec_115_math_a-3']
      go(2)
    }""")
    p.once("dialog", lambda dialog: dialog.dismiss())
    action("printSheet")
    expect(p.locator(".output-status")).to_contain_text("載入失敗")
    assert not js("window.printed") and not p.locator("#worksheet").count()
    Pages.missing = False
    p.fill("#reviewSearch", "NONEXISTENT_PRIVATE")
    assert not p.locator(".output-tools").count()
    js("results()")
    assert p.locator("details[open]").count()==0
    print_check(True)
    assert p.locator("details[open]").count()==0
    # Keyboard printing also builds a clean view, including regular text questions.
    js("""()=>{
      const plain=all.find(q=>!q.i.length && q.o.length)
      state.lastResult.items.push({id:plain.id,answer:'PRIVATE',ok:null})
      dispatchEvent(new Event("beforeprint"))
    }""")
    assert js("document.querySelectorAll('#worksheet article').length===3")
    assert js("!$('#worksheet').textContent.includes('PRIVATE') && !!$('#worksheet article:last-child p')")
    js("dispatchEvent(new Event('afterprint'))")
    print("Filtered worksheet, hidden review content, original figures and privacy OK")

    action("shareQuestion")
    assert js("document.querySelector('dialog').scrollWidth<=innerWidth")
    p.select_option("#shareItem", index=1)
    link = url+"#q="+two
    preview = p.input_value("#shareText")
    assert preview.endswith(link) and "PRIVATE" not in preview and preview.count("#q=")==1
    click("#copySummary")
    assert js("window.copied")==preview
    click("#copyLink")
    assert js("window.copied")==link
    click("#shareLink")
    assert js("window.sent")==dict(title=preview.splitlines()[0], url=link)
    js("""() => {
      navigator.clipboard.writeText = async()=>{throw Error('blocked')}
      Object.defineProperty(navigator,'share',{value:async()=>{throw new DOMException('','AbortError')}})
    }""")
    click("#shareLink")
    expect(p.locator("#shareStatus")).to_contain_text("取消")
    click("#copyLink")
    expect(p.locator("#shareStatus")).to_contain_text("手動")
    assert js("(()=>{const t=$('#shareText'); return t.value.slice(t.selectionStart,t.selectionEnd)})()")==link
    p.keyboard.press("Escape")
    js("state.lastResult.items.pop()")
    saved = js("localStorage.getItem('xuece-v1')")
    assert "PRIVATE" in saved
    for _ in range(100):
        if js("!!navigator.serviceWorker.controller"):
            break
        p.wait_for_timeout(50)
    assert js("!!navigator.serviceWorker.controller")
    # WebKit's offline emulator aborts navigation before dispatching to the worker.
    # Refuse every server request in both engines, and disconnect Chromium too.
    Pages.unavailable = True
    if browser.browser_type.name == "chromium":
        context.set_offline(True)
    p.goto(link)
    assert js("page===7 && !run && sharedQuestion.id") == two
    assert "PRIVATE" not in p.inner_text("body")
    assert js("localStorage.getItem('xuece-v1')")==saved
    Pages.unavailable = False
    if browser.browser_type.name == "chromium":
        context.set_offline(False)
    p.goto(url+"#q=__proto__")
    expect(p.locator("main")).to_contain_text("找不到")
    p.goto(url+"#q="+one)
    expect(p.locator("main h2")).to_contain_text("第 1 題")
    click("#home")
    assert not js("location.hash")
    js("start([byId['ceec_115_math_a-1']], 'PRIVATE_EXAM', 10, true); choose(0)")
    deadline = js("run.end")
    p.goto(url+"index.html#q="+two)
    assert js("page===5 && run.choice.length===1 && run.end")==deadline
    assert not errors and not external,(errors,external)
    context.close()
    # A recipient without any progress should see the question, not an auto-started run.
    recipient = browser.new_page()
    recipient.goto(link)
    assert recipient.evaluate("page===7 && !run && !state.log.length && !state.wrong.length")
    recipient.click('[data-action="shareQuestion"]')
    assert recipient.input_value("#shareText") == preview
    # Exercise local paths without opening files in a managed browser.
    assert recipient.evaluate("""() => {
      const q=sharedQuestion
      const local=new URL("file:///PRIVATE/index.html")
      const site=new URL("https://user:PRIVATE@example.org/app/index.html?x=PRIVATE#PRIVATE")
      return publicLink(q,local)==="" && publicLink(q,site)==="https://example.org/app/#q="+q.id
    }""")
    recipient.close()
    print(browser.browser_type.name, "share payload, clipboard fallback, offline link, invalid ID and timer OK")


if __name__ == "__main__":
    run_browser_test(check, Pages, "webkit" if "--webkit" in sys.argv else "chromium")
