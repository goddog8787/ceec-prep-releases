"""Run with python -B tests/motion.py [--webkit]."""
import sys
from practice import run_browser_test


def check(browser, url):
    p = browser.new_page(viewport={"width": 320, "height": 640}, has_touch=True,
                         is_mobile=True, reduced_motion="no-preference")
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(url)
    js = p.evaluate
    assert js("state.motion==='ripple' && normalizeProgress({motion:'invalid'},byId).state.motion==='ripple'")
    assert js("getComputedStyle($('.subject .tile')).animationName==='study-pop'")
    p.tap("#config")
    for mode, count in [("spark", 8), ("bubble", 5), ("off", 0), ("ripple", 2)]:
        p.tap(f'input[value="{mode}"]')
        assert js("mode=>document.querySelectorAll('#tap-effect .'+mode).length", mode) == count
        assert js("modal.scrollWidth<=modal.clientWidth && state.motion==='ripple'")
    p.keyboard.press("Escape")
    p.tap("#config")
    p.tap('input[value="spark"]')
    p.tap("#preferences button")
    p.reload()
    assert js("state.motion==='spark' && portableProgress(state).motion==='spark'")
    js("start([byId['ceec_115_math_a-1']], '動態', 5, true)")
    deadline = js("run.end")
    p.tap(".option")
    assert js("$('#tap-effect')?.ariaHidden==='true' && getComputedStyle($('#tap-effect')).pointerEvents==='none'")
    js("for(let i=0;i<12;i++) document.querySelectorAll('.option')[i%2].click()")
    assert js("document.querySelectorAll('#tap-effect').length===1 && run.choice[0]==='2'")
    p.locator("#tap-effect").wait_for(state="detached")
    p.keyboard.press("b")
    assert js("state.stars.includes(current().id) && run.end") == deadline
    p.emulate_media(reduced_motion="reduce")
    p.tap("#config")
    assert p.is_visible(".reduce-tip")
    p.tap('input[value="bubble"]')
    assert js("!$('#tap-effect')")
    p.tap("#preferences button")
    p.tap(".option")
    assert js("!$('#tap-effect') && run.choice[0]==='1' && run.end") == deadline
    p.emulate_media(reduced_motion="no-preference")
    p.tap("#config")
    p.tap('input[value="off"]')
    p.tap("#preferences button")
    p.reload()
    p.tap(".option")
    assert js("!$('#tap-effect') && state.motion==='off' && run.end") == deadline
    p.tap("#home")
    assert js("getComputedStyle($('.subject .tile')).animationName==='none'")
    assert not errors, errors
    print(browser.browser_type.name, "preview, touch, keyboard, rapid taps, timer, reduced motion and persistence OK")


if __name__ == "__main__":
    run_browser_test(check, engine="webkit" if "--webkit" in sys.argv else "chromium")
