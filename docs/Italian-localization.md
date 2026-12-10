# Face Scorecard 意大利语本地化

## 共用页面规则

**英意共用页面模板、内容结构、交互和素材。意大利语按本地核心词重写标题、正文和 FAQ。**

- 已有英文页是对应意大利语页的结构和功能基准。页面区块、示例、方法、图表、帮助、结果、失败恢复和无障碍操作覆盖一致。本地化图注、替代文本、交互提示和数字格式。两种语言使用同一套计算与测量。
- 每页保留一条英文与意大利语的配对记录。用目标市场真实搜索词确定入口、标题和文案，再用 3–5 个同意图竞品页面逐页对标。用“发现 → 本页落实 → 可复测结果”记录依据。工具是否完成测试、有没有返回结果，以实际复测范围注明。
- 新词与现有页面任务相同，在该页对应区块覆盖。未配对的页面保留英文链接。等页面能提供一个完整、独立的本地任务时再立项。
- `scripts/build.mjs` 提供同一个已渲染的英文页面，包括公共导航、正文、页脚和依赖。意大利语目录重写文案并映射对应链接。正文词条遗漏或过期会使构建失败，动态 UI 走语言字典。新增英文字段或区块时，同次补齐意大利语。

## 意大利语页面与搜索依据

数据来自委托方提供的 2026 年 12 月 10 日 Semrush 意大利桌面截图。搜索量为月度估算。同意图变体可以重叠。

| 对应英文页 | 意大利语页 · 主词 | 保留的体验和本地切入点 |
| --- | --- | --- |
| `/` | `/it/` · **test bellezza viso** 590，KD 14。变体 `punteggio bellezza viso` 90，KD 17 | 四个人像样片、动画展示 68 个关键点、三项数据、示例筛选、两次裁切、两张照片对比和坏图重试。本地文案说明怎样拍、如何读 1–10 分区间，以及何时值得重拍。 |
| `/tools/face-shape-detector/` | `/it/forma-del-viso/` · **forme del viso** 1,000，KD 13。变体 `come capire la forma del viso` 480，KD 15 | 自拍检测、六脸型图谱、相近轮廓对照、四项手动测量和下颌提示。用意大利语解释椭圆与圆脸边界，并把结果连到对应发型段落。 |
| `/guides/hairstyles-for-your-face-shape/` | `/it/tagli-capelli-forma-del-viso/` · **tagli di capelli e forma del viso** 480，KD 11 | 保留六脸型、短长发同脸配图、轮廓体积示意、对照表和可复制理发沟通单。圆脸段承接 `taglio capelli viso tondo` 2,400，KD 23，及 `viso tondo taglio capelli corti` 2,900，KD 25。 |
| `/tools/psl-scale/` | `/it/psl-scale/` · **psl scale** 1,000，KD 16。变体 `psl scale test` 210，KD 9 | 保留测分、查档、六档区间、四项权重和算例。本地输入接受 `4,5` 与 `4.5`，区间和结果使用意大利语小数格式。 |

首稿的 `/it/tagli-capelli-viso-tondo/` 只出现在预览。当前用完整六脸型指南承接，圆脸段可直达 `/it/tagli-capelli-forma-del-viso/#round`。

## 逐页竞品对标

以下依据来自公开页面上的内容与控件。涉及竞品结果的准确度或用时需另做上传试验。

| 页面 | 对标页面及观察 | 本页落实与复测 |
| --- | --- | --- |
| 首页 | [Vidnoz](https://it.vidnoz.com/test-di-bellezza.html) 的照片与示例入口，[Test de Belleza](https://testdebelleza.org/it) 的拍照指引，[PicSuit](https://picsuit.com/it/strumenti-gratuiti/test-bellezza-viso/) 的评分说明。 | 首屏先交付试样和测量；原本的图谱、三项证据和 FAQ 完整改写。试样与同一文件上传所得分值一致，坏图可以重试。 |
| 脸型 | [YouCam](https://yce.perfectcorp.com/it/use-case/scopri-forma-del-viso) 的照片与手动两条路径，[Douglas](https://www.douglas.it/it/c/make-up/make-up-tips/come-capire-che-forma-del-viso-ho/99200219) 的本地描述，[Reversely](https://www.reversely.ai/it/face-shape-detector) 的检测与造型提示。 | 解释手动测量与照片结果的关系。用 Maya 重试能看见照片判为椭圆、补充圆润下颌后判为圆脸，以及可继续看的发型。 |
| 发型 | [Visconti](https://viscontiparrucchieriroma.it/taglio-giusto-per-la-forma-del-viso/) 的按脸型选发型，[YouCam](https://yce.perfectcorp.com/it/use-case/tagli-capelli-per-forma-del-viso) 的图例，[Hairmed](https://hairmed.it/blogs/blog/come-scegliere-il-taglio-di-capelli-in-base-al-viso-guida-completa-con-esempi) 的挑选建议。 | 用同脸配图解释发量落点，提供六脸型导航和按发质、长度生成的沟通单。移动端可跳圆脸，选长卷发后能复制意大利语建议。 |
| PSL | [FreePSL](https://freepsl.com/) 的照片打分，[The Face Report](https://thefacereport.com/tools/psl-score) 的测量与区间，[Maxxing](https://maxxing.me/blog/psl-scale) 的量表释义，[PSLScale.art 意大利语页](https://www.pslscale.art/it) 的意大利语用词。 | 先交付照片测试和已有分数的查档，再讲边界及公式。样片、逗号和点号输入、相邻档位、越界和失败重试实测。 |

## 预览与正式构建检查

- 四个预览只用于评审。分支构建输出 `noindex, nofollow`，没有 sitemap。正式构建才为四页输出独立 canonical，并在 sitemap 里列出四组双向 `hreflang`。
- Chromium 1440px 和 390px 检查选图、样片、动画、两图对比、坏图恢复、脸型提示、跳转、复制和查档。相同样片的两种语言计算一致。另检查了关掉 JavaScript 时的 FAQ 可读性、拒绝相机权限后的回退及双向语言入口。
- 这次的范围是分支预览。实际手机摄像头、意大利语母语审校和生产 GA4 入库在正式发布前后按实际环境复测。
