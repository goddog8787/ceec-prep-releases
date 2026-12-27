"""Run python -B tests/search.py with Playwright and Chromium."""
from hashlib import sha256
from pathlib import Path

from practice import Handler, run_browser_test


class CacheHandler(Handler):
    def end_headers(self):
        if self.path.startswith("/bank.js?"):
            self.send_header("Cache-Control", "public, max-age=600")
        super().end_headers()


def check(browser, url):
    # Exercise the HTTP cache and intercepted server failures independently of SW.
    page = browser.new_page(service_workers="block", viewport={"width": 320, "height": 568})
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    js = page.evaluate
    page.goto(url)
    js("go(1)")
    assert page.inner_text("#count") == "70 份試卷 · 3031 題"
    for name, count in [("正式試題",45), ("原創模考",12), ("其他試卷",13),
                        ("試辦考試",6), ("參考試卷",7), ("全部模考",12)]:
        page.select_option("#source", label=name)
        assert page.locator("#results > .paper").count() == count
        assert js("new Set(filtered.map(q=>q.id)).size===filtered.length")
    for name in ["北模","中模","文昌","翰林","南一全模"]:
        page.select_option("#source", label=name)
        assert "未收錄" in page.inner_text("#results")
        assert not page.locator("#results button").count()
    page.click(".filters .link")
    for key, result in [("１１５　數Ａ 財神廟","1 份試卷 · 1 題"),
                        ("115學年度 大學學測 數學A","1 份試卷 · 20 題"),
                        ("原創模考","12 份試卷 · 482 題"),
                        ("116原創","12 份試卷 · 482 題")]:
        page.fill("#search", key)
        assert page.inner_text("#count") == result, key
    page.click("#more")
    assert page.locator("#hits .paper").count() == 60
    page.fill("#search", "財神廟")
    assert not page.locator("#more").count()
    page.select_option("#kind",label="多選題")
    assert not js("filtered.length")
    page.select_option("#kind",label="單選題")
    page.click("#results .primary")
    assert js("run.ids") == ["ceec_115_math_a-1"]
    assert js("document.body.scrollWidth<=320")
    print("Real catalog counts, empty sources, NFKC, combined filters, paging OK")

    # Deliberately overlapping names, with unrelated provider names inside stems.
    assert js("""()=>{
        const fixture=[
          {provider:"北區模擬考"}, {source:"中模"}, {name:"文昌全模",provider:"全模"},
          {provider:"翰林全模"}, {provider:"全模"}, {session:"正式試題"}
        ].map((fields,i)=>({session:"模考",sub:"英文",year:"115",...fields,
            qs:[{id:i,t:"SINGLE",s:"北模 文昌",o:["(A) EXAMPLE"]}]}))
        const index=createCatalog(fixture,types)
        return ['北模','中模','文昌','翰林','南一全模','正式試題'].every((source,i)=>{
            const result=index.find({source,kind:'單選題',search:'１１５ example'})
            return result.questions.length===1 && result.questions[0].id===i
        }) && index.find({source:'全部模考'}).questions.length===5
    }""")
    print("Synthetic provider isolation OK")

    assert js("""() => {
        const criteria = {search:"１１５  財神廟",subject:"數學A"}
        const first = catalog.find(criteria)
        if(first.questions.length !== 1 ||
           catalog.find({...criteria, search:"115 財神廟"}) !== first ||
           catalog.find({...criteria, subject:"英文"}).questions.length) return false
        for(let i=0;i<17;i++) catalog.find({search:"evict"+i})
        const fresh = catalog.find(criteria)
        return fresh !== first && fresh.questions[0] === first.questions[0]
    }""")
    print("Normalized query reuse, filter isolation and eviction OK")

    # The digest tracks bank bytes independently from the UI version.
    bank = Path(__file__).resolve().parents[1] / "docs" / "bank.js"
    version = sha256(bank.read_bytes()).hexdigest()[:16]
    bank_url = url + "bank.js?v=" + version
    assert js("performance.getEntriesByType('resource').filter(r=>r.name.includes('bank.js')).map(r=>r.name)")==[bank_url]
    saved = js("localStorage.getItem('xuece-v1')")
    size = "performance.getEntriesByName('" + bank_url + "')[0].transferSize"
    assert js(size) > 0
    page.goto(url+"?warm")
    assert js(size) == 0 and js("all.length") == 3031
    print("Warm HTTP cache reused bank with zero transfer")
    # Network interception disables browser caching for failure tests.
    page.route(bank_url, lambda r:r.abort(), times=1)
    page.reload()
    assert "載入失敗" in page.inner_text("#loading")
    assert js("localStorage.getItem('xuece-v1')")==saved
    page.click("#loading button")
    page.wait_for_selector(".overview")
    assert js("run.ids[0]==='ceec_115_math_a-1'")
    page.route(bank_url, lambda r:r.fulfill(
        content_type="application/javascript",
        body='const papers=[{id:"bad",name:"bad",sub:"英文",session:"",qs:[null]}]'
    ), times=1)
    page.reload()
    assert "載入失敗" in page.inner_text("#loading")
    assert js("localStorage.getItem('xuece-v1')")==saved
    assert not errors,errors
    print("Digest, single bank request, retry without lost progress OK")


if __name__ == "__main__":
    run_browser_test(check, CacheHandler)
