"""Run with python -B tests/viewport.py [--webkit]. CSS pixels, not hardware tests."""
import sys
from playwright.sync_api import expect
from practice import run_browser_test

# Include both sides of the desktop navigation breakpoint.
phones = [(320,568),(360,740),(375,667),(390,844),(393,852),(412,915),
          (414,896),(428,926),(430,932)]
landscape = [(568,320),(667,375),(812,375),(844,390),(932,430)]
tablets = [(768,1024),(800,1280),(801,1024),(820,1180),(1024,768)]
desktops = [(1280,720),(1440,900),(1920,1080)]


def exercise(browser, url, sizes, touch):
    p = browser.new_page(viewport=dict(width=sizes[0][0],height=sizes[0][1]),
                         is_mobile=touch,has_touch=touch,device_scale_factor=2 if touch else 1)
    p.set_default_timeout(6000)
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.on("dialog", lambda d: d.accept())
    p.goto(url)
    js = p.evaluate
    js("""()=>{
      const longest=by=>all.reduce((x,y)=>by(x)>by(y)?x:y)
      window.longStem=longest(q=>q.s.length)
      window.longOption=longest(q=>Math.max(0,...q.o.map(o=>o.length)))
      window.manualQ=all.find(q=>q.t==='FILL')
      const attempt={id:manualQ.id,day:date(),ok:false,answer:'W'.repeat(150)}
      state.log=[attempt]
      state.wrong=[manualQ.id]
      state.notes[manualQ.id]='W'.repeat(240)
      state.lastResult={name:'A'.repeat(200),timeout:false,items:[attempt]}
      state.large=state.dark=true
      appearance()
    }""")
    cdp = None
    if touch and browser.browser_type.name=="chromium":
        cdp = p.context.new_cdp_session(p)
    for w,h in sizes:
        p.set_viewport_size({"width":w,"height":h})
        top,side,bottom = (0,0,0)
        if touch and w>=375:
            top,side,bottom = (0,47,21) if (w,h) in landscape else (47,0,34)
        if cdp:
            cdp.send("Emulation.setSafeAreaInsetsOverride", {"insets":{
                "top":top,"left":side,"right":side,"bottom":bottom}})
        else:
            js("""a=>['top','side','bottom'].forEach((k,i)=>
                document.documentElement.style.setProperty('--safe-'+k,a[i]+'px'))""",
               [top,side,bottom])
        p.wait_for_timeout(100)
        failures = js("""([top,side,bottom,touch])=>{
          const failures=[]
          const rect=s=>$(s).getBoundingClientRect()
          function check(view){
            const width=document.documentElement.scrollWidth
            if(width>innerWidth+1) failures.push([view,'page',width,innerWidth])
            for(const el of document.querySelectorAll('main .card,.option,.paper,.stem,details[open],dialog[open]')){
              if(el.clientWidth && el.scrollWidth>el.clientWidth+1)
                failures.push([view,el.className,el.scrollWidth,el.clientWidth])
            }
            if(modal.open){
              const r=rect('dialog')
              if(r.left<side-1 || r.right>innerWidth-side+1 || r.top<top-1 || r.bottom>innerHeight-bottom+1)
                failures.push([view,'dialog bounds',r.toJSON()])
            }
          }
          go(0)
          if(rect('#home').left<side-1 || rect('#config').right>innerWidth-side+1 || rect('#home').top<top-1)
            failures.push(['header',rect('#home').toJSON()])
          if(getComputedStyle($('nav')).position==='fixed'){
            const last=rect('nav button:last-child')
            if(last.bottom>innerHeight-bottom+1 || last.right>innerWidth-side+1)
              failures.push(['nav',last.toJSON()])
          }
          if(touch) for(const b of document.querySelectorAll('button')){
            if(b.offsetHeight && (b.offsetHeight<44 || b.offsetWidth<44))
              failures.push(['touch target',b.id||b.textContent.slice(0,8),b.offsetWidth,b.offsetHeight])
          }
          check('home')
          $('#config').click();check('settings');modal.close()
          for(let n=1;n<=4;n++){go(n);check('view '+n)}
          results();$('details').open=true;check('review')
          showShare(outputQuestions());check('share');modal.close()
          start([longStem,longOption,manualQ],'test',10,true)
          check('long stem');jump(1);check('long option')
          sheet();check('sheet');modal.close()
          jump(2);check('draft')
          const warning=$('#storage')
          warning.hidden=false
          warning.querySelector('span').textContent='無法儲存，請先下載本頁進度。'
          if(getComputedStyle($('header')).position==='sticky')
            failures.push(['sticky warning'])
          window.scrollTo({top:document.body.scrollHeight,behavior:'instant'})
          for(const button of document.querySelectorAll('.actions button')){
            const r=button.getBoundingClientRect()
            if(r.bottom>innerHeight-bottom+1 || r.top<top-1 ||
               !button.contains(document.elementFromPoint(r.left+r.width/2,r.bottom-6)))
              failures.push(['covered action',button.dataset.action,r.toJSON()])
          }
          warning.hidden=true
          if(innerHeight<=500 && getComputedStyle($('header')).position==='sticky')
            failures.push(['sticky in landscape'])
          run=null
          go(0)
          return failures.slice(0,6)
        }""",[top,side,bottom,touch])
        assert not failures,(w,h,failures)
    print(browser.browser_type.name, "viewports OK",len(sizes), "longest stem/option",
          js("[longStem.s.length,Math.max(...longOption.o.map(o=>o.length))]"))
    assert not errors,errors
    p.close()


def keyboard(browser,url):
    p=browser.new_page(viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
    p.set_default_timeout(6000)
    p.goto(url)
    js=p.evaluate
    js("""()=>{
      state.large=true;appearance()
      start([all.find(q=>q.t==='FILL'),byId['ceec_115_math_a-1']],'觸控',10,true)
      const style=document.documentElement.style
      style.setProperty('--safe-top','47px')
      style.setProperty('--safe-bottom','34px')
    }""")
    def overlay(height,offset=0):
        # Model keyboards that cover content without resizing the layout viewport.
        js("""([height,offset])=>{
            Object.defineProperties(visualViewport,{
              height:{configurable:true,value:height},
              offsetTop:{configurable:true,value:offset}
            })
            visualViewport.dispatchEvent(new Event('resize'))
        }""",[height,offset])
        # Wait for the actual viewport layout and paint, even on a busy test host.
        js("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")

    def visible(selector):
        assert js("""s=>{
           const el=$(s),r=el.getBoundingClientRect(),v=visualViewport
           return el===document.activeElement && r.top>=v.offsetTop-1 &&
             r.bottom<=v.height+v.offsetTop+1 &&
             el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        }""",selector), (selector,js("s=>[$(s).getBoundingClientRect().toJSON(),visualViewport.height]",selector))

    draft = 'textarea[data-draft]'
    p.tap(draft)
    overlay(310,22)
    visible(draft)
    assert p.is_hidden("nav")
    p.fill(draft,"長答案"+"W"*300)
    js("document.activeElement.blur()")
    overlay(844)
    expect(p.locator("nav")).to_be_visible()
    p.tap('[data-action="sheet"]')
    p.tap('[data-action="jump:1"]')
    p.tap(".option:first-child")
    assert js("run.choice.length===1 && run.responses[0].draft.length===303")
    p.tap(".figure")
    js("document.querySelector('.original img').decode()")
    assert js("$('.original img').width===$('.original img').naturalWidth")
    p.tap('dialog [data-action="close"]')
    p.tap('[data-action="previous"]')
    assert p.input_value(draft).endswith("W"*300)
    p.tap("#config")
    p.tap("#goal")
    overlay(260,15)
    visible("#goal")
    js("modal.close()")
    overlay(844)
    js("""()=>{
        delete visualViewport.height; delete visualViewport.offsetTop
        document.documentElement.removeAttribute('style')
    }""")
    p.tap(draft)
    p.wait_for_timeout(100)
    p.set_viewport_size({"width":390,"height":290})
    p.wait_for_timeout(200)
    visible(draft)
    assert p.is_hidden("nav")
    p.set_viewport_size({"width":390,"height":844})
    expect(p.locator("nav")).to_be_visible()
    print(browser.browser_type.name,"touch, overlay and resized keyboards, modal, draft and original figure OK")
    p.close()


def check(browser,url):
    exercise(browser,url,phones+landscape+tablets,True)
    exercise(browser,url,desktops,False)
    keyboard(browser,url)


if __name__=="__main__":
    run_browser_test(check,engine="webkit" if "--webkit" in sys.argv else "chromium")
