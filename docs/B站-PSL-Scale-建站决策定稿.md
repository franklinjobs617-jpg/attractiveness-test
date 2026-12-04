# B 站建站定稿 · PSL Scale

2026 年 12 月 4 日定稿，12 月 5 日补充双站分工 ｜ 第二批建设 ｜ 美国英语 ｜ 独立域名，品牌待选

**首页只主攻 `psl scale`，同页承接 `psl rating` 和 `psl score`。** 手里已有分数的访客想查懂它的含义，另一批访客想用照片测出自己的分数。两者都能在首页完成任务。

## 为什么值得单独验证

在 12 月 4 日的美国桌面概览里，`psl scale` 月搜估算 22,200、KD 12，`psl rating` 为 4,400、KD 7。两词各自的自然前十有 6 个完全相同的落地 URL。`psl scale` 的前三名依次是 PSLScale.com 首页、FreePSL 首页和 The Face Report 的测试内页。[PSL Scale 概览](https://chatgpt.com/library?file_id=libfile_fde3_f-e83bf3893ff481918a82bf66e3fe187c_43ba72d9eb308191a42cb59610a6d5b6&account_id=personal) · [PSL Scale 前十](https://chatgpt.com/library?file_id=libfile_fde3_f-43d72408f6008191a62fa64040792ff6_43ba72d9eb308191a42cb59610a6d5b6&account_id=personal) · [PSL Rating 概览](https://chatgpt.com/library?file_id=libfile_fde3_f-cc033864c7b88191a4587984a93ac3e2_43ba72d9eb308191a42cb59610a6d5b6&account_id=personal) · [PSL Rating 前十](https://chatgpt.com/library?file_id=libfile_fde3_f-b0d2a22b86408191bbf9667a1c76d31c_43ba72d9eb308191a42cb59610a6d5b6&account_id=personal)

FreePSL 首页美国自然流量估算 6,733。其中 `psl score`、`psl scale`、`psl rating` 分别贡献 1,636、1,443 和 1,339。三词合计 4,418，约占 65.6%。这些估值说明专站能获得通用词流量，查档和自测各占多少，需要由本站分别测量。[FreePSL 首页关键词所在的原始导出](https://chatgpt.com/library?file_id=libfile_fde3_f-8e69eebc58dc8191a07af595e70484eb_43ba72d9eb308191a42cb59610a6d5b6&account_id=personal)

## 首页与首版功能

| 决定 | 首版交付 |
| --- | --- |
| 搜索入口 | 路径 `/`，H1 用 **PSL Scale**，Title 用 **PSL Scale \| 品牌名**。首屏给出 **Look up a score** 与 **Get my PSL score** 两个清晰入口。 |
| 已有分数 | 用户主动选择或输入一个分数，立即看到对应档位、通俗解释和本站的分档依据。查档免上传、免登录。 |
| 想测自己 | 免登录选择照片，免费获得估算区间、对应档位和简短说明。结果可就地对照同一把量表，照片不适用时可按提示重拍。 |
| 量表与示例 | 首版产品建议统一采用 1–8 分制，公开本站定义和边界。用同一组区间驱动查档、原创示例和测评结果，对光线、姿态与结果波动给出说明。 |

1–8 是本站的首版产品选择。对照站存在不同刻度，例如 FreePSL 使用 1–8，PSLScale.com 的照片报告采用 0–8。用户拿着其他站点的分数来查时，要能立刻看见本页采用的刻度。结果用中性语言描述本次照片，避免把档位解读为人口百分位。[FreePSL](https://freepsl.com/) · [PSLScale.com](https://pslscale.com/)

## 与 A 站后续 PSL 工具的分工

B 站从首页起就为专门搜索 PSL 的人提供完整量表。已有分数的人可以免传照片查档，想测自己的人可以直接上传。A 站以后同样可以做 PSL 工具内页，从大众评分接续到专项测评，也服务直接从搜索进入该内页的人。两站可以覆盖同一条查询。各站用自己的入口、示例和结果说明兑现各自的产品承诺，上传、质量检测等基础能力可以共用。

A 站的专项页上线后，B 首页继续按查档、测分两种任务记录成效。另将 B 首页与 A 专项页放在同一时期、同一组美国 PSL 查询下比较，以观察专站首页和综合站内页各自能获取什么流量。

## 上线验收与首轮判断

- 手机访客已有分数时，可以直接查懂该分数。分档边界、首尾分值和对应说明一致。手机与桌面另各跑一次照片测评及失败恢复。
- 只有用户主动选定分数且档位说明出现后才触发 `psl_lookup_complete`。默认刻度、演示和测分后自动出现的档位保留为展示行为。
- 本人照片的有效结果第一次可见时触发 `test_complete`，记录 PSL 工具标识 `tool_id`，采用与 A 站相同的会话统计口径。查档和测分分别报告，同一会话两件事都做时，在“任一任务完成”汇总中计一次。
- 首页正文和结果区自然承接 `psl rating` 与 `psl score`。后续只有出现需要独立交付的新任务时，再规划新页。
