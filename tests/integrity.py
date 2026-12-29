"""Run python -B tests/integrity.py with Playwright and Chromium."""
import json
from pathlib import Path
from playwright.sync_api import expect
from practice import run_browser_test


def check(browser, url):
    page = browser.new_page(viewport={"width": 320, "height": 568})
    errors, external = [], []
    page.on("request", lambda req: external.append(req.url) if not req.url.startswith(url) else None)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(5000)
    page.goto(url)
    js = page.evaluate
    click = page.click
    stored = "localStorage.getItem('xuece-v1')"
    assert "script-src 'self'" in page.locator('meta[http-equiv]').get_attribute('content')
    assert js("!document.querySelector('[onclick],[oninput],[onsubmit],[onerror],script:not([src])')")
    assert js("Array.from(document.links).every(a=>a.getAttribute('href')==='#content')")
    images = set(js("all.flatMap(q=>q.i)"))
    files = {file.name for file in (Path(__file__).resolve().parents[1]/"docs/images").iterdir()}
    assert images == files and len(images)==904, images.symmetric_difference(files)
    assert js("uniqueRandom(all).length===3022 && all.length===3031")
    assert js("all.filter(q=>q.a==='無答案').every(q=>!q.auto)")
    assert js("""()=>{
      const q={t:'SINGLE',n:1,s:'題目',o:['(A) 甲','(B) 乙'],a:'A',i:[],e:'說明'}
      const p={id:'demo',name:'測試',sub:'英文',year:'115',session:'正式試題',qs:[q]}
      validateBank([p])
      const invalid=[{a:'AB'},{a:'C'},{a:'A,A',t:'MULTI'},{o:['(A) 甲','(A) 乙']},
        {i:['../outside.jpg']},{i:['https://example.org/a.jpg']},{o:['(A) ','(B) 乙']}]
      const banks=[[p,p],[{...p,qs:[q,q]}],...invalid.map(data=>[{...p,qs:[{...q,...data}]}])]
      return banks.every(bank=>{try{validateBank(bank);return false}catch{return true}})
    }""")
    print("Image references, duplicate IDs, 9 repeated items and answer validation OK")

    js("start([byId['ceec_115_math_a-1']],'test');choose(1);starred()")
    note = '文字 <b>保持原樣</b> & "https://example.org/"'
    js("value=>setNote(current().id,value)", note)
    click("#config")
    with page.expect_download() as event:
        click('[data-action="export"]')
    data = json.loads(event.value.path().read_text())
    assert data["format"]=="xuece-v1" and data["run"]["choice"]==["2"]
    assert list(data["notes"].values())==[note]
    page.keyboard.press("Escape")
    js("setNote(current().id,'匯入前')")
    before = js(stored)
    click("#config")

    def upload(value):
        raw = value if isinstance(value,str) else json.dumps(value)
        page.set_input_files("#restore", dict(name="backup.json",mimeType="application/json",
                                             buffer=raw.encode()))

    page.focus("#restore")
    for bad in ["{",{},dict(data,stars=["missing"]),dict(data,format="unknown"),
                dict(data,run=dict(data["run"],draft="不可見答案")),
                dict(data,run=dict(data["run"],ids=data["run"]["ids"]*2)),
                dict(data,run=dict(data["run"],choice=["1","2"])),
                dict(data,run=dict(data["run"],pos=999))]:
        js("document.querySelector('#importStatus').textContent=''")
        upload(bad)
        expect(page.locator("#importStatus")).not_to_have_text("")
        assert js(stored)==before
        expect(page.locator("#restore")).to_be_focused()

    page.once("dialog",lambda dialog:dialog.dismiss())
    upload(data)
    expect(page.locator("#restore")).to_be_enabled()
    expect(page.locator("#importStatus")).to_contain_text("未匯入")
    expect(page.locator("#restore")).to_be_focused()
    assert js(stored)==before
    js("""()=>{window.realSet=Storage.prototype.setItem;
         Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')}}""")
    page.once("dialog",lambda dialog:dialog.accept())
    upload(data)
    expect(page.locator("#importStatus")).to_contain_text("原進度")
    assert js(stored)==before
    js("()=>{Storage.prototype.setItem=window.realSet}")
    page.once("dialog",lambda dialog:dialog.accept())
    with page.expect_navigation():
        upload(data)
    assert js("state.stars.length===1 && run.choice[0]==='2'")
    assert js("localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('xuece-v1-backup-')))")==before
    click("#config")
    with page.expect_download() as backup:
        page.get_by_role("button", name="下載最近自動備份").press("Enter")
    previous = backup.value.path().read_text()
    assert json.loads(previous)["notes"] == json.loads(before)["notes"]
    assert js("Object.values(state.notes)[0]") == note
    page.once("dialog",lambda dialog:dialog.accept())
    with page.expect_navigation():
        upload(previous)
    assert js("Object.values(state.notes)[0]") == "匯入前"
    assert js("run.choice[0]==='2' && state.stars.length===1")
    click("#config")
    with page.expect_download() as latest:
        page.get_by_role("button", name="下載最近自動備份").press("Enter")
    assert json.loads(latest.value.path().read_text())["notes"] == data["notes"]
    print("Keyboard import, cancel, latest backup download and restore OK")
    del data["format"]  # Old exports have no format marker.
    page.once("dialog",lambda dialog:dialog.accept())
    with page.expect_navigation():
        upload(data)
    assert js("state.stars.length===1 && run.choice[0]==='2'")
    js("showNotes()")
    assert page.inner_text(".stem")==note
    assert not page.locator(".stem b,.stem a").count()
    assert not external and not errors, (external,errors)
    print("JSON round trip, invalid input, cancel, quota, backup, literal text and local links OK")


if __name__ == "__main__":
    run_browser_test(check)
