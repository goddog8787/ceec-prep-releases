"""Median timings in ms. Use identical Chromium and machine for both revisions."""
from statistics import median
from time import sleep
from practice import Handler, run_browser_test


class Network(Handler):
    def do_GET(self):
        if self.path.startswith("/images/"):
            sleep(.04)
        super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "max-age=600")
        super().end_headers()


def measure(browser, url):
    samples = []
    for _ in range(9):
        p = browser.new_page()
        p.add_init_script("""const observer = new MutationObserver(()=>{
          if (document.querySelector('.overview')) {
            performance.mark('home-ready')
            observer.disconnect()
          }
        }); observer.observe(document,{childList:true,subtree:true})""")
        p.goto(url)
        cold = p.evaluate("performance.getEntriesByName('home-ready')[0].startTime")
        p.wait_for_timeout(450)
        switch, search = p.evaluate("""() => {
          const bench = fn => {
            fn()
            const t = performance.now()
            for(let i=0;i<10;i++) fn()
            return (performance.now()-t)/10
          }
          const log = state.log
          state.log = Array(1000).fill({id:all[0].id,day:date()})
          const toggle = bench(()=>{go(1);go(0)})
          state.log = log
          go(1)
          return [toggle, bench(()=>{
            for(const term of ['財神廟','地震','北模','population','光合作用']){
              $('#search').value=term
              filter()
            }
          })]
        }""")
        p.evaluate("""async () => {
          start([byId['ceec_115_math_a-1'],byId['ceec_115_math_a-18']], 'test')
          await $('.figure img').decode()
          choose(0)
          grade()
        }""")
        p.wait_for_timeout(250)
        image = p.evaluate("""async () => {
          const t = performance.now()
          next()
          const imgs = [...document.querySelectorAll('.figure img')]
          if(imgs.length !== 2) throw Error('missing images')
          await Promise.all(imgs.map(img=>img.decode()))
          return performance.now()-t
        }""")
        samples.append((cold, switch, search, image))
        p.close()
    print("cold home / library-home roundtrip (1k records) / 5 repeated searches / next + decode")
    print([round(median(column), 2) for column in zip(*samples)])
    p = browser.new_page(viewport=dict(width=320,height=640),
                         service_workers="block",reduced_motion="reduce")
    p.goto(url)
    p.evaluate("""state.wrong=all.slice(0,1000).map(q=>q.id);
      state.log=state.wrong.map(id=>({day:date(),id,ok:false}))""")
    times = [p.evaluate("""()=>{
        const t=performance.now()
        go(2)
        void main.offsetHeight
        return performance.now()-t
    }""") for _ in range(5)]
    print("1k wrong answers / rendered elements", round(median(times),2),
          p.evaluate("main.querySelectorAll('*').length"))
    p.close()


if __name__ == "__main__":
    run_browser_test(measure, Network)
