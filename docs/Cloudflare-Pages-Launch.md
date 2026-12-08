# Face Scorecard 正式上线

## Cloudflare 中文后台

1. 打开域名所在账号的「Workers 和 Pages」。点击「创建应用程序」，选择页面下方的「继续使用 Pages」或「开始使用 Pages」，再选「导入现有 Git 存储库／连接到 Git」。将 GitHub 集成的仓库范围设为本项目。
2. 选择仓库并填写下表。先确认部署详情里的提交和 GitHub `main` 一致，再到「自定义域」添加 `facescorecard.com`。同一账号中的 Cloudflare 域名由 Pages 建立所需的 DNS 记录。若界面提示已有冲突记录，先核对原目标及用途。保留 Search Console 验证 TXT 和邮件记录。
3. 首次按既定顺序独立发布 PSL。等 `/tools/psl-scale/`、HTTPS 和只含该 URL 的 sitemap 验收通过，移除生产环境的 `FACE_SCORECARD_RELEASE`，对同一提交重新部署以开放整站。确认正式站通过后，可将实际生产 `pages.dev` 主机名 301 重定向至正式域，保留路径和查询字符串。预览分支继续使用原有抓取规则。

| Cloudflare 字段 | 本项目填写值 |
| --- | --- |
| GitHub 仓库 | `franklinjobs617-jpg/attractiveness-test` |
| 项目名称 | `facescorecard`，以 Cloudflare 实际分配的生产 `pages.dev` 地址为准 |
| 生产分支 | `main` |
| 框架预设 | 无 / None |
| 构建命令 | `npm run build` |
| 输出目录 | `dist` |
| 根目录 | 留空，使用仓库根目录 |
| 生产环境变量 | `SITE_URL=https://facescorecard.com` |
| PSL 首发变量 | `FACE_SCORECARD_RELEASE=psl`，整站阶段移除 |
| AdSense 脚本开关 | 整站阶段核对 AdSense 自动广告及地区隐私消息后，设置 `ADSENSE_SCRIPT_ENABLED=true` 并重新部署 |

[Pages Git 集成](https://developers.cloudflare.com/pages/get-started/git-integration/) · [构建与环境变量](https://developers.cloudflare.com/pages/configuration/build-configuration/) · [自定义域和 DNS](https://developers.cloudflare.com/pages/configuration/custom-domains/) · [重定向 pages.dev](https://developers.cloudflare.com/pages/how-to/redirect-to-custom-domain/)

## Google 配置与回读

| 项目 | 已确认或待回读信息 |
| --- | --- |
| GA4 | `my-adsense` → `facescorecard.com`，属性 `568176700`，网站数据流 `G-98LJG0BNMW` |
| GTM | `GTM-P7DX9TS2`，已存在同一数据流的 Google tag。站点使用容器接入 |
| GA4 关键事件 | `test_complete` 和 `psl_lookup_complete`，按会话计数。样片的 `sample_complete` 单独观察 |
| GSC | 复用域名现有属性。正式 sitemap 可匿名读取后提交 `https://facescorecard.com/sitemap.xml`，分别记录提交、抓取和 URL 索引状态 |
| AdSense | 正式首页验证标签、共享 head 异步脚本和 `/ads.txt`，发布商 `ca-pub-3383070348689557`。读取正式 HTML 和 ads.txt 后分别核对，送审状态以 AdSense 后台为准 |

整站验收包含首页、PSL、脸型工具及发型指南，检查自指 canonical、14 条 sitemap、robots、404、HTTPS 与主站收录设置。用 GTM Preview 或 Tag Assistant 核验 `page_view`，再用自选合成照片或 4.5 查档核对关键事件，在 GA4 DebugView 或实时报告留证。检查 `tool_id`，以及拒绝或退出数据授权时的行为。
