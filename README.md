# attractiveness-test

本仓库用于 A 站 Attractiveness Test 的开发。[项目文档](docs/) 收录了两站的建站规划和长期 SEO 复盘规则。

## 项目文档

- [A 站建站规划](docs/A站-Attractiveness-Test-建站决策定稿.md) · 大众照片测评、首页核心词与后续工具扩展。
- [B 站建站规划](docs/B站-PSL-Scale-建站决策定稿.md) · PSL 量表查询与照片测分。
- [双站扩量与复盘规则](docs/双站SEO长期对照-复盘规则.md) · 两站首页、全站及 PSL 专项页的比较口径。

## Face Scorecard · A 站

[Face Scorecard 官网](https://facescorecard.com/) 提供免费的照片测评。可以先用样片试跑，再用自己的照片查看分数区间、对应量测和复拍建议。想了解结果从哪里来，可以查阅 [公开评分方法](https://facescorecard.com/method/)，查看量测项、参考值与权重。照片在浏览器内处理。

首页承接 `attractiveness test` 搜索任务。[评分说明源码](site/method/index.html) 和 [隐私说明源码](site/privacy/index.html) 对应独立的用户问题。PSL 等专项工具按定稿后续扩展。

- 使用 Node.js 22 或更高版本，运行 `npm ci`、`npm test` 和 `npm run build`。用静态 HTTP 服务器打开 `dist/`。
- 默认构建用于评审，页面带 `noindex`，robots.txt 禁止抓取。Cloudflare Pages 的构建命令为 `npm run build`，输出目录为 `dist`。正式发布时才为生产环境设置 `SITE_URL=https://facescorecard.com`，生成正式 canonical 和 sitemap。非 main 的 Pages 分支保持预览设置。
- 浏览器按需从同源加载人脸检测、68 点定位与运行时。评分使用双侧对称、眼间距和下半脸比例。范围来自两个裁剪的实际读数。光照与姿势用于图像质量检查和校正。照片对照最多保留两份浏览器内存结果。选图、失败恢复与界面在 `site/assets/` 中，各步无服务器图片上传。
- `test_complete` 仅在本人照片结果标题第一次可见时进入当前页面的 `dataLayer`，附 `tool_id=attractiveness_test`。样例使用 `sample_complete`。事件不含照片、文件名、分数或坐标。生产 GA4 和 GSC 需使用本域名自己的配置。
- 浏览器回归用 `npm run qa:prepare` 生成只用于本机的 `dist/qa/`。它从固定版本获取一张独立测试图并核验 SHA-256。静态服务器打开 `/qa/` 后运行检查，普通 `npm run build` 会清除整个测试入口。
