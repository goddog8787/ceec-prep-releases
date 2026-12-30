"""Reserve the original aspect ratio through a delayed 503 and keyboard retry."""
import sys
from threading import Event
from practice import Handler, run_browser_test


class Slow(Handler):
    release = Event()
    fail = True

    def do_GET(self):
        if self.path.startswith("/images/"):
            self.release.wait(10)
            if self.fail:
                return self.send_error(503)
        super().do_GET()


def check(browser, url):
    for width in [320, 1440]:
        p = browser.new_page(viewport=dict(width=width, height=720),
                             service_workers="block", reduced_motion="reduce")
        p.set_default_timeout(6000)
        p.goto(url)
        Slow.release.clear()
        Slow.fail = True
        js = p.evaluate
        top = "$('.option').getBoundingClientRect().top + scrollY"
        try:
            js("start([byId['ceec_115_math_a-1']],'題圖')")
            p.locator('.figure.pending[aria-busy=true]').wait_for()
            initial = js(top)
        finally:
            Slow.release.set()
        p.locator(".figure.failed").wait_for()
        assert abs(js(top) - initial) < 1
        Slow.fail = False
        p.press(".figure.failed", "Enter")
        p.locator(".figure:not(.failed) img").wait_for()
        assert abs(js(top) - initial) < 1
        assert js("document.activeElement.matches('.figure') && !modal.open")
        p.close()
    print(browser.browser_type.name, "stable pending, failed and retried image layout OK")


if __name__ == "__main__":
    run_browser_test(check, Slow, engine="webkit" if "--webkit" in sys.argv else "chromium")
