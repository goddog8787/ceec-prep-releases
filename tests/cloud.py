"""Run offline mocks with python -B tests/cloud.py [--webkit]."""
import sys
from pathlib import Path
from practice import run_browser_test

docs = Path(__file__).resolve().parents[1] / "docs"


def check(browser, url):
    p = browser.new_page(viewport=dict(width=1440,height=960),service_workers="block")
    p.set_default_timeout(9000)
    errors = []
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('dialog',lambda d:d.accept())
    js=p.evaluate
    def until(expr):
        for _ in range(75):
            if js(expr):
                return
            p.wait_for_timeout(120)
        raise AssertionError((expr,errors,p.inner_text("main")[:200]))
    p.route("https://www.gstatic.com/firebasejs/**",lambda r:r.abort())
    for width in [960,1024,1280,1440,1920]:
        p.set_viewport_size(dict(width=width,height=900))
        if width==960:
            p.goto(url)
        for i in [0,2,4,8,9,10,11]:
            js("i=>go(i)",i)
            assert js("document.documentElement.scrollWidth<=innerWidth"), (width,i)
            if i==9 or i==11:
                assert js("document.querySelectorAll('.settingsList>.card')[0].getBoundingClientRect().x!==document.querySelectorAll('.settingsList>.card')[%d].getBoundingClientRect().x"%(2 if i==9 else 1))
    print("Wide screen layouts OK")
    modules={
    "firebase-app.js":"export const getApps=()=>[],initializeApp=()=>({})",
    "firebase-app-check.js":"""
      export class ReCaptchaEnterpriseProvider {constructor(key){this.key=key}}
      export const initializeAppCheck=(app,options)=>{window.verified=options;return {}}
    """,
    "firebase-auth.js":"""
      export const getAuth=()=>({authStateReady:async()=>{},currentUser:{uid:'sample',displayName:'User'}}),
        browserSessionPersistence={}, setPersistence=async()=>{}, signOut=async a=>{a.currentUser=null}
    """,
    "firebase-firestore.js":"""
      export const getFirestore=()=>({}),doc=()=>({}),collection=(db,name)=>({name}),query=v=>v,where=()=>{},
        onSnapshot=(ref,fn)=>{
          const name=ref.name, fake={
            mistakes:{examTitle:'手機試卷',questionText:'題庫外的題目',personalNote:'私人筆記',questionNumber:5},
            voiceNotes:{title:'手機錄音',memoText:'聽力'},
            communityPosts:{title:'<img src=x>',content:'討論中',authorName:'學生'},
            replies:{authorName:'回覆者',content:'<b>回答</b>'},
            leaderboard:{displayName:'小明',xpPoints:30}
          };
          const send=()=>fn({data:()=>null,docs:fake[name]?[{ref:{id:'x',path:name+'/x'},data:()=>fake[name]}]:[]});
          window.feed??={};window.feed[name]=send;queueMicrotask(send);
          return ()=>delete window.feed[name]
        }
    """,
    "firebase-firestore-lite.js":"""
      export const getFirestore=()=>({}),doc=(db,c,u)=>{window.path=c+'/'+u;return {}},
        getDoc=async()=>({exists:()=>!!window.store,data:()=>window.store}),
        serverTimestamp=()=>1,
        runTransaction=async(db,fn)=>fn({get:getDoc,set:(ref,v)=>{window.store=v}})
    """,
    "firebase-ai.js":"""
      export const GoogleAIBackend=class {},getAI=()=>({}),
      getGenerativeModel=()=>({generateContent: async parts=>{
        window.parts=parts;
        return {response:{text:()=>'<b>解題</b>'}}
      }})
    """}
    p.route("https://www.gstatic.com/firebasejs/**",lambda r:r.fulfill(
        body=modules[r.request.url.split('/')[-1]],content_type="text/javascript",
        headers={"Access-Control-Allow-Origin":"*"}))
    # Serve the local build at the registered origin with all network clients mocked.
    def local(r):
        from urllib.parse import urlsplit
        name = Path(urlsplit(r.request.url).path).name or "index.html"
        path = docs / name
        if path.is_file():
            r.fulfill(path=path)
        else:
            r.fulfill(status=404)
    p.route("https://goddog8787.github.io/**",local)
    p.goto("https://goddog8787.github.io/index.html")
    # Firebase 11.10 sends App Check exchanges to the content-prefixed host.
    csp=p.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute("content")
    connect=next(v.split()[1:] for v in csp.split(";") if v.strip().startswith("connect-src"))
    assert "https://content-firebaseappcheck.googleapis.com" in connect
    js("go(9)")
    start="#cloudControls .sand"
    p.click(start)
    until("window.store?.revision===1")
    assert js("verified.provider.key===siteKey && verified.isTokenAutoRefreshEnabled")
    assert js("window.path==='webProgress/sample'")
    js("state.notes[all[0].id]='private';save()")
    until("store.revision===2")
    assert js("store.payload.includes('private') && !store.payload.includes('run')")
    js("store.revision++;state.notes[all[0].id]='local';save()")
    until("!syncSession")
    assert js("store.revision===3 && !store.payload.includes('local')")
    p.click(start)
    p.wait_for_selector("#pull")
    assert js("!syncSession")
    until("shared?.mistakes?.length===1")
    p.set_viewport_size(dict(width=320,height=650))
    for i, term in [(2,'題庫外的題目'),(13,'手機錄音'),(4,'累計')]:
        js("i=>go(i)",i)
        assert term in p.inner_text('#studyList')
        assert js("document.documentElement.scrollWidth<=innerWidth")
    p.click('[data-ui="stats:2"]')
    until("document.querySelector('#studyList').innerText.includes('小明')")
    js("go(8)")
    p.click('[data-ui="community:1"]')
    p.fill('#studyContent','正在編輯')
    js("feed.communityPosts()")
    assert p.input_value('#studyContent')=='正在編輯'
    p.click('[data-study="thread"]')
    assert p.inner_text('#dialog-title')=='<img src=x>' and not p.locator('dialog img').count()
    assert '<b>回答</b>' in p.inner_text('#studyMessages')
    p.click('dialog [data-action=close]')
    js("go(0)")
    until("!feed.replies&&!feed.communityPosts&&!feed.leaderboard")
    # Retry a failed submission on reload, only for its original account.
    js("""() => {
        shared.store.grades=async()=>{throw Error('offline')};
        shareGrades([{ok:true,id:all[0].id,answer:'C'}]);
    }""")
    until("shared.failed && shared.queue.length===1")
    original=js('shared.queue[0].id')
    p.reload()
    until("shared?.failed && shared.queue.length===1")
    assert js("shared.queue[0].id")==original
    js("shared.store.grades=async id=>{window.replayed=id};flushGrades(shared)")
    until("!shared.busy && !shared.queue.length")
    assert js('window.replayed')==original
    js("go(11)")
    p.set_input_files("#album",docs/"pwa/icon-180.png")
    p.fill("#photoTerm","解釋這一題")
    p.click('[data-tutor]')
    until("window.parts?.length===2")
    assert js("parts[1].inlineData.mimeType==='image/png' && !JSON.stringify(parts).includes('private')")
    assert p.inner_text('.tutor [role=status]')=='<b>解題</b>'
    js("go(9)")
    p.click("#login")
    until("!shared && Object.keys(feed).length===0")
    assert not p.locator(start).count()
    assert not errors,errors
    print(browser.browser_type.name, "sync, conflict guard, AI and logout OK")


if __name__=="__main__":
    run_browser_test(check,engine="webkit" if "--webkit" in sys.argv else "chromium")
