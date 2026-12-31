# 安卓安装包：不用装 Android Studio

面向只想在手机上试用的同事。电脑不必安装 Android Studio。

当前网页版本：公开版 V17.7.0。安装包由 GitHub 云端编译，仓库里不保存签名文件或口令。安装本版基座后，后续网页升级可在 APP 内一键热更新内容包。

## 三步拿到 Debug APK 并做五项验收

1. **打开云构建**  
   浏览器登录 GitHub，进入本仓库页面，点上方 **Actions**，左侧选 **Android APK**，再点右侧 **Run workflow**。`build_type` 保持 `debug`，然后点绿色 **Run workflow**。

2. **下载安装包**  
   等任务变成绿色对勾后点进去。页面底部 **Artifacts** 里下载 `coating-android-debug`。解开后得到 `.apk`、`www-manifest.json` 和 `SHA256SUMS.txt`。把 APK 发到安卓手机，允许“安装未知应用”后打开安装。Debug 包仅供内部试用。

3. **真机跑五项验收**  
   打开应用后按 `DEVICE_QA_AND_DISTRIBUTION.md` 做完下面五件事，全部通过再考虑正式签名包：
   - 选图 / 拍照：预览可见，取消不写入
   - Excel 与工程文件导入导出：能保存，取消后页面还能继续
   - 断网离线：开飞行模式后计算、材料和已存工程仍在
   - 检查更新：只读取公开 `version.json`
   - 系统返回手势：先关闭预览或菜单，再退出页面

正式上架或对外分发请选 `release`。此时必须先在仓库 Secrets 配齐 `COATING_STORE_FILE`、`COATING_STORE_PASSWORD`、`COATING_KEY_ALIAS`、`COATING_KEY_PASSWORD`。缺任何一项，工作流会停止并提示，不会给出未签名发行包。

本地若已安装 JDK 17 与 Android SDK，可先在仓库根目录执行 `node scripts/sync-android-assets.cjs`，再进入 `android-app/` 构建。生成的 `app/src/main/assets/www/` 不会提交到 git。
