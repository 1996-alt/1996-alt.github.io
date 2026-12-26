"""Exercise offline source snapshots and lot-specific measurements in an isolated profile."""
from http.server import ThreadingHTTPServer
import os, threading
from playwright.sync_api import sync_playwright, expect
from browser_access import Local, attach
from access_helper import unlock


def exercise(browser, url):
    c=browser.new_context(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True)
    p=c.new_page()
    p.set_default_timeout(10000)
    bag=dict(page=[],console=[],http=[])
    attach(p,bag)
    requests=[]
    p.on("request",lambda r:requests.append(r.url))
    dialogs=[]
    def confirm(d):
        dialogs.append(d.message)
        d.accept()
    p.on('dialog',confirm)
    L=p.locator
    def hit(label,scope='body'):
        L(scope).get_by_role("button",name=label,exact=True).first.click()
    def fillfields(**args):
        for k,v in args.items():L('#exp'+k).fill(str(v))
    p.add_init_script("localStorage.setItem('coating_theme_mode','dark')")
    p.goto(url,timeout=65000)
    unlock(p)
    p.wait_for_function("AppUpdater.state().ready",timeout=90000)
    c.set_offline(True)
    stats=p.evaluate("""()=>{
      let grades=0,total=0;
      for(const r of MaterialLibrary.rows){
        const x={name:r.name,cas:String(r.cas||''),kind:r.kind,lot:'',code:'',reference:MaterialTrace.snapshot(r)};
        ProjectModel.fieldData({materials:[x]});
        if(MaterialTrace.resolve(x)!==r||!x.reference.fields.length)throw Error(r.name);
        if(MaterialTrace.choices(x).length===1)grades++;
        total++;
      }
      return {total,grades};
    }""")
    print('Material snapshots',stats)
    assert stats['grades']>=308 and stats['total']>=673
    p.evaluate("document.querySelector('#sideNav [data-key=projects]').click()")
    p.get_by_label('新项目名称').fill('TEST-MATERIAL')
    hit('新建空白项目')
    p.wait_for_function("!!Projects.live()")
    hit('记试验')
    fillfields(Batch='TEST-BATCH',Width=1200,Speed=25)
    assert p.evaluate("FieldSession.attach(MaterialLibrary.rows.find(r=>r.name==='Acronal V 215'))")
    hit('用料 1')
    lot=L('dialog[open] input').first
    lot.fill('TEST-LOT-321')
    lot.blur()
    hit('登记实测')
    def measure(basis,solid):
        d=L('dialog[aria-label=登记本批实测]')
        for name,v in [('测试温度',25),('湿液密度',1.08),('实测含量',solid),('黏度或流出时间',120),('仪器','TEST-METHOD')]:
            d.get_by_label(name).fill(str(v))
        d.get_by_label('含量基准').select_option(basis)
        d.get_by_label('黏度或时间单位').select_option('s')
        d.get_by_role('button',name='保存实测').click()
        expect(d).to_have_count(0)
    measure('volume',0)
    box=L('dialog[open] .material-record')
    box.locator('summary').click()
    for s in ['本批实测','体积固含 0%','不能直接当作动力黏度','温度不同','区间','1000 mPa']:
        expect(box).to_contain_text(s)
    assert not L('dialog[open]').get_by_text('实测 → 泵速').count()
    assert p.evaluate("document.querySelector('dialog[open]').scrollWidth<=document.querySelector('dialog[open]').clientWidth")
    hit('修改实测')
    measure('mass',40)
    hit('实测 → 泵速')
    expect(L('#trialBack')).to_be_visible()
    for k,v in [('solid','40'),('rho','1.08')]:
        assert L('#calcField-'+k).input_value()==v
    expect(L('.mix-transfer-note').first).to_contain_text('TEST-LOT-321')
    for k,v in [('width',1200),('speed',25),('coat',21.6),('waste',20)]:
        L('#calcField-'+k).fill(str(v))
    hit('核对并带回试验')
    expect(L('#view-experiment')).to_be_visible()
    assert L('#expWet').input_value()=='50' and L('#expFlow').input_value()=='1500'
    hit('保存草稿')
    p.wait_for_function("Projects.live()&&!Projects.dirty()&&!Projects.failed()")
    p.reload()
    p.wait_for_function("TrialStudio.field().materials?.[0]?.measured?.solid===40")
    assert p.evaluate("""()=>{
      const x=structuredClone(TrialStudio.field().materials[0]);
      const test=()=>{try{ProjectModel.fieldData({materials:[x]});return true;}catch{return false;}};
      x.measured.rho=-1;if(test())return false;
      delete x.measured;
      x.reference.fields[0].url='javascript:void(0)';if(test())return false;
      delete x.reference;return test();
    }""")
    hit('用料 1')
    hit('带入配方')
    L('.pl-dialog[open] input[type=number]').first.fill('15')
    hit('确认写入')
    assert L('#calcField-n1').input_value()=='Acronal V 215'
    assert float(L('#calcField-s1').input_value())==69
    hit('返回试验')
    fillfields(Gap=90,Dry=21.6,Defect=0.2)
    hit('保存试验')
    p.wait_for_function('Projects.data().trials.length===1&&!Projects.dirty()')
    assert p.evaluate("""()=>{
       const f=Projects.data().trials[0].field;
       return f.materials[0].measured.rho===1.08&&f.calculation.note.includes('TEST-LOT-321')&&f.calculation.output.Flow===1500;
    }""")
    hit('用料与来源')
    box.locator('summary').click()
    expect(box).to_contain_text('质量固含 40%')
    assert box.locator('a').count()>0
    hit('关闭','dialog[open]')
    p.evaluate("""()=>{
      const m=structuredClone(Projects.data().trials[0].field.materials);
      TrialStudio.field().materials=m;
      FieldSession.changed();
    }""")
    p.evaluate('TrialStudio.field().calculation=structuredClone(Projects.data().trials[0].field.calculation)')
    hit('用料 1')
    lot.fill('TEST-LOT-456')
    lot.blur()
    assert p.evaluate('!TrialStudio.field().materials[0].measured&&Projects.data().trials[0].field.materials[0].measured.solid===40')
    hit('关闭','dialog[open]')
    expect(L('.trial-notice')).to_contain_text('实测来源已变化')
    assert not p.evaluate('FieldSession.approve({},[])')
    assert '请重新计算' in dialogs[-1]
    assert all('TEST-' not in url for url in requests)
    assert not any(bag.values()),bag
    print("Offline snapshot, lot switch, measured sample, pump, trial, recipe and restored project passed")
    c.close()


if __name__=='__main__':
    ThreadingHTTPServer.request_queue_size=96
    with ThreadingHTTPServer(('127.0.0.1',0),Local) as s,sync_playwright() as pw:
        threading.Thread(target=s.serve_forever,daemon=True).start()
        b=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
        try:exercise(b,'http://127.0.0.1:'+str(s.server_port)+'/')
        finally:b.close();s.shutdown()
