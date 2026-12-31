# 涂布工艺助手 · 公开版

[打开工作台](https://1996-alt.github.io/) · [路线估算与报告](https://1996-alt.github.io/integrated.html) · [计算工具](https://1996-alt.github.io/index.html?view=calc) · [溶剂与材料](https://1996-alt.github.io/index.html?view=chem&sec=solvent)

## 2026.12.31 V17.3.0 计算工具使用说明与平台体验优化

全部 71 项计算工具底部增加专属使用说明，写明适用场景、填写要点、结果解读和现场边界。卷材二次熟化标明半径按外径一半填写，径向节点数为网格点数。计算工具记住最近打开的 5 个工具，结果区可复制纯文本摘要。原有 71 项计算器默认结果、800 条材料、Excel 批量计算和手机快捷入口保持不变。

## 2026.12.29 V17.2.0 材料口径规范与六类计算工具缺项补齐

材料库修正 Cyrene、2-甲基四氢呋喃和碳酸甲乙酯的压力单位笔误，并按公开资料补齐可核实的密度温度、闪点方法和缺项物性。卡片显示口径标签，区分商品液与纯物质，颜填料提示真密度不能用松装或振实密度替代。涂布量、干燥热负荷、溶剂安全、成本和 Excel 导出补齐确认缺项。默认参数下原有 71 项计算器结果和 800 条材料保持不变。

## 2026.12.29 V17.1.0 手机现场操作与 Android 发行准备

窄屏提供现场快捷入口，宽表可在表格与卡片间切换，照片支持全屏预览。清空、重置和删除后 8 秒内可撤销；未保存草稿在刷新后可恢复或丢弃。仓库新增 `android-app/` API 36 构建骨架，不进入网页离线包，也尚未发布 APK。原有 71 项计算器默认结果、800 条材料和 Excel 批量计算保持不变。

## 2026.12.29 V17.0.0 Excel 批量计算与来源版本追溯

计算工具的 Excel 导入可识别原有 1–3 组模板，也可读取宽表多列或长表多行，单次最多 200 组。导入后给出按工作表、单元格、组名和字段定位的校验报告，可只运行通过的组。大批量计算分片执行并显示进度，可中途取消。结果页汇总有效样本数、均值、标准差、最小最大值、极差和异常组，并用离线 SVG 图对比所选指标。批量结果按当前工程和计算工具保存，切换工具或刷新后仍可回看、回填或清除。

材料、配方、计算、试验、质量与报告显示来源与版本。材料或配方变化后，引用旧版本的计算结果和试验记录会标出建议复算或复核。导出报告前核查工程信息、来源版本、过期结果和试验质量记录，缺失项可直达对应模块，也可知情后继续导出。原有 71 项计算器默认结果和 800 条材料保持不变。

## 2026.12.28 V16.11.1 手机底部伸缩标签导航

手机端底部导航改为居中悬浮胶囊。未选中项只显示图标，当前页横向展开为深色标签并显示名称。宽屏布局保持不变。

## 2026.12.28 V16.11.0 热固化在线反推与 UV 能量转化

热固化卷材工具改为专用于收卷后二次熟化。新增两项工具：把实验室热固化温度和时间反推产线烘箱线速与温度，以及把实验室 UV 达标能量转化为产线线速、能量和灯组功率。UV 固化不走卷材二次熟化。原有计算器默认结果和 800 条材料保持不变。

## 2026.12.28 V16.10.1 卷材热固化窗口机理加固

卷材熟化窗口改为按全径向最冷点判定达标，双向通热风时不再把卷芯表面误当作冷点。可计入离型膜串联热阻、独立耐热老化活化能和烘房冷热点温差。原有计算器默认结果和 800 条材料保持不变。

## 2026.12.28 V16.10.0 卷材热固化熟化时间窗口

计算工具新增卷材热固化熟化时间窗口。按圆柱卷径向热穿透、实验室片材固化标定和卷芯冷点达标时刻，给出可行熟化时间窗口与温度、转化率曲线。可用分类筛选，或搜索卷材、热穿透、熟化窗口、rollcure。原有 68 项计算器默认结果和 800 条材料保持不变。

## 2026.12.27 V16.9.0 行业材料库全面扩容

公开材料库由 673 条扩至 800 条。新增膜材、溶剂、单体、固化剂、活性稀释剂，以及锂电、有机硅和胶带相关公开牌号。每条新增记录附公开出处。原有材料和 68 项计算器默认结果保持不变。溶剂只追加在原清单末尾。

## 2026.12.27 V16.8.3 行业计算工具第二批

计算工具再增 10 项公开工程估算：导辊气膜打滑与开槽、卷材起皱与辊平行度、辊筒挠度、试制配胶与死体积、逆转辊涂布量、冷却辊降温与冷冻水、红外预热功率、水氧阻隔率换算、涂层辊压孔隙率，以及多层复合卷核算。既有计算默认值与公式保持不变。

## 2026.12.27 V16.8.2 行业计算工具完善

计算工具新增 8 项公开工程估算：逗号刮刀 / 线棒间隙与膜厚、逆向微凹版速比与转移、电晕瓦特密度、供液管道压降与过滤通量、熟化温度-时间换算、换卷修边收率、涂布间露点预警，以及膜厚 / 剥离力 SPC。可用分类筛选，或搜索刮刀、微凹、电晕、压降、熟化、露点、Cpk 等关键词。既有计算默认值与公式保持不变。逗号刮刀与微凹版可将固含、干膜等参数带入驾驶舱核对。

## 2026.12.27 V16.8.1 手机导航与工程追溯

先保存工程，为重要数据另存加密副本，关闭其他工作台和驾驶舱页面。联网打开「我的 → 版本与联网更新」，检查并应用更新，完成后校验离线包。请保留原浏览器站点数据。

- **手机菜单**　在页面空白处向右滑动或点左上角展开，点顶部七个分组快速定位。向左滑动、点遮罩或点关闭收起。系统边缘、输入框、画布和横向表格保留原操作。
- **Excel 计算**　在计算工具中选「空白模板」或「导出当前参数」。每列一组，填写浅蓝色的 C、D、E 列，保留行序与单位。第一张工作表只填数据，公式请先粘贴为数值。点「导入计算」选取 .xlsx，自动校验并显示结果。可切换分组、撤回导入或「导出结果」。只有当前组随工程保存，切换工具或手改前请导出需要保留的全部结果。配方、胶耗、排风的旧表格仍使用「原表格式」入口。
- **现场用料**　在现场快录中扫码添加牌号，点「用料」填写来料批号，再登记实测。保留主要物性、单位和公开来源摘录。已有试验缺少摘录时按原记录展示。只有用于直接涂布的供液才适合将实测质量固含、湿液密度带到泵速或涂布量，请同时核对温度。配方选行使用当前材料库数据，实测与公开资料分开记录。
- **计算与报告**　泵速、涂布量、狭缝、狭缝泵速、张力、胶耗可逐项核对驾驶舱采用值。模拟结果可生成示例试验草稿。工程报告支持按判定、DOE 和试次查找来源与历史证据。外发时可选择只显示计数的 PDF 摘要，完整报告请自行核对内容。
- **备份与迁移**　工作台可查看当前工程存档情况。拍照前核对剩余张数、含留存图的编码容量和设备空间估算。工程数据管理可选手动保留的版本及分包上限。导入前先核对只读试恢复清单，各包分别导入为新副本，同一工程跨包后分开保存。请妥善保存分包和口令，浏览器请求下载后仍需在另一设备验证。

## 2026.12.26 V16.8.0 工程记录与现场操作

从 V16.7 升级前，请先保存工程，单独加密导出重要数据，结束其他标签页和独立驾驶舱的工作。联网进入「我的 → 版本与联网更新」检查并更新，确认版本为 V16.8.0 后点「校验离线包」。遇到旧缓存可联网强制刷新离线缓存，请保留站点数据。

- **试验与质量**　按试次记录的工况核对，旧项目缺失的字段标为未记录。历史判定与试验不一致时可复核并保留原版。选型和趋势比较区分不同材料牌号。
- **保存与报告**　工程切换、归档、判定和正式报告等待保存并核实版本。写入失败时保留可重试的内容，请在离开页面前重试或加密导出应急副本。确认已在本机保存后仍应另存异机备份。
- **联网更新**　新版本切换前检查各工作台和驾驶舱的状态。提示有临时输入时，请先建档或明确放弃。校验离线文件内容，损坏时可联网修复。只更新公开资源。
- **现场与锁定**　手机安装提示移到首页，快录提交防连点。锁定停止扫码。「我的」可启用切到后台锁定及空闲 5 或 15 分钟锁定。访问口令仅限制界面入口，本机工程没有自动加密。
- **安卓与测试**　网页仍以浏览器存储为准。原生选图、附件镜像、文件导出和更新接口通过模拟宿主验证，未发布 APK。开发运行方法见下方。专项回归为 `tests/browser_quality168.py`、`tests/browser_save168.py`、`tests/browser_update168.py` 和 `tests/browser_field168.py`。

## 2026.12.26 V16.7 访问口令、联网更新与独立附件管理

首次使用请联网打开[工作台](https://1996-alt.github.io/)，输入访问口令。等[我的](https://1996-alt.github.io/index.html?view=admin)显示「离线包就绪」后即可断网。旧版用户请先加密导出重要工程。若仍显示旧版本，请在联网状态检查更新，下载完成后关闭全部本站窗口再打开。保留站点数据。

- **访问口令与安全**　默认仅本次会话有效。勾选「记住本机」后可在同一浏览器重复进入。公用设备请用完后点击顶栏锁形按钮退出。连续验证失败 5 次冷却 30 秒。「我的」内可验证当前口令后设置本机口令或恢复默认值。该操作会锁定同一浏览器的本站页面。公开静态站的本机门禁不提供服务器鉴权，不能防止下载公开文件。工程数据不会随版本检查上传，敏感备份请单独加密。
- **版本与联网更新**　在线时从同源读取 version.json，清单不进入离线缓存。在顶部提示中选择立即更新，或到「我的」手动检查、查看日志和刷新离线缓存。更新前请先完成表单录入和工程保存。仅切换校验通过的站点资源，保留工程与独立附件。未发布 APK，原生接口和宿主责任见 assets/coating-native.js。
- **工作副本附件**　主工程和工作副本使用不同的附件编号。编辑时可取消，确认保存后自动合并，写入失败时保留原记录并提示。工程、现场快录、缺陷照片和整改页面显示当前保存进度。项目清单和附件目录不携带照片正文，查看图片时再读取。工程文件沿用原有数据格式及大小限制，导出仍含完整照片。
- **工程数据管理**　可查看容量健康和原生能力，扫描孤立附件、清理已放弃的工作副本缓存。浏览器不能核实其他页面是否占用时保守保留副本。压缩大型附件前请先备份，确认压缩会有损地替换当前普通照片，已标注、关联对比或用作整改证据的照片受保护。
- **开发验证**　在仓库根目录运行 `python -m http.server 8000 --bind 127.0.0.1`，访问 `http://127.0.0.1:8000/`。改动公开资源后执行 `node tests/pack.cjs --write`，再运行 `node tests/pack.cjs` 及其他 tests/*.cjs。浏览器回归使用 Python、Playwright、Pillow 及 Chromium 或 Edge（BROWSER_CHANNEL=msedge）。逐项运行 tests/browser_*.py，均使用独立测试环境和合成工程，口令测试默认生成临时值。

## 2026.12.26 V16.6 方案 A 飞书工作台风格界面升级与深色模式

界面升级只改视觉与布局，不改计算、工程数据结构或本机存储格式。宽屏使用左侧分组导航、顶栏标题、浅色 / 深色切换和「+ 新建任务」。首页提供四列指标与待办 / 工具分区。手机继续使用原底部导航与全屏离线。驾驶舱在嵌入或独立打开时跟随同一主题。

- **验证**　运行 `node tests/pack.cjs`、既有 Node / 浏览器回归，以及 `python tests/browser_workspace.py`。测试只使用合成数据。

## 2026.12.25 V16.5 手机端体验与 PWA 全屏离线版

手机浏览器可直接使用。安卓 Chrome 可按提示安装；iPhone 请用 Safari 打开后点分享 → 添加到主屏幕。首次安装后请保持联网，待离线包就绪再断网。公开版继续只收录脱敏资料与计算工具。

- **安装与离线**　新增 `manifest.webmanifest` 与图标集，支持全屏 standalone。HTML 导航采用联网优先、离线回退缓存，并保留 `?calc=`、`?ck_*` 等查询参数。发现新版服务工作线程时会提示刷新。
- **手机操作**　窄屏提供底部快捷导航（资料检索 / 缺陷宝典 / 计算工具 / 工艺工作台 / 更多），输入框字号不小于 16px，并适配刘海安全区。安装提示可关闭，关闭后不再打扰。
- **兼容**　保留原 `#tabs`、计算深链、复制工具链接，以及 6 项计算器带入驾驶舱的横幅、高亮与撤销。工程数据结构仍为 V16.4.4。
- **验证**　运行 `node tests/pack.cjs` 与 `python tests/browser_pwa_mobile.py`。测试只使用合成数据。

## 2026.12.25 V16.4.4 数据底座增强版

建议先导出加密工程备份，再从[我的](https://1996-alt.github.io/index.html?view=admin)检查更新。下载完成后关闭全部本站窗口，重新打开原网址。请保留浏览器站点数据。

- **工作副本附件**　打开工程时复制一份独立附件到工作副本。工作副本内新增、标注、替换或删除照片只改工作副本记录，不改主工程附件编号。保存后把新附件提交到主工程；放弃修改或移出工作区只清理工作副本缓存。
- **容量与性能**　工程清单不再把照片正文写入列表解析。照片按缩略图延迟读取，项目、批次和试验列表支持分批显示与检索防抖。在「我的 → 工程数据管理」可查看按工程、工作副本和类型划分的附件容量、站点或原生配额、孤立附件扫描与清理、大型附件检查和压缩。
- **存储引擎**　浏览器默认使用 IndexedDB。若宿主提供 `window.CoatingAndroidBridge`、`window.AndroidStorage` 或 Capacitor 插件，则优先走原生读写、配额、选图和导出；失败时自动回退网页存储。公开桥接约定写在 `assets/coating-native.js`。
- **兼容**　首次打开会把 V16.4.3 及更早工程中的内嵌照片迁移到独立附件库，原记录保留到写入成功。导出和加密迁移仍生成含完整照片的工程文件。计算默认值与既有模块保持不变。
- **验证**　运行 `node tests/pack.cjs` 与 `python tests/browser_foundation.py`。测试只使用合成数据。当前交付为网页与 PWA，并为后续独立安卓应用预留原生存储接口。

## 2026.12.26 V16.4.3 批次协同与现场证据管理版

建议先导出加密工程备份，再从[我的](https://1996-alt.github.io/index.html?view=admin)检查更新。下载完成后关闭全部本站窗口，重新打开原网址。请保留浏览器站点数据。

- **工程与批次**　在「工程项目」按「有批次待办」或「有证据缺口」筛选。从待办进入原批次、试次或复核记录。多个待办可能来自同一批，受影响批次数单独统计。协同使用本机的负责人、期限和处理记录，未启用联网同步。
- **整改证据**　新复核记录锁定提交时的照片版本，修改标注或移除已引用照片后仍可查看原证据。历史记录未记录版本时单独提示。旧图缺失需记录处置说明，说明不会恢复图片。归档可查证据，PDF 附图需主动选择。
- **现场操作**　手机优先显示最新试次和下一步操作，可展开早期记录、筛选同工况、核对原料和计算来源，跨模块返回后继续填写。临时草稿请在原标签页恢复，关闭前先保存。
- **本地存储**　数据库备份按工程独立保存照片附件，多个修订共享相同图像。旧备份可在「我的 → 工程数据管理」按工程选择「整理历史附件」。处理过程中保留原记录直到写入成功。浏览器工作副本和导出包仍有完整照片及容量限制，清除站点数据会丢失本地资料。更换设备前请导出并核验备份。
- **验证**　使用 Node 运行 tests/pack.cjs 核查公开离线包，安装 Python Playwright 并设置 BROWSER_CHANNEL 为 msedge 后，运行 python tests/browser_evidence.py 验证模拟工程的证据追溯、去重、容量回退、手机及离线使用。当前交付为网页与 PWA。

## 2026.12.25 V16.4.2 批次数据一致性与现场防错版

从[工程项目](https://1996-alt.github.io/index.html?view=projects)打开工程，进入「批次管理」。升级前建议导出加密备份。在[我的](https://1996-alt.github.io/index.html?view=admin)点「检查更新」，待下载完成后关闭所有本站窗口，再重新打开。不要清除站点数据。工程、照片和试验数据继续保存在当前设备的浏览器中。

- **统计口径**　计划按首试计数。历史页同时显示批次数、试次数、按批平均和按试次平均。按批平均先求各批均值，再给每批相同权重。例如首批 1%、1%，次批 7%，按批为 4%，按试次为 3%。趋势可选跨批均值或同批时序，至少 12 个同条件数据点。旧项目保留显式关联，未关联的同名记录不自动合并，旧版趋势需要重新核算。
- **现场复测**　从具体试次发起「同批复测」。工况改变请选「调参验证」并填写原因。换料或更换原料批号时从详情选「换料新批」，重新确认用料和批号，可双向查看来源。点试次用料可按材料、已记录的物料码及原料批号精确查找。缺少批号时仅列候选，普通搜索仍支持模糊匹配。记录依赖现场确认，无法自动识别实物。
- **质量整改**　「单次规格核对」读取干涂量、湿膜厚度或缺陷率，可设单侧规格。单条数据不推算过程能力。超限后从异常发起复测，保存后返回原异常并带回复测证据。调参证据须再确认，复核仍需人工完成。变更规格保留历史，未决试次、已关联的待核测点及未关闭异常会提示跟进并限制正常结束。终止验证须记录原因，不表示合格。
- **手机与离线**　批次列表支持待办筛选、快速新建、扫码查询和返回原位置。批次信息的编辑草稿仅在当前标签页暂存，点「保存批次信息」后才写入工程。安卓宿主可调用 FieldSession.handleBack() 从批次详情返回列表，返回 false 时交由宿主继续处理。当前发布形态为网页和可安装的 PWA。

本地运行方式见下文。可运行 `node tests/pack.cjs`、`node tests/selection.cjs`、`python tests/browser_batches.py` 和 `python tests/browser_consistency.py` 复查离线包、统计口径、复测、整改、导入及移动端操作。测试只使用合成数据。

## 2026.12.24 V16.4.1 工程批次闭环版

在[工程项目](https://1996-alt.github.io/index.html?view=projects)打开工程，点「批次管理」。已安装用户可在[我的](https://1996-alt.github.io/index.html?view=admin)检查更新，等待下载完毕，关闭所有本站窗口后再打开。请先导出重要工程的加密备份，保留站点数据。

1. 在现场快录中扫码或从材料库加入用料，点「用料」核对原料批号。提交试验后可以按原料批号、物料码、牌号、计划或跟进人查找使用记录。改标签不会回写历史试验。每项用料记录的是提交时确认的信息，系统无法验证实物。
2. 打开「批次详情」设置跟进人、备注和跟进状态。选择某次「同批复测」可沿用工况与用料，须重新录入间隙、干面密度、缺陷率及判定。计划按首试计数，试次逐条保留。暂停或结束后请先恢复跟进。缺少唯一编号的旧记录可查阅，不根据同名批号推断复测关系。
3. 在 DOE 逐点录入的「关联现场试次」中选择同工程、相符配方的试次。未记录的固含、黏度、剥离力及测试条件仍须实测补录。带入值不一致时不能按关联记录保存。同一设计的不同测点不可复用同一试次。逐点记录和异常明细 CSV 可用试验编号核对来源。
4. 通过「关联质量分析」或将 DOE 逐点实测带入质量分析后进入「质量异常追溯」。湿膜、干涂量、缺陷率可选择同批后续试次，其他指标手填。填写整改说明，核对复测值后手动复核，超规格不能关闭。未设置规格时只能记录人工复核，不代表产品合格。发生重判、重新跟进等情况请复查批次待办。
5. 「缺陷照片」支持新建或更新最多 30 组 A/B 对比。整改记录可附同批对比及提交时结论。移除照片会移除引用它的对比组，并在历史记录提示照片缺失。PDF 默认不附照片，可另选一组有效对比或全部照片。单工程照片上限仍为 24 张，编码后合计不超过 1.8 MB。
6. 数据保存在当前设备和浏览器。换机请导出备份并在新设备导入。旧版 V14 和 V15.0 使用复制升级，V15.1 至 V16.4.0 可直接打开。请用新版打开含复测的工程。公开站不提供云同步。

开发验证可从仓库根目录运行 `node tests/pack.cjs` 和 `python tests/browser_batches.py`。浏览器测试沿用现场工具的 Playwright 环境，只使用合成数据。

## 2026.12.24 V16.4.0 现场操作增强版

已安装的用户请保存工程，在[我的](https://1996-alt.github.io/index.html?view=admin)检查更新，等新版准备好后关闭全部本站窗口并重开。不要清除站点数据。重要工程请定期导出加密备份。

1. 在[工程项目](https://1996-alt.github.io/index.html?view=projects)新建或打开项目，从首页「记试验」进入快录。手机顶部显示项目、批次和暂存状态，底部可保存草稿或提交试验。四项工况完整时可折叠。独立草稿仅在当前标签页暂存，请在建好工程后录入需要长期保存的数据。
2. 在试验页选「扫码用料」或「查材料」，核对牌号与批号后加入本次试验。每次最多 20 项，提交后从历史试验「用料与来源」回看快照。扫码绑定的批号只在关联当时写入，不改配方、不自动修改物性。新试验需重新确认用料。
3. 从试验前往材料库和计算页，可点「返回试验」。泵速供液、狭缝泵速和湿干膜换算支持读取适用工况、核对单位后带回试验。泵速供液取不含回流的净量，间歇涂布禁止按连续工况写回。工具可含默认算例，请逐项核对。干面密度、缺陷率等实测值仍需现场填写。
4. 带入全局或计算结果保留批号和用料，沿用上批或套用模板按新批处理。上述操作会清空实测、判定和说明，确认前可取消。普通草稿可用「撤回带入」恢复上一次输入。关联路线请按提示重新核对。配方或工况变化以及重复独立批号在提交时要求复核。
5. 在同一标签刷新试验页或从试验进入的材料、计算页面，已保存且修订一致的工程草稿自动恢复。重新启动可从首页「继续试验草稿」或项目列表打开。其他窗口修改、归档、损坏或存储失败时不自动覆盖。未提交标注仅在同一标签页暂存，重新打开原图标注时恢复。已修改的照片对比和缺失试验来源的结论默认排除出 PDF。

兼容旧工程，服务工作线程缓存 96 项公开资源。安卓端可复用现场返回接口 FieldSession.handleBack，当前仍为网页与 PWA。运行 node tests/pack.cjs 及 python tests/browser_session.py 验证离线包及现场流程，浏览器依赖同下。

## 2026.12.24 V16.3 现场实用性增强版

联网打开[工作台](https://1996-alt.github.io/)。已安装的应用请先保存工程，在[我的](https://1996-alt.github.io/index.html?view=admin)中检查更新。等新版准备好后关闭所有本站窗口并重新打开，保留站点数据。跨设备使用前请导出加密副本，确认新设备能恢复后再整理旧设备。

- **照片标注和对比**　在[工程项目](https://1996-alt.github.io/index.html?view=projects)打开「缺陷照片」，保存照片后点「标注」。每张最多 24 个箭头、矩形、椭圆或序号点。标注与已压缩的底图分别保存，可查看底图。两张照片可做 A/B 对照并交换位置，每工程保存最近一组。不同正式试验显示七项实测差值，缺陷率差按百分点计算。示例、同一条试验或缺少关联时仅对照照片。修改标注后请复核已有结论。
- **材料标签**　在[材料库](https://1996-alt.github.io/index.html?view=chem)的材料卡点「自定义标签」。每工程共用 200 个编码，可填写简称、批号并下载 PNG。二维码只包含物料码，标签图包含明文。到同一工程扫码或搜索「工程标签」后可回查材料并使用已有计算工具。请核对牌号，同一外部编码在不同工程中的含义可能不同。
- **现场试验模板**　在[试验录入](https://1996-alt.github.io/index.html?view=experiment)中填写四项工况或带入全局工况，进入「试验模板」保存，最多 40 个。套用时核对产品条件、配方版本和计划。确认后清空批次、间隙、干面密度、缺陷率、判定和备注，重新录入。路线关联与模板分开使用，示例标识随模板保留。
- **工程 PDF**　在[分析报告](https://1996-alt.github.io/index.html?view=analysis)中编辑报告标题，选择完整分析或省略逐条实测明细。默认不附图，勾选后可选全部图片或已保存的对比。导出为未加密 A4 图像版，分享前请检查内容。标注不能用于遮挡隐私，备份保留未标注底图。
- **兼容性**　保留现有工程键及数据结构，旧项目缺少新增字段时按空数据处理。照片、标签、模板和结论随工程在本机保存及迁移。新增交互使用触控、画布、本地二维码与文件下载能力，当前交付为浏览器及可安装的 PWA。

本地验证可在仓库根目录运行 `node tests/pack.cjs` 和 `python tests/browser_studio.py`。浏览器测试使用 Playwright、Chromium、Pillow、OpenCV、NumPy 和 pypdf，设置环境变量 BROWSER_CHANNEL 为 msedge 可选用本机 Edge。仅使用合成数据。

## 2026.12.24 V16.2 现场应用版

已安装应用的用户请先保存工程，联网打开[我的](https://1996-alt.github.io/index.html?view=admin)并检查更新。等到「新版已备好」后关闭全部本站窗口再重新打开，无需清除站点数据。首次打开请等待离线包就绪。

- [工程项目](https://1996-alt.github.io/index.html?view=projects)中打开工程，在「缺陷照片」拍摄或选择照片，填写缺陷类型、位置、关联试验和说明。也能从质量追溯或刚保存的试验进入。记录按试验编号关联，清空试验后照片仍在工程中。每张原图不超过 20 MB，保存为最长边 1280 像素以内的压缩 JPEG，每工程最多 24 张，编码后合计不超过 1.8 MB。浏览器剩余空间不足时请先整理工作区。
- [材料扫码查询](https://1996-alt.github.io/index.html?view=chem)支持相机、图片和手动输入。在系统浏览器中授权相机，将 CAS 或牌号码完整放进画面。未匹配的物料码可在当前工程中手动绑定、查询和解除。按标签、CAS 和厂家资料确认牌号后，再通过材料卡片「带入计算」。扫码使用本地 [ZXing JS 0.21.3](https://www.npmjs.com/package/@zxing/library/v/0.21.3)，随包许可证位于 assets/zxing-0.21.3.min.js 文件开头。解码器仅在启用扫码时加载，不打开编码中的网址。
- [现场快录](https://1996-alt.github.io/index.html?view=experiment)可从全局或同项目、同产品条件、同配方和同计划的未绑定路线正式试验预填四项工况。关联路线使用原有重新带入功能。理论供液按单面连续涂布换算。请核对线速、供液、幅宽与湿厚，再实填间隙、干面密度、缺陷率及判定。示例不并入正式评价。
- [报告](https://1996-alt.github.io/index.html?view=analysis)中选择「下载 PDF 报告」生成 A4 图像版文件，最多 120 页。默认不附照片。可勾选全部工程照片并附上关联批次、位置、备注。需要选取文字时可使用原打印功能。
- 照片和编码随项目备份、复制及迁移，模板不带现场记录。现场图片在设备上重新编码，不保留原图元数据。画面本身可能包含敏感内容，请先检查。浏览器数据、普通工程文件、PDF 和历史备份均为明文，设备间迁移请用加密导出。当前版本仍为 PWA。
- 现场专项测试使用 Python、Playwright、OpenCV、Pillow 与 pypdf，运行 python tests/browser_field.py。包含合成标签、模拟摄像头、离线查询、备份校验、PDF 分页和照片关联。真机相机权限、对焦、图片格式和保存行为仍需按设备验证。

## 2026.12.24 V16.1 本机数据库与工程迁移

打开[我的 / 数据管理](https://1996-alt.github.io/index.html?view=admin#storageCenter)，或从[工程项目](https://1996-alt.github.io/index.html?view=projects)进入「备份历史」。更新时先保存工程，在「我的」检查更新。新版准备好后关闭所有本站窗口再打开，保留浏览器站点数据。

- 工作区保留原来的本机存储键。V15.1 至 V16.0 工程直接打开，启动时自动补备份。V14、V15.0 请先在工程列表复制升级，原件不变。损坏或不匹配的项目不会自动覆盖。
- 每次成功保存后，程序异步校验并备份到 IndexedDB。每个工程轮换最近 5 个自动版本。重要节点用「保留备份」固定，不参加自动轮换。可将历史版恢复为独立工程，或直接加密导出该版。数据库不可用时仍可单独导出项目，恢复可用后请点「重新核对」。
- 切换到临时工作区并关闭其他编辑窗口后，选「移出工作区」可在核对最新备份后释放工作区容量。仅在数据库的工程不参与计算和待办，选「放回工作区」按原编号启用。工作区删除不会清空已完成的数据库版本。手动删除历史备份无法撤销。
- 批量换机时先保存，勾选已核对工程，选择「加密迁移」并妥善保管口令。新设备点「导入迁移包」，核对清单后整批导入数据库，再放回工作区。每项生成新编号。迁移包仅含所选工程的最新版本，明文总量不超过 24 MB，单工程不超过 6 MB。独立试验、路线和设置请另做常规备份。
- 本机工作区、数据库和离线包由当前站点使用，清除站点数据可能一并丢失。工作区和本机备份均未加密，离线包只缓存公开程序和资料。请另存加密文件并确认可读。容量显示按工程文本统计，浏览器站点用量为估计值，工作区有独立上限。

沿用下方本地预览与回归命令。运行 python tests/browser_storage.py 检查跨浏览器迁移、回滚、容量不足、备份恢复及版本保护。

## 2026.12.24 V16.0 移动应用版

从[安装与本机备份](https://1996-alt.github.io/index.html?view=admin)查看安装提示和离线包状态。手机底部可切换首页、材料库、计算、工程和我的，左上角保留全部工具。宽屏沿用原工作台。用安卓 Chrome / Edge 的安装菜单，或 iPhone Safari 的分享菜单添加到主屏幕。首次从桌面图标打开时请保持联网，确认「离线包就绪」后再断网。外部资料链接仍需网络。浏览器如不提供安装选项，仍可访问网页。

- 在[工程项目](https://1996-alt.github.io/index.html?view=projects)打开 V15.1 至 V15.3 项目，V14、V15.0 保留原件并复制升级。存储仍按浏览器和设备隔离。安装前建议逐项「加密导出」，在新环境用「导入项目副本」选择 .coat。恢复不会覆盖原件。单工程明文最大 6 MB，口令至少 12 个字符，遗失无法重置。
- 加密只保护 .coat 工程文件。本机存档、常规备份、原 JSON 导出和报告仍为明文。请避免输入涉密信息。常规备份和单独导出的工程覆盖范围不同，迁移时都要检查。持久存储须浏览器授权，卸载、清理数据前仍须自行备份。
- 离线包只缓存审核过的静态资源。检查更新可重试缺失文件，新版完整下载后保存工作并关闭所有本站窗口再打开。安装到桌面不需要单独账户。若浏览器删除了全部站点存储，请重新联网打开并从备份恢复。
- 本地预览用 `python -m http.server 8080 --bind 127.0.0.1`，访问 http://127.0.0.1:8080/ 。发布前检查 sw.js 中的文件清单，修改静态资源后运行 `node tests/pack.cjs --write` 和 `node tests/pack.cjs`。安装 Playwright 后可运行 `python tests/browser_mobile.py`、`python tests/browser_workflow.py` 和 `python tests/browser_vhb.py`。测试使用临时浏览器环境与虚构数据，使用 Edge 时将 BROWSER_CHANNEL 设为 msedge。

## 2026.12.24 V15.3 配方选型、反推、评价与工程总结

1. 打开或新建本机工程，在[配方智能选型](https://1996-alt.github.io/index.html?view=selectmix)按涂层体系、用途及物性筛选有公开来源的材料。候选按资料证据排序，须核对牌号、黏度测试条件及基材适用性。可将有计算数据的材料按自填投料量写入配方综合计算，再保存方案并采用。双组分固含反算仅核对质量平衡，不代表推荐用量或相容性。
2. 在[工艺参数反推](https://1996-alt.github.io/index.html?view=reverse)读取工艺窗口，可增加订单净运行时长、有效烘程与最低停留时间。合格面积按面积良率折算，净时间不含停机。核对供液和线速可行区间后再预览写入。停留时间不能代替干燥验证。
3. 采用配方版本后保存正式试验，在[试验结果评价](https://1996-alt.github.io/index.html?view=evaluate)设定干涂量、允差与缺陷率，可加线速和原料成本限制。按版本、配方、路线、幅宽、线速、湿厚、间隙和流量分组，至少两个不同稳定批次才可优先复验。请记录路线，未指定路线的记录可能归在同一组。示例不参加，关联异常未关闭会阻止推荐。成本按版本报价及当前目标、良率和备料加成重算。
4. 在[工程总结](https://1996-alt.github.io/index.html?view=analysis)复核配方来源、工况、试验及待办，下载文本到本机。工程和报告可能含报价及工况，文件未加密，请自行妥善保存。页面不上传项目数据。

V15.1 和 V15.2 沿用原本机存档，V14、V15.0 通过副本升级。建议先导出项目留存，切换浏览器或设备需手动导入。

## 2026.12.24 V15.2 跨项目待办与归档检查

- 在[工艺驾驶舱](https://1996-alt.github.io/)或[工程项目](https://1996-alt.github.io/index.html?view=projects)选择「跨项目待办」，按到期日、工程、工作类型、跟进人及示例状态筛选。支持搜索批次、计划、点号和异常序号（如 #19）。切换工程前会要求确认，待办只读取当前浏览器中的工程，不连接云端。
- 每份未完常规计划、未完 DOE、待重算分析和未关闭异常点各计一项。日期按本机日历和任务自身的截止日或复测日判断。驾驶舱的剩余批次、已核点数仍按实际数量显示。示例会标记并参与归档检查，筛选只影响清单显示。
- 在当前项目选择「归档检查」可定位未完事项。来源实测改动后，即使已切换指标或清空质量输入，也须从原设计重新带入和分析。原分析保留供追溯。归档和中止项目保持只读，可查看封存时的未完事项。
- 沿用 V15.1 的本机存储格式和 JSON 格式。V15.1、V15.1.1 工程可直接打开。V14、V15.0 分别选择「复制为 V15 并打开」「复制升级到 V15.2」，原件保留。请在原浏览器操作，定期导出并妥善保管未加密的备份。
- 本地预览可在仓库根目录运行 `python -m http.server 8765 --bind 127.0.0.1`，访问 `http://127.0.0.1:8765/`。浏览器回归使用 Playwright 和 Edge，设置 `BROWSER_CHANNEL=msedge` 后分别运行 `python tests/browser_workflow.py` 和 `python tests/browser_vhb.py`。

## 2026.12.23 V15.1.1 三层供胶

打开[计算工具 → 涂布头 → VHB 三层供胶](https://1996-alt.github.io/?view=calc&calc=vhb)，可按目标厚度反算三路泵速，或按泵速、实测流量核对湿厚。全局参数仅可预览带入涂宽和线速。初值为虚构算例，实际泵排量、修正系数与固化厚度保留率需自行校核。仅供离线试算，不连接设备。

当前各层输入随工程草稿保存。命名的规格配方库独立于工程，保存在本站当前浏览器，跨工程手动调用。可在单文件计算器导出配方 JSON，再在本站工具中导入。两处存储互相独立，导入文件与备份均未加密，请只使用非涉密数据。

「个人云版」在新窗口打开仅限站主访问的独立配方库。公开版只提供入口，不自动上传本机数据。站主在电脑和手机登录同一 ChatGPT 账号，在云版保存和调用配方。首次迁移请在本机版的「管理与备份」中导出全部，再到云版导入 JSON。只在云版保存的配方会跨设备同步，未保存的表单不会跟随同步。

## 2026.12.23 V15.1 工程管理

1. 在[工程项目](https://1996-alt.github.io/index.html?view=projects)新建工程，或对 V14 选择「复制为 V15 并打开」，对 V15.0 选择「复制升级到 V15.1」。请在原设备、原浏览器打开，旧项目原件保留。也可以导入可信的单项目 JSON（不超过 6 MB），每次生成独立副本。
2. 填写目标、阶段、负责人代号和截止日期。可从模板复用工况、计划批次数和 DOE 因子设置。新模板不携带配方、价格、实测数据和处理备注。
3. 在[配方对比](https://1996-alt.github.io/index.html?view=compare)保存配方，查看版本记录、差异和来源。移出对比区不会删除已保存的版本。应用版本后再安排试验，历史未绑定版本的记录请人工核对。
4. 在工程内新建常规计划，点「录入试验」。草稿按计划隔离，提交正式批次后更新进度。DOE 自动列入计划，可从驾驶舱续录。示例设计单独标注，归档检查也包含这些设计。
5. 出现异常后从「进入复核」登记处理及复测。修改规格或相关测量后重新分析，核对重判结果和历史。归档前须处理未完成计划、点位草稿、方法冲突、待处理异常和待重算分析。归档或中止后只读，重新开启会生成副本。
6. 数据保存在当前浏览器，不跨设备同步。项目 JSON 未加密，清理网站数据前请导出。只使用公开、非涉密资料。

本地预览可在仓库根目录运行 `python -m http.server 8765 --bind 127.0.0.1`，访问 `http://127.0.0.1:8765/`。本地预览和线上网址使用独立的浏览器存储。

## 2026.12.23 V15.0 数据一致性

- 从[工程项目](https://1996-alt.github.io/index.html?view=projects)打开已保存的项目。V14 原件只读，选择「复制为 V15 并打开」继续编辑。导入 V14、V15 JSON 均创建新副本。未归属工程的记录不会自动迁移。
- 项目名称、产线、阶段、计算草稿和试验点草稿一起保存。实测和复核仍需正式提交。工艺换算与记录、狭缝及产线孪生输入随项目保存。仿真结果需重算，内嵌驾驶舱在项目内仅临时模拟，切换或刷新前请单独导出。
- 订单变更在全局参数中预览。历史 DOE 可只读查看或只应用工艺条件，保留本单面积、良率、湿料单价与备料加成。V15 新建且带订单的设计另可将当时的工况与订单复制为独立项目。新项目不复制实测记录。
- DOE 逐点数据不能作为连续样本。修改原试验后请重新带入，核对规格后再分析。黏度与剥离力需逐点填写温度和一致的测试条件。关联试验的参数或配方版本未核实时只作历史参考。分析报告另外提供全部归档异常点 CSV，省略自由文本备注。
- 产线孪生加工成本按一件对应一卷估算。等效卷数取工位节拍产出与线速乘班次分钟再除以卷长两者中的较小值。未含良率与物料，整单成本请使用能耗与综合成本模块。
- 仅使用公开、非涉密数据。工程不上传，保存在本机当前浏览器，JSON 未加密。请定期导出并避免多个窗口同时修改同一项目。

## 2026.12.22 V14 工程管理

- 从工作台打开[工程项目](https://1996-alt.github.io/index.html?view=projects)，可新建空白项目，也可把当前工况和分析建档。按项目名称、编号、产线、产品条件和阶段查找。相同产品条件的多个工程分别保存。切换顶部产品条件前会提示退出项目。
- 建档后在当前浏览器自动保存工况、材料筛选条件、工具草稿、配方对比、优化、路线、试验、DOE 和质量记录。重新打开网页时默认进入临时工作区，请从「工程项目」列表打开已保存项目。独立路线、历史试验和独立仿真记录保持各自存储，不自动合入新工程。
- 在「智能试验设计 DOE」生成计划后按点录入实测工况、批次和响应。手机可连续录入。计划与实测有偏差时先核对并说明，全部确认后计算效应。历次修改可在点内查看，也可下载逐点 CSV。重新生成的设计和早期版本均可从「历史试验对比」打开。批量响应与逐点记录独立。
- 质量数据可关联同项目试验，也可由 DOE 逐点带入。[质量异常追溯](https://1996-alt.github.io/index.html?view=trace)保留原始读数、工况、异常类型和复测记录，支持按现象检索。复核完成需要复测，有规格时读数必须在规格内。复核仅代表人工记录状态。多工况 DOE 只对照规格，不参与控制图判异、过程能力和趋势预测。
- 工程保存在本机浏览器，未加密。请只用非涉密数据。更换设备、清理浏览器数据或接近容量上限前，请逐项导出工程 JSON。常规设置备份不含工程。仅导入可信的 V14 工程文件（单份不超过 6 MB），校验后创建独立副本。请避免多个窗口同时编辑同一工程，遇到版本冲突先导出副本再重新打开。

## 2026.12.22 V13 联动修复

- 在「全局参数」填写合格面积、面积良率、湿料单价和备料加成。旧算例默认良率 100%。先按良率折算毛涂布面积，再算涂布量和运行时间。加成只增加备料和原料费，时间利用率只影响排产占用。
- 订单、胶料成本和配方综合计算可在预览后跟随全局订单。手动修改已带入的字段会暂停跟随。配方单价按各原料独立核算。比较条件原先与订单一致时随订单修改更新，已失效的优化需重新计算。两行留膜比例相同的配方额外比较占比区间内的候选，离散采样不保证覆盖全部可行解。
- 路线估算和路线报告已并入当前页。月目标填毛面积，单笔订单面积不自动代替月产能。通过左侧导航切换，保留当前页的分析、配方、试验表单和计算草稿。顶部数据状态可查看最近保存时间。临时工作区刷新前请先建档或导出报告。
- 产品、基材、涂层体系共同区分工作区。同条件下修改价格、面积、良率或加成保留质量读数，改变实质工况后可只读查看原读数。历史试验的缺条件记录和带标记的示例单列。能耗按当前条件重算，DOE 和敏感性按有效校核输入复核。
- 公开静态站无登录。独立产线仿真及工艺记录仍沿用各自的存储。请勿录入保密数据。

## 2026.12.22 工程分析更新

- [工艺驾驶舱](https://1996-alt.github.io/index.html?view=dashboard)作为无参数首页，汇总同工况的供液、涂布、分区热量、质量提示与订单成本，单独列出同产品的方案和试验。无设备连接。可用「预览虚构工况」验证换算。
- [智能试验设计 DOE](https://1996-alt.github.io/index.html?view=doe)支持 2–4 个因素、1–3 次角点重复和 0、3 或 5 个中心点。可参考敏感性选择因素，检查已匹配的窗口和分区干燥条件。按编号输入实测响应或匹配同产品试验，计算主效应、两因素交互和中心偏差。设计参考 [NIST 全因子设计](https://www.itl.nist.gov/div898/handbook/pri/section3/pri3331.htm)和[中心点安排](https://www.itl.nist.gov/div898/handbook/pri/section3/pri337.htm)。
- [能耗与综合成本](https://1996-alt.github.io/index.html?view=energy)按合格面积和良率求毛面积，再按毛面积算用料、工时与电气费用。备料加成只用于采购量。可选择实测功率和用气流量，或根据已核对的分区热量估算全电加热。填写的成本项决定核算范围。
- [多目标配方优化](https://1996-alt.github.io/index.html?view=multi)比较已有方案或在成本优化边界内生成候选。可选成本、理论脱除量、固含偏差、挥发需热和实测黏度偏差。筛选仅对本轮候选有效。入围配比需重新验证物性与性能。
- 通过同一页的侧栏切换功能，工艺分析报告自动汇总。分析和导出均在浏览器本地完成，刷新前请导出所需结果。

## 2026.12.22 更新

- [配方成本优化](https://1996-alt.github.io/index.html?view=optimize)从配方综合计算加入方案。按每行到货价、湿料质量占比上下限和总固含范围，在相同干涂量、面积与备料加成下比较原料费。默认锁定原配比。配比变更后不沿用原密度，需另核性能与反应配比。
- [工艺敏感性分析](https://1996-alt.github.io/index.html?view=sensitivity)读取当前全局参数，逐项施加相对扰动，比较供液、膜厚、成本和理论脱除量等结果。热量指标需先核对并带入分区干燥能力。
- [历史试验对比](https://1996-alt.github.io/index.html?view=history)从原浏览器读取已保存试验，支持按路线、判定、批次筛选并比较两条记录。新记录附上当前产品条件，旧记录保持原样。缺少产品条件的记录单独查看。
- [质量趋势预测](https://1996-alt.github.io/index.html?view=trend)从已分析的质量指标或筛选后的同产品试验带入 12–2000 点。用最多 24 个滚动起点比较末值延续、窗口均值和线性趋势的平均绝对误差，外推 1–3 步。方法参见 [OTexts 预测方法与时间序列交叉验证](https://otexts.com/fpp3/toolbox.html)。仅用于短期观察。
- 以上结果自动进入工艺分析报告。请通过同一页面的导航切换，刷新会清空未保存的分析。历史试验仍保存在当前浏览器，分析工具不上传输入。

## 2026.12.21 更新

- [配方方案对比](https://1996-alt.github.io/index.html?view=compare)从配方综合计算加入最多四份快照。统一干涂量、面积和备料加成，比较湿料、理论脱除量与成本。核对方案后可带入全局参数。
- [工艺参数反推](https://1996-alt.github.io/index.html?view=reverse)由目标干膜、密度和质量固含反推湿膜，再按试机边界、波动和可选的供液与分区干燥约束筛选线速。预览后将试算中点写入全局参数，在工艺窗口复核。
- [质量数据分析](https://1996-alt.github.io/index.html?view=quality)按测量指标分别粘贴 2–2000 个连续读数，结合规格查看单值图、移动极差图、超差序号和能力指数。示例仅用于验证功能。
- [工艺分析报告](https://1996-alt.github.io/index.html?view=analysis)自动汇总同产品方案和当前工况的计算、质量分析与核对事项，可下载文本或用浏览器打印。请在同一页内通过菜单切换，刷新或重新打开链接会清空未建档的分析。导出前请检查方案代号和异常读数。

- [配方综合计算](https://1996-alt.github.io/index.html?view=calc&calc=glue)支持最多 8 行原料。用空白模板从材料库选行，按批重或订单净面积放大，选填各行单价。可只算质量或用实测混合湿密度换算。反算补料独立列出。Excel 仅交换投料与固含，单价、密度和挥发组成需另核。
- 从配方结果选择「将配方用于全局参数」，核对涂宽、速度及挥发组分，在干燥能力和[工艺窗口](https://1996-alt.github.io/index.html?view=calc&calc=window)依次预览并应用。试机矩形和波动带按单面连续涂布分析。联合热量校核采用湿膜上限，不能据此确定安全线速。
- [缺陷智能诊断](https://1996-alt.github.io/index.html?view=defect&sec=diagnose)按现象、形态和首次发现环节检索，显示吻合依据和同工况的计算提示。规则匹配结果仅作排查线索。可跳回原条目、材料初筛与相关工具。
- 桌面版左侧按工作台、资料、计算、质量、产线、报告、设置分组。手机可从左上角展开导航。页头保留产品、基材、涂层体系和数据状态。
- 路线估算按有效幅宽、月工时与开机率反推线速，按湿膜厚度和密度计算供液量。保存后可带入试验。报告只列出同一次估算关联的批次，可打印或导出 JSON。
- [智能选型](https://1996-alt.github.io/index.html?view=chem&sec=selector)可按用途、基材关键词、固含、黏度和适用计算工具筛选。点击「用作涂液」校核参数，按需保存并打开工具。只有确认供货液可直接涂布时才采用其固含。全局参数和工具草稿在临时工作区刷新后清空。用「预览带入」核对差异后应用。
- [分区干燥能力](https://1996-alt.github.io/index.html?view=calc&calc=capacity)按挥发组分质量份、各区净功率和最低停留时间筛查瓶颈。可从混合溶剂、批次计算、残留拟合的结果处更新全局参数。默认值仅供验算，热量模型不能判定残留或安全线速。
- 50 项计算工具增加了输入验证和数值测试。区分质量固含与等效体积固含、体积与质量流量、烘箱与 RTO 的换算条件。6 个工具支持带入驾驶舱，带入的字段会逐个列明。驾驶舱单独按其目标产能计算线速。
- [材料库](https://1996-alt.github.io/index.html?view=chem)共 800 条，含 65 种溶剂、49 种原料、167 条树脂、44 条固化剂、119 条助剂、57 条颜料、76 条填料、50 条光引发及协同产品、48 条活性稀释剂、83 条 UV 树脂及 42 类膜材。[牌号 TDS](https://1996-alt.github.io/index.html?view=chem&sec=__tds)包含 645 张牌号与系列卡和 8 张关联索引。可按 CAS、中文名和缩写查找。原系列名称保留为检索别名，具体数据仅限卡片标题中的牌号。
- 展开材料卡可查条件和原始出处。830 条结构化物性包括同一指标的不同试验条件、对照值和换算值。其中溶剂 638 条，原料 163 条，助剂和树脂 29 条。602 张牌号与系列卡另列 2114 个规格、性质及应用字段，与材料库共享记录。
- [光引发剂与协同产品](https://1996-alt.github.io/index.html?view=chem&sec=initiator)按 [IGM 8 版](https://www.igmresins.com/PDF/IGM_General_Product_Guide_8.pdf#page=4)及 [7.1 版](https://igmresins.com/PDF/IGM_General_Product_Guide_7_1.pdf#page=4)逐项标注。吸收峰只带入光子能量换算。算曝光量或反算线速须另填辐照度及有效照射长度。
- [活性稀释剂](https://1996-alt.github.io/index.html?view=chem&sec=diluent)和 [UV 树脂](https://1996-alt.github.io/index.html?view=chem&sec=uvresin)可按牌号查原厂文件。32 条支持标称双键当量，41 条可带入表面张力并另填实测接触角。31 款预混商品可按质量拆分，须先核实百分比口径。SR399 官能度与品名冲突，SR368 D 缺标称分子量，两者不带入当量。Photomer 5419、6633、6648 的黏度数据或测试温度存在不同版本，默认手填，可按来源单独选值做单位换算。
- 32 项计算工具可从材料库带入参数。先选工具与目标字段，再点“带入计算”。混合溶剂计算可传递密度、组分和估算的气相参数。含水混合物仅传递密度。商品固含按供货态标注，溶剂黏度仅作单位换算，环氧当量范围须另填实测值。
- 驾驶舱按实际涂布宽核供料，合格日产受瓶颈线速约束，统一干燥模型速度单位及残余基准。超出模型范围的反标不覆盖原参数。纯溶剂数据无法确定膜内扩散和设备传质系数，故不会自动覆盖驾驶舱模型。
- 数据存放在当前浏览器。设置页支持导出和还原路线、试验、工艺记录、狭缝仿真、最近工具及牌号选择。独立驾驶舱的保存内容不在此备份中。换设备前请导出所需记录，妥善保管导出的文件。请勿在公开站输入机密数据。

## 水性涂布和材料对比

- [水性材料](https://1996-alt.github.io/index.html?view=chem&sec=water)按用途汇总 187 条已有和新增记录，含 58 条树脂及复合胶、46 条压敏胶与基料、83 条助剂。本次分别新增 47、36、62 条。水性适用并不保证供货品无溶剂。支持按厂商筛选和多词搜索，牌号可勾选 2 至 4 项对比，材料和 TDS 卡片每次显示 36 条。
- [水性涂布量](https://1996-alt.github.io/index.html?view=calc&calc=watercoat)可从 104 条水性树脂和压敏胶带入。按干涂量反算时，固含上限对应湿涂量下限。只有规格范围的 Sancure 牌号不取中点。固含区间 38% 至 42%、湿涂量 50 g/m² 时，干涂量为 19 至 21 g/m²。
- [成膜温差](https://1996-alt.github.io/index.html?view=calc&calc=mfft)可从 29 张卡带入数值或区间，必须补填实测最低湿膜温度。原表只有单侧界限时不带入。测试口径见 [ISO 2115](https://www.iso.org/standard/6910.html)。
- [批次物性](https://1996-alt.github.io/index.html?view=calc&calc=batch)区分原液与固态树脂。TO125 没有可确认的原厂实体密度。按实测净重与实体体积计算，仅用于该样品的质量与体积互换。
- [IGM 7.1](https://igmresins.com/PDF/IGM_General_Product_Guide_7_1.pdf#page=11)和 [IGM 8](https://www.igmresins.com/PDF/IGM_General_Product_Guide_8.pdf#page=11)及产品页分别列示。Photomer 5419、6633、6648 的来源选择只用于换算，不作批次验收依据。
- 原厂例表包括 [BASF 乳液和压敏胶](https://www.basf.com/dam/jcr%3Ab7ad4fde-2270-35e1-8a29-ebdb7ab8bba6/basf/www/us/documents/en/general-business-topics/dispersions/adhesives/2024_BASF_Adhesives_Brochure_8-5x11_DIGI.pdf#page=8)、[Covestro 水性聚氨酯](https://solutions.covestro.com/-/media/covestro/solution-center/brands/downloads/imported/1557228814.pdf#page=14)、[ToyoChem BPW 6627](https://www.artiencegroup.com/ja/products/pdf/BPW_6627.pdf#page=1)和 [Evonik Wet 270](https://products.evonik.com/assets/or/ld/Wet_270_TDS_EN_EN_TDS_PV_52006235_en_GB_WORLD.pdf#page=1)。

### 后续升级建议

1. 优先把各厂商的温度、转子、转速、试验时间、干湿基准和地区版本拆成可筛选的独立字段。对比时突出试验条件差异，来源冲突继续保留原值。
2. 给涂布量、供液、烘干和成本增加同一工况的联动预览。切换材料时先列出将更新和需实测的字段，区分水与有机挥发物。
3. 用公开算例串联试验、缺陷和报告，导出时列明单位、公式、来源版本与手填项。优先补足手机端长表对比和低带宽加载测试。

## 功能性助剂、颜料与填料

- 本版新增 110 条公开材料记录。[助剂](https://1996-alt.github.io/index.html?view=chem&sec=additive)补充 25 款抗氧剂、光稳定剂、润湿分散剂及蜡等。[颜料](https://1996-alt.github.io/index.html?view=chem&sec=pigment)新增 56 款，并能找到原有的 8 款钛白粉。钛白粉同时保留填料入口，总数按唯一记录计算。
- [填料](https://1996-alt.github.io/index.html?view=chem&sec=filler)增加 3 个硅质土牌号和 [HPF 目录](https://www.hpfminerals.com/de/broschueren/produktuebersicht/2-produktuebersicht/file#page=30)的 26 条系列选型记录。系列中位粒径区间不能当作单一产品的粒度分布。
- [批次物性换算](https://1996-alt.github.io/index.html?view=calc&calc=batch)可将手填净重与体积折算成不挥发分和湿液密度。只在适用时转入涂布、泵速、稀释等 8 个工具。没有可靠实测值的 ETERAC 7085 默认留空。样品数据仅留在当前页面。
- [酸值换算](https://1996-alt.github.io/index.html?view=calc&calc=acid)按输入质量基准计算等效 KOH。TO125 在 [WO2019031227A1](https://patents.google.com/patent/WO2019031227A1/en) 与 [JP4325951B2](https://patents.google.com/patent/JP4325951B2/en) 中分别为 0 和 2 mg KOH/g。两条样品记录仅作对照，酸值与密度均需手填。
- [吸油量换算](https://1996-alt.github.io/index.html?view=calc&calc=oil)区分按质量报告的颜填料吸油量和按体积报告的炭黑 OAN。不得将振实密度带入颜填料体积浓度。部分厂商对自动下载有限制，可按材料卡片中的厂家、牌号与页码核对原表。

## 树脂、固化剂与助剂

此前新增 40 个牌号，同时把原有 43 张相关牌号卡纳入材料分类。两处使用同一组数据。按牌号、厂商或功能检索，展开“牌号物性与出处”可查看条件和来源，进入 TDS 可对比最多 4 个牌号。所有选项只提供物性参考，未预设材料搭配。

| 分类 | 新增牌号 | 用法与依据 |
| --- | --- | --- |
| [树脂](https://1996-alt.github.io/index.html?view=chem&sec=resin) | 17 个，涵盖丙烯酸、聚氨酯分散体、聚酯多元醇及双酚 A/F 环氧树脂 | [BASF Joncryl 74-A](https://download.basf.com/p1/8a80824f99704a54019971b1d0dd0581/en/Joncryl_74-A#page=1) 采用 145 ℃ 不挥发分 48.5% 和 25 ℃ 密度 1.03 g/cm³。仅在供货液直接作为涂液时联用两者，湿液密度不代替干膜密度。 |
| [固化剂](https://1996-alt.github.io/index.html?view=chem&sec=hardener) | 11 个，涵盖多胺、胺加成物及聚异氰酸酯 | [Huntsman 欧洲手册](https://www.huntsman.com/docs/Documents/Coatings_and_Construction_Components_%28EU%29.pdf#page=14) 与 [Evonik ANCAMINE 2765](https://products.evonik.com/assets/em/ea/Ancamine_2765_EMEA_TDS_EN_EN_TDS_PV_52042420_en_GB_EMEA.pdf#page=1) 补充 7 个活泼氢当量。EEW 区间只提示上下限。 |
| [助剂](https://1996-alt.github.io/index.html?view=chem&sec=additive) | 12 个，涵盖润湿分散、流平、消泡和流变助剂 | [BYK-346](https://www.byk.com/ja/service/downloads/technical-data-sheets?ai%5Bb_rbdownload%5D=download&ai%5Bb_rbmedia%5D=3791#page=1) 有效成分 52%，150 ℃、10 分钟的不挥发分 45%。换算时分别选取，仅后者可作固含近似。 |

- [聚氨酯当量](https://1996-alt.github.io/index.html?view=calc&calc=pu)可分别带入树脂与固化剂。按 [Arkema 的当量关系](https://coatingresins.arkema.com/assets/arkema/TDS_SYNOCURE%C2%AE%20862%20X%2060%20MY_MDM-18004-00-WW_en_WW.pdf#page=2)计算。按固体计的 [Archsol 8563](https://products.whchem.com/store/whchem/product/archsol-r-8563) 需乘供货固含，按供货态计的 [Desmophen 670 BA](https://solutions.covestro.com/en/products/desmophen/desmophen-670-ba_000000000000452580) 无需重复折算。试算覆盖 7 种树脂与 7 种具有 NCO 单值的固化剂。水、其他活泼氢与副反应不在模型内。HT-100 手册 NCO 仅列范围，需填入批次值。黏度按第 8 版技术表的上下限换算。
- [助剂换算](https://1996-alt.github.io/index.html?view=calc&calc=component)支持按有效成分、不挥发分或质量固含正算和反算。切换口径后需重新选取或填写含量。有效成分无法直接确定留膜量。余量不能直接判作 VOC。

## 压敏胶、增粘树脂与填料

- 上一版新增 82 张牌号卡，包含 28 款压敏胶、13 款增粘树脂及 41 款颜填料。另将已有的 5 张填料卡纳入材料检索。各牌号的详情与计算器均保留来源。
- [万华 HT-100 第 8 版存档](https://video.ceultimate.com/100009_2012105017/TDS_WHPCS_0005_WANNATE_HT-100_EN.pdf#page=1)列明 25 ℃ 黏度 1750–3250 mPa·s。[安原 TO125](https://www.yschem.co.jp/pdf/pdf_resin.pdf#page=2)的软化点为 125 ± 5 ℃，黄度指数 YI ≤40。[PZ-28 产品页](https://polyaziridine.com/products/pz-28/)和[旧技术表](https://polyaziridine.com/wp-content/uploads/2014/12/PZ-28-Spec-Sheet.pdf#page=1)的氮丙啶含量上限分别为 6.5 和 6.6 meq/g。[规格区间换算](https://1996-alt.github.io/index.html?view=calc&calc=bounds)采用产品页上下限，批次另核。[长兴 7085](https://www.eternal-group.com/CN/ProductPage?AttributeID=ATT2023060700046&CategoryID=PC2023060200001)无定量固含、密度及黏度，输入框留空。
- [综研 SK Dyne](https://www.sokenchem.com/jp/product/PSA/protection/)的不挥发分与 [BASF 标签用压敏胶](https://dispersions-resins.basf.com/dam/jcr%3A91f3e93b-8c47-3555-b5ff-e03378097ee2/basf/dispersions-resins/adhesives/BASF_PSG_Haftklebstoffe_RZ_Web.pdf#page=5)的固含分开标注。热熔胶和分散体黏度单位不同。[增粘树脂干基换算](https://1996-alt.github.io/index.html?view=calc&calc=tack)按基础聚合物干重计算质量份。包装换算需另填批次固含。
- [颜填料体积浓度](https://1996-alt.github.io/index.html?view=calc&calc=pvc)按 [Evonik 定义](https://products.evonik.com/assets/69/44/Technical_background_Hydrophobing_agents_EN_196944.pdf#page=7)使用干基体积。[科慕钛白粉](https://www.chemours.com/en/-/media/files/tipure/tipure-coatings-grade-selection-guide.pdf#page=2)按 L/kg 取倒数，[3M 空心玻璃微珠](https://multimedia.3m.com/mws/media/1028330O/3m-glass-bubbles-overview.pdf#page=11)按完整颗粒真密度。切勿用粉体堆积密度代入。

## 溶剂、单体与计算联动

- [溶剂](https://1996-alt.github.io/index.html?view=chem&sec=solvent)增加正庚烷、THF、DMF、1,2-丙二醇、PnP、DPnP 和 TPM。7 种均可用于混合、稀释、烘箱热负荷、排风、残留和 RTO 换算。前 4 种按 NIST 液相燃烧焓换算，后 3 种取厂商预测净燃烧热。对照 [NIST 的 DMF 数据](https://webbook.nist.gov/cgi/cbook.cgi?ID=C68122&Mask=2)和 [Dow DPnP 产品页](https://www.dow.com/en-us/pdp.dowanol-dpnp-glycol-ether.41173z.html)。DPnP 与 DP 的 CAS 不同。高沸点物料按全部挥发计算前要核实残留。
- [原料](https://1996-alt.github.io/index.html?view=chem&sec=raw)增加 iBA、tBA、HPA、tBMA、HPMA、CHMA、IBOMA、BzMA、GMA 和 VAM。均可带入质量、体积、摩尔及 [Fox 估算](https://1996-alt.github.io/index.html?view=calc&calc=tg)。例如 [GMA](https://www.m-chemical.co.jp/en/products/departments/mcc/spma/product/1216646_88837.html) 和 [IBOMA](https://products.evonik.com/assets/32/23/VISIOMER_brochure_EN_EN_243223.pdf#page=10) 均聚物 Tg 按 46 和 150 ℃，等质量估算为 90.7 ℃。这是模型测试，实际共聚物需实测。
- [助剂](https://1996-alt.github.io/index.html?view=chem&sec=additive)增加 BYK-333、BYK-028、DISPERBYK-180 和 DISPERBYK-110。按牌号密度换算 kg 与 L，避免将有效成分当作质量固含。较长的材料选择列表支持按名称、缩写或 CAS 筛选。
- [DP](https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000249) 和 [EEP](https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71066681) 的原表燃烧热分别为 −962.9 和 −898.7 kcal/mol。[Monument](https://monumentchemical.com/uploads/files/TDS/eep-tds.pdf?v=1777911424269#page=1) 同样未明确生成水状态。[INERIS](https://www.ineris.fr/sites/default/files/contribution/Documents/aerosol.pdf#page=61) 列出 EEP 火灾分类数据 32 kJ/g。这些值均不直接用于低位热值计算，相关卡片列明核查结果及可选模型。

## 本地运行

在仓库根目录运行 `python -m http.server 8765 --bind 127.0.0.1`，用浏览器打开 [本地预览](http://127.0.0.1:8765/)。Ctrl+C 结束服务。静态页面无需安装依赖。

## 修改文件及校验

- `index.html`、`integrated.html`、`assets/desk-shell.js`、`assets/route-*.js`、`assets/offline-enhance.*`、`assets/app.min.js`、`assets/*css` 和 `assets/coating-path.svg` 负责导航、排版、检索、路线、试验与报告。
- `assets/calculators*.js`、`assets/r1/`、`assets/slot/`、`assets/twin/`、`assets/calc-cockpit-link.js`、`twin/coating-line-cockpit.html` 和 `charts/solvent-lel.html` 负责计算、图表和仿真。
- `assets/coating-grades.js`、`assets/waterborne.js`、`assets/uv-materials.js`、`assets/functional-materials.js`、`assets/coating-solvents.js`、`assets/coating-chemicals.js`、`assets/material-library.js`、`assets/material-tools.js`、`assets/materials.css`、`assets/grades-*.js`、`assets/amine-refs.js`、`assets/film-refs.js`、`assets/public-materials.js`、`assets/solvent-*.js`、`assets/chemicals.min.js`、`assets/products.min.js`、`assets/knowledge.min.js` 和 `assets/peers*.js` 负责公开资料。版本信息见 `assets/version.min.js`。
- 使用 Node.js 运行以下测试。共 17 组脚本，覆盖 23 项基础计算、11 项扩展计算、8 项化学品换算、输入边界、表格往返、排刀对照、路线关联、驾驶舱、CAS 校验位和静态资源。

```sh
node tests/calculators-core.cjs
node tests/calculators-extended.cjs
node tests/public-site.cjs
node tests/materials.cjs
node tests/grades.cjs
node tests/specialties.cjs
node tests/functional.cjs
node tests/uv.cjs
node tests/waterborne.cjs
node tests/cockpit-check.cjs
node tests/process-link.cjs
node tests/coating-flow.cjs
node tests/analysis.cjs
node tests/decision.cjs
node tests/engineering.cjs
node tests/workflow.cjs
node tests/projects.cjs
```

浏览器回归使用 Python Playwright 和 Chromium。在仓库根目录运行 `python tests/browser_workflow.py`。使用已安装的 Edge 时可将环境变量 `BROWSER_CHANNEL` 设为 `msedge`。脚本只在本机回环地址运行，使用独立临时浏览器上下文和虚构数据。

## 验算与适用范围

连续单面、无损耗，幅宽 1.2 m、线速 25 m/min、湿厚 50 μm、湿液密度 1.08 g/cm³、干膜表观密度 1.35 g/cm³、质量固含 40%。供液量应为 1.5 L/min 或 1.62 kg/min，湿面密度 54 g/m²，干面密度 21.6 g/m²，干厚 16 μm，等效体积固含 32%。

## 物性取值与限制

- 物性校验脚本按首页脚本顺序读取资料，检查 830 个字段的来源、单位和条件结构，遍历 4041 个带入选项，验证 39 种可燃溶剂跨页浓度、40 种干燥热负荷、旧表映射和按 CAS 导入导出。测试不发起外部请求。原厂资料可能改版、限流，部分使用标明出处的原厂资料存档。
- 基础库 14 种物质按 CAS 复核。[NIST 乙酸乙酯](https://webbook.nist.gov/cgi/cbook.cgi?ID=C141786&Units=SI&Mask=6)列有热容、相变和燃烧焓。按液相标准燃烧焓换算低位热值时，扣除生成水在 25 ℃ 的[气液生成焓差](https://webbook.nist.gov/cgi/cbook.cgi?Name=water&cTC=on&cTG=on)。厂商预测值和手册值另注。
- [Dow PMA](https://www.dow.com/documents/110/110-00588-01-dowanol-pma.pdf)分列两个温度的密度。[ORNL 的 NMP 沸点及汽化热](https://info.ornl.gov/sites/publications/files/Pub44642.pdf#page=50)配套用于热负荷。[Eastman EEP](https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71066681)保留商品馏程。压力、温度和试验方法以每条物性的原始资料为准。
- 水不使用可燃下限。不同温度的液体密度未作温度校正，混合体积按相加近似。
- 乙酸正丁酯按 [ICSC 0399](https://www.inchem.org/documents/icsc/icsc/eics0399.htm)的 1.2 vol% 折算，同时列出 [NIOSH 的 1.7 vol%](https://www.cdc.gov/niosh/npg/npgd0072.html)。使用前核对适用数据和版本。混合物按全部挥发的可燃组分摩尔比估算，见 [DOE 手册](https://www.energy.gov/documents/doe-hdbk-1224-2024pdf#page=126)。选择性挥发、温度和工况会改变气相组成。13% 和 25% 仅为换算示例。任何结果均不能替代实测、安全设计、排放或质量放行评估。RTO 另核[生态环境部 HJ 1093—2020](https://www.mee.gov.cn/ywgz/fgbz/bz/bzwb/other/hjbhgc/202001/W020210618585487502252.pdf#page=7)及适用要求。

## 热物性及计算依据

在[溶剂库](https://1996-alt.github.io/index.html?view=chem&sec=solvent)按 CAS 或名称查找，展开“物性、条件与出处”查看换算。选择“烘箱热负荷”后点“带入计算”。也可在[干燥计算](https://1996-alt.github.io/index.html?view=calc&calc=drying)选择预设。以下温度仅供热负荷估算，烘箱设定温度需另行确定。商品馏程另列。

| 溶剂 | 热负荷温度 ℃ | 液相比热 kJ/(kg·K) | 汽化热 kJ/kg | 数据与限制 |
| --- | ---: | ---: | ---: | --- |
| 混合二甲苯 | 139.47 | 1.7299 | 336.8 | 按 [WHO 参考组成](https://inchem.org/documents/ehc/ehc/ehc190.htm)，间、邻、对二甲苯与乙苯按 40/20/20/20 质量比使用 NIST 各组分焓与比热。温度按各组分显热等效折算，不能当作实测泡点。 |
| 二乙二醇单丙醚 DP | 212.85 | 2.1183 | 323.1 | [Eastman 25 ℃ 比热](https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71000249)，[NIST 沸点](https://webbook.nist.gov/cgi/cbook.cgi?ID=C6881943&Mask=4)，[Steele 等表 7](https://doi.org/10.1021/je9601117) 的 480 K 和 500 K 两点插值。 |
| 丙酸正丁酯 | 145.5 | 1.92 | 303.9 | [洛克化工网汇编](https://m.lookchem.cn/692/)与[供货资料](https://www.chemicalbook.com/SupplyInfo_2265377.htm)相符，原始量热记录未核实。 |
| 3-乙氧基丙酸乙酯 EEP | 166 | 1.9602 | 299.2 | [Monument 沸点](https://monumentchemical.com/uploads/files/TDS/eep-tds.pdf?v=1777911424269#page=1)与 [Eastman 临界参数及 39 ℃ 比热](https://productcatalog.eastman.com/tds/ProdDatasheet.aspx?product=71066681)配合，用 [Riedel 法](https://chemicals.readthedocs.io/chemicals.phase_change.html#chemicals.phase_change.Riedel)估算汽化热。 |
| 乙酸异丁酯 | 117.3 | 2.0671 | 309 | [CHRIS §9.3 和 §9.12](https://cameochemicals.noaa.gov/chris/IBA.pdf#page=1)，[NIST 液相比热](https://webbook.nist.gov/cgi/cbook.cgi?ID=C110190&Mask=2)取 290 K。 |

[混合溶剂](https://1996-alt.github.io/index.html?view=calc&calc=solvmix)、[烘箱排风](https://1996-alt.github.io/index.html?view=calc&calc=oven)与 [RTO](https://1996-alt.github.io/index.html?view=calc&calc=rto)共用热值。39 种可燃溶剂中有 37 种默认提供参考值。新增[乙二醇单丙醚 EP](https://www.yumpu.com/en/document/view/22221279/propyl-cellosolvetm-solvent-the-dow-chemical-company)为 Dow 预测值 28.1 MJ/kg。MIBK 采用 NIST [气相生成焓](https://webbook.nist.gov/cgi/cbook.cgi?ID=C108101&Mask=1)和[标准汽化焓](https://webbook.nist.gov/cgi/cbook.cgi?ID=C108101&Mask=4)换算得 34.746 MJ/kg。

DP 和 EEP 的厂商燃烧热未明确生成水状态，作为对照保留。选择“允许 DP / EEP 模型估算”可分别按约 27.1 和 25.7 MJ/kg 初筛。使用 [Joback 法](https://thermo.readthedocs.io/_modules/thermo/group_contribution/joback.html)估算气相生成焓，扣除 298.15 K 汽化焓后按液态燃料完全燃烧至 [CO₂(g)](https://webbook.nist.gov/cgi/cbook.cgi?ID=C124389&Mask=1) 和 [H₂O(g)](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185&Mask=1) 换算。EEP 的汽化焓由 [327 K 数据](https://webbook.nist.gov/cgi/cbook.cgi?ID=C763699&Mask=4)经 [Watson 法](https://chemicals.readthedocs.io/chemicals.phase_change.html#chemicals.phase_change.Watson)换算。含水混合物不自动推算释热。模型结果只用于初筛，应优先使用适用的实测值。
