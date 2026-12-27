"""Run python -B tests/exam.py with Playwright and Chromium installed."""
from practice import run_browser_test


def check(browser, url):
    context = browser.new_context(viewport={"width": 320, "height": 568})
    p = context.new_page()
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.set_default_timeout(5000)
    # Count live timer handles, including any leaked by rerenders.
    p.add_init_script("""{
      const start = window.setInterval, stop = window.clearInterval
      const timers = window.testTimers = new Set()
      window.setInterval=(...args)=>{const id=start(...args);timers.add(id);return id}
      window.clearInterval=id=>{timers.delete(id);stop(id)}
    }""")
    p.goto(url)
    js = p.evaluate
    click = p.click

    def action(name):
        click(f'[data-action="{name}"]')

    def slot(n):
        p.locator('.option').nth(n - 1).click()

    def result(count):
        assert js("!run && !state.run && page===6 && !modal.open")
        assert js("interval===null && !testTimers.size && !document.querySelector('#time')")
        assert js("state.log.length") == count
        js("tick();finish(true);window.dispatchEvent(new Event('pageshow'))")
        assert js("state.log.length") == count

    action("go:1")
    p.select_option("#source", label="原創模考")
    p.select_option("#sub", label="數學A")
    p.locator("#results .paper").first.click()
    click('[data-action^="mock:"]')
    p.select_option("#duration", label="5")
    click('[data-action^="beginMock:"]')
    assert js("run.exam && run.ids[0]==='orig_116_t1_math_a-1'")
    end = js("run.end")
    assert 290000 < end-js("Date.now()") <= 300000
    slot(1)
    action("forward")
    slot(2)
    action("previous")
    slot(3)
    action("sheet")
    action("jump:6")
    for n in [5, 2, 3]:
        slot(n)
    action("sheet")
    action("jump:12")
    p.fill("[data-draft]", "計算過程 42")
    assert js("!state.log.length && !document.querySelector('.feedback')")
    assert js("document.body.scrollWidth<=320 && testTimers.size===1")
    p.reload()
    assert js("page===5 && run.pos===12 && run.end") == end
    assert p.input_value("[data-draft]") == "計算過程 42"
    assert js("run.responses[0].choice[0]==='3' && !state.log.length")
    assert js("testTimers.size===1 && !document.querySelector('.overview')")
    action("sheet")
    assert p.locator("#sheetTime").inner_text()
    assert "已答 4 題" in p.inner_text("dialog")
    p.once("dialog", lambda d: d.dismiss())
    action("handIn")
    assert js("run.end") == end and js("!state.log.length && modal.open")
    p.once("dialog", lambda d: d.accept())
    action("handIn")
    result(3)
    assert js("state.log.map(r=>r.ok)") == [True, False, True]
    assert js("state.wrong") == ["orig_116_t1_math_a-2"]
    assert p.locator("details").count() == 20
    assert "未答 16 題 · 待核對 1 題" in p.inner_text("main")
    p.reload()
    result(3)
    assert "未答 16 題" in p.inner_text("main")
    p.locator("summary").nth(12).click()
    assert "計算過程 42" in p.inner_text("details[open]")
    action("assessRight:12")
    js("assess(12,false)")
    result(4)
    p.fill("details[open] textarea","考後筆記")
    click("#home")
    p.reload()
    action("lastResult")
    result(4)
    assert js("state.notes['orig_116_t1_math_a-13']==='考後筆記'")
    action("retrySkipped")
    assert js("run.ids.length===16 && run.ids[0]==='orig_116_t1_math_a-3'")
    print("Full paper, corrections, skip, draft, reload, cancel, submit, self-grade and retry OK")

    p.on("dialog", lambda d: d.accept())
    js("start([byId['ceec_115_math_a-1']], '計時挑戰', 1)")
    slot(2)
    end = js("run.end")
    p.reload()
    assert js("page===5 && run.choice[0]==='2' && run.end") == end
    js("run.end=Date.now()+300;save()")
    p.get_by_role("heading",name="時間到").wait_for()
    result(5)
    assert js("state.lastResult.timeout && state.log.at(-1).answer==='2' && state.log.at(-1).ok")
    p.reload()
    result(5)
    assert p.inner_text("h1") == "時間到"
    print("Real interval timeout includes unconfirmed answer exactly once OK")

    js("start([byId['ceec_115_math_a-1']], 'confirmed', 1);choose(1);grade()")
    js("run.end=Date.now()-1; tick()")
    result(6)
    js("start([byId['ceec_115_math_a-1']], 'closed', 1,true);choose(1)")
    js("stopTimer();run.end=Date.now()-1;save()")
    p.reload()
    result(7)
    assert js("state.lastResult.timeout && state.log.at(-1).ok")
    assert p.locator("nav button").count()==5
    js("start([byId['ceec_115_math_a-1']], 'late', 1,true);choose(1);run.end=Date.now()-1;choose(0)")
    result(8)
    assert js("state.log.at(-1).answer==='2'")
    js("start([byId['ceec_115_math_a-1']], 'away', 1,true);go(0);run.end=Date.now()-1")
    js("window.dispatchEvent(new Event('pageshow'))")
    result(8)
    assert js("state.lastResult.items[0].ok===null")
    # Reopen the site in a fresh tab. Only persisted state is shared.
    js("start([byId['ceec_115_math_a-1']], 'reopen', 5,true);choose(1)")
    deadline = js("run.end")
    p.close()
    fresh = context.new_page()
    fresh.on("pageerror", lambda e: errors.append(str(e)))
    fresh.goto(url)
    assert fresh.evaluate("page===5 && run.choice[0]==='2' && run.end") == deadline
    fresh.evaluate("sheet();run.end=Date.now()-1;tick()")
    assert fresh.evaluate("!modal.open && !run && page===6 && state.log.length===9")
    fresh.reload()
    assert fresh.evaluate("page===6 && state.lastResult.items[0].ok && state.log.length===9")
    assert fresh.evaluate("""()=>{
      const data=portableProgress(state)
      const valid=normalizeProgress(data,byId)
      data.lastResult.items[0].id='missing'
      return !valid.backupNeeded && valid.state.lastResult.items[0].ok &&
             normalizeProgress(data,byId).backupNeeded
    }""")
    assert not errors, errors
    print("Confirmed answer, expired reload, late input and background timeout OK")


if __name__ == "__main__":
    run_browser_test(check)
