# Face Scorecard · 瑞典语与照片挑战 · 2026-12-18

## 搜索意图与交付边界

市场 SE，语言 sv，源页 /，目标 /sv/。12 月 17–18 日 GSC 24 小时截图有瑞典 65 点击、100 展示。上一轮记录的 facescorecard 品牌查询有 13 点击，缺少完整 Query × Page 明细。无需据此假定瑞典用户都用瑞典语。没有取得瑞典 Semrush 数据，量、KD、竞品流量均未知。

| 词 | 任务与决定 | 依据 |
| --- | --- | --- |
| hur snygg är jag | 主词，在手机上测试一张照片、理解读数和影响因素，落到 /sv/ | [PicSuit](https://picsuit.com/sv/gratisverktyg/hur-snygg-ar-jag/) 强调照片留在设备、拖放和自拍，另有 [Feber](https://feber.se/internet/hur-snygg-ar-du/500935/) 的第二人称提问 |
| hur attraktiv är jag / attraktivitetstest | 相同任务，保留相机与示例，合并到同一入口 | [AttractivenessTester](https://attractivenesstester.com/sv) 提供自拍和选图。我们解释参考值，避免人口排名 |
| välja profilbild | 用户希望选出适合用途的照片，落到本页选片对话框 | [SoftOrbits](https://sv.softorbits.net/ai-attractiveness-test/) 用选头像解释产品用途。这里可换优先级、查看 32 px、选两张都不用 |
| ansiktsanalys | 泛词，观察。先用现有三项测量和叠线满足几何分析 | [Somake](https://www.somake.ai/sv/tools/attractiveness-test) 展示对称与比例。脸型和发型有独立意图，待另行验证 |

以上是瑞典语页面及公开结果的文案和交互入口研究，未向竞品上传人像。标题、说明、H1、FAQ 及交互词条见 scripts/swedish.mjs、site/assets/locale/sv.js。以最终英文输出为模板，保留相同工具、触控、证据、样例与完整视频。英文录屏配瑞典语字幕和文字步骤。其他英文指南与工具明确标注，不做 IP 跳转。首页自指 canonical，en-US、it、sv、x-default 互链和 sitemap。预览 noindex。

## 发布及验收

依赖 #14。#15 是预览。三种语言均以 360 px Chromium、同一张合成图验证，区间一致。瑞典语在英文浏览器、意大利语偏好 Cookie 下仍为瑞典语。坏文件、重试、选图、双图结果、示例 A/B 交换、隐藏分数、复制与 PNG 下载已自测。未验证母语审校、真实手机、第三方应用交付、正式瑞典网络和付费 AI。Feber 中的上传崩溃缺少设备和文件信息，尚未复现。关注既有 test_error 与 test_retry，并按设备排查。

## GA4 · G-98LJG0BNMW

沿用 GTM 加载的 Google tag。新增事件不经通用工具触发器重复发送。分析可用后单独发送，拒绝时不补发以前的分享。仅附页面语言和固定的 light 或 angle 类别。URL 不带访客 ID、分数、照片或文件信息。

| 事件 | 含义 |
| --- | --- |
| challenge_view | 分享卡片首次进入可见页面至少 35%，每次渲染一次 |
| challenge_share_start / challenge_cancel | 调起系统面板 / 用户取消 |
| challenge_handoff | 系统 API 返回成功，不能证明好友已收到 |
| challenge_copy / challenge_save | 成功写入剪贴板 / 发起 PNG 下载 |
| challenge_landing | 带指定活动参数访问，有分析授权后记录 |
| challenge_complete | 受邀页面首次看见自选照片的结果。排除示例，按页面去重 |

发布后用 DebugView 与实时报告复验，确认事件没有重复并核对撤回。GA4 探索按同会话看报告完成到分享曝光、复制或系统交接。按活动 portrait_challenge 查看受邀落地到完成。两端无法按个人配对，下载图片后手动输入域名会丢失来源。记录上线日后取完整 D14、D28，按国家、语言路径、设备分组对比。排除发布当天与测试流量，品牌、非品牌及未披露查询分开。若点击增加而完成率降低，先复查本地文案与移动端错误。没有配置定时任务或发布社交帖子。

## 2026-12-18 · V3.1.1 邀请归因更新

以下口径替代上面的按页面去重。邀请带固定的 share / referral 及活动名。内容分组 content_group 为 guess、style、light、angle，老版游戏邀请归入 play。仅获分析授权时使用标签页 sessionStorage，保存固定类型、过期时间和完成标志。30 分钟内同类回流刷新不重复计，撤回时清除。禁用存储时仅在当前页面有效。

- 发起端按参与用户观察 portrait_guess_start → portrait_guess_complete 或 portrait_style_start → portrait_style_complete → portrait_invite_copy。另看 portrait_style_save 和 portrait_style_compare。报告端观察 challenge_view → challenge_copy 或 challenge_handoff。
- portrait_play 回流按顺序观察 portrait_game_landing → portrait_return_start → portrait_return_complete。独立观察 portrait_game_landing → portrait_test_start → portrait_test_complete。允许跳过游戏直接测图。
- portrait_challenge 回流按顺序观察 challenge_landing → challenge_test_start → challenge_complete。两类邀请均只在自选照片报告进入视口时计完成。样片和失败不计。
- portrait_reinvite 和 challenge_reinvite 按入站活动记录首次成功复制或原生交接。可以在测试之前发生，分析先完成后再邀请需用有序步骤。
- GA4 探索分别建立发起端和回流端漏斗，用事件名和内容组分组。比较相同日期、渠道的落地量与复制或交接量，回流测试完成量除以落地量。两端不做个人配对，不能认定为唯一好友或精确 K 值。排除 page_location 包含 fsc_qa 的事件。测试、重复打开、跨标签页、未授权及无参数手输网址均影响口径。
