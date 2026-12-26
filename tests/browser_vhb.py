"""Synthetic browser regression for the native three-layer calculator and local JSON library."""
import http.server
import json
import os
from pathlib import Path
import threading
from access_helper import unlock
from playwright.sync_api import sync_playwright, expect


class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(page, url):
    p = page
    p.set_default_timeout(4800)
    errors = []
    p.on('pageerror', lambda e: errors.append(e.message))
    L = p.locator
    field = lambda k: L('#calcField-' + k)
    def nav(k):
        if L('#openRail').is_visible():
            L('#openRail').click()
        L(f'#sideNav [data-key="{k}"]').click()
    def tool():
        nav('calc')
        L('#calcSearch').fill('vhb')
        L('#calcNav button').filter(has_text='VHB').click()
        expect(L('#calcTitle')).to_contain_text('VHB')
    def create(name):
        nav('projects')
        L('[aria-label="新项目名称"]').fill(name)
        L('.view.active').get_by_role('button', name='新建空白项目').click()

    p.on('requestfailed', lambda r: errors.append(r.failure) if r.url.endswith('.js') or '.js?' in r.url else None)
    p.goto(url + '?view=calc&calc=vhb',timeout=60000)
    assert not errors, errors

    unlock(p)
    expect(L('#calcTitle')).to_contain_text('VHB')
    expect(L('#calcNavMeta')).to_contain_text('50')
    cloud = L('#vhb-cloud')
    expect(cloud).to_be_visible()
    expect(cloud).to_have_attribute('href', 'https://vhb-private-recipes.jack-jack-8260.chatgpt.site/')
    expect(cloud).to_have_attribute('target', '_blank')
    assert {'noopener', 'noreferrer'} <= set(cloud.get_attribute('rel').split())
    assert len(L('.vhb-variants tbody tr').all()) == 5
    for k, n in dict(width=900, speed=8, h0=25, h1=150, h2=15, d0=2, d1=10, d2=1.5, c0=90, r2=80).items():
        field(k).fill(str(n))
    expected = ['100', '108', '90']
    assert L('#calcResult .hi .v').evaluate_all('els => els.slice(0,3).map(e => e.firstChild.textContent)') == expected
    L('#vhb-recipeName').fill('DEMO-A')
    L('#vhb-save').click()
    expect(L('#vhb-status')).to_contain_text('已保存')
    L('#vhb-manage').click()
    with p.expect_download() as download:
        L('#vhb-backup').click()
    data = json.loads(download.value.path().read_text(encoding='utf8'))
    assert data['format'] == 'VHB-3L' and data['version'] == 1
    assert data['recipes'][0]['params']['values']['c0'] == '90'
    p.reload()
    L('#vhb-recipes').select_option('DEMO-A')
    expect(field('width')).to_have_value('900')
    expect(field('r2')).to_have_value('80')
    field('mode').select_option('pump')
    expect(field('h0')).not_to_be_visible()
    field('n1').fill('115')
    field('mode').select_option('direct')
    field('a1').fill('0.51')
    expect(field('d0')).not_to_be_visible()
    L('#vhb-recipeName').fill('DEMO-B')
    L('#vhb-save').click()
    L('#vhb-recipes').select_option('DEMO-A')
    expect(field('mode')).to_have_value('reverse')
    L('#vhb-manage').click()
    params = data['recipes'][0]['params']
    params['values']['speed'] = '9'
    for prefix in ('n', 'a'):
        for i in range(3):
            params['values'][prefix+str(i)] = ''
    def restore(doc):
        L('#vhb-backupFile').set_input_files(dict(name='test.json', mimeType='application/json',buffer=json.dumps(doc).encode()))
    restore(data)
    L('#vhb-accept').click()
    expect(L('#vhb-status')).to_contain_text('已导入')
    L('#vhb-recipes').select_option('DEMO-A（导入1）')
    expect(field('speed')).to_have_value('9')
    expect(field('n1')).to_have_value('')
    restore({})
    expect(L('#vhb-status')).to_contain_text('有效配方备份')
    field('speed').fill('11')
    L('#vhb-recipes').select_option('DEMO-B')
    L('#vhb-cancel').click()
    expect(field('speed')).to_have_value('11')
    L('#vhb-save').click()
    L('#vhb-accept').click()
    expect(L('#vhb-status')).to_contain_text('已更新')
    L('#vhb-remove').click()
    L('#vhb-accept').click()
    expect(L('#vhb-count')).to_contain_text('2 份')
    L('#calcReset').click()
    expect(field('speed')).to_have_value('5')
    for width in [375, 320]:
        p.set_viewport_size(dict(width=width,height=812))
        assert p.evaluate('document.documentElement.scrollWidth') <= width
        assert L('.vhb-work').evaluate('e => e.scrollWidth <= e.clientWidth + 1')
    p.set_viewport_size(dict(width=1400,height=950))
    create('TEST-VHB-A')
    tool()
    field('speed').fill('13')
    field('h1').fill('207')
    create('TEST-VHB-B')
    tool()
    expect(field('speed')).to_have_value('5')
    expect(field('h1')).to_have_value('240')
    nav('projects')
    p.reload()
    L('#view-projects .ax-plans .ax-card').filter(has_text='TEST-VHB-A').get_by_role('button',name='打开项目').click()
    tool()
    expect(field('speed')).to_have_value('13')
    expect(field('h1')).to_have_value('207')
    assert not errors, errors
    print('VHB 三层供胶的搜索、直达、三种算法、规格调用、备份恢复、项目隔离与窄屏测试通过。')


if __name__ == '__main__':
    os.chdir(Path(__file__).resolve().parents[1])
    http.server.ThreadingHTTPServer.request_queue_size = 96
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),Local) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
        try:
            exercise(browser.new_page(viewport=dict(width=1400,height=950)), f'http://127.0.0.1:{server.server_port}/')
        finally:
            browser.close()
            server.shutdown()
