"""Online passcode gate: locked first paint, mock login, iframe sync. Synthetic data only."""
from pathlib import Path
import os, threading, http.server
from playwright.sync_api import sync_playwright, expect
from browser_workspace import Local as Static, attach
from access_helper import unlock, install_auth_mock

class Local(Static):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            pass

def exercise(browser, base):
    for width, height in [(1440, 900), (390, 844)]:
        for mode in ('light', 'dark'):
            c = browser.new_context(viewport=dict(width=width, height=height), has_touch=width == 390, is_mobile=width == 390)
            bag = {'page': [], 'console': [], 'http': []}
            c._coating_auth_state = install_auth_mock(c)
            c._coating_auth_mocked = True
            p = c.new_page()
            attach(p, bag)
            p.set_default_timeout(12000)
            p.add_init_script("localStorage.setItem('coating_theme_mode','" + mode + "')")
            p.goto(base + 'index.html?view=twin', timeout=60000)
            L = p.locator
            expect(L('#accessGate')).to_be_visible()
            expect(L('#accessTitle')).to_have_text('涂布工艺助手 · 口令登录')
            expect(L('#wsPageTitle')).not_to_be_visible()
            p.keyboard.press('Escape')
            expect(L('#accessGate')).to_be_visible()
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth && document.documentElement.dataset.theme") == mode
            state = getattr(c, '_coating_auth_state', None)
            if state is None:
                state = install_auth_mock(c)
                c._coating_auth_state = state
            state['mode'] = 'invalid'
            L('#accessPassword').fill('WRONG-CODE')
            L('#accessSubmit').click()
            expect(L('#accessHint')).to_contain_text('口令无效')
            state['mode'] = 'ok'
            unlock(p)
            p.wait_for_function("document.querySelector('#packInfo.ready')", timeout=90000)
            L('#t3dCockpit').scroll_into_view_if_needed()
            frame = "document.querySelector('#t3dCockpit').contentWindow"
            p.wait_for_function(frame + ".AccessGate?.unlocked")
            assert p.evaluate(frame + ".document.querySelector('#accessGate')===null")
            L('#accessLock').click()
            expect(L('#accessGate')).to_be_visible()
            assert not p.evaluate(frame + '.AccessGate.unlocked')
            unlock(p)
            p.goto(base + 'integrated.html#reportCard')
            expect(L('#reportCard')).to_be_visible()
            bag['http'] = [item for item in bag['http'] if 'coating-passcode.apps.grok.bot' not in item[1]]
            bag['console'] = [item for item in bag['console'] if 'coating-passcode' not in item and '401' not in item]
            assert not any(bag.values()), bag
            c.close()
            print(width, mode, 'online gate, iframe, lock, no console/page/HTTP errors')

if __name__ == '__main__':
    http.server.ThreadingHTTPServer.request_queue_size = 96
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), Local) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        b = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL', 'chromium'), headless=True)
        try:
            exercise(b, 'http://127.0.0.1:' + str(server.server_port) + '/')
        finally:
            b.close()
        server.shutdown()
