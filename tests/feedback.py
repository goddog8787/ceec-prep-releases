"""Exercise feedback and timed navigation with Chromium or --webkit."""
import sys
from practice import run_browser_test


def check(browser, url):
    p = browser.new_page(viewport=dict(width=320, height=568), has_touch=True,
                         service_workers="block", reduced_motion="reduce")
    p.set_default_timeout(6000)
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.goto(url)
    js = p.evaluate
    press = p.keyboard.press
    js("""start([all.find(q=>q.auto && q.t==='MULTI' && q.a.length>1 &&
        q.o.some(o=>!q.a.includes(o[1])) && referenceAnswer(q)!==q.a)],'選項回饋')""")
    good, bad = js("""[true,false].map(v=>current().o.findIndex(o=>
        current().a.includes(o[1])===v)+1)""")
    press(str(good))
    press(str(bad))
    assert p.locator(".option.on small").all_text_contents() == ["已選", "已選"]
    assert not p.locator(".explanation,.feedback,.option.good,.option.bad").count()
    press(str(bad))
    assert js("document.activeElement.matches('.option.on') && run.choice.length===1")
    press(str(bad))
    p.focus(".submit")
    assert js("""!document.activeElement.dispatchEvent(new KeyboardEvent("keydown",
        {key:"Enter", repeat:true, bubbles:true, cancelable:true}))""")
    assert js("!run.answers.length")
    press("Enter")
    assert set(p.locator(".option small").all_text_contents()) >= {"選對", "漏選", "誤選"}
    assert p.is_hidden(".explanation div")
    js("$('.explanation button').scrollIntoView({block:'end'})")
    p.focus(".explanation button")
    press("Enter")
    assert p.is_visible(".explanation div") and js("page===5")
    assert js("""$('.explanation div').getBoundingClientRect().top <
        $('nav').getBoundingClientRect().top - 20""")
    p.tap('[data-action="next"]')
    js("""start([all[0],all.find(q=>!q.auto),all[1]],'計時模擬',5,true);jump(2)""")
    assert js("$('.quiz .bar div').style.width") == "0%"
    assert "0 / 3" in p.inner_text("#examProgress")
    js("jump(1)")
    p.fill("[data-draft]", "計算過程")
    assert "1 / 3" in p.inner_text("#examProgress")
    p.fill("[data-draft]", " ")
    assert "0 / 3" in p.inner_text("#examProgress")
    p.fill("[data-draft]", "計算過程")
    js("run.end=Date.now()+59000;save();tick()")
    deadline = js("run.end")
    p.tap('.quiz [data-action="go:0"]')
    assert p.inner_text("#resumeTime.urgent").startswith("0:")
    p.tap('[data-action="go:5"]')
    assert p.is_visible("header #time.urgent")
    assert js("document.querySelector('#time').getBoundingClientRect().right <= document.querySelector('#config').getBoundingClientRect().left")
    assert js("run.end") == deadline and p.input_value("[data-draft]") == "計算過程"
    p.locator(".actions").scroll_into_view_if_needed()
    assert js("""Array.from(document.querySelectorAll('.actions button')).every(b=>{
        const r=b.getBoundingClientRect()
        return r.height>=44 && r.right<=320 && b.contains(document.elementFromPoint(
            r.left+r.width/2,r.top+r.height/2))
    })""")
    p.tap('[data-action="forward"]')
    press(str(js("current().o.findIndex(o=>!current().a.includes(o[1]))+1")))
    press("Enter")
    assert p.is_visible("#sheetTime") and not p.locator(".feedback").count()
    messages = []
    p.once("dialog", lambda d: (messages.append(d.message), d.accept()))
    p.tap('dialog [data-action="handIn"]')
    assert "已答 2 題，未答 1 題" in messages[0] and "1 題須" in messages[0]
    for index, status in [(1, "答錯"), (3, "未答"), (2, "待核對")]:
        p.tap(f'[data-action="filterResult:{index}"]')
        assert p.locator(".resultList summary:visible span").all_text_contents() == [status]
    p.tap(".resultList summary:visible")
    p.tap('[data-action="assessRight:1"]')
    assert js("state.lastResult.items.map(i=>i.ok)") == [None, True, False]
    assert js("state.log.length===3 && interval===null && document.body.scrollWidth<=320")
    for count, decision in enumerate(["false", "true"], 4):
        js("""start([all.find(q=>q.auto && q.t==='MULTI' && q.a.length>1)],
            '確認時到期',5,true)""")
        for key in ["1", "2", "2", "Enter"]:
            press(key)
        assert p.is_visible("#sheetTime")
        assert js("run.responses[0].choice.length===1")
        js("""decision=>{
            const original=window.confirm
            window.confirm=()=>{run.end=Date.now()-1;return decision}
            try {handIn();tick()} finally {window.confirm=original}
        }""", decision == "true")
        assert js("""!modal.open && !run && interval===null && state.lastResult.timeout &&
            !!state.lastResult.items[0].answer""")
        p.reload()
        assert js("state.log.length") == count
    assert not errors, errors
    print(browser.browser_type.name, "option states, explanation, timer, review filters OK")


if __name__ == "__main__":
    run_browser_test(check, engine="webkit" if "--webkit" in sys.argv else "chromium")
