"""Run python -B tests/accessibility.py. Set AXE_PATH to axe-core 4.14.1 axe.min.js for scans."""
import os

from threading import Event
from practice import Handler, run_browser_test


release_images = Event()


class SlowImage(Handler):
    def do_GET(self):
        if self.path.startswith("/images/"):
            release_images.wait(10)
        super().do_GET()


def check(browser, url):
    page = browser.new_page(viewport={"width": 320, "height": 568})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(4000)
    page.goto(url)
    js = page.evaluate
    press = page.keyboard.press

    def focused(selector):
        assert js("s=>document.activeElement.matches(s)", selector), (
            selector, js("document.activeElement.outerHTML.slice(0,120)"))
        assert js("""()=>{
            const el=document.activeElement, r=el.getBoundingClientRect()
            const x=Math.min(innerWidth-1,Math.max(0,r.x+r.width/2))
            const y=Math.min(innerHeight-76,Math.max(76,r.y+r.height/2))
            return el.contains(document.elementFromPoint(x,y)) ||
              el.contains(document.elementFromPoint(x,r.y+r.height/2))
        }"""),selector

    press("Tab")
    focused(".skip")
    press("Enter")
    focused("main")
    page.focus('[data-action="go:1"]')
    press("Enter")
    focused("main h1")
    assert js("document.querySelector('nav .on').getAttribute('aria-current')==='page'")
    press("Tab")
    focused("#sub")
    page.select_option("#kind", label="多選題")
    page.focus("#more")
    press("Enter")
    focused("#hits .paper:nth-child(31)")
    page.focus("#config")
    press("Enter")
    focused("dialog button")
    assert page.get_by_role("dialog", name="學習設定").count() == 1
    press("Escape")
    focused("#config")
    js("go(9)")
    page.press('[data-action="config"]', "Enter")
    page.press("#preferences button.primary", "Enter")
    focused('[data-action="config"]')
    print("Skip link, page change, pagination, dialog return and save focus OK")

    js("""start([byId['ceec_115_math_a-1'],byId['ceec_115_math_a-2']],'keyboard')""")
    focused(".question-title")
    press("Tab")
    try:
        focused(".figure")
        assert js("!document.querySelector('.figure img').complete")
    finally:
        release_images.set()
    js("document.querySelector('.figure img').decode()")
    press("Enter")
    press("Tab")
    focused(".original")
    press("Escape")
    focused(".figure")
    press("Tab")
    focused(".option:first-child")
    press("Enter")
    assert js("run.choice.join('')==='1' && !run.answers.length")
    press("Tab")
    press("Enter")
    assert js("run.choice.join('')==='2' && !run.answers.length")
    press("Enter")
    focused(".feedback")
    assert js("run.answers.length===1 && run.answers[0].ok")
    press("Tab")
    focused(".quiz textarea")
    page.keyboard.type("b123")
    press("Enter")
    assert js("!state.stars.length && run.pos===0")
    page.focus(".actions .primary")
    press("Enter")
    focused(".question-title")
    press("1")
    focused(".option:first-child")
    press("b")
    assert js("document.querySelector('.quiz button.on').ariaPressed==='true'")
    page.click("#config")
    page.uncheck("#shortcuts")
    page.check("#large")
    page.click("dialog .primary")
    page.reload()
    page.click('[data-action="go:5"]')
    press("b")
    press("2")
    assert js("state.stars.length===1 && run.choice.join('')==='1'")
    press("Enter")
    press("Enter")
    focused("main h1")
    print("Keyboard selection, grading, notes, zoom, shortcut opt-out and resume OK")

    js("document.documentElement.style.fontSize='200%'")
    for width,height in [(320,568),(360,740),(667,375)]:
        page.set_viewport_size(dict(width=width,height=height))
        js("start([all.find(q=>q.t==='FILL')],'test')")
        assert js("parseFloat(getComputedStyle(document.querySelector('.stem')).fontSize)>=42")
        js("revealAnswer()")
        assert js("document.body.scrollWidth<=innerWidth")
        js("grade(true);next();document.querySelector('summary').click()")
        assert js("document.body.scrollWidth<=innerWidth")
    js("document.documentElement.style.fontSize=''")
    page.set_viewport_size(dict(width=320,height=568))
    print("Large text with root font at 200% OK")

    axe_path = os.getenv("AXE_PATH")
    if axe_path:
        # Serve the test dependency from the local test origin under the real CSP.
        axe_url = url + "test-axe.js"
        page.route(axe_url, lambda r: r.fulfill(path=axe_path,content_type="application/javascript"))
        page.add_script_tag(url=axe_url)
    scans = 0
    for dark in [False, True]:
        js("dark=>{state.dark=dark;appearance()}",dark)
        for step in ["go(0)", "document.querySelector('#updateNotice').hidden=false",
                     "document.querySelector('#updateNotice').hidden=true;go(8)", "go(9)", "go(10)", "go(11)", "go(12)", "go(1)", "go(2)", "go(3)", "go(4)", "custom(true)",
                     "modal.close();start([byId['ceec_115_math_a-1']],'test')",
                     "choose(0);grade()", "next()", "showShare(outputQuestions())", "modal.close();go(3);showNotes()",
                     "editNote(all.indexOf(byId['ceec_115_math_a-1']))",
                     "modal.close();document.querySelector('#config').click()"]:
            if step.endswith("go(8)"):
                page.context.set_offline(True)
                page.wait_for_selector("#connection")
            if step == "go(10)":
                page.context.set_offline(False)
                page.wait_for_selector("#connection", state="hidden")
            js(step)
            assert js("document.body.scrollWidth<=innerWidth"),step
            if js("modal.open"):
                assert js("modal.scrollWidth<=modal.clientWidth"),step
            if js("!!document.querySelector('#note')"):
                assert js("parseFloat(getComputedStyle(document.querySelector('#note')).fontSize)>=21")
            if step == "go(12)":
                ratios = js("""()=>{
                  const lum = rgb=>rgb.match(/\\d+/g).map(Number).slice(0,3)
                    .map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
                    .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0)
                  return [".title .muted",".goal>.muted"].map(s=>{
                    const el=document.querySelector(s)
                    const a=lum(getComputedStyle(el).color)
                    const b=lum(getComputedStyle(el.closest(".card")||document.body).backgroundColor)
                    return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)
                  })
                }""")
                assert min(ratios)>=4.5, ratios
                print("Dark" if dark else "Light", "contrast:", ratios)
            if axe_path:
                page.wait_for_timeout(180)  # let button color transitions settle
                failures = js("""async()=> (await axe.run({runOnly:{
                  type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']
                }})).violations.map(v=>[v.id,v.nodes[0].target,v.nodes[0].failureSummary])""")
                assert not failures,(dark,step,failures)
                scans += 1
        js("modal.close()")
    assert not errors, errors
    print("Light/dark large text OK. axe scans:", scans)


if __name__ == "__main__":
    run_browser_test(check, SlowImage)
