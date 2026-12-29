# 原生桥接能力清单

对照 `assets/coating-native.js`。网页通过 `window.CoatingAndroidBridge` 调用宿主；浏览器或 PWA 无宿主时自动降级到 IndexedDB、系统文件选择或 `<a download>`。

宿主方法可返回对象或 JSON 字符串，网页包装层会解析 JSON。用户取消返回 `null` 或 `false`。路径禁止绝对路径、`..` 与跨目录穿越。

| 方法 | 入参 | 出参 | 权限 | Web / PWA 降级 |
| --- | --- | --- | --- | --- |
| `readAttachment(path)` | 相对路径 | data URL 或 `{mime,data}`，缺失为 `null` | 应用私有目录 | IndexedDB `coating-native-web` |
| `writeAttachment(path, payload)` | `path`，`{mime,data,sha256,size}` | 无；失败抛错 | 应用私有目录 | 写入 IndexedDB |
| `deleteAttachment(path)` | 相对路径 | 无 | 应用私有目录 | 删除 IndexedDB 记录 |
| `listAttachments(prefix)` | 路径前缀 | `string[]` 或 JSON 数组 | 应用私有目录 | 列出 IndexedDB 键 |
| `quota()` | 无 | `{usage,quota,free}` | 无 | `navigator.storage.estimate()` |
| `pickImage({source})` | `camera` / `gallery` / `file` | `{mime,data}` 或 `null` | 相机（拍照时） | 返回 `null`，页面改用 `<input type=file>` |
| `exportFile({name,mime,data})` | 净文件名，data URL 或 base64 | `true` 已保存，`false` 取消 | SAF 保存对话框 | 浏览器下载 |
| `shareFile({name,mime,data})` | 同上 | 无 | SAF / 系统分享由用户确认 | 回退为导出 |
| `importFile({accept})` | 可选 MIME | `{name,mime,size,data}` 或 `null` | SAF 打开文档 | 隐藏 `<input type=file>` |
| `requestPermission(name)` | 权限名 | `boolean` | 按名称申请 | 视为已授权 |
| `onLifecycle(handler)` | `{state:'pause'\|'resume'}` | 取消订阅函数 | 无 | `visibilitychange` |
| `handleBack()` | 无 | `true` 表示已消费返回 | 无 | 关闭弹窗、更多菜单或侧栏 |
| `onBack(handler)` | 网页回调 | 取消订阅函数 | 无 | 仅网页栈 |
| `checkAppUpdate()` | 无 | `{currentVersionCode,androidVersionCode,androidVersionName,updateAvailable}` | 网络 | 返回 `null`，改读同源 `version.json` |
| `applyWebUpdate()` | 无 | `true` 宿主已接管 | 无 | 返回 `false`，由 Service Worker 更新 |
| `openApkUpdate()` | 无 | `true` 已打开升级界面 | 网络 | 返回 `false` |

系统返回：Android 14–16 预测性返回由 `OnBackPressedCallback` 先调用网页 `CoatingNativeBridge.handleBack()`。网页优先关闭照片预览、`dialog`、更多菜单和侧栏；均未处理时再交给 WebView 历史或结束 Activity。

文件导入导出：`onShowFileChooser` 同时提供相册与相机；导出使用 SAF `CreateDocument`，不默认弹出分享。`FileProvider` 仅暴露 `projects/`、`working-copies/`、`exports/`、`camera/`。

`version.json` 检查只比较版本码与 HTTPS 地址，不上传工程、口令或附件。`apkUrl` 或 `apkSha256` 为空时不提示安装包更新。
