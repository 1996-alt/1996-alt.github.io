from playwright.sync_api import sync_playwright
import http.server,threading,os
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1])
class Local(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Local)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','chromium'),headless=True)
 errors=[]
 for scenario in ('order','projects','tracking','thermal','navigation'):
  print(scenario)
  p=browser.new_page(viewport={'width':1400,'height':950})
  p.on('pageerror',lambda e:errors.append(e.message))
  p.on("dialog",lambda d:d.accept())
  p.set_default_timeout(3000)
  L=p.locator
  def nav(k):
   if L('#openRail').is_visible(): L('#openRail').click()
   L(f'#sideNav [data-key="{k}"]').click()
  def hit(name,scope='.view.active'):
   L(scope).get_by_role('button',name=name,exact=True).first.click()
  def val(sel,x):L(sel).fill(str(x))
  def choose(sel,x):L(sel).select_option(str(x))
  def txt(sel='.view.active'):return L(sel).inner_text()
  def dlg(name):hit(name,'dialog[open]')
  def edit(**values):
   hit('全局参数')
   for k,v in values.items():val('dialog[open] [aria-label^="'+k+'"]',v)
   dlg('保存参数')
  p.goto(url)
  if scenario=='order':
   hit('预览虚构工况')
   val('dialog [aria-label="面积良率 %"]',90)
   dlg('保存参数')
   nav('energy')
   val('#view-energy [aria-label^=产线平均]',45)
   val('#view-energy [aria-label^=电价]',0.8)
   assert '113.4 kg' in txt() and '1134' in txt()
   hit('核对订单用量');dlg('应用到当前工具')
   assert L('#calcField-yieldRate').input_value()=='90'
   assert '1134.00' in txt('#calcResult')
   choose('#substrate','PI')
   assert L('#calcField-orderArea').input_value()=='100000'
   choose('#substrate','PET')
   assert L('#calcField-orderArea').input_value()=='1800'
   nav('quality');hit('加载虚构数据')
   nav('route');hit('带入全局涂宽、湿膜和密度')
   assert L('#wet_thickness_um').input_value()=='50'
   hit('计算并保存')
   hit('带入试验 →')
   assert L('#expWet').input_value()=='50'
   for k,v in dict(Batch='TEST-01',Gap=100,Dry=21.6,Defect=0.4).items():val('#exp'+k,v)
   choose('#expStatus','stable')
   hit('保存试验')
   assert 'TEST-01' not in txt('#expCompare')
   hit('查看路线报告')
   assert 'TEST-01' in txt('#reportBody')
   nav('analysis')
   assert '60' in txt() and '113.4 kg' in txt() and '1134' in txt()
   edit(湿料单价=11)
   assert '60' in txt() and '1247.4' in txt()
   with p.expect_download() as downloaded:hit('下载文本报告')
   content=Path(downloaded.value.path()).read_text(encoding='utf-8-sig')
   assert '含示例参数' in content and '1247.4' in content and 'TEST-01' not in content
   edit(线速=24)
   assert '本工况尚无已分析样本' in txt()
   nav('quality');assert '其他工况的质量数据' in txt()
   edit(线速=25)
   nav('analysis');assert '1247.4' in txt()
   print('订单、草稿、质量、路线往返通过')
   nav('energy');hit('分区干燥能力')
   if L('dialog[open] button:text-is("应用到当前工具")').count():dlg('应用到当前工具')
   else:dlg('关闭')
   nav('energy');choose('#view-energy [aria-label="能源依据"]','thermal');val('#view-energy [aria-label^=电热系统]',80)
   assert '57.84' in txt()
   nav('doe');hit('按基准上下浮动 5%');hit('生成试验设计')
   val('#view-doe textarea','1 1 1 1 1 1 1');hit('计算效应')
   assert '未观察到可区分效应' in txt()
   nav('calc');val('#calcField-tin',24)
   nav('analysis');assert '当前校核与生成时不同' in txt()
   nav('calc');val('#calcField-tin',25)
   nav('analysis');assert '当前校核与生成时不同' not in txt() and '57.84' in txt()
   print('热量、DOE 和报告通过')
  if scenario=='projects':
   nav('experiment')
   def record(n):
    for k,v in dict(Batch=n,Speed=25,Flow=1500,Width=1200,Gap=100,Wet=50,Dry=21.6,Defect=0.4).items():val('#exp'+k,v)
    choose('#expStatus','stable');hit('保存试验')
   record('TEST-PET');assert 'TEST-PET' in txt('#expCompare')
   val('#expBatch','DRAFT-1')
   choose('#substrate','PI')
   assert 'TEST-PET' not in txt() and not L('#expBatch').input_value() and not L('#expWet').input_value()
   record('TEST-PI')
   assert 'TEST-PI' in txt('#expCompare')
   choose('#substrate','PET');assert L('#expBatch').input_value()=='DRAFT-1'
   assert 'TEST-PET' in txt('#expCompare') and 'TEST-PI' not in txt()
   with p.expect_download() as downloaded:hit('导出当前条件 CSV')
   content=Path(downloaded.value.path()).read_text(encoding='utf-8-sig')
   assert 'TEST-PET' in content and 'TEST-PI' not in content
   nav('history');assert '当前产品条件 1 条' in txt()
   nav('dashboard');assert '同产品条件本机试验 1 条' in txt() or '从哪里开始' in txt()
   print('PET PI 隔离通过')
   nav('dashboard');hit('预览虚构工况');val('dialog [aria-label="面积良率 %"]',90);dlg('保存参数')
   hit('全局参数');dlg('配方');dlg('应用到当前工具')
   choose('#calcField-pricing','on')
   val('#calcField-price1',10);val('#calcField-price2',10)
   assert '113.4' in txt('#calcResult')
   hit('加入方案对比');dlg('保存并对比')
   assert '113.4' in txt() and '1134' in txt()
   nav('optimize');hit('计算最低成本');assert '1134' in txt()
   nav('multi');hit('计算多目标排序');assert '1134' in txt()
   nav('dashboard');edit(面积良率=100)
   nav('analysis');assert '1020.6' in txt() and '请重新核算成本优化' in txt()
   nav('dashboard');edit(面积良率=90)
   nav('calc');hit('将配方用于全局参数');dlg('保存参数')
   nav('analysis');assert '当前工况含示例参数' in txt()
   print('配方与两种优化通过')
   for path in ['integrated.html','integrated.html#reportCard','?view=experiment','?view=quality','?view=calc&calc=order']:
    p.goto(url+path);p.wait_for_load_state('networkidle');assert txt()
  if scenario=='tracking':
   hit('预览虚构工况');dlg('保存参数')
   nav('energy');hit('核对订单用量');dlg('应用到当前工具')
   assert '订单已跟随' in txt('#processLink')
   nav('dashboard');edit(面积良率=90,湿料单价=11)
   nav('calc');assert '订单已跟随' in txt('#processLink')
   assert L('#calcField-yieldRate').input_value()=='90' and '1247.40' in txt('#calcResult')
   val('#calcField-setup',1);assert '订单已跟随' in txt('#processLink')
   val('#calcField-price',12);assert '独立试算' in txt('#processLink')
   nav('dashboard');edit(湿料单价=13)
   nav('calc');assert L('#calcField-price').input_value()=='12'
   hit('预览带入');dlg('应用到当前工具')
   nav('dashboard');hit('全局参数');dlg('成本');dlg('应用到当前工具')
   edit(湿料单价=10)
   assert '1134.00' in txt('#calcResult')
   nav('energy');hit('核对订单用量');dlg('关闭')
   assert '1134.00' in txt('#calcResult')
   nav('dashboard');edit(湿料单价='')
   nav('calc');assert '待补单价' in txt('#calcResult')
   nav('dashboard');edit(湿料单价=0);nav('calc');assert '待补单价' not in txt('#calcResult')
   hit('全局参数');dlg('读取当前工具');dlg('保存参数')
   nav('dashboard');assert '50 µm 湿膜' in txt()
   print('自动联动、手动解除、空单价和零单价通过')
  if scenario=='thermal':
   nav('dashboard');hit('预览虚构工况');dlg('保存参数')
   nav('energy');hit('分区干燥能力')
   if L('dialog[open] button:text-is("应用到当前工具")').count():dlg('应用到当前工具')
   else:dlg('关闭')
   nav('energy');choose('#view-energy [aria-label="能源依据"]','thermal');val('#view-energy [aria-label^=电热系统]',80);val('#view-energy [aria-label^=电价]',1)
   nav('sensitivity');choose('#view-sensitivity [aria-label="观察指标"]','power')
   nav('analysis');assert '52.059 kWh' in txt() and '敏感性 · 当前工况试算' in txt()
   nav('calc');val('#calcField-tin','');nav('analysis');assert '待核对' in txt() and '52.059 kWh' not in txt()
   nav('calc');val('#calcField-tin',25)
   nav('analysis');assert '52.059 kWh' in txt() and '敏感性 · 当前工况试算' in txt()
   choose('#coating','水性');assert '52.059 kWh' not in txt()
   choose('#coating','溶剂型');assert '52.059 kWh' in txt()
   edit(湿料单价=11);assert '52.059 kWh' in txt() and '敏感性 · 当前工况试算' in txt()
   edit(面积良率=90);assert '57.8433 kWh' in txt()
   nav('route');hit('带入全局涂宽、湿膜和密度')
   val('#target_m2_month',900000);val('#planned_hours',500);val('#uptime_pct',100)
   choose('#product','其他');assert L('#wet_thickness_um').input_value()=='20'
   choose('#product','胶带/保护膜');assert L('#wet_thickness_um').input_value()=='50'
   hit('预览写入全局参数');dlg('保存参数')
   nav('analysis');assert '57.8433 kWh' in txt()
   print('分区无效输入、恢复、价格、体系和路线反向带入通过')
  if scenario=='navigation':
   p.set_viewport_size({'width':375,'height':812})
   for k in ['dashboard','route','report','experiment','energy','compare','history','doe','calc','analysis','quality','trend','defect','admin','chem','reverse','multi','optimize','sensitivity','chart','r1desk','slot','twin','peer','kb']:
    nav(k)
    assert L('body').get_attribute('data-view')==('route' if k=='report' else k),k
    assert p.evaluate('document.documentElement.scrollWidth')<=375,k
   print('手机宽度 375 px 的 25 个导航入口通过')
   p.set_viewport_size({'width':1400,'height':950})
   nav('calc')
   items=L('#calcNav button').all_text_contents()
   assert len(items)==49
   for name in items:
    L('#calcNav').get_by_text(name,exact=True).first.click()
    assert L('#calcForm [data-key]').count()>0,name
    assert L('#calcResult .result-row').count()>0,(name,txt('#calcResult')[:110])
   print('49 个工具默认计算通过')
  p.close()
  assert not errors,errors
 browser.close()
server.shutdown()
