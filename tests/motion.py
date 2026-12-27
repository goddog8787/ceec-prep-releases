"""Run with python -B tests/motion.py [--webkit]."""
import sys
from practice import run_browser_test


def check(browser, url):
    p = browser.new_page(viewport={"width": 320, "height": 640}, has_touch=True,
                         is_mobile=True, reduced_motion="no-preference")
    p.set_default_timeout(7000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(url)
    js = p.evaluate
    assert js("state.motion==='flow' && normalizeProgress({motion:'spark'},byId).state.motion==='flow'")
    js("go(12)")
    assert js("getComputedStyle($('.sun')).animationName==='dawn'")
    assert js("getComputedStyle($('.trace')).animationName==='sunlight'")
    js("go(4);go(1);go(0)")
    assert js("$('nav').style.getPropertyValue('--tab')==='0' && document.body.scrollWidth<=innerWidth")
    p.tap("#config")
    for mode in ["quiet", "off", "flow"]:
        p.tap(f'input[value="{mode}"]')
        assert js("mode=>$('#preferences').dataset.preview===mode", mode)
        assert js("modal.scrollWidth<=modal.clientWidth && state.motion==='flow'")
    p.keyboard.press("Escape")
    p.tap("#config")
    p.tap('input[value="quiet"]')
    p.tap("#preferences button")
    p.reload()
    assert js("state.motion==='quiet' && portableProgress(state).motion==='quiet'")
    js("go(12)")
    assert js("getComputedStyle($('.sun')).animationName==='none'")
    p.tap("#config")
    p.tap('input[value="flow"]')
    p.tap("#preferences button")
    js("start([byId['ceec_115_math_a-1'],byId['ceec_115_math_a-2']], '動態', 5, true)")
    deadline = js("run.end")
    p.tap(".option")
    assert js("!$('#tap-effect') && getComputedStyle($('.option.on'),'::after').pointerEvents==='none'")
    js("for(let i=0;i<12;i++) document.querySelectorAll('.option')[i%2].click()")
    assert js("run.choice[0]==='2' && run.end")==deadline
    js("jump(1)")
    assert js("$('.bar div').style.getPropertyValue('--from')==='50%'")
    js("jump(0)")
    assert js("$('.quiz').dataset.direction==='back' && run.choice[0]==='2'")
    p.keyboard.press("b")
    assert js("state.stars.includes(current().id) && run.end")==deadline
    p.emulate_media(reduced_motion="reduce")
    p.tap("#config")
    assert p.is_visible(".reduce-tip")
    p.tap("#preferences button")
    p.tap(".option")
    assert js("getComputedStyle($('.option.on'),'::after').animationName==='none' && run.choice[0]==='1' && run.end")==deadline
    p.emulate_media(reduced_motion="no-preference")
    js("choose(1);finish()")
    assert js("$('.score-dial strong').textContent==='100%' && state.log.length===1")
    assert js("getComputedStyle($('.score-arc')).animationName==='score'")
    p.tap("#config")
    p.tap('input[value="off"]')
    p.tap("#preferences button")
    p.reload()
    assert js("state.motion==='off' && getComputedStyle($('.score-arc')).animationName==='none'")
    p.tap("#home")
    js("go(12)")
    assert js("getComputedStyle($('.sun')).animationName==='none'")
    assert not errors, errors
    print(browser.browser_type.name, "landscape, tabs, rapid taps, progress, timer, score and motion preferences OK")


if __name__ == "__main__":
    run_browser_test(check, engine="webkit" if "--webkit" in sys.argv else "chromium")
