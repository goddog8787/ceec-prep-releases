"""Review batches must not narrow the practice/print pool or lose keyboard focus."""
import sys
from practice import run_browser_test


def check(browser, url):
    for width in [320,1440]:
        p=browser.new_page(viewport=dict(width=width,height=750),
                           service_workers="block",reduced_motion="reduce")
        p.set_default_timeout(6000)
        p.goto(url)
        js=p.evaluate
        js("""()=>{
          state.wrong=all.slice(0,1000).map(q=>q.id);
          state.log=state.wrong.map(id=>({day:date(),id,ok:false}));
          state.stars=state.wrong.slice(0,65);
          for (const id of state.stars) state.notes[id]='搜尋測試';
          go(2);
        }""")
        assert js("outputQuestions().length===1000 && document.querySelectorAll('.recap').length===20")
        assert js("document.querySelectorAll('main *').length<900")
        p.locator(".recap summary").first.click()
        more=p.get_by_role("button",name="顯示更多題目")
        more.press("Enter")
        assert p.is_visible(".recap details[open]")
        assert js("document.activeElement===document.querySelectorAll('.recap')[20].querySelector('button')")
        assert js("outputQuestions().length===1000 && document.body.scrollWidth<=innerWidth")
        p.fill("#reviewSearch","搜尋測試")
        assert js("outputQuestions().length===65")
        p.click('[data-action="review"]')
        assert js("run.ids.length===65")
        js("go(3)")
        p.fill("#reviewSearch","搜尋測試")
        more.press("Enter")
        p.keyboard.press("Enter")
        assert p.input_value("#reviewSearch")=="搜尋測試"
        assert js("""state.stars.length===64 && !state.stars.includes(all[20].id)
          && document.activeElement.dataset.ui==='star:21'""")
        p.close()
    print(browser.browser_type.name,"review batches, keyboard, search and full output pool OK")


if __name__ == "__main__":
    run_browser_test(check, engine="webkit" if "--webkit" in sys.argv else "chromium")
