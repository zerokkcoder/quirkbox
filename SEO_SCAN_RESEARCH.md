# SEO Scan 调研与验收建议

调研日期为 2026-12-26。以下现状记录针对本轮优化前的代码，验收建议不代表实测结果。

## 参考产品

| 一手资料 | 核实内容 | 对本站的启发 |
|---|---|---|
| [Werfgoed 工具目录](https://www.werfgoed.nl/tools/) | 提供 61 项检查的单页扫描器，以及独立的 robots.txt 和结构化数据检查器。主扫描器包含标题层级、搜索摘要、社交分享与 AI 可读性。 | 一个页面内先呈现关键结论，具体规则和证据可展开查看。 |
| [作者在 DEV 的说明](https://dev.to/werfgoed/i-bundled-my-routine-seo-checks-into-a-free-scan-seo-geo-and-aeo-3p1c) | 支持 URL 和粘贴 HTML，按六类评估，显示 SEO、GEO、AEO 三项分数和前五条建议。可在浏览器保存并比较复扫结果，支持 PDF 报告。 | 为站长保留修改前后的可比结果，明确哪些项目需要网络。 |
| [扫描器公开页面](https://www.werfgoed.nl/tools/seo-scan/) | 首屏以 URL 和启动按钮为主，展示示例分数和三条示例行动。页面说明打开报告需企业邮箱。 | 本站可保持免登录、免填邮箱，示例需标注来源，不使用看似真实的占位分数。 |

## 本站初版审阅

- [分析器](src/features/seo-scan/lib/analyze.ts)已有技术、抓取、元数据、内容、结构化数据和信任六类，以及三项分数和前五条建议。两边分类和权重不同，分数不能直接横向对标。重点检查适用项、实际证据和修复顺序。
- [界面](src/features/seo-scan/components/seo-scan-tool.tsx)已有中英文、四种站点类型、URL 和源码模式、历史比较、Markdown、JSON 和浏览器打印。打印时可利用系统的另存为 PDF 功能。建议把次要操作移出主输入区域，报告先呈现最重要的修复建议。
- [抓取模块](src/features/seo-scan/lib/fetch.ts)和 [API](src/app/api/seo-scan/route.ts)初版把未知异常统一归入 fetchFailed。页面返回 HTTP、网络请求失败、正文解码失败和报告生成异常需要分开验证，避免提示用户反复修改有效地址。

## 验收重点

1. 在 URL 模式输入 [StarRudder 首页](https://starrudder.cc/)，检查最终地址、页面标题、HTTP 状态、标题大纲和前三条改进建议。未取得的附属文件单独说明，不丢弃已取得的页面结果。报告和导出不应包含响应中的会话 Cookie。
2. 在源码模式使用具有不同页面标题与社交标题的样例，验证两类预览各自的数据来源。实际搜索结果会动态生成，[标题链接](https://developers.google.com/search/docs/appearance/title-link)和[搜索摘要](https://developers.google.com/search/docs/appearance/snippet)均只能近似预览。源码模式未测网络项应从计分分母排除。
3. 分别测试 robots.txt 有明确规则、404、429、5xx 和超时。[Google 抓取规范](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec)对缺失与临时故障有不同处理，后者还与缓存及持续时间相关。抓取失败时不应推断全部爬虫获准，也不能把 Google 的规则直接套用给所有 AI 爬虫。
4. 将 GEO、AEO 解释成页面信号的启发式评估。[Google 对 AI 搜索的说明](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide)明确指出，无须专门的 AI 文本文件或额外的特殊结构化标记。可提供 llms.txt 检查，缺失不代表网页无法被引用。
5. 验证窄屏下长网址、标题和代码不撑破布局，键盘可提交、查看错误和筛选问题。相同网址和站点类型复扫后可比较，用户可清空历史。打印时排除表单、操作按钮和无关站点导航。

## 修复后的实测与分数解释

本机直连出现 ECONNRESET。通过受信任的开发代理连接经校验的公网 IP，使用简短的 StarRudder 客户端标识后，[首页](https://starrudder.cc/)返回 200。代理会影响首字节时间。遇到 HTTP 错误页时停止评分。robots.txt 暂时不可用时保留未知状态。缺少可选 llms.txt、sameAs 或站内搜索功能不会单独判为失败。

同一次抓取输入 [analyze](src/features/seo-scan/lib/analyze.ts) 的四种类型。总分由技术 15%、抓取与索引 20%、元信息与社交 15%、内容 20%、结构化数据 15%、信任 15% 加权。各类内部按项目权重计分，通过、警告、失败分别取 1、0.5、0，不适用跳过。三个专项分另算。此为本站诊断模型，搜索平台没有背书这些分数。

| 类型 | 适用项 / 67 | 总分 | SEO | GEO | AEO |
|---|---:|---:|---:|---:|---:|
| 企业 | 55 | 79 | 87 | 74 | 87 |
| 本地商家 | 58 | 77 | 83 | 67 | 87 |
| 电商 | 57 | 77 | 83 | 68 | 87 |
| 内容 / 博客 | 57 | 77 | 83 | 67 | 79 |

建议优先补充目录首页和工具详情两类模板。前者重视分类标题、可抓取链接和导航，后者重视用途说明、操作步骤、示例和适用的软件结构化数据。长文可读性、词数与日期对目录的解释力有限。后续可区分文章、商品详情、门店、落地页和文档。参考 [Google 结构化数据功能库](https://developers.google.com/search/docs/appearance/structured-data/search-gallery) 选择真实适用的标记。

当前首页应先复核生产安全响应头、[发布者字段](src/app/layout.tsx)、[工具目录](src/components/sections/tools-directory.tsx)和[页脚](src/components/shared/site-footer.tsx)的隐私与联系入口。没有实际内容或官方账号时，不应为提高分数虚构问答、地址、评价或外部身份。
