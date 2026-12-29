# 星舵特效库参考清单

[Fluri 公开目录](https://fluri.xyz/themes/) 共 141 项。已完成 141 项同类效果，0 项待开发。对应关系按核心交互记录，不表示全部细节一致。

全部支持双语演示与付费托管。4 款免费下载，137 款需有效付费授权。上线前检查手机与桌面画面、减少动态效果偏好、暂停与恢复、参数变化、独立标题和预览图。

天气类的 Winter 与 Falling Snow 分开跟踪，已有飘雪不重复计数。月相按平均朔望月估算，本地天空按设备时钟模拟。

## 完成情况

上次只读检查[官网特效库](https://starrudder.cc/zh/effects)时，目录列出 23 款。第三至第三十五批共 118 款已在本地开发，部署后再复核线上目录。

| 参考分类 | 官网已列出 | 第三至第三十五批新增 | 待开发 |
| --- | --- | --- | ---: |
| 天气 | 山间浮雾、流星长夜、潮汐叠浪、今夜月相、此刻天空、极光帷幕、交互积雪、玻璃雨滴 | — | 0 |
| 互动与视觉 | 追光边框、流体鼠标、虹彩泡泡、鼠标星光 | 星尘尾迹、黑洞引力、故障艺术、鼠标视差、舞台聚光灯、页面涂鸦、星晶光标、液态玻璃、宝藏猎人、闲置屏保、玻璃导航、玻璃通知、灵动岛、页面转场、暗号彩蛋、手绘荧光笔、响指消散、页面燃烧、页面小行星、页面打砖块、页面重力 | 0 |
| 季节与节日 | 樱花、万家灯火、飘雪、圣诞灯串 | 玫瑰花雨、漂浮爱心、新春红包、水晶冰凌、雪景水晶球、雪球大战、冰霜窗、醒狮纳福、四季变换、丘比特之箭、滚动雪人、浪漫情书、圣诞帽、圣诞倒数日历 | 0 |
| 庆祝 | 互动烟花、庆祝彩带 | 指尖仙女棒、节日彩旗、礼物包装、香槟庆祝、迪斯科球、表情爆发、比翼鸟、午夜钟声、幸运转盘、刮刮卡、年度故事、翻页倒计时 | 0 |
| 微型场景 | 锦鲤池 | 纸船浅湾、山谷小火车、生长花园、星光抓娃娃机、折纸世界、迷你建筑工、月球探索 | 0 |
| 角色 | 黑猫探头、星夜幽灵 | 月下夜枭、枝头知更鸟、企鹅跳跳队、踏雪小狐、口袋小龙、攀岩山羊、蘑菇鼠屋、彩蛋兔兔、咕噜眼睛、星夜雪橇、蛛丝秋千 | 0 |
| 网站工具 | 流彩渐变、星图连线 | 滚动显现、倾斜卡片、Cookie 同意罐、无限跑马灯、前后对比滑块、打字机标题、灯光开关、阅读标尺、标签静默提示、引用分享、图片缩放、阅读舒适度、当地时间、阅读进度、碳计量、朗读文章、文章目录、复制代码、返回顶部、FAQ 折叠面板、引用卡片、呼吸放松、视觉模拟镜、磁吸按钮、文字扰动、公告栏、图片热点、收藏爱心、命令面板、营业状态、最近浏览、阅读时长、页面加载动画、客户评价轮播、悬浮购买栏、社交证明、星级评分、图片灯箱、购物车倒计时、数字滚动、页面分区导航、邮件订阅侧栏、链接预览、脚注、表单自动保存、页面反馈、锚点链接、离线提醒、联系按钮、退出弹窗、免邮进度条、年龄确认、轻量视频播放器 | 0 |

## 本地验收记录

- 141 款分批在 Chrome 中检查离线 HTML、画布内容和播放控制。付费导出使用本地构建文件模拟下载响应，下载权限另由本机 MySQL 商业接口测试覆盖。
- 137 款付费特效分批检查了 390 与 1366 像素视口下的播放、暂停、调色和减少动态效果偏好，以及跨站托管、断网和卸载。
- 第三至第三十五批 118 款另在 320 与 1080 像素画布比较相同时间下触碰前后的像素，检查极值参数和连续点按。236 个中英文详情页已检查标题、描述、规范链接、结构化数据和预览图。
- 第十三批液态玻璃在 390 和 1100 像素视口对比开关前后截图，透镜外接框四角采样与背景一致。磁吸测试覆盖标记按钮、未标记按钮和正常点击，文字扰动覆盖自定义中文下载。
- 第十四批在 390 与 1366 像素视口检查三款详情页初始和点按后的实际合成画面。另检查冰霜窗托管层透明度和指针经过处的像素变化。
- 第十五批在 390 与 1366 像素视口检查点按后的详情页截图。另检查四季轮换、醒狮和树的托管位置、爱心箭等待点按及横竖屏落点。
- 第十六批检查了跨站滚动定位、情书短句、圣诞帽跟随目标及日历跨年、闰年、24 扇门开合和空白区域点按。
- 第十七批检查了礼盒开盖、香槟开瓶、镜面球加速和表情爆发的连续帧及点按后的手机、桌面详情页实景。
- 第十八批在 390 与 1366 像素视口检查四款点按后的详情页画面。刮刮卡另测悬停、拖动、揭晓后重置及点击卡外区域。
- 第十九批检查了跨年和闰年倒计时、罗盘寻宝与重玩。跨站和离线页面实际等待 30 秒验证屏保启动，跨站另测按键清屏。
- 第二十批在跨站页面检查了导航焦点、链接跳转、通知纯文本与三条上限、滚动进度、锚点及自定义事件转场、卸载清理。
- 第二十一批跨站验证了暗号输入区域排除、五连点、荧光笔重播、响指与燃烧的自动复原、Esc 中止和卸载后原文保留。
- 第二十二批跨站验证飞船和弹球命中、卡片拖放、Esc 与滚动退出。下载的 JS 另测按钮切换、暂停恢复、卸载后原链接跳转。安装时请在展示区下方留出运动空间，最多使用 32 个子元素。
- 第二十三批验证公告切换和关闭、图片边缘热点与非法坐标、收藏刷新保留与移除、命令面板快捷键搜索跳转。四款均通过双语 SEO、离线导出、访客拒绝下载、会员下载及严格 CSP 跨站托管与卸载检查。安装标记见 README。
- 第二十四批覆盖跨午夜营业、最近浏览去重和清空、中英文混排时长、加载条自动移除。跨站托管检查严格 CSP、断网和卸载。
- 第二十五批验证评价切换与键盘操作、购买栏滚动显隐与价格和禁用同步、动态切换与关闭、评分表单取值与必填校验、重置和只读字段。
- 第二十七批验证订阅卡滚动触发与关闭记忆、站内链接预览与跳转、脚注关闭后恢复原说明、草稿刷新恢复与敏感字段排除、存储不可用提示和卸载后的页面结构。未发送邮件。
- 第二十八批在本地拦截反馈表单，检查正负反馈字段、剪贴板失败回退、Chrome 离线与重连提示、联系链接协议筛选及 Esc 返回焦点。未发送真实反馈或联系消息。
- 第二十九批验证退出弹窗的鼠标和模拟触屏触发、免邮金额变化及日元换算、年龄确认的拒绝和会话记忆、禁用存储、视频按需创建和卸载恢复封面。拦截了 YouTube 请求，未验证真实视频播放。
- 第三十批验证 FAQ 的单开、方向键与原文链接保留，引用选区上限、连续选区不重建保存栏及 117 字符英文成功导出并检查换行，呼吸计时暂停与继续、资源不存在时清理，视觉模拟切换与 Esc 还原。另在 Chrome 中从暂停、重新挂载到销毁，检查四款工具都能恢复原始页面结构和样式。
- 第三十一批在本地模拟语音接口验证逐段高亮、暂停、继续和卸载取消；验证目录页内与侧栏布局、滚动定位和标题 ID 清理；验证长代码滚动时复制按钮位置不变、剪贴板写入和卸载还原；验证返回顶部圆环进度、减少动态效果跳转和焦点恢复。
- 第三十二批验证阅读舒适度的四项开关、动画暂停与恢复及原文样式还原；验证多个时间按本地时区与日期或时间模式转换、保留无效回退和原 datetime；验证阅读进度随文章位置推进、剩余时间减少和节点清理；验证碳计量按 Resource Timing 字节估算、标签渲染和无网络请求。
- 第三十三批验证阅读标尺开关、指针跟随、Esc 和卸载移除；验证标签静默提示的标题与自动图标替换及返回恢复；验证引用分享对选中句子的文字与文本片段链接复制、转义和关闭；验证图片缩放从原位置放大、点击外部与 Esc 返回、键盘入口及属性清理。另确认目录入口按最新批次优先排列。
- 第三十四批验证无缝跑马灯悬停暂停、拖动、轻甩、键盘暂停和克隆清理；验证前后对比滑块的拖动输入、方向键、裁剪位置和样式恢复；验证标题逐字输入、循环句切换、高度预留与原始节点恢复；验证灯光开关的深色滤镜、媒体反相保护、选择记忆、切换闪光和卸载还原。
- 第三十五批验证滚动显现不隐藏初始可见内容、滚动进入后动画与数字计数、减少动态效果和卸载取消；验证倾斜卡片的指针角度、跟随光斑、反向阴影、缓动回正及原样式恢复；验证 Cookie 同意罐的拒绝、自定义勾选、脚本延迟执行、Google Consent Mode v2 更新、本地记忆、重新打开和 Shadow DOM 样式隔离。
- 以上均为本机验证。手机宽度使用 Chrome 模拟，未在真实手机、Safari 或 Firefox 验收。

## 第三至第三十五批交互范围

- 滚动显现仅观察安装时尚未出现在视口内的内容，原始文字始终存在；数字计数保留前后缀与格式。倾斜卡片在触控下不拦截页面滚动，减少动态效果时保持静止。Cookie 同意罐的可选类别初次均不勾选，拒绝与全部接受使用同等大小的按钮；已加载脚本无法撤销执行，撤回同意会更新后续 Consent Mode 信号，重新载入页面可停止已拒绝的脚本。安装示例见 README。
- 无限跑马灯只把副本标为惰性，原内容、链接和键盘入口保留；减少动态效果时默认停止自动滚动。前后对比滑块使用原生 range 输入，可拖动或使用方向键。打字机标题为用户配置的语句预留最高高度，避免文字变化造成页面跳动。灯光开关用整页滤镜提供通用深色回退，会保留常见媒体原色并记忆选择；整页滤镜可能影响带内容的 CSS 背景和固定定位元素，发布前应查看具体站点。安装示例见 README。
- 阅读标尺的遮罩不接收指针事件，页面原有交互继续工作；按钮聚焦后可用方向键细调。标签静默提示可配置自定义文案、自动图标或安全图片地址，自动图标为 data URL，严格 CSP 的 img-src 需允许 data:；返回页面时恢复原标签。引用分享的链接使用最多 300 个所选字符组成 Text Fragment，具体滚动定位由浏览器支持决定。图片缩放使用浏览器动画 API，从图片当前位置往返，遵循减少动态效果设置。安装示例见 README。
- 阅读舒适度只修改标记的文章，关闭面板后保留当前设置，卸载时恢复原样。当地时间使用访客设备提供的时区、语言和时钟习惯，保留机器可读的 datetime 与无脚本回退文本。阅读进度从文章穿过阅读线算起，不把页眉和页脚算进去。碳计量基于 Resource Timing 的 transferSize 与 Sustainable Web Design 2022 因子，缓存和跨源计时限制可能使估算偏低，结果仅供说明，不能替代正式碳审计。安装示例见 README。
- 朗读使用浏览器自带语音，不提供音频文件，实际音色与可用语言取决于浏览器和操作系统。目录会临时补齐缺失的标题 ID，并在卸载时移除。复制代码使用本机剪贴板，权限不可用时改为选中代码并提示手动复制。返回顶部在未显示时只保留轻量的滚动监听，演示区隐藏滚动条并保留滚轮与触控滚动。安装示例见 README。
- FAQ 会改造直接位于分组下的纯文字 h2–h4，已有链接或复合结构的标题跳过。引用图片完全在本机生成，最长 160 字符。呼吸计时按吸气 4 秒、停留 2 秒、呼气 6 秒运行，页面隐藏时暂停。视觉模拟采用 SVG 色觉缺失矩阵与标准滤镜，仅作近似观察，不能替代无障碍验收，也不构成医学诊断。安装示例见 README。
- 退出弹窗按标签页会话限制展示。免邮进度条读取整数金额，不修改运费。年龄确认是自述，不能替代服务端权限控制。轻量视频在点击后加载 YouTube，站内演示播放本地动画。安装示例见 README。
- 页面反馈复用原站 POST 表单。锚点链接使用二至四级标题现有 id。离线提醒监听浏览器状态，联系按钮读取站主标记的链接。安装示例见 README。
- 邮件订阅侧栏展示已有隐藏表单，原网站负责提交。链接预览读取站内链接标注的摘要和可选同站配图。脚注读取本页目标纯文本。自动保存仅用于明确标注的非敏感文字，成功后由网站派发 sr:submitted 清除。安装示例见 README。
- 图片灯箱读取按钮内的图片和 alt。购物车计时仅显示剩余时间，按标签页会话保存，存储不可用时不展示。数字滚动进入视口播放一次，分区导航按页面顺序定位。安装示例见 README。
- 评价轮播和社交证明使用站主提供的公开文字。购买栏适用于单商品页面，触发原加购按钮。星级评分沿用原数字字段，提交与存储由原网站负责。
- 营业状态使用门店时区和每日固定时段。最近浏览只保存标记的页面，限同一标签页会话最近 5 条。阅读时长在安装时统计正文。页面加载动画从安装开始，已加载的页面仅展示完成动画。
- 公告栏支持轮播和关闭，图片热点支持百分比定位，收藏爱心使用访客本地存储，命令面板支持快捷键和关键词搜索。安装示例见 README。
- 页面小行星、页面打砖块、页面重力通过区外 data-sr-play 按钮启动，在 data-sr-target 展示区内操作，退出时恢复子元素。
- 暗号彩蛋支持方向键序列或五连点。手绘荧光笔在标记文字进入视口时启动。响指消散和页面燃烧只对标记区域生效，可按 Esc 恢复。
- 玻璃导航增强带 data-sr-nav 的导航，玻璃通知读取触发元素的 data-sr-toast 纯文本。灵动岛跟随页面阅读进度，页面转场支持页面进入、锚点变化和 sr:transition 事件。离线 HTML 与详情页提供交互演示。
- 年度故事轮播四季插画，翻页倒计时切换本地元旦与午夜，宝藏猎人依照罗盘收集三枚金币。闲置屏保在详情页即时演示，安装后闲置 30 秒启动，操作即退出。
- 比翼鸟点按相依，午夜钟声模拟跨年。幸运转盘停在数字上，刮刮卡点按或拖动揭晓星星，再点重置。四款托管时均在右下角，仅供娱乐，无奖品发放。
- 礼物包装点按开盒，香槟庆祝点按开瓶，迪斯科球点按加速，表情爆发从落点散开。托管时礼盒和香槟瓶靠近底角，镜面球悬在顶部，表情只在点按时出现。
- 滚动雪人随页面进度移动。浪漫情书支持公开短句，圣诞帽跟随首个标记元素。圣诞倒数日历按本地日期倒数，24 扇小门可自由开合，刷新后重置。
- 醒狮纳福点按起跳，四季变换点按换季，丘比特之箭点按指定落点。托管时醒狮和树分别靠右下角和左下角，爱心箭只在点按时发射。
- 雪景水晶球点按摇雪，雪球大战点按投掷，冰霜窗可擦开并重新结霜。托管时水晶球和雪人缩小靠边，冰霜窗整层不透明度为 18%。
- 液态玻璃用浏览器背景滤镜实现局部模糊。磁吸托管只响应带 `data-sr-magnet` 的按钮和链接，保留原点击行为。文字扰动支持短句，托管在安装脚本上用 `data-scramble="你好"` 设置，点击时显示。
- 舞台聚光灯支持指针追光，页面涂鸦按下拖动留痕并自动淡出，星晶光标保留系统指针。托管时涂鸦和光标等待实际输入，星晶光标静止两秒后隐藏，不拦截网页滚动和点击。
- 黑洞引力支持追随指针和加速吸入。故障艺术绘制错位霓虹落日，鼠标视差移动山林和萤火图层。三款均不采集或移动宿主页内容。

- 折纸世界支持点按放飞纸鹤，同时保留最多 10 只手动放飞的纸鹤，迷你建筑工可逐层吊装并在封顶后重新建造，月球探索可起跳和落地扬尘。

- 山谷小火车点按加速，生长花园保留最近点按种下的 12 株花，星光抓娃娃机将选中的小熊送到出口，仅作动画演示。

- 星夜雪橇可连续派送礼盒，同时显示最多 8 个。蛛丝秋千会追视指针，点按画面左侧或右侧可让蜘蛛向对应方向荡下再收回。

- 蘑菇鼠屋支持点按投喂和搬运奶酪，彩蛋兔兔会顶开彩壳跳出，咕噜眼睛支持追视和接力眨眼。

- 踏雪小狐朝点按方向飞扑，口袋小龙跟随指针并喷火，攀岩山羊按左右点按方向在三个岩阶间跳跃。

- 月下夜枭追视并歪头，枝头知更鸟朝点按方向跳跃并显示无声音符，企鹅跳跳队从点按位置向两侧依次跃起。

- 指尖仙女棒和星尘尾迹支持指针或手指移动、点按爆发和自动消散。漂浮爱心支持连续点按放飞。
- 玫瑰花雨会停靠标题并随扫动飘散。节日彩旗可在详情页输入短句并导出，托管时在安装标签上设置 `data-bunting="生日快乐"`。
- 纸船浅湾可点水放船。水晶冰凌沿容器上沿生长、滴水，点按断落后再生。新春红包可点开中英文祝福，未接入优惠码。
- 下表按参考项列出对应的星舵名称、授权和源码。已实现表示本地有对应效果，线上状态以实际部署为准。

## 天气（8）

| 参考项 | 星舵进度 |
| --- | --- |
| [Fog](https://fluri.xyz/fog/) | 付费下载与托管 · [fog](src/features/effects/catalog.ts) · 山间浮雾 |
| [Shooting Stars](https://fluri.xyz/shooting-stars/) | 付费下载与托管 · [shooting-stars](src/features/effects/catalog.ts) · 流星长夜 |
| [Waves](https://fluri.xyz/waves/) | 付费下载与托管 · [waves](src/features/effects/catalog.ts) · 潮汐叠浪 |
| [Moon Phase](https://fluri.xyz/moon-phase/) | 付费下载与托管 · [moon-phase](src/features/effects/catalog.ts) · 今夜月相 |
| [Local Sky](https://fluri.xyz/local-sky/) | 付费下载与托管 · [local-sky](src/features/effects/catalog.ts) · 此刻天空 |
| [Aurora](https://fluri.xyz/aurora/) | 付费下载与托管 · [aurora](src/features/effects/catalog.ts) · 极光帷幕 |
| [Winter](https://fluri.xyz/winter/) | 付费下载与托管 · [winter](src/features/effects/winter.ts) · 交互积雪 |
| [Rainy Window](https://fluri.xyz/rainy-window/) | 付费下载与托管 · [glass-rain](src/features/effects/catalog.ts) · 玻璃雨滴 |

## 互动与视觉（25）

| 参考项 | 星舵进度 |
| --- | --- |
| [Glass Nav](https://fluri.xyz/glass-nav/) | 付费下载与托管 · [glass-nav](src/features/effects/glass-nav.ts) · 玻璃导航 |
| [Glass Toasts](https://fluri.xyz/glass-toasts/) | 付费下载与托管 · [glass-toasts](src/features/effects/glass-toasts.ts) · 玻璃通知 |
| [Dynamic Island](https://fluri.xyz/dynamic-island/) | 付费下载与托管 · [dynamic-island](src/features/effects/dynamic-island.ts) · 灵动岛 |
| [Glow Border](https://fluri.xyz/glow-border/) | 付费下载与托管 · [glow-border](src/features/effects/glow-border.ts) · 追光边框 |
| [Page Transitions](https://fluri.xyz/page-transitions/) | 付费下载与托管 · [page-transitions](src/features/effects/page-transitions.ts) · 页面转场 |
| [Liquid Glass](https://fluri.xyz/liquid-glass/) | 付费下载与托管 · [liquid-glass](src/features/effects/liquid-glass.ts) · 液态玻璃 |
| [Custom Cursor](https://fluri.xyz/custom-cursor/) | 付费下载与托管 · [custom-cursor](src/features/effects/custom-cursor.ts) · 星晶光标 |
| [Parallax](https://fluri.xyz/parallax/) | 付费下载与托管 · [parallax](src/features/effects/parallax.ts) · 鼠标视差 |
| [Secret Code](https://fluri.xyz/secret-code/) | 付费下载与托管 · [secret-code](src/features/effects/secret-code.ts) · 暗号彩蛋 |
| [Marker Highlight](https://fluri.xyz/marker-highlight/) | 付费下载与托管 · [marker-highlight](src/features/effects/marker-highlight.ts) · 手绘荧光笔 |
| [Treasure Hunt](https://fluri.xyz/treasure-hunt/) | 付费下载与托管 · [treasure-hunt](src/features/effects/treasure-hunt.ts) · 宝藏猎人 |
| [Fluid Cursor](https://fluri.xyz/fluid-cursor/) | 付费下载与托管 · [fluid-cursor](src/features/effects/fluid-cursor.ts) · 流体鼠标 |
| [Black Hole](https://fluri.xyz/black-hole/) | 付费下载与托管 · [black-hole](src/features/effects/black-hole.ts) · 黑洞引力 |
| [Page Asteroids](https://fluri.xyz/page-asteroids/) | 付费下载与托管 · [page-asteroids](src/features/effects/page-play.ts) · 页面小行星 |
| [Idle Screensaver](https://fluri.xyz/idle-screensaver/) | 付费下载与托管 · [idle-screensaver](src/features/effects/idle-screensaver.ts) · 闲置屏保 |
| [Page Snap](https://fluri.xyz/page-snap/) | 付费下载与托管 · [page-snap](src/features/effects/page-wipe.ts) · 响指消散 |
| [Glitch](https://fluri.xyz/glitch/) | 付费下载与托管 · [glitch](src/features/effects/glitch.ts) · 故障艺术 |
| [Page Doodle](https://fluri.xyz/page-doodle/) | 付费下载与托管 · [page-doodle](src/features/effects/page-doodle.ts) · 页面涂鸦 |
| [Page Burn](https://fluri.xyz/page-burn/) | 付费下载与托管 · [page-burn](src/features/effects/page-wipe.ts) · 页面燃烧 |
| [Spotlight](https://fluri.xyz/spotlight/) | 付费下载与托管 · [spotlight](src/features/effects/spotlight.ts) · 舞台聚光灯 |
| [Page Breakout](https://fluri.xyz/page-breakout/) | 付费下载与托管 · [page-breakout](src/features/effects/page-play.ts) · 页面打砖块 |
| [Page Gravity](https://fluri.xyz/page-gravity/) | 付费下载与托管 · [page-gravity](src/features/effects/page-play.ts) · 页面重力 |
| [Bubble Pop](https://fluri.xyz/bubble-pop/) | 付费下载与托管 · [bubble-pop](src/features/effects/catalog.ts) · 虹彩泡泡 |
| [Cursor Trail](https://fluri.xyz/cursor-trail/) | 免费下载与付费托管 · [star-trail](src/features/effects/catalog.ts) · 鼠标星光 |
| [Fairy Dust](https://fluri.xyz/fairy-dust/) | 付费下载与托管 · [fairy-dust](src/features/effects/fairy-dust.ts) · 星尘尾迹 |

## 季节与节日（18）

| 参考项 | 星舵进度 |
| --- | --- |
| [Lion Dance](https://fluri.xyz/lion-dance/) | 付费下载与托管 · [lion-dance](src/features/effects/lion-dance.ts) · 醒狮纳福 |
| [Rose Petals](https://fluri.xyz/rose-petals/) | 付费下载与托管 · [rose-petals](src/features/effects/rose-petals.ts) · 玫瑰花雨 |
| [Scroll Snowman](https://fluri.xyz/scroll-snowman/) | 付费下载与托管 · [scroll-snowman](src/features/effects/scroll-snowman.ts) · 滚动雪人 |
| [Love Note](https://fluri.xyz/love-note/) | 付费下载与托管 · [love-note](src/features/effects/love-note.ts) · 浪漫情书 |
| [Red Envelopes](https://fluri.xyz/red-envelopes/) | 付费下载与托管 · [red-envelopes](src/features/effects/red-envelopes.ts) · 新春红包 |
| [Icicles](https://fluri.xyz/icicles/) | 付费下载与托管 · [icicles](src/features/effects/icicles.ts) · 水晶冰凌 |
| [Cupid’s Arrow](https://fluri.xyz/cupids-arrow/) | 付费下载与托管 · [cupids-arrow](src/features/effects/cupids-arrow.ts) · 丘比特之箭 |
| [Cherry Blossom](https://fluri.xyz/cherry-blossom/) | 免费下载与付费托管 · [cherry-blossoms](src/features/effects/catalog.ts) · 樱花 |
| [Lanterns](https://fluri.xyz/lanterns/) | 付费下载与托管 · [lanterns](src/features/effects/catalog.ts) · 万家灯火 |
| [Hearts](https://fluri.xyz/hearts/) | 付费下载与托管 · [hearts](src/features/effects/hearts.ts) · 漂浮爱心 |
| [Santa Hat](https://fluri.xyz/santa-hat/) | 付费下载与托管 · [santa-hat](src/features/effects/santa-hat.ts) · 圣诞帽 |
| [Four Seasons](https://fluri.xyz/four-seasons/) | 付费下载与托管 · [four-seasons](src/features/effects/four-seasons.ts) · 四季变换 |
| [Falling Snow](https://fluri.xyz/falling-snow/) | 免费下载与付费托管 · [snow](src/features/effects/catalog.ts) · 飘雪 |
| [Snowball Fight](https://fluri.xyz/snowball-fight/) | 付费下载与托管 · [snowball-fight](src/features/effects/snowball-fight.ts) · 雪球大战 |
| [Snow Globe](https://fluri.xyz/snow-globe/) | 付费下载与托管 · [snow-globe](src/features/effects/snow-globe.ts) · 雪景水晶球 |
| [Frosted Window](https://fluri.xyz/frosted-window/) | 付费下载与托管 · [frosted-window](src/features/effects/frosted-window.ts) · 冰霜窗 |
| [Advent Calendar](https://fluri.xyz/advent-calendar/) | 付费下载与托管 · [advent-calendar](src/features/effects/advent-calendar.ts) · 圣诞倒数日历 |
| [Fairy Lights](https://fluri.xyz/fairy-lights/) | 付费下载与托管 · [fairy-lights](src/features/effects/fairy-lights.ts) · 圣诞灯串 |

## 庆祝（14）

| 参考项 | 星舵进度 |
| --- | --- |
| [Gift Wrap](https://fluri.xyz/gift-wrap/) | 付费下载与托管 · [gift-wrap](src/features/effects/gift-wrap.ts) · 礼物包装 |
| [Champagne](https://fluri.xyz/champagne/) | 付费下载与托管 · [champagne](src/features/effects/champagne.ts) · 香槟庆祝 |
| [Sparkler](https://fluri.xyz/sparkler/) | 付费下载与托管 · [sparkler](src/features/effects/sparkler.ts) · 指尖仙女棒 |
| [Wrapped Story](https://fluri.xyz/wrapped-story/) | 付费下载与托管 · [wrapped-story](src/features/effects/wrapped-story.ts) · 年度故事 |
| [Love Birds](https://fluri.xyz/love-birds/) | 付费下载与托管 · [love-birds](src/features/effects/love-birds.ts) · 比翼鸟 |
| [Disco Ball](https://fluri.xyz/disco-ball/) | 付费下载与托管 · [disco-ball](src/features/effects/disco-ball.ts) · 迪斯科球 |
| [Midnight](https://fluri.xyz/midnight/) | 付费下载与托管 · [midnight](src/features/effects/midnight.ts) · 午夜钟声 |
| [Bunting](https://fluri.xyz/bunting/) | 付费下载与托管 · [bunting](src/features/effects/bunting.ts) · 节日彩旗 |
| [Emoji Burst](https://fluri.xyz/emoji-burst/) | 付费下载与托管 · [emoji-burst](src/features/effects/emoji-burst.ts) · 表情爆发 |
| [Flip Countdown](https://fluri.xyz/flip-countdown/) | 付费下载与托管 · [flip-countdown](src/features/effects/flip-countdown.ts) · 翻页倒计时 |
| [Spin the Wheel](https://fluri.xyz/prize-wheel/) | 付费下载与托管 · [prize-wheel](src/features/effects/prize-wheel.ts) · 幸运转盘 |
| [Scratch Card](https://fluri.xyz/scratch-card/) | 付费下载与托管 · [scratch-card](src/features/effects/scratch-card.ts) · 刮刮卡 |
| [Fireworks](https://fluri.xyz/fireworks/) | 付费下载与托管 · [fireworks](src/features/effects/catalog.ts) · 互动烟花 |
| [Confetti](https://fluri.xyz/confetti/) | 免费下载与付费托管 · [confetti](src/features/effects/catalog.ts) · 庆祝彩带 |

## 微型场景（8）

| 参考项 | 星舵进度 |
| --- | --- |
| [Tiny Train](https://fluri.xyz/tiny-train/) | 付费下载与托管 · [tiny-train](src/features/effects/tiny-train.ts) · 山谷小火车 |
| [Paper Boats](https://fluri.xyz/paper-boats/) | 付费下载与托管 · [paper-boats](src/features/effects/paper-boats.ts) · 纸船浅湾 |
| [Koi Pond](https://fluri.xyz/koi-pond/) | 付费下载与托管 · [koi-pond](src/features/effects/koi-pond.ts) · 锦鲤池 |
| [Living Garden](https://fluri.xyz/living-garden/) | 付费下载与托管 · [living-garden](src/features/effects/living-garden.ts) · 生长花园 |
| [Claw Machine](https://fluri.xyz/claw-machine/) | 付费下载与托管 · [claw-machine](src/features/effects/claw-machine.ts) · 星光抓娃娃机 |
| [Origami World](https://fluri.xyz/origami/) | 付费下载与托管 · [origami](src/features/effects/origami.ts) · 折纸世界 |
| [Tiny Builders](https://fluri.xyz/tiny-builders/) | 付费下载与托管 · [tiny-builders](src/features/effects/tiny-builders.ts) · 迷你建筑工 |
| [Moon Explorer](https://fluri.xyz/moon-explorer/) | 付费下载与托管 · [moon-explorer](src/features/effects/moon-explorer.ts) · 月球探索 |

## 角色（13）

| 参考项 | 星舵进度 |
| --- | --- |
| [Climbing Goat](https://fluri.xyz/climbing-goat/) | 付费下载与托管 · [climbing-goat](src/features/effects/climbing-goat.ts) · 攀岩山羊 |
| [Robin](https://fluri.xyz/robin/) | 付费下载与托管 · [robin](src/features/effects/robin.ts) · 枝头知更鸟 |
| [Snow Fox](https://fluri.xyz/snow-fox/) | 付费下载与托管 · [snow-fox](src/features/effects/snow-fox.ts) · 踏雪小狐 |
| [Night Owl](https://fluri.xyz/night-owl/) | 付费下载与托管 · [night-owl](src/features/effects/night-owl.ts) · 月下夜枭 |
| [Mouse House](https://fluri.xyz/mouse-house/) | 付费下载与托管 · [mouse-house](src/features/effects/mouse-house.ts) · 蘑菇鼠屋 |
| [Penguins](https://fluri.xyz/penguins/) | 付费下载与托管 · [penguins](src/features/effects/penguins.ts) · 企鹅跳跳队 |
| [Easter Bunny](https://fluri.xyz/easter-bunny/) | 付费下载与托管 · [easter-bunny](src/features/effects/easter-bunny.ts) · 彩蛋兔兔 |
| [Googly Eyes](https://fluri.xyz/googly-eyes/) | 付费下载与托管 · [googly-eyes](src/features/effects/googly-eyes.ts) · 咕噜眼睛 |
| [Santa’s Sleigh](https://fluri.xyz/santa-sleigh/) | 付费下载与托管 · [santa-sleigh](src/features/effects/santa-sleigh.ts) · 星夜雪橇 |
| [Pocket Dragon](https://fluri.xyz/pocket-dragon/) | 付费下载与托管 · [pocket-dragon](src/features/effects/pocket-dragon.ts) · 口袋小龙 |
| [Spider](https://fluri.xyz/spider/) | 付费下载与托管 · [spider](src/features/effects/spider.ts) · 蛛丝秋千 |
| [Black Cat](https://fluri.xyz/black-cat/) | 付费下载与托管 · [black-cat](src/features/effects/black-cat.ts) · 黑猫探头 |
| [Ghost](https://fluri.xyz/ghost/) | 付费下载与托管 · [ghost](src/features/effects/ghost.ts) · 星夜幽灵 |

## 网站工具（55）

| 参考项 | 星舵进度 |
| --- | --- |
| [Announcement Bar](https://fluri.xyz/announcement-bar/) | 付费下载与托管 · [announcement-bar](src/features/effects/announcement-bar.ts) · 公告栏 |
| [Image Hotspots](https://fluri.xyz/image-hotspots/) | 付费下载与托管 · [image-hotspots](src/features/effects/image-hotspots.ts) · 图片热点 |
| [Wishlist Hearts](https://fluri.xyz/wishlist-hearts/) | 付费下载与托管 · [wishlist-hearts](src/features/effects/wishlist-hearts.ts) · 收藏爱心 |
| [Command Palette](https://fluri.xyz/command-palette/) | 付费下载与托管 · [command-palette](src/features/effects/command-palette.ts) · 命令面板 |
| [Open Now](https://fluri.xyz/open-now/) | 付费下载与托管 · [open-now](src/features/effects/open-now.ts) · 营业状态 |
| [Recently Viewed](https://fluri.xyz/recently-viewed/) | 付费下载与托管 · [recently-viewed](src/features/effects/recently-viewed.ts) · 最近浏览 |
| [Reading Time](https://fluri.xyz/reading-time/) | 付费下载与托管 · [reading-time](src/features/effects/reading-time.ts) · 阅读时长 |
| [Page Preloader](https://fluri.xyz/page-preloader/) | 付费下载与托管 · [page-preloader](src/features/effects/page-preloader.ts) · 页面加载动画 |
| [Testimonial Slider](https://fluri.xyz/testimonial-slider/) | 付费下载与托管 · [testimonial-slider](src/features/effects/testimonial-slider.ts) · 客户评价轮播 |
| [Sticky Buy Bar](https://fluri.xyz/sticky-buy-bar/) | 付费下载与托管 · [sticky-buy-bar](src/features/effects/sticky-buy-bar.ts) · 悬浮购买栏 |
| [Social Proof](https://fluri.xyz/social-proof/) | 付费下载与托管 · [social-proof](src/features/effects/social-proof.ts) · 社交证明 |
| [Star Rating](https://fluri.xyz/star-rating/) | 付费下载与托管 · [star-rating](src/features/effects/star-rating.ts) · 星级评分 |
| [Lightbox](https://fluri.xyz/lightbox/) | 付费下载与托管 · [lightbox](src/features/effects/lightbox.ts) · 图片灯箱 |
| [Cart Timer](https://fluri.xyz/cart-timer/) | 付费下载与托管 · [cart-timer](src/features/effects/cart-timer.ts) · 购物车倒计时 |
| [Count Up](https://fluri.xyz/count-up/) | 付费下载与托管 · [count-up](src/features/effects/count-up.ts) · 数字滚动 |
| [Section Dots](https://fluri.xyz/section-dots/) | 付费下载与托管 · [section-dots](src/features/effects/section-dots.ts) · 页面分区导航 |
| [Newsletter Slide](https://fluri.xyz/newsletter-slide/) | 付费下载与托管 · [newsletter-slide](src/features/effects/newsletter-slide.ts) · 邮件订阅侧栏 |
| [Link Preview](https://fluri.xyz/link-preview/) | 付费下载与托管 · [link-preview](src/features/effects/reading-cards.ts) · 链接预览 |
| [Footnotes](https://fluri.xyz/footnotes/) | 付费下载与托管 · [footnotes](src/features/effects/reading-cards.ts) · 脚注 |
| [Form Autosave](https://fluri.xyz/form-autosave/) | 付费下载与托管 · [form-autosave](src/features/effects/form-autosave.ts) · 表单自动保存 |
| [Page Feedback](https://fluri.xyz/page-feedback/) | 付费下载与托管 · [page-feedback](src/features/effects/page-feedback.ts) · 页面反馈 |
| [Anchor Links](https://fluri.xyz/anchor-links/) | 付费下载与托管 · [anchor-links](src/features/effects/anchor-links.ts) · 锚点链接 |
| [Offline Notice](https://fluri.xyz/offline-notice/) | 付费下载与托管 · [offline-notice](src/features/effects/offline-notice.ts) · 离线提醒 |
| [Contact Button](https://fluri.xyz/contact-button/) | 付费下载与托管 · [contact-button](src/features/effects/contact-button.ts) · 联系按钮 |
| [Exit Popup](https://fluri.xyz/exit-popup/) | 付费下载与托管 · [exit-popup](src/features/effects/exit-popup.ts) · 退出弹窗 |
| [Shipping Bar](https://fluri.xyz/shipping-bar/) | 付费下载与托管 · [shipping-bar](src/features/effects/shipping-bar.ts) · 免邮进度条 |
| [Age Gate](https://fluri.xyz/age-gate/) | 付费下载与托管 · [age-gate](src/features/effects/age-gate.ts) · 年龄确认 |
| [Lite Video](https://fluri.xyz/lite-video/) | 付费下载与托管 · [lite-video](src/features/effects/lite-video.ts) · 轻量视频播放器 |
| [FAQ Accordion](https://fluri.xyz/faq-accordion/) | 付费下载与托管 · [faq-accordion](src/features/effects/faq-accordion.ts) · FAQ 折叠面板 |
| [Quote Card](https://fluri.xyz/quote-card/) | 付费下载与托管 · [quote-card](src/features/effects/quote-card.ts) · 引用卡片 |
| [Breathing Break](https://fluri.xyz/breathing-break/) | 付费下载与托管 · [breathing-break](src/features/effects/breathing-break.ts) · 呼吸放松 |
| [Empathy Lens](https://fluri.xyz/empathy-lens/) | 付费下载与托管 · [empathy-lens](src/features/effects/empathy-lens.ts) · 视觉模拟镜 |
| [Read Aloud](https://fluri.xyz/read-aloud/) | 付费下载与托管 · [read-aloud](src/features/effects/read-aloud.ts) · 朗读文章 |
| [Table of Contents](https://fluri.xyz/table-of-contents/) | 付费下载与托管 · [table-of-contents](src/features/effects/table-of-contents.ts) · 文章目录 |
| [Copy Code](https://fluri.xyz/copy-code/) | 付费下载与托管 · [copy-code](src/features/effects/copy-code.ts) · 复制代码 |
| [Back to Top](https://fluri.xyz/back-to-top/) | 付费下载与托管 · [back-to-top](src/features/effects/back-to-top.ts) · 返回顶部 |
| [Reading Comfort](https://fluri.xyz/reading-comfort/) | 付费下载与托管 · [reading-comfort](src/features/effects/reading-comfort.ts) · 阅读舒适度 |
| [Local Time](https://fluri.xyz/local-time/) | 付费下载与托管 · [local-time](src/features/effects/local-time.ts) · 当地时间 |
| [Reading Progress](https://fluri.xyz/reading-progress/) | 付费下载与托管 · [reading-progress](src/features/effects/reading-progress.ts) · 阅读进度 |
| [Carbon Meter](https://fluri.xyz/carbon-meter/) | 付费下载与托管 · [carbon-meter](src/features/effects/carbon-meter.ts) · 碳计量 |
| [Reading Ruler](https://fluri.xyz/reading-ruler/) | 付费下载与托管 · [reading-ruler](src/features/effects/reading-ruler.ts) · 阅读标尺 |
| [Tab Whisper](https://fluri.xyz/tab-whisper/) | 付费下载与托管 · [tab-whisper](src/features/effects/tab-whisper.ts) · 标签静默提示 |
| [Quote Share](https://fluri.xyz/quote-share/) | 付费下载与托管 · [quote-share](src/features/effects/quote-share.ts) · 引用分享 |
| [Image Zoom](https://fluri.xyz/image-zoom/) | 付费下载与托管 · [image-zoom](src/features/effects/image-zoom.ts) · 图片缩放 |
| [Infinite Marquee](https://fluri.xyz/infinite-marquee/) | 付费下载与托管 · [infinite-marquee](src/features/effects/infinite-marquee.ts) · 无限跑马灯 |
| [Before/After Slider](https://fluri.xyz/before-after-slider/) | 付费下载与托管 · [before-after-slider](src/features/effects/before-after-slider.ts) · 前后对比滑块 |
| [Magnetic Buttons](https://fluri.xyz/magnetic-buttons/) | 付费下载与托管 · [magnetic-buttons](src/features/effects/magnetic-buttons.ts) · 磁吸按钮 |
| [Text Scramble](https://fluri.xyz/text-scramble/) | 付费下载与托管 · [text-scramble](src/features/effects/text-scramble.ts) · 文字扰动 |
| [Mesh Gradient](https://fluri.xyz/mesh-gradient/) | 付费下载与托管 · [mesh-gradient](src/features/effects/catalog.ts) · 流彩渐变 |
| [Constellation](https://fluri.xyz/constellation/) | 付费下载与托管 · [constellation](src/features/effects/catalog.ts) · 星图连线 |
| [Typewriter](https://fluri.xyz/typewriter/) | 付费下载与托管 · [typewriter](src/features/effects/typewriter.ts) · 打字机标题 |
| [Light Switch](https://fluri.xyz/light-switch/) | 付费下载与托管 · [light-switch](src/features/effects/light-switch.ts) · 灯光开关 |
| [Scroll Reveal](https://fluri.xyz/scroll-reveal/) | 付费下载与托管 · [scroll-reveal](src/features/effects/scroll-reveal.ts) · 滚动显现 |
| [Tilt Cards](https://fluri.xyz/tilt-cards/) | 付费下载与托管 · [tilt-cards](src/features/effects/tilt-cards.ts) · 倾斜卡片 |
| [Cookie Jar](https://fluri.xyz/cookie-jar/) | 付费下载与托管 · [cookie-jar](src/features/effects/cookie-jar.ts) · Cookie 同意罐 |
