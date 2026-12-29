"""Regression tests for personal records, missing formula script and guest mode."""
import sys
from practice import run_browser_test


def check(browser, url):
    for width in (320, 1440):
        p = browser.new_page(viewport=dict(width=width, height=800),
                             reduced_motion="reduce", service_workers="block",
                             has_touch=width == 320)
        js = p.evaluate
        p.set_default_timeout(7000)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.route("https://**", lambda r: r.abort())
        p.route("**/formulas.js*", lambda r: r.abort(), times=1)
        p.goto(url)

        def layout():
            assert js("""document.documentElement.scrollWidth<=innerWidth &&
                [...main.querySelectorAll('button,select,input,summary')].every(b=>
                 !b.offsetWidth || (b.offsetHeight>=44 && b.offsetWidth>=44))""")

        js("""state.followSystem=false;state.dark=innerWidth===320;appearance();
            state.log=[{id:all[0].id,day:'2020-01-01',ok:true}];go(4)""")
        assert "近七天沒有作答" in p.inner_text(".week")
        js("""logGrade({id:all[0].id,ok:false,day:date()});
              logGrade({id:all[0].id,ok:true,day:date()});
              logGrade({id:all[1].id,ok:false,day:date()});
              state.schedule[all[0].id].due-=3;go(4)""")
        p.click(".week summary")
        assert p.locator(".week tbody tr").count() == 7
        assert p.locator(".week tbody tr").last.locator("td").all_text_contents() == ["3","1","33%"]
        assert p.locator(".week tbody tr").first.locator("td").last.inner_text() == "—"
        layout()
        js("go(2)")
        assert "錯題 2" in p.inner_text(".segments")
        assert "含逾期 1 題" in p.inner_text(".schedule")
        assert "定期複習" in p.locator(".recap").first.inner_text()
        p.click('[data-review="when:wrong"]')
        assert p.locator(".recap").count() == 1
        for _ in range(2):
            p.fill("#reviewSearch", "查無這筆紀錄")
            p.click('[data-action="clearReview"]')
            assert p.locator(".recap").count() == 2
        layout()

        js("go(10)")
        assert "未載入" in p.inner_text("#sum")
        p.fill("#formulaFind", "三次函數")
        p.click('[data-ui="retryFormulas"]')
        p.wait_for_selector('[data-ui="fav:0"]')
        assert p.input_value("#formulaFind") == "三次函數"
        p.click('[data-ui="fav:0"]')
        p.click('[data-ui="formula:6"]')
        js("go(4);go(10)")
        assert js("""()=>{
            const b=$('[data-ui="formula:6"]');
            return b.getBoundingClientRect().right<=b.parentElement.getBoundingClientRect().right+1
        }""")
        js("""const field=$('#formulaFind');field.value='查無此式';
              field.dispatchEvent(new InputEvent('input',{isComposing:true}))""")
        assert p.locator(".fav").count() == 1
        p.dispatch_event("#formulaFind", "compositionend")
        assert not p.locator(".fav").count()
        p.click('[data-ui="resetFormula"]')
        assert p.locator(".fav").count() == 53
        layout()

        js("go(8)")
        p.fill("#topic", "保留草稿")
        p.context.set_offline(True)
        p.wait_for_selector("#guestAccess [role=status]")
        assert "離線" in p.inner_text("#guestAccess")
        assert not p.locator("#guestAccess button").count()
        p.context.set_offline(False)
        p.wait_for_selector("#guestAccess button")
        assert p.input_value("#topic") == "保留草稿"
        js("()=>{ openAccount=async()=>{throw new Error('simulated SDK outage')} }")
        p.click("#guestAccess button")
        p.locator("#login", has_text="重試").wait_for()
        p.context.set_offline(True)
        p.locator("#accountState", has_text="離線").wait_for()
        assert p.is_disabled("#login")
        p.click("#minimal")
        assert js("!document.getAnimations().some(a=>a.effect.getTiming().duration>1)")
        layout()
        assert not errors, errors
        p.close()
        print(width, "weekly details, review counts, formula retry, guest and settings OK")


if __name__ == "__main__":
    run_browser_test(check, engine="webkit" if "--webkit" in sys.argv else "chromium")
