"""Core flow boundaries at phone and desktop widths, without external services."""
import sys
from practice import run_browser_test


def check(browser, url):
    for width, height in [(320, 640), (1440, 900)]:
        p = browser.new_page(viewport=dict(width=width, height=height),
                             service_workers="block", reduced_motion="reduce",
                             has_touch=width == 320)
        p.set_default_timeout(8000)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.route("https://**", lambda r: r.abort())
        p.goto(url)
        js = p.evaluate

        def action(name):
            p.click(f'[data-action="{name}"]')

        def layout():
            assert js("document.documentElement.scrollWidth<=innerWidth")
            assert js("""!modal.open || (modal.scrollWidth<=modal.clientWidth &&
                [...modal.querySelectorAll("button,select")].every(b=>
                !b.offsetWidth || (b.offsetHeight>=44 && b.offsetWidth>=44)))""")

        js("state.dark=innerWidth===320;state.followSystem=false;appearance();go(0)")
        js("""const input=$('#findPaper'); input.value='找不到這份試卷';
              input.dispatchEvent(new InputEvent('input',{isComposing:true}))""")
        assert js("!filters.term && !!$('.sheetCard')")
        p.dispatch_event("#findPaper", "compositionend")
        assert not p.locator(".sheetCard").count()
        p.click('[data-ui="reset"]')
        assert js("document.activeElement.id==='findPaper'")
        p.locator('[data-ui^="year:"]').last.click()
        js("go(12);go(0)")
        assert js("""()=>{
            const b=$('[data-ui^="year:"][aria-pressed=true]');
            return b===b.parentElement.lastElementChild &&
                b.getBoundingClientRect().right<=b.parentElement.getBoundingClientRect().right+1
        }""")
        p.click('[data-ui="year:0"]')
        p.fill("#findPaper", "１１５　數Ａ 財神廟")
        assert p.locator(".sheetCard").count() == 1
        layout()
        js("custom(true)")
        layout()
        p.select_option("#pool", label="只練收藏")
        assert p.is_disabled('[data-action="randomSet"]')
        js("state.stars=[all.find(q=>q.auto).id]")
        p.select_option("#num", label="20")
        assert "將抽 1 題" in p.inner_text("#poolInfo")
        p.select_option("#pool", label="只練未答題")
        assert js("customPool().every(q=>q.auto&&!seen.has(q.id))")
        js("state.stars=[];modal.close()")

        p.click('#papers [data-action^="paper:"]')
        p.click('dialog [data-action^="mock:"]')
        assert js("document.activeElement===modal.querySelector('button')")
        layout()
        p.click('dialog [data-action^="beginMock:"]')
        end = js("run.end")
        p.locator(".option").first.click()
        action("sheet")
        layout()
        p.once("dialog", lambda d: d.dismiss())
        action("clearResponse")
        assert js("answeredCount()===1 && modal.open")
        action("blank")
        assert js("run.pos===1")
        action("previous")
        action("sheet")
        p.once("dialog", lambda d: d.accept())
        action("clearResponse")
        p.reload()
        assert js("!answeredCount() && !run.choice.length && run.end") == end
        p.locator(".option").first.click()
        js("go(12)")
        assert p.inner_text("#resumeTime") and js("run.end") == end
        layout()
        prompts = []
        p.once("dialog", lambda d: (prompts.append(d.message), d.dismiss()))
        js("daily()")
        assert "已答 1 /" in prompts[0] and js("run.end") == end
        assert js("answeredCount()===1 && !state.log.length")
        action("go:5")
        action("sheet")
        # Advance the clock inside the blocking confirmation.
        js("""window.confirm=()=>{run.end=Date.now()-1;return true};
              clearResponse();tick()""")
        assert js("!run && page===6 && state.log.length===1 && !modal.open")
        p.reload()
        assert js("page===6 && state.log.length===1")
        js("""start([all.find(q=>q.auto && q.t==='MULTI')],'練習');
              choose(0);grade();go(0)""")
        p.reload()
        action("go:5")
        assert js("""document.activeElement.matches('.quiz .feedback') &&
            document.activeElement.getBoundingClientRect().top<innerHeight-80""")
        layout()
        # Cancelling replacement must also settle an expired attempt immediately.
        p.once("dialog", lambda d: d.accept())
        js("start([all.find(q=>q.auto)],'模擬考',5,true);choose(0)")
        assert js("""()=>{
            window.confirm=()=>{run.end=Date.now()-1;return false};
            daily();
            return !run && page===6 && state.lastResult.name==='模擬考'
        }""")
        assert not errors, errors
        p.close()
        print(width, "IME, filters, pool preview, exam, recovery and focus OK")


if __name__ == "__main__":
    run_browser_test(check, engine="webkit" if "--webkit" in sys.argv else "chromium")
