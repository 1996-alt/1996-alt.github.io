# 应用签名与版本编号

公开仓库只保存签名模板，不保存 Upload Key、口令或 `keystore.properties`。

## versionCode 编码

采用 `MMmmpp`：主版本两位、次版本两位、修订两位。

| versionName | versionCode |
| --- | --- |
| 17.7.0 | 170700 |
| 17.6.0 | 170600 |
| 17.5.0 | 170500 |
| 17.4.0 | 170400 |
| 17.3.0 | 170300 |
| 17.2.0 | 170200 |
| 17.1.1 | 170101 |
| 18.0.0 | 180000 |

`android-app/app/build.gradle.kts` 当前为 `versionCode = 170700`、`versionName = "17.7.0"`。每次上架必须递增 `versionCode`。

## 生成 Upload Key

在离线保管机执行，按提示输入口令。不要把生成的 `.jks` 或口令写入仓库、聊天或工单。

```
keytool -genkeypair -v -keystore coating-upload.jks -alias coating-upload -keyalg RSA -keysize 4096 -validity 10000
```

本地调试可复制 `keystore.properties.example` 为 `keystore.properties`，填入本机路径与口令。该文件已被 `.gitignore` 忽略。

## Play App Signing 与自签 APK

- Google Play：使用 Play App Signing。本机只保管 Upload Key，应用签名密钥由 Play 托管。丢失 Upload Key 可申请重置，丢失应用签名密钥不可恢复。
- 直装签名 APK / 企业分发：自签密钥必须离线双备份，与 Play Upload Key 分开存放。更换自签密钥会导致无法覆盖安装。
- 无论哪种方式，CI 与开发机都只通过密钥库文件和口令注入签名，构建脚本不写明文密码。

## CI 环境变量

未提供 `keystore.properties` 时，读取：

- `COATING_STORE_FILE`
- `COATING_STORE_PASSWORD`
- `COATING_KEY_ALIAS`
- `COATING_KEY_PASSWORD`

四项齐全才启用 release 签名。缺一项则产出未签名包，禁止把未签名包当作发行件。
