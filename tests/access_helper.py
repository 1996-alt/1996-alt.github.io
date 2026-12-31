"""Unlock isolated synthetic profiles through the real online gate. No production backdoor."""
import json

API = 'https://coating-passcode.apps.grok.bot'
SESSION = {
    'ok': True,
    'sessionToken': 'test-session-token',
    'codeId': 'code-test',
    'label': '合成测试授权',
    'expiresAt': None,
    'maxDevices': 3,
    'usedDevices': 1,
    'offlineGraceHours': 24,
}


def _payload(route):
    try:
        return json.loads(route.request.post_data or '{}')
    except Exception:
        return {}


def install_auth_mock(target, state=None):
    bag = state if state is not None else {'mode': 'ok', 'logout': []}

    def handle(route):
        url = route.request.url
        if route.request.method == 'OPTIONS':
            route.fulfill(status=204, headers={
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'content-type,accept',
                'Access-Control-Allow-Methods': 'POST,OPTIONS',
            })
            return
        body = _payload(route)
        headers = {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'no-store',
        }
        mode = bag.get('mode', 'ok')
        if url.endswith('/api/auth/logout'):
            bag['logout'].append(body)
            route.fulfill(status=200, headers=headers, body=json.dumps({'ok': True}))
            return
        if mode == 'offline':
            route.abort()
            return
        if url.endswith('/api/auth/login'):
            if mode == 'invalid':
                route.fulfill(status=401, headers=headers, body=json.dumps({'ok': False, 'reason': 'invalid'}))
                return
            if mode == 'revoked':
                route.fulfill(status=401, headers=headers, body=json.dumps({'ok': False, 'reason': 'revoked'}))
                return
            if mode == 'expired':
                route.fulfill(status=401, headers=headers, body=json.dumps({'ok': False, 'reason': 'expired'}))
                return
            if mode == 'max_devices':
                route.fulfill(status=403, headers=headers, body=json.dumps({'ok': False, 'reason': 'max_devices'}))
                return
            route.fulfill(status=200, headers=headers, body=json.dumps(SESSION))
            return
        if url.endswith('/api/auth/verify'):
            if mode == 'revoked':
                route.fulfill(status=401, headers=headers, body=json.dumps({'ok': False, 'reason': 'revoked'}))
                return
            if mode == 'expired':
                route.fulfill(status=401, headers=headers, body=json.dumps({'ok': False, 'reason': 'expired'}))
                return
            if mode == 'unbound':
                route.fulfill(status=401, headers=headers, body=json.dumps({'ok': False, 'reason': 'unbound'}))
                return
            route.fulfill(status=200, headers=headers, body=json.dumps(SESSION))
            return
        route.fulfill(status=404, headers=headers, body=json.dumps({'ok': False}))

    target.route(API + '/api/auth/**', handle)
    return bag


def unlock(page):
    context = page.context
    if not getattr(context, '_coating_auth_mocked', False):
        install_auth_mock(context)
        context._coating_auth_mocked = True
    if page.evaluate('window.AccessGate?.unlocked'):
        return
    page.wait_for_selector('#accessPassword', timeout=20000)
    page.locator('#accessPassword').fill('ct-test-okay-0001')
    page.locator('#accessSubmit').click()
    page.wait_for_function('window.AccessGate?.unlocked')
