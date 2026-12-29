"""App navigation and Firebase adapter tests, no real accounts or network."""
import sys
from pathlib import Path
from practice import run_browser_test

docs = Path(__file__).resolve().parents[1] / "docs"


def check(browser, url):
    p = browser.new_page(viewport=dict(width=360, height=780), is_mobile=True,
                         has_touch=True, service_workers="block")
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_default_timeout(8000)
    source = (docs / "account.js").read_text()
    offline = "const firebaseConfig = null;\nlet accountClient;" + source.split("let accountClient;", 1)[1]
    p.route("**/account.js*", lambda r: r.fulfill(body=offline, content_type="text/javascript"))
    p.goto(url)
    js = p.evaluate

    def tap(action):
        p.tap(f'[data-ui="{action}"]')

    def go(i):
        p.tap(f'[data-action="go:{i}"]')

    assert "70" in p.inner_text("#paperCount")
    tap("more:10")
    assert p.locator(".sheetCard").count() == 20
    tap("year:2")
    tap("subject:3")
    tap("source:1")
    assert p.locator(".sheetCard").count() == 1
    assert "115" in p.inner_text("#papers")
    p.fill("#findPaper", "不存在的試卷")
    tap("reset")
    go(10)
    assert p.locator(".fav").count() == 53
    p.fill("#formulaFind", "化學 ＰＨ")
    assert "pH 值" in p.inner_text("#formulaList")
    tap("formula:1")
    assert not p.locator(".fav").count()
    tap("resetFormula")
    assert p.locator(".fav").count() == 53 and js("document.activeElement.id==='formulaFind'")
    p.fill("#formulaFind", "多項式 x³")
    assert p.is_visible('[data-ui="fav:0"]')
    p.fill("#formulaFind", "三次函數")
    tap("fav:0")
    p.reload()
    go(10)
    tap("formula:6")
    assert p.locator(".fav").count() == 1
    p.tap("#home")
    go(11)
    p.set_input_files("#album", docs / "pwa/icon-180.png")
    p.locator("#photo img").evaluate("img => img.decode()")
    assert js("document.querySelector('#photo img').naturalWidth===180")
    p.fill("#photoTerm", "財神廟")
    tap("compare")
    assert p.locator("#photoHits button").count() > 0
    p.tap("#home")
    assert js("picture===null && page===0")
    go(9)
    assert p.is_disabled("#login") and "本機" in p.inner_text("#accountState")
    tap("theme:2")
    tap("font:0")
    p.locator("#goalRange").press("ArrowRight")
    p.reload()
    assert js("state.dark && state.compact && state.goal===6")
    go(4)
    assert "0/6" in p.inner_text(".today")
    assert "還沒有作答紀錄" in p.inner_text("main")
    tap("stats:1")
    tap("stats:2")
    go(8)
    tap("community:1")
    p.fill("#post", "讀書計畫")
    tap("community:0")
    assert not p.input_value("#post")
    p.fill("#topic", "群組草稿")
    tap("community:1")
    assert p.input_value("#post") == "讀書計畫" and not p.input_value("#topic")
    js("""() => {
      const id=all[0].id
      logGrade({id,ok:false,day:date()})
      save()
    }""")
    go(2)
    js("state.schedule[all[0].id].due-=2;go(2)")
    assert "逾期 2 天" in p.inner_text(".recap")
    p.fill("#reviewSearch", "沒有這個關鍵字")
    p.tap('[data-action="clearReview"]')
    assert p.is_visible(".recap") and not p.input_value("#reviewSearch")
    tap("due")
    assert js("run.ids.length===1 && current()===all[0]")
    js("logGrade({id:all[0].id,ok:true,day:date()});save()")
    p.reload()
    assert js("due(all[0].id)===1 && reviewPool().length===1")
    js("go(2)")
    assert "下次複習在 1 天後" in p.inner_text(".schedule")
    # Exercise the real Web App configuration against mocked SDK modules.
    p.unroute("**/account.js*")
    def module(r):
        app = "export const getApps=()=>[],initializeApp=()=>({})"
        auth = """
        export const getAuth=()=>({authStateReady:async()=>{},currentUser:null}),
          browserSessionPersistence={}, setPersistence=async()=>{},
          signOut=async a=>{a.currentUser=null},
          GoogleAuthProvider=class {},
          signInWithPopup=async a=>{
            if(!window.tried){window.tried=true;throw {code:'auth/popup-closed-by-user'}}
            a.currentUser={displayName:'<test>',email:'test@example.invalid'}
          }
        """
        r.fulfill(body=auth if "firebase-auth" in r.request.url else app,
                  headers={"Access-Control-Allow-Origin": "*"}, content_type="text/javascript")

    p.route("https://www.gstatic.com/firebasejs/**", module)
    p.reload()
    go(9)
    p.tap("#login")
    assert "取消" in p.inner_text("#accountState")
    p.tap("#login")
    assert "<test>" in p.inner_text("#accountState")
    p.tap("#login")
    assert "尚未登入" in p.inner_text("#accountState")
    assert js("state.log.length===2 && state.favorites.length===1")
    assert not errors, errors
    print(browser.browser_type.name, "App pages, schedules, settings and mock Google auth OK")


if __name__ == "__main__":
    run_browser_test(check, engine="webkit" if "--webkit" in sys.argv else "chromium")
