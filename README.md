# 涂布工艺助手 · 公开版

[打开工作台](https://1996-alt.github.io/) · [路线估算与报告](https://1996-alt.github.io/integrated.html) · [计算工具](https://1996-alt.github.io/index.html?view=calc) · [溶剂与材料](https://1996-alt.github.io/index.html?view=chem&sec=solvent)

## 2026.12.19 更新

- 桌面版左侧按工作台、资料、计算、质量、产线、报告、设置分组。手机可从左上角展开导航。页头保留产品、基材、涂层体系和数据状态。
- 路线估算按有效幅宽、月工时与开机率反推线速，按湿膜厚度和密度计算供液量。保存后可带入试验。报告只列出同一次估算关联的批次，可打印或导出 JSON。
- 34 项计算工具增加了输入验证和数值测试。区分质量固含与等效体积固含、体积与质量流量、烘箱与 RTO 的换算条件。6 个工具支持带入驾驶舱，带入的字段会逐个列明。驾驶舱单独按其目标产能计算线速。
- [材料库](https://1996-alt.github.io/index.html?view=chem)共 60 条，含 33 种溶剂、17 种原料、4 种助剂、1 种树脂及 5 类膜材。[牌号 TDS](https://1996-alt.github.io/index.html?view=chem&sec=__tds)另有 58 张代表牌号卡和 8 张关联索引。可按 CAS、中文名和缩写查找。原系列名称保留为检索别名，具体数据仅限卡片标题中的牌号。
- 展开材料卡可查条件和原始出处。630 条结构化物性包括同一指标的不同试验条件、对照值和换算值。其中溶剂 514 条，原料 99 条，助剂和树脂 17 条。牌号表与膜材资料另计。
- 18 项计算工具可从材料库带入参数。先选工具与目标字段，再点“带入计算”。混合溶剂计算可传递密度、组分和估算的气相参数。含水混合物仅传递密度。商品固含按供货态标注，溶剂黏度仅作单位换算，环氧当量范围须另填实测值。
- 驾驶舱按实际涂布宽核供料，合格日产受瓶颈线速约束，统一干燥模型速度单位及残余基准。超出模型范围的反标不覆盖原参数。纯溶剂数据无法确定膜内扩散和设备传质系数，故不会自动覆盖驾驶舱模型。
- 数据存放在当前浏览器。设置页支持导出和还原路线、试验、工艺记录、狭缝仿真、最近工具及牌号选择。独立驾驶舱的保存内容不在此备份中。换设备前请导出所需记录，妥善保管导出的文件。请勿在公开站输入机密数据。

## 本地运行

在仓库根目录运行 `python -m http.server 8765 --bind 127.0.0.1`，用浏览器打开 [本地预览](http://127.0.0.1:8765/)。Ctrl+C 结束服务。静态页面无需安装依赖。

## 修改文件及校验

- `index.html`、`integrated.html`、`assets/desk-shell.js`、`assets/route-*.js`、`assets/offline-enhance.*`、`assets/app.min.js`、`assets/*css` 和 `assets/coating-path.svg` 负责导航、排版、检索、路线、试验与报告。
- `assets/calculators*.js`、`assets/r1/`、`assets/slot/`、`assets/twin/`、`assets/calc-cockpit-link.js`、`twin/coating-line-cockpit.html` 和 `charts/solvent-lel.html` 负责计算、图表和仿真。
- `assets/material-library.js`、`assets/material-tools.js`、`assets/materials.css`、`assets/grades-*.js`、`assets/amine-refs.js`、`assets/film-refs.js`、`assets/public-materials.js`、`assets/solvent-*.js`、`assets/chemicals.min.js`、`assets/products.min.js`、`assets/knowledge.min.js` 和 `assets/peers*.js` 负责公开资料。版本信息见 `assets/version.min.js`。
- 使用 Node.js 运行以下测试。当前版本的五组测试均通过，覆盖 23 项基础计算、11 项扩展计算、输入边界、表格往返、排刀对照、路线关联、驾驶舱、CAS 校验位和静态资源。

```sh
node tests/calculators-core.cjs
node tests/calculators-extended.cjs
node tests/public-site.cjs
node tests/materials.cjs
node tests/cockpit-check.cjs
```

## 验算与适用范围

连续单面、无损耗，幅宽 1.2 m、线速 25 m/min、湿厚 50 μm、湿液密度 1.08 g/cm³、干膜表观密度 1.35 g/cm³、质量固含 40%。供液量应为 1.5 L/min 或 1.62 kg/min，湿面密度 54 g/m²，干面密度 21.6 g/m²，干厚 16 μm，等效体积固含 32%。

## 物性取值与限制

- 物性校验脚本按首页脚本顺序读取资料，检查 630 个字段的来源、单位和条件结构，遍历 635 个带入选项，验证 32 种可燃溶剂跨页浓度、28 种干燥热负荷、旧表映射和按 CAS 导入导出。测试不发起外部请求。原厂资料可能改版、限流，部分使用标明出处的原厂资料存档。
- 基础库 14 种物质按 CAS 复核。[NIST 乙酸乙酯](https://webbook.nist.gov/cgi/cbook.cgi?ID=C141786&Units=SI&Mask=6)列有热容、相变和燃烧焓。按液相标准燃烧焓换算低位热值时，扣除生成水在 25 ℃ 的[气液生成焓差](https://webbook.nist.gov/cgi/cbook.cgi?Name=water&cTC=on&cTG=on)。厂商预测值和手册值另注。
- [Dow PMA](https://www.dow.com/documents/110/110-00588-01-dowanol-pma.pdf)分列两个温度的密度。[ORNL 的 NMP 沸点及汽化热](https://info.ornl.gov/sites/publications/files/Pub44642.pdf#page=50)配套用于热负荷。[Eastman EEP](https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71066681)保留商品馏程。压力、温度和试验方法以每条物性的原始资料为准。
- 二甲苯、二乙二醇单丙醚、丙酸正丁酯、EEP 和乙酸异丁酯缺少可配套的单值沸点、液相比热或近沸点汽化热，暂不提供干燥预设。乙二醇单丙醚、二乙二醇单丙醚、EEP 和甲基异丁基酮缺可比低位热值，未自动估算释热。水不使用可燃下限。不同温度的液体密度未作温度校正，混合体积按相加近似。
- 乙酸正丁酯按 [ICSC 0399](https://www.inchem.org/documents/icsc/icsc/eics0399.htm)的 1.2 vol% 折算，同时列出 [NIOSH 的 1.7 vol%](https://www.cdc.gov/niosh/npg/npgd0072.html)。使用前核对适用数据和版本。混合物按全部挥发的可燃组分摩尔比估算，见 [DOE 手册](https://www.energy.gov/documents/doe-hdbk-1224-2024pdf#page=126)。选择性挥发、温度和工况会改变气相组成。13% 和 25% 仅为换算示例。任何结果均不能替代实测、安全设计、排放或质量放行评估。RTO 另核[生态环境部 HJ 1093—2020](https://www.mee.gov.cn/ywgz/fgbz/bz/bzwb/other/hjbhgc/202001/W020210618585487502252.pdf#page=7)及适用要求。
