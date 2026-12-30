"""Layout matrix. Set VISUAL_DIR for optional screenshots of each local route."""
import os
from pathlib import Path
from practice import run_browser_test

def check(browser, url):
    dest = os.getenv("VISUAL_DIR")
    issues=set()
    errors=[]
    for w,h in [(320,720),(1440,900)]:
        p=browser.new_page(viewport=dict(width=w,height=h),has_touch=w==320,
                           service_workers='block',reduced_motion='reduce')
        p.on('pageerror',lambda err:errors.append(str(err)))
        p.route("https://**",lambda r:r.abort())
        js=p.evaluate
        for dark in [0,1]:
            p.goto(url)
            js('run=null; state.run=null;state.log=[]')
            js("""()=>{const id=all[0].id, item={id,answer:'A',day:date(),ok:false};
           logGrade(item); state.stars=[id]; state.notes[id]='這題要再複習';
           state.lastResult={name:'學測練習',timeout:false,items:[item]};sharedQuestion=all[0]}""")
            p.emulate_media(color_scheme='dark' if dark else 'light')
            js("dark=>{state.followSystem=false;state.dark=!!dark;appearance()}",dark)
            for n in [0,1,2,3,4,6,7,8,9,10,11,12,13,5,14]:
                if n==14:
                    p.goto(url+'offline.html')
                elif n==5:
                    js("start([all[0]],'測試')")
                else:
                    js('n=>go(n,false)',n)
                if n!=14:
                    assert js("page")==n, (n,js("page"))
                    assert js("state.dark")==bool(dark)
                checks=js("""async()=>{
                  await document.fonts.ready;
                  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
                  const bad=[];
                  if(document.documentElement.scrollWidth>innerWidth)bad.push('overflow');
                  for(const b of document.querySelectorAll('button,summary,select,main a')){
                    if(b.offsetHeight&&(b.offsetWidth<44||b.offsetHeight<44))
                      bad.push([b.id||b.className||b.tagName,b.offsetWidth,b.offsetHeight].join('/'))
                  }
                  const actions=document.querySelectorAll('.sheetCard:first-child .pair button');
                  if(actions.length && new Set([...actions].map(b=>b.offsetTop)).size!==1)bad.push("paper actions split");
                  if(document.getAnimations().some(a=>a.effect.getTiming().duration>1))bad.push('motion');
                  return bad
                }""")
                for item in checks: issues.add((w,n,item))
                if dest:
                    Path(dest).mkdir(exist_ok=True)
                    p.screenshot(full_page=True, path=f"{dest}/{w}-{dark}-{n:02}.png")
        p.goto(url)
        p.emulate_media(reduced_motion="no-preference")
        assert js("""()=>{
            const positions=[0,1,2,4,8,9].map(n=>{
              go(n,false);return $('nav').getBoundingClientRect().left
            });
            go(0,false);paperList();
            return Math.max(...positions)-Math.min(...positions)<1 &&
              !$('.sheetCard').getAnimations().length
        }""")
        for width in [360, 390, 768, 800, 801, 820, 960, 1024, 1280]:
            p.set_viewport_size(dict(width=width, height=820))
            assert js("""()=>{
                const r=s=>$(s).getBoundingClientRect();
                return r('#tools').right<=r('#config').left &&
                  (innerWidth<=800 || r('nav').right<=r('#tools').left) &&
                  [...document.querySelectorAll('.sheetCard:first-child button')]
                    .every(b=>b.offsetHeight>=44 && b.offsetHeight<=52)
            }"""), width
        p.close()
    assert not errors,errors
    assert not issues,sorted(issues)
    print('All 60 desktop/mobile, light/dark route views passed')

if __name__=='__main__':
    run_browser_test(check)
