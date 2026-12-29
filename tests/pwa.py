"""Run python -B tests/pwa.py and optionally repeat with --webkit."""
import json
import sys
from shutil import which
from urllib.parse import urljoin
from offline import Server, prefix
from practice import run_browser_test


class LaunchServer(Server):
    disconnected = False

    def do_GET(self):
        if self.disconnected:
            self.close_connection = True
            return
        super().do_GET()


def check(browser, base):
    url = base.rstrip("/") + prefix
    engine = browser.browser_type.name
    if engine == "chromium":
        # A normal temporary profile is needed for the browser installability check.
        context = browser.browser_type.launch_persistent_context("", executable_path=which("chromium"))
        try:
            tab = context.pages[0]
            tab.goto(url)
            session = context.new_cdp_session(tab)
            result = session.send("Page.getInstallabilityErrors")
            assert not result["installabilityErrors"], result
            print("Chromium installability OK")
        finally:
            context.close()
    for device in ["iPhone", "Android", "iPad", "standalone"]:
        ctx = browser.new_context(viewport={"width":320,"height":568}, is_mobile=True,
                                has_touch=True, user_agent="Mozilla/5.0 ("+device+")")
        page = ctx.new_page()
        page.set_default_timeout(7000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        if device == "iPad":
            page.add_init_script("""Object.defineProperties(navigator,{
              platform:{value:'MacIntel'},maxTouchPoints:{value:5}})""")
        if device == "standalone":
            page.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})")
        page.goto(url)
        js = page.evaluate
        page.locator(".overview").wait_for()
        if device == "iPhone":
            for _ in range(150):
                if js("!!navigator.serviceWorker?.controller"):
                    break
                page.wait_for_timeout(50)
            assert js("!!navigator.serviceWorker?.controller"), engine
            assert js("async()=>!!(await caches.match('offline.html'))")
            if engine == "chromium":
                session = page.context.new_cdp_session(page)
                info = session.send("Page.getAppManifest")
                assert not info["errors"], info["errors"]
                assert info["url"] == url+"manifest.webmanifest"
                manifest = json.loads(info["data"])
            else:
                manifest = js("fetch(document.querySelector('link[rel=manifest]').href).then(r=>r.json())")
            assert manifest["display"] == "standalone"
            assert all(urljoin(url, manifest[key]) == url for key in ("id", "scope", "start_url"))
            assert {(i["sizes"], i["purpose"]) for i in manifest["icons"]} >= {
                ("192x192","any"), ("512x512","any"), ("512x512","maskable")}
            assert js("""async icons=>{
              const apple=document.querySelector('link[rel=apple-touch-icon]')
              for (const icon of [...icons,{src:apple.href,sizes:'180x180'}]) {
                const img=new Image()
                img.src=icon.src
                await img.decode()
                if(img.naturalWidth+'x'+img.naturalHeight!==icon.sizes) return false
              }
              return true
            }""", manifest["icons"])
        if device == "standalone":
            assert page.is_hidden("#installGuide")
            page.click("#config")
            assert page.is_hidden("dialog [data-install]")
        else:
            page.click("#installGuide")
            assert js("document.querySelector('dialog').scrollWidth<=innerWidth")
            guide = page.inner_text("dialog")
            if device == "Android":
                assert "Chrome" in guide
                # Only the OS prompt is simulated. Trigger the actual click handler.
                for outcome, label in [("dismissed","已取消"), ("accepted","已送出")]:
                    assert js("""outcome=>{
                      const event=new Event('beforeinstallprompt',{cancelable:true})
                      window.calls=0
                      event.prompt=async()=>{window.calls++}
                      event.userChoice=Promise.resolve({outcome})
                      return !dispatchEvent(event)
                    }""", outcome)
                    page.press("#nativeInstall", "Enter")
                    assert js("document.activeElement.id==='installResult'")
                    assert js("window.calls") == 1 and page.is_hidden("#nativeInstall")
                    assert label in page.inner_text("#installResult")
                js("dispatchEvent(new Event('appinstalled'))")
                assert page.is_hidden("#installGuide")
                assert "已安裝" in page.inner_text("#installResult")
            else:
                assert "Safari" in guide and "加入主畫面" in guide
        if device == "iPhone":
            # A fresh window must boot from the manifest start URL with no network.
            js("start([all.find(q=>q.auto)],'離線復原');choose(0)")
            saved = js("localStorage.getItem('xuece-v1')")
            page.close()
            # WebKit's Playwright offline mode aborts navigation before a worker
            # can respond. Drop all HTTP requests at the origin in both engines.
            LaunchServer.disconnected = True
            if engine == "chromium":
                ctx.set_offline(True)
            cold = ctx.new_page()
            cold.set_default_timeout(10000)
            cold.goto(urljoin(url, manifest["start_url"]) + "?offline-launch")
            assert cold.evaluate("!!navigator.serviceWorker.controller")
            cold.locator(".overview").wait_for()
            cold.click('[data-action="go:5"]')
            assert cold.evaluate("run.choice.length===1")
            assert cold.evaluate("localStorage.getItem('xuece-v1')") == saved
            cold.close()
            LaunchServer.disconnected = False
            print(engine, "offline launch from manifest start URL and resume OK")
        assert not errors, errors
        ctx.close()
    print(engine, "manifest, icon sizes, iPhone/iPad, Android prompt, standalone and 320px OK")


if __name__ == "__main__":
    run_browser_test(check, LaunchServer, "webkit" if "--webkit" in sys.argv else "chromium")
