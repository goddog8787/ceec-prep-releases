"""Run python tests/storage.py with the same dependencies as practice.py."""
import json

from practice import run_browser_test

Q = "ceec_115_math_a-1"
OTHER = "ceec_115_math_a-2"


def check(browser, url):
    errors = []
    context = browser.new_context(viewport={"width": 320, "height": 568})
    context.on("page", lambda p: p.on("pageerror", lambda e: errors.append(str(e))))
    page = context.new_page()
    page.set_default_timeout(4000)
    page.goto(url)
    js = page.evaluate
    click = page.click
    today = js("date()")
    attempt = dict(id=Q, day=today, ok=False)

    def seed(value):
        raw = value if isinstance(value, str) else json.dumps(value)
        js("raw=>{localStorage.clear();localStorage.setItem('xuece-v1',raw)}", raw)
        page.reload()
        assert page.locator(".overview").count()
        return raw

    def stored():
        return json.loads(js("localStorage.getItem('xuece-v1')"))

    def backup():
        return js("""localStorage.getItem(Object.keys(localStorage)
                     .find(k=>k.startsWith('xuece-v1-backup-')))""")

    # A v1 attempt has no answer text. Resuming after grading must not add a grade.
    old = dict(goal=15, wrong=[Q], stars=[Q], notes={Q: "以前的筆記"},
               log=[attempt], run=dict(ids=[Q], name="舊練習", pos=0, end=0,
               answers=[attempt], choice=["1"], draft=""))
    seed(old)
    assert not page.is_visible("#storage")
    click('[data-action="go:5"]')
    assert page.is_visible(".feedback")
    click(".actions .primary")
    assert stored()["log"] == [attempt]
    assert not backup()
    js("go(2)")
    page.fill("#reviewSearch", "以前")
    click("#reviewList .primary")
    js("choose(1);grade();grade()")
    page.reload()
    assert stored()["wrong"] == [] and stored()["stars"] == [Q]
    assert stored()["notes"][Q] == "以前的筆記"
    js("go(4)")
    assert page.locator(".stats b").all_text_contents() == ["2 題", "50%", "1 天", "0 題"]
    assert page.locator(".columns>div:last-child small").first.inner_text() == "2"
    js("go(3);showNotes()")
    page.get_by_text("編輯筆記").click()
    page.fill("#note", "   ")
    click("dialog .primary")
    assert Q not in stored()["notes"]
    assert stored()["stars"] == [Q] and len(stored()["log"]) == 2
    print("v1 resume, review, independent notes and aggregate counts OK")

    seed({"stars": [Q]})
    js("go(3)")
    assert js("reviewIds.length===1 && state.log.length===0")
    damaged = dict(stars=[Q,Q,"retired","__proto__"], wrong=[OTHER,OTHER],
                   log=[attempt, attempt, None, dict(attempt, ok="false"),
                        dict(attempt, day="2025-02-30"), dict(attempt,id="retired")],
                   notes={Q:"<b>文字</b>",OTHER:123}, goal=-5,
                   run=dict(ids=[Q],pos=0,answers=[dict(attempt,id=OTHER)]))
    raw = seed(damaged)
    assert js("state.goal===20 && run===null && state.log.length===2")
    assert js("state.stars")==[Q] and js("state.wrong")==[OTHER,Q]
    js("go(2);go(3);showNotes()")
    assert page.locator(".stem").inner_text()=="<b>文字</b>"
    js("go(4);save()")
    assert backup()==raw and stored()["notes"]=={Q:"<b>文字</b>"}
    page.reload()
    assert not page.is_visible("#storage")
    assert len(stored()["log"])==2
    print("Partial, duplicate, obsolete, mismatched and invalid records OK")

    raw = seed("{bad-json")
    assert js("localStorage.getItem('xuece-v1')")==raw
    js("""()=>{window.originalSet=Storage.prototype.setItem;
         Storage.prototype.setItem=()=>{throw new DOMException("Full","QuotaExceededError")}}""")
    click('[data-ui="mix:10"]')
    assert page.is_visible(".quiz") and page.is_visible("#retrySave")
    assert js("localStorage.getItem('xuece-v1')")==raw
    js("()=>{Storage.prototype.setItem=window.originalSet}")
    click("#retrySave")
    assert backup()==raw and stored()["run"]["pos"]==0
    print("Corrupt JSON preserved through failed backup and retry OK")

    seed(old)
    js("""()=>{window.originalSet=Storage.prototype.setItem;
         Storage.prototype.setItem=()=>{throw new DOMException("Full","QuotaExceededError")}}""")
    click('[data-action="go:5"]')
    click(".quiz .line button:last-child")
    page.fill(".quiz textarea", "新筆記")
    assert stored()==old and page.is_visible("#retrySave")
    js("()=>{Storage.prototype.setItem=window.originalSet}")
    click("#retrySave")
    page.reload()
    assert stored()["stars"]==[] and stored()["notes"][Q]=="新筆記"
    assert stored()["wrong"]==[Q] and stored()["log"]==[attempt]
    print("Quota retry persists latest note and star without losing history")

    seed({})
    other = context.new_page()
    other.goto(url)
    js("id=>setNote(id,'new')", Q)
    other.evaluate("go(0);daily()")
    assert other.is_visible("#storage")
    assert stored()["notes"][Q]=="new" and stored()["run"] is None
    with other.expect_download() as download:
        other.click("#downloadProgress")
    assert len(json.loads(download.value.path().read_text())["run"]["ids"])==10
    other.close()
    print("Stale tab cannot replace newer data, export OK")

    page.add_init_script("""Object.defineProperty(window,'localStorage',{
        get(){throw new DOMException('Denied','SecurityError')}})""")
    page.reload()
    assert page.is_visible("#storage")
    click('[data-ui="mix:10"]')
    js("choose(0);grade();go(4)")
    assert js("state.log.length===1")
    assert not errors,errors
    print("Blocked localStorage still supports in-memory grading OK")
    context.close()


if __name__ == "__main__":
    run_browser_test(check)
