#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate the legal / help pages for GitHub Pages and the in-app offline copy."""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "docs")
ASSETS = os.path.join(ROOT, "app", "src", "main", "assets", "legal")

CSS = """
:root{--bg:#06121F;--panel:#0A1B29;--line:#1B3245;--text:#E7F2FB;--dim:#8FA7BA;--accent:#8FD3F4}
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(1200px 600px at 50% -200px,#0B2638 0%,#06121F 60%);color:var(--text);
font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;line-height:1.9}
.wrap{max-width:780px;margin:0 auto;padding:46px 22px 80px}
.brand{font-size:12.5px;letter-spacing:.22em;color:var(--dim);text-transform:uppercase}
h1{font-size:30px;line-height:1.35;margin:24px 0 8px;font-weight:600;letter-spacing:.02em}
.meta{color:var(--dim);font-size:12.5px;margin-bottom:28px}
h2{font-size:17.5px;margin:34px 0 10px;color:var(--accent);font-weight:600}
p,li{font-size:14.5px;color:#CBDBE8}
ul{padding-left:20px}
li{margin:4px 0}
table{width:100%;border-collapse:collapse;margin:14px 0 6px;font-size:13.5px}
th,td{border:1px solid var(--line);padding:10px 12px;text-align:left;vertical-align:top}
th{background:#0B2233;color:var(--accent);font-weight:500;white-space:nowrap}
a{color:var(--accent);text-decoration:none}
.note{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px 16px;color:var(--dim);font-size:13px;margin:18px 0}
.nav{margin:30px 0 0;padding:16px 0 0;border-top:1px solid var(--line);font-size:13px;color:var(--dim)}
.nav a{margin-right:14px;white-space:nowrap}
footer{margin-top:42px;padding-top:16px;border-top:1px solid var(--line);color:#6C8499;font-size:12px}
.hero{text-align:center;padding:26px 0 10px}
.hero h1{font-size:38px;margin:10px 0}
.hero .sub{color:var(--dim);font-size:14px;letter-spacing:.08em}
.links{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin:28px 0}
.links a{display:block;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px 18px;color:var(--text);font-size:14.5px}
.links a span{display:block;color:var(--dim);font-size:12px;margin-top:4px}
@media(max-width:520px){h1{font-size:24px}.hero h1{font-size:31px}.wrap{padding:32px 18px 60px}th,td{padding:8px 9px}}
"""

TEMPLATE = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#06121F" />
<title>{title} · AbyssSeek</title>
<style>{css}</style>
</head>
<body>
<div class="wrap">
<div class="brand">ABYSSEEK · 渊索</div>
{body}
<div class="nav">
<a href="terms.html">用户协议</a><a href="privacy.html">隐私政策</a><a href="third-party.html">第三方信息共享清单</a><a href="personal-info.html">个人信息收集清单</a><a href="permissions.html">应用权限</a><a href="help.html">帮助与反馈</a>
</div>
<footer>© 2026 AbyssSeek 渊索团队 · 本页面由 GitHub Pages 托管</footer>
</div>
</body>
</html>
"""

UPDATED = "更新日期：2026 年 12 月 15 日　·　生效日期：2026 年 12 月 15 日"

TERMS = """
<h1>用户协议</h1>
<div class="meta">""" + UPDATED + """</div>
<div class="note">欢迎使用 AbyssSeek。请在使用前认真阅读本协议，特别是关于服务性质、责任限制与争议解决的条款。你开始使用本应用，即表示你已阅读并同意本协议。</div>

<h2>一、协议的适用范围</h2>
<p>本协议是你与 AbyssSeek 渊索团队（以下简称"我们"）之间就 AbyssSeek 客户端（含 Android 应用及相关页面，以下简称"本应用"）所订立的协议。本应用提供的服务包括对话界面、对话记录管理、内置浏览器与协议展示等。</p>

<h2>二、服务说明</h2>
<p>本应用是本地运行的 AI 对话客户端。模型推理能力需要由你自行配置的、兼容 OpenAI 接口规范的模型服务提供（可以是自建服务，也可以是你选择的第三方服务）。在你完成配置前，本应用仅提供界面与本地记录功能，不会生成任何模型回复。</p>
<ul>
<li>你应确保所接入模型服务的来源合法、内容合规，并自行承担相应的服务费用与使用责任。</li>
<li>本应用不对第三方模型服务生成内容的准确性、完整性或适用性作出保证。</li>
<li>模型生成内容仅供参考，不构成医疗、法律、金融等专业意见，涉及重大决策时请咨询具备资质的专业人士。</li>
</ul>

<h2>三、账号与设备</h2>
<p>本应用不设中心化账号体系。你在「账号管理」中填写的手机号、电子邮箱等信息仅保存在本机，用于界面展示；我们不会收集、上传或核验这些信息。请妥善保管你的设备，因设备丢失或被他人使用造成的损失由你自行承担。</p>

<h2>四、使用规范</h2>
<p>你在使用本应用时，应遵守中华人民共和国法律法规及公序良俗，不得利用本应用从事下列行为：</p>
<ul>
<li>制作、复制、发布、传播违法违规信息，或侵害他人合法权益的内容；</li>
<li>对本应用进行反向工程、恶意篡改、传播被篡改的安装包；</li>
<li>以任何方式干扰、破坏本应用或所接入模型服务的正常运行；</li>
<li>将本应用用于自动化攻击、批量注册、诈骗等非法用途。</li>
</ul>

<h2>五、知识产权</h2>
<p>本应用的界面设计、图标、文字、代码等内容的知识产权归 AbyssSeek 渊索团队所有。未经书面许可，不得用于商业用途或二次分发。你通过本应用输入的对话内容归你所有；你应确保输入内容不侵犯他人权利。</p>

<h2>六、免责声明与责任限制</h2>
<p>本应用按"现状"提供。因网络故障、设备兼容性、第三方模型服务中断、不可抗力等导致的服务异常，我们将尽力协助排查，但在法律允许的范围内不承担由此产生的间接损失。若你违反法律法规或本协议造成第三方索赔，你应自行承担相应责任。</p>

<h2>七、协议的变更与终止</h2>
<p>我们可能根据产品迭代或法律要求更新本协议，更新后的协议将在本页面公布，自公布之日起生效。若你不同意变更内容，请停止使用本应用；继续使用视为接受变更后的协议。</p>

<h2>八、联系我们</h2>
<p>如对本协议有任何疑问，可通过电子邮件 <a href="mailto:et2416444244@outlook.com">et2416444244@outlook.com</a> 与 AbyssSeek 渊索团队联系。</p>
"""

PRIVACY = """
<h1>隐私政策</h1>
<div class="meta">""" + UPDATED + """</div>
<div class="note">我们坚持"本地优先"：AbyssSeek 不设账号服务器，不接入广告与统计 SDK，对话与设置默认只保存在你的设备上。</div>

<h2>一、我们处理哪些信息</h2>
<ul>
<li><strong>对话内容</strong>：你输入的文字、选择的图片与文件名称，以及模型返回的内容，用于在本机展示会话记录。</li>
<li><strong>应用设置</strong>：主题、字体大小、语言、深度思考 / 智能搜索开关等偏好。</li>
<li><strong>你主动填写的账号信息</strong>：手机号、电子邮箱、昵称，仅用于「账号管理」页面展示。</li>
<li><strong>模型服务配置</strong>：API 地址、API Key、模型名称，用于向你所选择的服务发起请求。</li>
</ul>
<p>我们不收集设备标识符、位置信息、通讯录、应用列表，也不进行用户画像或广告投放。</p>

<h2>二、信息如何存储</h2>
<p>上述信息保存在本应用的私有存储空间（SharedPreferences 与应用缓存目录）中，不会上传至我们的服务器。图片与文件仅在你主动选择时复制到本机缓存目录。</p>

<h2>三、信息何时会离开设备</h2>
<ul>
<li><strong>你发送消息时</strong>：对话文本会发送至你在设置中配置的模型服务地址。该服务由你自行选择，其数据处理规则适用该服务提供方的隐私政策。</li>
<li><strong>你使用语音输入时</strong>：音频由设备系统的语音识别服务处理，具体规则以系统服务提供方为准。</li>
<li><strong>你打开协议页面时</strong>：页面由 GitHub Pages / jsDelivr 提供，相应服务可能记录 IP、User-Agent 等常规访问日志。</li>
</ul>

<h2>四、系统权限</h2>
<p>本应用仅申请网络访问与麦克风权限；拍照、相册与文件通过系统选择器完成，不会额外申请存储权限。你可以随时在系统设置中撤回授权。</p>

<h2>五、信息的删除</h2>
<p>你可以通过「设置 → 数据管理 → 删除所有历史对话」清除全部会话；通过「账号管理 → 注销账号」清除账号信息与全部本地数据。卸载应用也会删除本机保存的全部数据。</p>

<h2>六、未成年人保护</h2>
<p>若你是未满 14 周岁的未成年人，请在监护人陪同下阅读本政策并使用本应用。我们不会主动收集未成年人的个人信息。</p>

<h2>七、政策更新</h2>
<p>当本应用的功能或数据处理方式发生变化时，我们会更新本政策并在本页面公示。重大变更将以应用内提示的方式告知。</p>

<h2>八、联系我们</h2>
<p>隐私相关问题请联系：<a href="mailto:et2416444244@outlook.com">et2416444244@outlook.com</a>。</p>
"""

THIRD = """
<h1>第三方信息共享清单</h1>
<div class="meta">""" + UPDATED + """</div>
<p>AbyssSeek 不主动向任何第三方出售或共享你的个人信息。下表列出在特定场景下可能发生的数据交互，均以你的主动操作为前提。</p>
<table>
<tr><th>接收方</th><th>场景</th><th>涉及信息</th><th>目的</th></tr>
<tr><td>你自行配置的模型服务</td><td>发送对话消息</td><td>对话文本</td><td>生成模型回复</td></tr>
<tr><td>设备系统语音识别服务</td><td>使用语音输入</td><td>语音音频</td><td>转写为文字</td></tr>
<tr><td>GitHub Pages / jsDelivr</td><td>打开用户协议、隐私政策等页面</td><td>IP、User-Agent、访问时间</td><td>页面分发与安全防护</td></tr>
<tr><td>系统相机 / 相册 / 文件选择器</td><td>添加图片或文件</td><td>你选中的媒体文件</td><td>附加到对话</td></tr>
</table>
<div class="note">本应用未集成广告、统计分析、推送、社交分享等第三方 SDK。模型服务的具体数据处理行为由该服务提供方负责，请在使用前阅读其隐私政策。</div>
"""

PERSONAL = """
<h1>个人信息收集清单</h1>
<div class="meta">""" + UPDATED + """</div>
<p>依据《个人信息保护法》的相关要求，我们以清单形式说明本应用涉及的个人信息处理情况。</p>
<table>
<tr><th>信息类型</th><th>是否收集</th><th>使用目的</th><th>保存位置</th></tr>
<tr><td>手机号</td><td>仅在你主动填写时</td><td>账号信息展示</td><td>本机</td></tr>
<tr><td>电子邮箱</td><td>仅在你主动填写时</td><td>账号信息展示</td><td>本机</td></tr>
<tr><td>昵称</td><td>仅在你主动填写时</td><td>侧边栏展示</td><td>本机</td></tr>
<tr><td>对话内容</td><td>是</td><td>会话记录与模型请求</td><td>本机（发送时传输至你配置的模型服务）</td></tr>
<tr><td>图片 / 文件</td><td>仅在你主动选择时</td><td>附加到对话</td><td>本机缓存</td></tr>
<tr><td>应用设置</td><td>是</td><td>记住你的偏好</td><td>本机</td></tr>
<tr><td>设备标识符</td><td>否</td><td>—</td><td>—</td></tr>
<tr><td>位置信息</td><td>否</td><td>—</td><td>—</td></tr>
<tr><td>通讯录</td><td>否</td><td>—</td><td>—</td></tr>
</table>
<p>你可以通过「设置 → 数据管理」随时查看删除入口，或卸载应用以清除全部本地数据。</p>
"""

PERMISSIONS = """
<h1>应用权限</h1>
<div class="meta">""" + UPDATED + """</div>
<p>AbyssSeek 仅申请实现核心功能所必需的权限，且均在你实际使用对应功能时才会触发。</p>
<table>
<tr><th>权限</th><th>名称</th><th>使用场景</th></tr>
<tr><td>INTERNET</td><td>网络访问</td><td>向你所配置的模型服务发送请求；打开用户协议、隐私政策等在线页面。</td></tr>
<tr><td>ACCESS_NETWORK_STATE</td><td>网络状态</td><td>判断当前网络是否可用，便于在网络异常时给出提示并回退到离线协议页面。</td></tr>
<tr><td>RECORD_AUDIO</td><td>麦克风</td><td>仅在你长按话筒使用语音输入时启用，音频交由系统语音识别服务处理。</td></tr>
</table>
<div class="note">拍照、相册与文件选择通过系统相机 / 文件选择器完成，本应用不申请存储权限，也不会在后台读取你的照片或文件。</div>
"""

HELP = """
<h1>帮助与反馈</h1>
<div class="meta">AbyssSeek 1.0.0 · Android</div>

<h2>如何连接模型服务</h2>
<p>打开「设置 → 关于 → 检查更新」，长按版本号「1.0.0 (1)」，填写 API 地址、API Key 与模型名称并保存。接口需兼容 OpenAI 的 <code>/chat/completions</code> 规范，例如：</p>
<ul>
<li>自建服务：<code>https://your-host/v1</code></li>
<li>本地推理（Ollama 等）：<code>http://127.0.0.1:11434/v1</code></li>
</ul>

<h2>为什么发送消息后提示"尚未连接模型服务"</h2>
<p>说明当前还没有配置 API 地址。按上面的步骤完成配置后重新发送即可。应用本身不内置任何密钥。</p>

<h2>如何删除对话或账号数据</h2>
<p>「设置 → 数据管理 → 删除所有历史对话」可清空会话；「设置 → 账号管理 → 注销账号」会清除账号信息与全部本地数据。</p>

<h2>协议页面打不开</h2>
<p>协议页面托管在 GitHub Pages，并配置了 jsDelivr 镜像。若两者都不可达，应用会自动加载内置的离线版本，内容与在线版一致。</p>

<h2>联系团队</h2>
<p>功能建议或问题反馈：<a href="mailto:et2416444244@outlook.com">et2416444244@outlook.com</a>。我们通常会在 3 个工作日内回复。</p>
"""

INDEX = """
<div class="hero">
<div class="brand">ABYSSEEK · 渊索团队</div>
<h1>AbyssSeek</h1>
<div class="sub">深渊之上，向你而来</div>
</div>
<p style="text-align:center;color:var(--dim);font-size:14px">AbyssSeek 是一款本地优先的 AI 对话客户端，支持接入任意兼容 OpenAI 接口的模型服务。</p>
<div class="links">
<a href="terms.html">用户协议<span>服务条款与使用规范</span></a>
<a href="privacy.html">隐私政策<span>本地优先的数据处理说明</span></a>
<a href="third-party.html">第三方信息共享清单<span>数据交互场景一览</span></a>
<a href="personal-info.html">个人信息收集清单<span>收集范围与保存位置</span></a>
<a href="permissions.html">应用权限<span>权限用途说明</span></a>
<a href="help.html">帮助与反馈<span>模型服务配置与常见问题</span></a>
</div>
<div class="note">当前版本：1.0.0 (1)　·　支持 Android 6.0 及以上　·　应用内点击协议链接可自动打开内置浏览器</div>
"""

PAGES = {
    "terms.html": ("用户协议", TERMS),
    "privacy.html": ("隐私政策", PRIVACY),
    "third-party.html": ("第三方信息共享清单", THIRD),
    "personal-info.html": ("个人信息收集清单", PERSONAL),
    "permissions.html": ("应用权限", PERMISSIONS),
    "help.html": ("帮助与反馈", HELP),
    "index.html": ("AbyssSeek", INDEX),
}


def main():
    os.makedirs(DOCS, exist_ok=True)
    os.makedirs(ASSETS, exist_ok=True)
    for name, (title, body) in PAGES.items():
        html = TEMPLATE.replace("{title}", title).replace("{css}", CSS).replace("{body}", body)
        with open(os.path.join(DOCS, name), "w", encoding="utf-8") as f:
            f.write(html)
        if name != "index.html":
            with open(os.path.join(ASSETS, name), "w", encoding="utf-8") as f:
                f.write(html)
    with open(os.path.join(DOCS, ".nojekyll"), "w", encoding="utf-8") as f:
        f.write("")
    print("docs ->", DOCS)
    print("assets ->", ASSETS)


if __name__ == "__main__":
    main()