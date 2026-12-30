"""Exercise transitional views that are easy to miss after initial page load."""
import os
from pathlib import Path
from threading import Event
from practice import Handler, run_browser_test


release = Event()


class SlowBank(Handler):
    def do_GET(self):
        if self.path.startswith("/bank.js"):
            release.wait(20)
        super().do_GET()


def check(browser, url):
    dest = os.getenv("STATE_DIR")
    for width, height in [(320, 720), (1440, 900)]:
        for theme in ("light", "dark"):
            page = browser.new_page(viewport=dict(width=width, height=height),
                                    color_scheme=theme, reduced_motion="reduce",
                                    service_workers="block", has_touch=width == 320)
            page.set_default_timeout(9000)
            js = page.evaluate
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))

            def inspect(name):
                assert js("""document.documentElement.scrollWidth<=innerWidth &&
                    [...document.querySelectorAll("button,select,summary,main a")].every(
                    b=>!b.offsetWidth || (b.offsetWidth>=44 && b.offsetHeight>=44)) &&
                    !document.getAnimations().some(a=>a.effect.getTiming().duration>1)
                """), (width, theme, name)
                if dest:
                    Path(dest).mkdir(exist_ok=True)
                    page.screenshot(path=f"{dest}/{width}-{theme}-{name}.png",
                                    full_page=not page.is_visible("dialog"))

            release.clear()
            try:
                page.goto(url, wait_until="commit")
                page.locator("#loading a").wait_for()
                assert page.is_hidden("#config")
                assert js("getComputedStyle(document.body).backgroundColor==='rgb(20, 20, 20)'") == (theme == "dark")
                inspect("loading")
            finally:
                release.set()
            page.locator(".overview").wait_for()
            js("state.followSystem=true;appearance()")
            for n, field, container in [(0, "#findPaper", "#papers"), (1, "#search", "#results")]:
                js("n=>go(n)", n)
                page.fill(field, "查無此試卷")
                assert page.is_visible(container + " .empty")
                inspect(f"no-results-{n}")
            for n in [2, 3, 4, 13]:
                js("n=>go(n)", n)
                assert page.is_visible("main .empty button") and not page.locator(".schedule").count()
                inspect(f"empty-{n}")
            js("go(8)")
            page.click("[data-ui=copy]")
            assert js("document.activeElement.id==='topic' && !!$('#draftError').textContent")
            inspect("draft")
            page.fill("#topic", "第一版")
            assert not page.inner_text("#draftError")
            js("""Object.defineProperty(navigator,'clipboard',{value:{
                writeText:()=>new Promise(done=>window.finishCopy=done)}})""")
            page.click("[data-ui=copy]")
            page.fill("#topic", "第二版")
            js("finishCopy()")
            assert not page.inner_text("#copyInfo")
            js("""go(0);Object.defineProperty(navigator,'share',{value:async()=>{throw Error()}});
                showShare([all[0]])""")
            y = page.locator("dialog").bounding_box()["y"]
            page.click("#shareLink")
            page.locator("#shareStatus", has_text="無法").wait_for()
            assert abs(page.locator("dialog").bounding_box()["y"]-y) <= 1
            assert js("$('#copyLink').offsetTop===$('#copySummary').offsetTop")
            inspect("share")
            js("modal.close();paper(0)")
            inspect("paper")
            js("modal.close();custom(true)")
            page.select_option("#pool", label="只練錯題")
            inspect("no-pool")
            js("modal.close();$('#config').click()")
            assert not page.get_by_text("下載最近自動備份", exact=False).count()
            inspect("settings")
            js("modal.close();window.recovery.show()")
            assert js("$('#recoveryBackup').offsetTop===$('#recoveryHome').offsetTop")
            inspect("error")
            assert not errors, errors
            page.close()
            print(width, theme, "13 transitional views OK")


if __name__ == "__main__":
    run_browser_test(check, SlowBank)
