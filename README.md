# AbyssSeek · 渊索

> 深渊之上，向你而来

AbyssSeek 是一款本地优先的 Android AI 对话客户端。界面结构与主流 AI 助手保持一致，品牌、图标、协议与模型名称均已替换为 AbyssSeek。

- 应用名称：**AbyssSeek**
- 包名：`com.abyssseek.chat`
- 版本：`1.0.0 (1)`
- 模型名称：`AbyssSeek Chat`
- 团队：AbyssSeek 渊索团队
- 适配：Android 6.0 及以上（targetSdk 34）

## 功能

- 深色 / 浅色 / 跟随系统三种外观，衬线字体与圆角卡片布局
- 侧边栏会话列表，按「今天 / 昨天 / 7 天内 / 更早」分组，支持重命名与删除
- 对话页：深度思考、智能搜索开关，图片、文件、语音输入，消息长按复制
- 内置浏览器：协议、帮助与对话中的链接均在应用内打开，网络异常时自动回退到内置离线版本
- 设置：账号管理、数据管理、语言、外观、字体大小、检查更新、服务协议、帮助与反馈
- 模型服务：兼容 OpenAI `/chat/completions` 接口，可在应用内配置地址、密钥与模型名称

## 界面预览

| 对话 | 会话列表 | 设置 |
| :---: | :---: | :---: |
| ![对话](preview/s-chat.png) | ![会话列表](preview/s-drawer.png) | ![设置](preview/s-settings.png) |

安装包见 [Releases](https://github.com/ETQWFD/AbyssSeek/releases/latest)。

## 协议页面

协议与帮助页面通过 GitHub Pages 部署，源文件位于 [`docs/`](docs)：

- 用户协议：https://etqwfd.github.io/AbyssSeek/terms.html
- 隐私政策：https://etqwfd.github.io/AbyssSeek/privacy.html
- 第三方信息共享清单：https://etqwfd.github.io/AbyssSeek/third-party.html
- 个人信息收集清单：https://etqwfd.github.io/AbyssSeek/personal-info.html
- 应用权限：https://etqwfd.github.io/AbyssSeek/permissions.html
- 帮助与反馈：https://etqwfd.github.io/AbyssSeek/help.html

jsDelivr 镜像：`https://cdn.jsdelivr.net/gh/ETQWFD/AbyssSeek@main/docs/`

## 接入模型服务

打开「设置 → 关于 → 检查更新」，**长按版本号**，填写：

| 字段 | 示例 |
| --- | --- |
| API 地址 | `https://your-host/v1` |
| API Key | 你的密钥（可留空） |
| 模型名称 | `abyssseek-chat` |

接口需兼容 OpenAI 规范，自建服务、vLLM、Ollama 均可接入。应用不内置任何密钥。

## 构建

依赖：JDK 8（`javac`）、Android SDK（build-tools 35、platform android-35）、Python 3 + Pillow。

```bash
export ANDROID_HOME=$HOME/Android/Sdk
./build.sh
```

产物：`dist/AbyssSeek-1.0.0.apk`（已使用 release keystore 签名）。

首次构建会在 `signing/` 下生成签名密钥（已加入 `.gitignore`），请自行备份；密钥丢失将无法覆盖安装升级。

## 目录

```
app/AndroidManifest.xml
app/java/com/abyssseek/chat/      # 全部界面与逻辑（无第三方依赖，纯 Framework）
app/res/                          # 图标、矢量图、主题
app/src/main/assets/legal/        # 协议页离线副本
docs/                             # GitHub Pages 站点
tools/gen_res.py                  # 由 Logo 生成全套图标
tools/gen_docs.py                 # 生成协议页与离线副本
build.sh                          # aapt2 + javac + d8 + apksigner
```

## 说明

本项目为独立实现，与 DeepSeek 无任何关联，界面结构参考仅用于自用与学习。AbyssSeek 名称、图标及协议文本归 AbyssSeek 渊索团队所有。

© 2026 AbyssSeek 渊索团队