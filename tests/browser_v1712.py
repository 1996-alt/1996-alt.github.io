"""V17.12 online public search, Chinese bridge, local save and offline fallback. Synthetic mocks only."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from version_source import WEB, NAME, TAG, CODE, MIN_CODE
from pathlib import Path
from urllib.parse import unquote
import json, os, threading
from playwright.sync_api import sync_playwright, expect
from access_helper import unlock

os.chdir(Path(__file__).resolve().parents[1])

MISS = 'V1712ZXQNOTFOUND'
ZH = '羟乙基测试烷'
EN = 'hydroxyethyl-testane'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    server = ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_address[1]}/'


def cors(route, payload, status=200):
    route.fulfill(
        status=status,
        headers={
            'Access-Control-Allow-Origin': '*',
            'Content-Type': 'application/json; charset=utf-8',
        },
        body=json.dumps(payload, ensure_ascii=False),
    )


def install_mocks(page):
    def handle(route):
        url = route.request.url
        path = unquote(url)
        if 'zh.wikipedia.org' in url:
            cors(route, {
                'query': {
                    'pages': {
                        '1': {
                            'pageid': 1,
                            'title': ZH,
                            'extract': ZH + '是一种用于测试的公开化合物条目。',
                            'langlinks': [{'lang': 'en', '*': EN}],
                        }
                    }
                }
            })
            return
        if 'wikidata.org' in url and 'wbsearchentities' in url:
            cors(route, {'search': [{'id': 'Q1712001', 'label': ZH, 'description': '测试化合物'}]})
            return
        if 'wikidata.org' in url and 'wbgetentities' in url:
            cors(route, {
                'entities': {
                    'Q1712001': {
                        'labels': {'zh': {'value': ZH}, 'en': {'value': EN}},
                        'claims': {'P231': [{'mainsnak': {'datavalue': {'value': '111-11-1'}}}]},
                        'sitelinks': {'zhwiki': {'title': ZH}, 'enwiki': {'title': EN}},
                    }
                }
            })
            return
        if '/synonyms/JSON' in path:
            cors(route, {'InformationList': {'Information': [{'CID': 1712001, 'Synonym': ['111-11-1', EN]}]}})
            return
        if '/pug_view/data/compound/' in path:
            cors(route, {
                'Record': {
                    'Section': [{
                        'TOCHeading': 'Chemical and Physical Properties',
                        'Section': [{
                            'TOCHeading': 'Experimental Properties',
                            'Section': [
                                {'TOCHeading': 'Boiling Point', 'Information': [{'Value': {'StringWithMarkup': [{'String': '110.6 °C'}]}}]},
                                {'TOCHeading': 'Flash Point', 'Information': [{'Value': {'StringWithMarkup': [{'String': '4 °C'}]}}]},
                                {'TOCHeading': 'Density', 'Information': [{'Value': {'StringWithMarkup': [{'String': '0.867 g/cm3 at 20 °C'}]}}]},
                                {'TOCHeading': 'Vapor Pressure', 'Information': [{'Value': {'StringWithMarkup': [{'String': '22 mm Hg at 20 °C'}]}}]},
                                {'TOCHeading': 'Viscosity', 'Information': [{'Value': {'StringWithMarkup': [{'String': '0.59 cP at 20 °C'}]}}]},
                                {'TOCHeading': 'Solubility', 'Information': [{'Value': {'StringWithMarkup': [{'String': 'Slightly soluble in water'}]}}]},
                            ],
                        }],
                    }]
                }
            })
            return
        if '/property/' in path and '/compound/name/' in path:
            cors(route, {
                'PropertyTable': {
                    'Properties': [{
                        'CID': 1712001,
                        'Title': EN,
                        'MolecularFormula': 'C7H8',
                        'MolecularWeight': 92.14,
                        'IUPACName': EN,
                        'CanonicalSMILES': 'CC1=CC=CC=C1',
                        'InChIKey': 'TESTKEY-UHFFFAOYSA-N',
                        'XLogP': 2.7,
                    }]
                }
            })
            return
        cors(route, {'Fault': {'Code': 'PUGREST.NotFound'}}, status=404)

    page.route('https://pubchem.ncbi.nlm.nih.gov/**', handle)
    page.route('https://zh.wikipedia.org/**', handle)
    page.route('https://www.wikidata.org/**', handle)


def check_manifest():
    doc = json.loads(Path('app-update-manifest.json').read_text(encoding='utf8'))
    assert doc['versionCode'] == CODE
    assert doc['minNativeVersionCode'] == MIN_CODE
    assert doc['webVersion'] == WEB
    assert any(item['path'] == 'assets/online-search.js' for item in doc['files'])


def open_chem(page, url):
    page.goto(url + 'index.html?view=chem', wait_until='domcontentloaded', timeout=70000)
    unlock(page)
    page.wait_for_function('window.MaterialLibrary && MaterialLibrary.rows.length===805 && window.OnlineSearch')
    assert page.evaluate('APP_VERSION.v').endswith('public-' + NAME)
    assert page.evaluate('typeof window.AuthGate') == 'undefined'


def main():
    check_manifest()
    server, url = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel=os.getenv('BROWSER_CHANNEL') or None, headless=True)
            ctx = browser.new_context(viewport=dict(width=1280, height=900))
            page = ctx.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            install_mocks(page)
            open_chem(page, url)

            page.locator('#chemQ').fill(MISS)
            expect(page.locator('#chemCount')).to_contain_text('匹配 0 条')
            expect(page.locator('.online-fallback')).to_contain_text('本地 805 条离线库未找到『' + MISS + '』')
            expect(page.locator('#onlineSearchNow')).to_be_visible()
            expect(page.locator('.online-link-row')).to_contain_text('公开 TDS / SDS（Bing）')
            expect(page.locator('.online-link-row a').first).to_have_attribute('rel', 'noopener noreferrer')
            href = page.locator('.online-link-row a').first.get_attribute('href')
            assert href.startswith('https://')

            page.locator('#onlineSearchNow').click()
            card = page.locator('#onlineResultCard')
            expect(card).to_contain_text('联网实时查询 · 未入官方离线库', timeout=10000)
            expect(card).to_contain_text(EN)
            expect(card).to_contain_text('111-11-1')
            expect(card).to_contain_text('92.14')
            expect(card).to_contain_text('110.6 °C')
            expect(card).to_contain_text('0.867 g/cm3')
            expect(card.locator('a[href^="https://pubchem.ncbi.nlm.nih.gov/compound/"]')).to_be_visible()
            expect(page.locator('#onlineCopyBtn')).to_be_visible()

            page.locator('#chemQ').fill(ZH)
            expect(page.locator('#chemCount')).to_contain_text('匹配 0 条')
            page.locator('#chemOnlineBtn').click()
            card = page.locator('#onlineResultCard')
            expect(card).to_contain_text(ZH, timeout=10000)
            expect(card).to_contain_text(EN)
            expect(card).to_contain_text('中文维基百科')
            expect(card).to_contain_text('联网实时查询 · 未入官方离线库')

            page.locator('#onlineSaveBtn').click()
            expect(page.locator('#toast')).to_contain_text('已保存到本机自定义材料')
            page.reload(wait_until='domcontentloaded')
            unlock(page)
            page.wait_for_function('window.MaterialLibrary && MaterialLibrary.rows.length===805 && window.OnlineSearch')
            ctx.set_offline(True)
            page.locator('#chemQ').fill(ZH)
            expect(page.locator('#chemCount')).to_contain_text('匹配 1 条')
            saved = page.locator('.mat-item').first
            expect(saved).to_contain_text(ZH)
            expect(saved).to_contain_text('本机联网收藏')
            saved.get_by_role('button', name='删除本机收藏').click()
            expect(page.locator('#chemCount')).to_contain_text('匹配 0 条')

            page.locator('#chemQ').fill(MISS)
            page.locator('#chemOnlineBtn').click()
            expect(page.locator('.online-offline')).to_contain_text('当前处于断网离线模式，仅展示本地离线库；联网后可在线查询 PubChem 与公开 TDS')

            page.goto(url + 'index.html?view=calc&calc=pump', wait_until='domcontentloaded', timeout=70000)
            unlock(page)
            page.wait_for_function('window.CALCS && CALCS.length===72')
            expect(page.locator('#calcResult')).to_contain_text('111.1')
            assert not errors, errors
            ctx.close()
            browser.close()
    finally:
        server.shutdown()
    print(TAG + ' 联网兜底、PubChem 物性卡、中文桥接、本机收藏与断网提示通过。')


if __name__ == '__main__':
    main()
