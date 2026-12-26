"""Unlock isolated synthetic profiles through the real form without publishing a credential."""
import hashlib, secrets

def unlock(page):
    if page.evaluate('window.AccessGate?.unlocked'):
        return
    value = secrets.token_urlsafe(18)
    digest = hashlib.sha256(value.encode()).hexdigest()
    page.evaluate("v=>localStorage.setItem('coating.access.v1.custom',v)", digest)
    page.locator('#accessPassword').fill(value)
    page.locator('#accessRemember').check()
    page.locator('#accessSubmit').click()
    page.wait_for_function('window.AccessGate?.unlocked')
