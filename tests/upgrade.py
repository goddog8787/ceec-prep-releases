"""Chromium update at the Pages path. Set UPDATE_BASE to a previous Git release
to first exercise that shipped client against the current waiting worker.
"""
from hashlib import sha256
import os
import re
import subprocess

from offline import Server, docs, prefix, updated, css
from practice import run_browser_test


class ReleaseServer(Server):
    assets = {}

    def do_GET(self):
        name = self.path.split("?")[0].removeprefix(prefix) or "index.html"
        if self.path.startswith(prefix) and name in self.assets:
            return self.serve(self.guess_type(name), self.assets[name])
        super().do_GET()


def check(browser, base):
    ctx = browser.new_context(viewport=dict(width=1440, height=900))
    p = ctx.new_page()
    url = base.rstrip("/") + prefix
    p.set_default_timeout(15000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    old = os.getenv("UPDATE_BASE")
    if old:
        for name in ("sw.js", "pwa.js", "index.html"):
            ReleaseServer.assets[name] = subprocess.check_output(
                ["git", "show", f"{old}:docs/{name}"])
    p.goto(url)
    js = p.evaluate
    js("navigator.serviceWorker.ready.then(()=>true)")
    p.reload()
    js("start([all.find(q=>q.auto)],'更新回歸');choose(0);go(0)")
    snapshot = js("localStorage.getItem('xuece-v1')")

    def install(assets):
        ReleaseServer.assets = assets
        js("navigator.serviceWorker.ready.then(r=>r.update()).then(()=>true)")
        p.locator("#applyUpdate").wait_for()

    def apply():
        with p.expect_navigation():
            p.click("#applyUpdate")
        p.reload()
        p.locator(".overview").wait_for()
        assert js("run.choice.length===1 && localStorage.getItem('xuece-v1')") == snapshot

    if old:
        legacy = ctx.new_page()
        legacy.goto(url)
        p.bring_to_front()
        install({})
        p.click("#applyUpdate")
        p.locator("#updateText", has_text="關閉其他分頁").wait_for()
        legacy.close()
        apply()
        assert js("document.querySelector('script[src^=pwa]').getAttribute('src')") in (docs / "index.html").read_text()
        assert js("navigator.serviceWorker.ready.then(r=>!r.waiting)")
        assert p.is_hidden("#updateNotice")
        print("Shipped client", old, "upgraded with saved answer")

    # A second real deployment with a changed stylesheet and matching manifest.
    worker = (docs / "sw.js").read_text()
    worker = re.sub(r'const release = ".*?"', 'const release = "next"', worker)
    worker = worker.replace(sha256(css).hexdigest(), sha256(updated).hexdigest())
    peer = ctx.new_page()
    peer.goto(url)
    peer.evaluate("go(5)")
    p.bring_to_front()
    install({"sw.js": worker.encode(), "style.css": updated})
    p.click("#applyUpdate")
    p.locator("#updateText", has_text="關閉其他分頁").wait_for()
    p.reload()
    p.locator("#updateText", has_text="關閉其他分頁").wait_for()
    assert peer.evaluate("page===5 && run.choice.length===1")
    peer.evaluate("go(0);guestDrafts[0]=['草稿','','']")
    p.click("#applyUpdate")
    p.locator("#updateText", has_text="關閉其他分頁").wait_for()
    assert peer.evaluate("guestDrafts[0][0]==='草稿'")
    peer.evaluate("guestDrafts.length=0;window.peerSentinel=true")
    apply()
    # Recheck the actual registration and bytes, not just the visibility of a div.
    p.wait_for_timeout(20000)
    for tab in (p, peer):
        assert tab.is_hidden("#updateNotice")
        assert tab.evaluate("""async()=>{
            const reg=await navigator.serviceWorker.ready;
            return !reg.waiting && !reg.installing && reg.active.state==='activated'
              && reg.active===navigator.serviceWorker.controller
        }""")
    assert peer.evaluate("window.peerSentinel && run.choice.length===1")
    assert js("getComputedStyle(document.body).getPropertyValue('--revision')==='updated'")
    assert js("localStorage.getItem('xuece-v1')") == snapshot
    assert not errors, errors
    print("Active quiz and draft protected. Idle peer stayed open. Reload + 20s: active next, no waiting worker or banner.")
    ctx.close()


if __name__ == "__main__":
    run_browser_test(check, ReleaseServer)
