"""6 calculator handoffs. No URL payload or field data outside this isolated profile."""
from playwright.sync_api import sync_playwright, expect
from access_helper import unlock
from browser_field import Local
import http.server, threading, os, math


def exercise(browser, url):
    for width, mode in [(390, 'dark'), (1440, 'light')]:
        ctx = browser.new_context(viewport=dict(width=width, height=844 if width == 390 else 900),
                                  is_mobile=width == 390, has_touch=width == 390)
        p = ctx.new_page()
        p.set_default_timeout(12000)
        errors, requests = [], []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        p.on('request', lambda r: requests.append(r.url))
        p.on('response', lambda r: errors.append((r.url, r.status)) if r.status >= 400 and 'favicon' not in r.url else None)
        p.on('dialog', lambda d: d.accept())
        p.add_init_script(f"localStorage.setItem('coating_theme_mode','{mode}')")
        p.goto(url, timeout=90000)
        unlock(p)
        p.wait_for_function("document.querySelector('#packInfo.ready')", timeout=95000)
        ctx.set_offline(True)
        f = p.frame_locator('#t3dCockpit')
        row = lambda key: f.locator('[data-ck-field=' + key + ']')
        value = lambda key: float(row(key).locator('strong').inner_text())
        for tool in ['pump', 'slot', 'slotwetpump', 'tension', 'glueuse', 'coat']:
            p.goto(url + 'index.html?view=calc&calc=' + tool)
            if tool == 'tension':
                p.locator('#calcField-sigma').fill('8.1234567')
            p.locator('#calcResult .result-row .v').first.evaluate("x=>x.textContent='123 WRONG'")
            p.locator('#calcToCockpit').click()
            expect(f.locator('[data-ck-apply]')).to_be_visible()
            assert 'ck_' not in p.url and 'ck_' not in p.locator('#t3dCockpit').get_attribute('src')
            assert f.locator('html').evaluate('x=>x.scrollWidth<=x.clientWidth+1')
            if tool == 'pump':
                assert math.isclose(value('solids'), 30)
                assert math.isclose(value('wet_rho'), 1.1)
                assert '111.111' in row('rpm').inner_text()
                assert '909.090' in row('flow').inner_text()
                row('solids').locator('input').uncheck()
                assert value('solids') == 40
                row('solids').locator('input').check()
            if tool == 'slot':
                assert value('visc') == 3 and value('wet_rho') == 1.6
            if tool == 'slotwetpump':
                assert value('width') == 1200
            if tool == 'tension':
                assert math.isclose(value('tens'), 203.0864175)
            if tool in ('glueuse', 'coat'):
                assert math.isclose(value('solids'), 40)
                assert math.isclose(value('dry'), 16)
                assert math.isclose(value('wet'), 50)
            f.locator('[data-ck-apply]').click()
            expect(f.locator('[data-ck-trial]')).to_be_visible()
            if tool == 'coat':
                f.locator('[data-ck-trial]').click()
                expect(p.locator('#expForm')).to_be_visible()
                assert p.evaluate("TrialStudio.example() && TrialStudio.field().calculation.tool==='cockpit'")
                assert math.isclose(float(p.locator('#expWet').input_value()), 50)
                assert math.isclose(float(p.locator('#expFlow').input_value()),
                    float(p.locator('#expSpeed').input_value()) * float(p.locator('#expWidth').input_value()) * 50 / 1000)
            else:
                f.locator('[data-ck-undo]').click()
                expect(f.locator('#ck_import_banner')).to_be_hidden()
        # An interrupted transfer cannot overwrite a changed calculator input, simulator or trial.
        p.goto(url + 'index.html?view=calc&calc=slotwetpump')
        p.locator('#calcField-coverage').fill('60')
        p.locator('#calcToCockpit').click()
        f.locator('[data-ck-apply]').click()
        expect(f.locator('[data-ck-trial]')).to_be_disabled()
        f.locator('[data-ck-undo]').click()
        p.evaluate("FieldLookup.openTool('pump')")
        p.locator('#calcToCockpit').click()
        expect(f.locator('[data-ck-apply]')).to_be_visible()
        p.evaluate("document.querySelector('#calcField-width').value='1234'")
        f.locator('[data-ck-apply]').click()
        expect(f.locator('#ck_import_banner')).to_contain_text('已变化')
        p.evaluate("document.querySelector('#calcField-width').value='1000'")
        f.locator('[data-ck-apply]').click()
        simulated = f.locator('[data-ctl=cap_num]')
        simulated.fill('166666')
        simulated.blur()
        expect(f.locator('[data-ck-trial]')).to_be_disabled()
        p.evaluate("FieldLookup.openTool('coat')")
        p.locator('#calcToCockpit').click()
        expect(f.locator('[data-ck-apply]')).to_be_disabled()
        row('solids').locator('input').check()
        f.locator('[data-ck-apply]').click()
        assert simulated.input_value() == '166666'
        f.locator('[data-ck-undo]').click()
        assert simulated.input_value() == '166666'
        assert all('ck_' not in r and '8.1234567' not in r and (r.startswith(url) or 'coating-passcode.apps.grok.bot' in r) for r in requests), requests[-10:]
        assert not errors, errors
        ctx.close()
        print(width, mode, 'six calculator imports, source precision, selective apply, undo and simulated trial passed')


if __name__ == '__main__':
    http.server.ThreadingHTTPServer.request_queue_size = 96
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chromium'), headless=True)
        try:
            exercise(browser, 'http://127.0.0.1:' + str(server.server_port) + '/')
        finally:
            browser.close()
            server.shutdown()
