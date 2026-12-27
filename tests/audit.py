"""Cross-feature regressions. Run with python -B tests/audit.py [--webkit]."""
import sys
from practice import run_browser_test


def check(browser, url):
    p = browser.new_page(service_workers="block")
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    link = url + "#q=ceec_115_math_a-1"
    p.goto(link)
    js = p.evaluate
    p.focus(".skip")
    p.keyboard.press("Enter")
    assert js("document.activeElement===main") and p.url == link
    p.reload()
    assert js("page===7 && sharedQuestion.id==='ceec_115_math_a-1'")
    p.click("#home")

    # HTML parsing drops the first line feed after a textarea start tag.
    value = "\n\n計算過程 <a>&</textarea>"
    js("start([all.find(q=>q.t==='FILL')], '手寫')")
    p.fill("[data-draft]", value)
    p.reload()
    p.click('[data-action="go:5"]')
    assert p.input_value("[data-draft]") == value
    p.click('[data-action="revealAnswer"]')
    p.fill("[data-note]", value)
    p.click('[data-action="right"]')
    assert p.input_value("[data-note]") == value
    p.click('[data-action="next"]')
    assert p.input_value("[data-note]") == value
    js("go(3);showNotes()")
    p.click('[data-action^="editNote:"]')
    assert p.input_value("#note") == value
    p.click('[data-action^="saveNote:"]')
    assert js("Object.values(state.notes)[0]") == value

    js("""()=>{
      const q=all.find(q=>q.auto && q.e==='【大考中心公布標準答案】'+q.a)
      start([q],'標準答案')
      choose(0)
    }""")
    assert js("""()=>{
      const data=portableProgress(state)
      const r=data.run
      const invalid=patch=>normalizeProgress({...data,run:{...r,...patch}},byId).backupNeeded
      return invalid({draft:'ghost'}) && invalid({ids:[...r.ids,...r.ids]}) &&
             !normalizeProgress(data,byId).backupNeeded
    }""")
    p.click('[data-action="grade"]')
    assert "【大考中心公布標準答案】" not in p.text_content(".feedback")
    p.click('[data-action="next"]')
    assert "【大考中心公布標準答案】" not in p.text_content(".feedback")
    p.reload()
    assert js("page===6 && state.log.length===2")
    # Installation support is optional. A failed script must not break practice.
    p.route("**/pwa.js*", lambda route: route.abort())
    p.goto(url)
    p.click("#home")
    assert js("!window.webApp && $('#installGuide').hidden")
    p.click("#config")
    p.click('#preferences button')
    p.click('[data-action="go:12"]')
    p.click(".hero button")
    assert js("page===5 && run.ids.length===10")
    assert not errors, errors
    print(browser.browser_type.name, "shared URL, multiline drafts and notes, saved run, answers and PWA fallback OK")


if __name__ == "__main__":
    run_browser_test(check, engine="webkit" if "--webkit" in sys.argv else "chromium")
