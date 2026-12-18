# 涂布工艺助手 · 公开版

[打开工作台](https://1996-alt.github.io/) · [路线估算与报告](https://1996-alt.github.io/integrated.html) · [计算工具](https://1996-alt.github.io/index.html?view=calc) · [溶剂与材料](https://1996-alt.github.io/index.html?view=chem&sec=solvent)

## 2026.12.18 更新

- 桌面版左侧按工作台、资料、计算、质量、产线、报告、设置分组。手机可从左上角展开导航。页头保留产品、基材、涂层体系和数据状态。
- 路线估算按有效幅宽、月工时与开机率反推线速，按湿膜厚度和密度计算供液量。保存后可带入试验。报告只列出同一次估算关联的批次，可打印或导出 JSON。
- 34 项计算工具增加了输入验证和数值测试。区分质量固含与等效体积固含、体积与质量流量、烘箱与 RTO 的换算条件。6 个工具支持带入驾驶舱，带入的字段会逐个列明。驾驶舱单独按其目标产能计算线速。
- 材料索引包含 27 种溶剂、4 种助剂、1 种树脂、5 种原料和 5 种膜材。另保留 61 张牌号资料卡。支持 CAS、中文名称及缩写检索。不同商品牌号、温度与试验条件不可直接互换。
- 数据存放在当前浏览器。设置页支持导出和还原路线、试验、工艺记录、狭缝仿真、最近工具及牌号选择。独立驾驶舱的保存内容不在此备份中。换设备前请导出所需记录，妥善保管导出的文件。请勿在公开站输入机密数据。

## 本地运行

在仓库根目录运行 `python -m http.server 8765 --bind 127.0.0.1`，用浏览器打开 [本地预览](http://127.0.0.1:8765/)。Ctrl+C 结束服务。静态页面无需安装依赖。

## 修改文件及校验

- `index.html`、`integrated.html`、`assets/desk-shell.js`、`assets/route-*.js`、`assets/offline-enhance.*`、`assets/app.min.js`、`assets/*css` 和 `assets/coating-path.svg` 负责导航、排版、检索、路线、试验与报告。
- `assets/calculators*.js`、`assets/r1/`、`assets/slot/`、`assets/twin/`、`assets/calc-cockpit-link.js`、`twin/coating-line-cockpit.html` 和 `charts/solvent-lel.html` 负责计算、图表和仿真。
- `assets/material-library.js`、`assets/public-materials.js`、`assets/solvent-*.js`、`assets/chemicals.min.js`、`assets/products.min.js`、`assets/knowledge.min.js` 和 `assets/peers*.js` 负责公开资料。版本信息见 `assets/version.min.js`。
- 使用 Node.js 运行以下测试。当前版本的三个脚本均通过，覆盖 23 项基础计算、11 项扩展计算、输入边界、表格往返、排刀对照、路线关联、驾驶舱、CAS 校验位和静态资源。

```sh
node tests/calculators-core.cjs
node tests/calculators-extended.cjs
node tests/public-site.cjs
```

## 验算与适用范围

连续单面、无损耗，幅宽 1.2 m、线速 25 m/min、湿厚 50 μm、湿液密度 1.08 g/cm³、干膜表观密度 1.35 g/cm³、质量固含 40%。供液量应为 1.5 L/min 或 1.62 kg/min，湿面密度 54 g/m²，干面密度 21.6 g/m²，干厚 16 μm，等效体积固含 32%。

新增物性保留对应条件与厂商链接，例如 [Dow DPMA](https://www.dow.com/en-us/pdp.dowanol-dpma-glycol-ether-acetate.9966z.html)、[Eastman EEP](https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71066681) 和 [DISPERBYK-190](https://www.byk.com/en/products/additive-guide/disperbyk-190)。NIST 链接供核对物质身份，例如[混合二甲苯](https://webbook.nist.gov/cgi/cbook.cgi?ID=C1330207&Units=SI)。旧表部分物性与原牌号卡尚未逐一复核。新增溶剂仅供检索，不自动套用为排风参数。

混合溶剂按全部挥发时可燃蒸气的摩尔分数估算，计算依据见 [DOE 手册](https://www.energy.gov/documents/doe-hdbk-1224-2024pdf#page=126)。爆炸下限对照了 NIOSH 的[甲苯](https://www.cdc.gov/niosh/npg/npgd0619.html)、[乙酸乙酯](https://www.cdc.gov/niosh/npg/npgd0260.html)和[乙酸正丁酯](https://www.cdc.gov/niosh/npg/npgd0072.html)。单一组分的折算浓度不代表实测混合气体组成。示例和仿真仅供工程估算，安全设计、排放和质量放行须依据当批 SDS、检测结果及适用规范复核。
