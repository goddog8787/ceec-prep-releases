"""Run offline mocks with python -B tests/cloud.py [--webkit]."""
import sys
import io
import wave
import base64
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
        onAuthStateChanged=(a,fn)=>{window.changeUser=user=>{a.currentUser=user;fn()}},
        browserSessionPersistence={}, setPersistence=async()=>{}, signOut=async a=>{a.currentUser=null}
    """,
    "firebase-firestore.js":"""
      export const getFirestore=()=>({}),doc=()=>({}),collection=(db,name)=>({name}),query=v=>v,where=()=>{},
        onSnapshot=(ref,fn)=>{
          const name=ref.name, fake={
            mistakes:{userAnswer:'A',correctAnswer:'B',subject:'英文',examTitle:'手機試卷',questionText:'題庫外的題目',personalNote:'私人筆記',questionNumber:5},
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
      getGenerativeModel=(_,cfg)=>({generateContent: async parts=>{
        window.parts=parts;
        window.calls=(window.calls||0)+1;
        return {response:{text:()=>window.malformed?'{}':cfg.generationConfig.responseSchema?JSON.stringify({
          recognizedQuestion:'題目',suggestedAnswer:'B',detectedSubject:'英文',verificationCheck:'核對',
          answerExplanation:'<b>解題</b>',solvingSteps:['對照選項','代回'],coreExamPoints:['閱讀'],conceptTag:'詞性'
        }):'解題'}}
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
    for width in (1440, 320):
        p.set_viewport_size(dict(width=width, height=800))
        for dark in (True, False):
            js("dark=>{state.followSystem=false;state.dark=dark;appearance()}", dark)
            for i, term in [(2, '題庫外的題目'), (13, '手機錄音'), (4, '累計')]:
                js("i=>go(i)", i)
                assert term in p.inner_text('#studyList')
                assert js("document.documentElement.scrollWidth<=innerWidth")
                assert js("""[...document.querySelectorAll('#studyList button')].every(
                  b=>!b.offsetWidth || (b.offsetHeight>=44 && b.offsetWidth>=44)
                )"""), (width, dark, i)
    js("go(2)")
    p.fill("#studyFilter", "找不到這題")
    p.click("#studyList p[role=status] button")
    assert js("document.activeElement.id==='studyFilter' && !$('#studyFilter').value")
    js("""() => {shared.store.analysis=async(row,result)=>{
       if(!window.retried){window.retried=true;throw Error('disconnect')}
       Object.assign(row,result);renderStudy(shared,'mistakes')
    }}""")
    p.click('[data-advisor=mistake]')
    p.click('dialog .analysis button')
    until("window.retried")
    assert '重試儲存' in p.inner_text('dialog')
    assert js("!JSON.stringify(parts).includes('私人筆記') && parts[0].text.includes('題庫外的題目')")
    p.click('dialog .analysis button')
    until("shared.mistakes[0].conceptTag==='詞性'")
    assert js("window.calls===1")
    p.click('dialog [data-action=close]')
    p.click('details.analysis summary')
    assert '【解題關鍵】' in p.inner_text('details.analysis')
    assert not p.locator('details.analysis b').count()
    js("window.malformed=true")
    p.click('[data-advisor=mistake]')
    p.click('dialog .analysis button')
    until("document.querySelector('dialog .analysis button').textContent==='重試分析'")
    assert '詞性' in p.inner_text('details.analysis')
    js('window.malformed=false')
    p.click('dialog [data-action=close]')
    assert js("""async()=>{
        const data=await encryptVoice(new Blob(['test voice']));
        await recordingStore('test',data);
        const copy=await recordingStore('test');
        await recordingStore('test',null);
        const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:copy.iv},copy.key,copy.bytes);
        return !copy.key.extractable && new TextDecoder().decode(plain)==='test voice';
    }""")
    # Play a short silent WAV through the actual Web Audio path with production CSP.
    sound = io.BytesIO()
    with wave.open(sound, 'wb') as wav:
        wav.setparams((1, 2, 8000, 0, 'NONE', ''))
        wav.writeframes(bytes(3200))
    js("""async encoded=>{
        const raw=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
        await recordingStore('sample',await encryptVoice(new Blob([raw],{type:'audio/wav'})));
        await playVoice(shared,{title:'播放測試',ref:{path:'sample'}});
        await recordingStore('sample',null);
    }""",base64.b64encode(sound.getvalue()).decode())
    p.click('#listen')
    until("document.querySelector('#playStatus').textContent.includes('長度')")
    p.click('dialog [data-action=close]')
    js("go(4)")
    assert p.locator('.heatmap span').count()==84
    js("shared.sessions=null;renderStudy(shared)")
    assert "正在載入" in p.inner_text("#studyList") and not p.locator(".ring").count()
    js("""shared.sessions=[0,1,2].map(n=>({totalQuestions:n,correctCount:1,
          dateKey:studyDay(),subject:'英文',examTitle:'模擬考'}));renderStudy(shared)""")
    assert p.locator(".studyTrend span").count()==2
    assert "NaN" not in p.inner_text("#studyList")
    p.click(".trendScale + details summary")
    assert "1/2 題 · 50%" in p.inner_text(".trendScale + details")
    assert js("document.documentElement.scrollWidth<=innerWidth")
    p.click('[data-ui="stats:2"]')
    until("document.querySelector('#studyList').innerText.includes('小明')")
    js("go(8)")
    p.click('[data-ui="community:1"]')
    p.fill('#studyContent','正在編輯')
    p.click('[data-ui="community:0"]')
    assert not p.input_value("#studyContent")
    p.click('[data-ui="community:1"]')
    js("feed.communityPosts()")
    p.context.set_offline(True)
    until("!navigator.onLine && document.querySelector('[data-study=publish]').disabled")
    assert "離線" in p.inner_text("#studyStatus")
    p.context.set_offline(False)
    until("navigator.onLine && !document.querySelector('[data-study=publish]').disabled")
    p.fill("#studySearch","沒這個主題")
    assert "找不到" in p.inner_text("#studyList")
    p.select_option("#forumFilter", value="own")
    p.click("#studyList p[role=status] button")
    assert js("document.activeElement.id==='studySearch' && !$('#forumFilter').value")
    assert not p.input_value("#studySearch") and p.input_value("#studyContent")=="正在編輯"
    js("shared.error=true;renderStudy(shared)")
    p.click('[data-study="retry"]')
    until("shared?.profile && shared?.communityPosts?.length")
    assert p.input_value('#studyContent')=='正在編輯'
    p.click('[data-study="thread"]')
    assert p.inner_text('#dialog-title')=='<img src=x>' and not p.locator('dialog img').count()
    assert '<b>回答</b>' in p.inner_text('#studyMessages')
    p.fill('#studyReply','第一段回覆')
    p.context.set_offline(True)
    until("document.querySelector('[data-study=reply]').disabled")
    assert "離線" in p.inner_text("#replyStatus")
    p.context.set_offline(False)
    until("!document.querySelector('[data-study=reply]').disabled")
    js("() => { shared.store.reply=()=>new Promise(done=>{window.sent=done}) }")
    p.click('[data-study=reply]')
    p.fill('#studyReply','另一段草稿')
    js("sent()")
    until("!shared.replying")
    assert p.input_value('#studyReply')=='另一段草稿'
    p.click('dialog [data-action=close]')
    js("go(0)")
    until("!feed.replies&&!feed.communityPosts&&!feed.leaderboard")
    # Retry a failed submission on reload, only for its original account.
    js("""() => {
        shared.store.grades=async()=>{throw Error('offline')};
        shareGrades([{ok:true,id:all[0].id,answer:'C'}]);
    }""")
    until("shared.failed && shared.queue.length===1")
    js("go(9)")
    until("document.querySelector('#studyStatus').innerText.includes('1 題待同步')")
    original=js('shared.queue[0].id')
    p.reload()
    until("shared?.failed && shared.queue.length===1")
    assert js("shared.queue[0].id")==original
    js("shared.store.grades=async id=>{window.replayed=id};flushGrades(shared)")
    until("!shared.busy && !shared.queue.length")
    assert js('window.replayed')==original
    js("go(11)")
    p.set_input_files("#album",docs/"pwa/icon-180.png")
    until("document.querySelector('#photo img').naturalWidth===180")
    p.click('#cropPhoto')
    p.eval_on_selector('#crop0', 'e=>{e.value=25;e.dispatchEvent(new Event("input"))}')
    p.click('#applyCrop')
    until("document.querySelector('#photo img').naturalWidth===135")
    p.fill("#photoTerm","解釋這一題")
    p.click('[data-tutor]')
    until("window.parts?.length===2 && !!document.querySelector('#photoSave button')")
    assert js("parts[1].inlineData.mimeType==='image/png' && !JSON.stringify(parts).includes('private')")
    assert '<b>解題</b>' in p.inner_text('.tutor [role=status]') and not p.locator('.tutor b').count()
    js("()=>{shared.store.savePhoto=async solution=>{window.photoResult=solution}}")
    p.click('#photoSave button')
    until("window.photoResult?.suggestedAnswer==='B'")
    js("go(0)")
    p.locator('[data-advisor=paper]').first.click()
    p.click('dialog .analysis button')
    until("document.querySelector('dialog .analysisText').textContent==='解題'")
    p.click('dialog [data-action=close]')
    js("start([all[0]],'練習');choose(0);grade()")
    p.click('[data-advisor=graded]')
    p.click('dialog .analysis button')
    until("document.querySelector('dialog .analysisText').innerText.includes('【核心考點】')")
    assert js("parts[0].text.includes(all[0].o[0])")
    p.click('dialog [data-action=close]')
    js('finish()')
    p.click('.list details summary')
    assert p.is_visible('[data-advisor=result]')
    js("go(9)")
    p.click("#login")
    until("!shared && Object.keys(feed).length===0")
    assert not p.locator(start).count()
    js("changeUser({uid:'other',displayName:'第二個帳號'})")
    until("document.querySelector('#accountState').textContent.includes('第二個帳號')")
    js("go(8)")
    assert not p.input_value("#studyContent")
    js("go(9);changeUser(null)")
    until("document.querySelector('#accountState').textContent.includes('尚未登入')")
    assert not p.locator('#studySettings button').count()
    assert not errors,errors
    print(browser.browser_type.name, "sync, conflict guard, AI and logout OK")


if __name__=="__main__":
    run_browser_test(check,engine="webkit" if "--webkit" in sys.argv else "chromium")
