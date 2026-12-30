"""Run python tests/practice.py with Python Playwright and Chromium installed."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.set_default_timeout(6000)
    page.goto(url)
    js = page.evaluate
    click = page.click
    assert js("papers.length===70 && all.length===3031")
    count = js("""async () => {
        const files = [...new Set(all.flatMap(q=>q.i))]
        for(let i=0;i<files.length;i+=6){
            await Promise.all(files.slice(i,i+6).map(async file=>{
                const img = new Image()
                img.src = 'images/'+file
                await img.decode()
                const [w,h] = figureSizes[file]
                if (w !== img.naturalWidth || h !== img.naturalHeight)
                    throw new Error(file)
            }))
        }
        return files.length
    }""")
    print("Decoded", count, "unique images")
    assert count == 904
    js("state.dark=state.large=true;appearance();save()")
    click('[data-action="go:1"]')
    for key, label in [('sub','數學A'),('year','115'),('source','正式試題'),('kind','單選題')]:
        page.select_option('#'+key, label=label)
    page.fill('#search','財神廟')
    assert js("filtered.length===1 && filtered[0].id==='ceec_115_math_a-1'")
    click('#hits .paper')
    click('#home')
    click('[data-action="go:1"]')
    assert js("[subject,year,source,kind,search]")==['數學A','115','正式試題','單選題','財神廟']
    js("start([byId['ceec_115_math_a-18']], '雙圖')")
    js("Promise.all(Array.from(document.images, i=>i.decode()))")
    assert page.locator('.figure').count()==2
    for width,height in [(320,568),(360,740),(390,844),(667,375),(800,900),(801,900),(1366,768)]:
        page.set_viewport_size(dict(width=width,height=height))
        for n in range(6):
            js("n=>go(n)",n)
            assert js("document.documentElement.scrollWidth<=innerWidth"),(width,n)
        js("Promise.all(Array.from(document.images, i=>i.decode()))")
        assert js("""[...document.images].every(i=>i.width<=i.naturalWidth &&
          Math.abs(i.getBoundingClientRect().width*i.naturalHeight/i.naturalWidth
          -i.getBoundingClientRect().height)<1)""")
        click('.figure')
        assert js("""()=>{
          const i=document.querySelector('.original img')
          return i.width===i.naturalWidth && i.height===i.naturalHeight &&
            i.parentNode.clientWidth<=innerWidth &&
            document.querySelector('dialog button').getBoundingClientRect().bottom<=innerHeight
        }""")
        page.keyboard.press('Escape')
        page.locator('.actions .primary').scroll_into_view_if_needed()
        assert js("""()=>{
          const r=document.querySelector('.actions .primary').getBoundingClientRect()
          return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).matches('.primary')
        }"""),width
    print("Layout and original image size OK")
    page.set_viewport_size(dict(width=320,height=568))
    page.locator('.option').first.click()
    page.keyboard.press("Enter")
    assert js("run.answers.length===1")
    page.keyboard.press("Enter")
    click('summary')
    click('details .figure')
    click('dialog button')
    assert js('state.log.length===1')
    js("start([all.find(q=>q.t==='MIXED'&&q.a==='A, D')],'混合')")
    page.locator('.option').first.click()
    page.locator('.option').nth(3).click()
    page.fill('.quiz textarea','說明')
    page.reload()
    click('[data-action="go:5"]')
    click('.actions .primary')
    click('.actions .primary')
    assert js("state.log.at(-1).answer")=='AD\n說明'
    click('.actions .primary')
    assert 'AD\n說明' in page.locator('details .feedback').text_content()
    # Fail exactly one request and exercise real network recovery.
    page.route('**/images/*', lambda route: route.abort(), times=1)
    js("start([byId['ceec_115_math_a-1']], '重試', 1)")
    click('.figure.failed')
    js("document.querySelector('.figure img').decode()")
    click('.figure')
    js("run.end=Date.now()-1;tick()")
    assert js("!modal.open && !run && page===6 && state.log.length===2")
    assert not errors,errors
    print("Filters, grading, manual resume, image retry and timeout OK")


def run_browser_test(test, handler=Handler, engine="chromium"):
    docs = Path(__file__).resolve().parents[1] / 'docs'
    with ThreadingHTTPServer(('127.0.0.1',0),partial(handler,directory=str(docs))) as http:
        Thread(target=http.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            kind = getattr(pw, engine)
            browser = kind.launch(executable_path=which('chromium') if engine == "chromium" else kind.executable_path)
            test(browser,f'http://127.0.0.1:{http.server_port}/')
            browser.close()
        http.shutdown()


if __name__ == '__main__':
    run_browser_test(lambda browser, url: check(browser.new_page(service_workers="block"), url))
