"""Exercise real browser touch sequences on a synthetic site."""
import os,threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect
from browser_access import Local, attach
from access_helper import unlock


def exercise(browser, url):
    c=browser.new_context(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True)
    p=c.new_page()
    bag=dict(page=[],console=[],http=[])
    attach(p,bag)
    p.goto(url,timeout=70000)
    p.locator('#rail').wait_for(state='attached')
    expect(p.locator('#accessGate')).to_be_visible()
    client=c.new_cdp_session(p)
    def dispatch(kind,x=0,y=0):
        client.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[] if kind in ('Cancel','End') else [dict(x=x,y=y,id=1)]))
    def swipe(x1,x2,y,cancel=False,dy=0):
        dispatch('Start',x1,y)
        for i in range(1,7):
            dispatch('Move',x1+(x2-x1)*i/6,y+dy*i/6)
        if dy:
            # Release after a short hold so kinetic scrolling cannot consume the following gesture.
            p.wait_for_timeout(250)
        dispatch('Cancel' if cancel else 'End')
        p.wait_for_timeout(290)
    def shown(opened):
        p.wait_for_function("""opened=>{
          const rail=document.querySelector('#rail'), shade=document.querySelector('#shade');
          const openRail=document.querySelector('#openRail'),r=rail.getBoundingClientRect();
          return rail.inert!==opened && shade.hidden!==opened && document.querySelector('main').inert===opened &&
            openRail.getAttribute('aria-expanded')===String(opened) && (opened?Math.abs(r.x)<1:r.right<1);
        }""",arg=opened,timeout=2500)
    swipe(50,248,255)
    assert p.url==url
    shown(False)
    unlock(p)
    p.wait_for_function('AppUpdater.state().ready',timeout=105000)
    c.set_offline(True)
    for w in [320,360,375,390,412,768]:
        p.set_viewport_size(dict(width=w,height=844))
        p.wait_for_timeout(120)
        swipe(42,w*.74,195)
        shown(True)
        assert p.locator('#railSections').evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        assert p.locator('#railSections button').count()==7
        swipe(218,44,328)
        shown(False)
        assert p.evaluate("document.body.dataset.view==='dashboard'")
    print('Phone widths, real touch open, follow and close, no accidental navigation')
    p.set_viewport_size(dict(width=390,height=844))
    p.wait_for_timeout(180)
    dispatch('Start',127,202)
    dispatch('Move',151,202)
    dispatch('Move',181,202)
    dispatch('Move',203,202)
    dispatch('Move',223,202)
    p.wait_for_function('''()=>{
        const rail=document.querySelector('#rail'),r=rail.getBoundingClientRect();
        return rail.classList.contains('rail-drag')&&r.right>20&&r.right<r.width;
    }''',timeout=3000)
    dispatch('Move',302,202)
    dispatch('End')
    p.wait_for_timeout(290)
    shown(True)
    swipe(218,44,328)
    shown(False)
    swipe(60,90,210)
    shown(False)
    swipe(55,225,210,cancel=True)
    shown(False)
    swipe(78,104,340,dy=-154)
    shown(False)
    assert p.evaluate('scrollY>0')
    p.evaluate("scrollTo({top:0,behavior:'instant'})")
    p.wait_for_function("scrollY===0")
    swipe(127,302,202)
    shown(True)
    for name in ['设置','工作台','资料','产线','计算','报告','质量']:
        group=p.locator('#railSections').get_by_role('button',name='跳到'+name+'分组',exact=True)
        group.tap()
        expect(group).to_have_attribute('aria-current','true')
        dest=group.get_attribute('aria-controls')
        expect(p.locator('#'+dest+' h2')).to_be_in_viewport(timeout=3000)
        assert p.evaluate("document.body.dataset.view==='dashboard'")
    p.wait_for_timeout(520)
    p.locator('#sideNav [data-key=experiment]').tap()
    expect(p.locator('#expBatch')).to_be_visible()
    p.locator('#expBatch').fill('TOUCH-SAMPLE')
    p.locator('#expBatch').blur()
    p.evaluate('FieldSession.focus()')
    p.wait_for_timeout(270)
    y=p.evaluate('scrollY')
    swipe(37,210,221)
    shown(True)
    assert p.evaluate('FieldSession.handleBack()')
    p.wait_for_timeout(290)
    shown(False)
    assert abs(p.evaluate('scrollY')-y)<2
    assert p.locator('#expBatch').input_value()=='TOUCH-SAMPLE'
    p.evaluate("""()=>{
      const area=document.createElement('div');area.id='horizontal';
      area.style='position:fixed;left:0;top:190px;width:260px;height:240px;background:white;overflow-x:auto;z-index:299';
      area.innerHTML='<div style="width:640px;height:80px"></div><input type="range" style="width:245px;height:60px"/><canvas height="80"></canvas>';
      document.body.append(area);
    }""")
    for y in (229,290,373):
        swipe(44,202,y)
        shown(False)
    p.evaluate('horizontal.remove()')
    p.evaluate('FieldTools.scan()')
    swipe(48,233,251)
    shown(False)
    p.locator('dialog[open] header button').first.tap()
    p.emulate_media(reduced_motion='reduce')
    p.evaluate("document.documentElement.dataset.theme='dark'")
    swipe(37,218,221)
    shown(True)
    assert p.evaluate("getComputedStyle(document.querySelector('#rail')).transitionDuration==='0s'")
    p.touchscreen.tap(365,360)
    shown(False)
    p.locator('#openRail').tap()
    shown(True)
    p.evaluate("document.dispatchEvent(new Event('coating:locked'))")
    shown(False)
    p.set_viewport_size(dict(width=1440,height=900))
    p.wait_for_timeout(250)
    assert p.evaluate("!document.querySelector('#rail').inert && document.querySelector('#shade').hidden && !document.body.classList.contains('menu-open')")
    assert not any(bag.values()),bag
    print('Gesture cancellation, vertical scroll, controls, offline draft, manual back, dark and reduced motion passed')
    c.close()


if __name__=='__main__':
    ThreadingHTTPServer.request_queue_size=96
    with ThreadingHTTPServer(('127.0.0.1',0),Local) as s,sync_playwright() as pw:
        threading.Thread(target=s.serve_forever,daemon=True).start()
        b=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
        try: exercise(b,'http://127.0.0.1:'+str(s.server_port)+'/')
        finally: b.close();s.shutdown()
