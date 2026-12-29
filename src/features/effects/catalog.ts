export const ranges = {
  density: [1, 120],
  speed: [1, 100],
  size: [1, 32],
  opacity: [1, 100],
  seed: [0, 65535],
} as const;

export const effects = [
  {
    slug: "scroll-reveal", category: "website", name: { zh: "滚动显现", en: "Scroll Reveal" }, tier: "pro", version: "0.1.0",
    preview: "#27344d", defaults: { color: "#ffd08c", density: 21, speed: 25, size: 24, opacity: 100, seed: 173 },
  },
  {
    slug: "tilt-cards", category: "website", name: { zh: "倾斜卡片", en: "Tilt Cards" }, tier: "pro", version: "0.1.0",
    preview: "#312e48", defaults: { color: "#96e1ee", density: 21, speed: 25, size: 24, opacity: 100, seed: 174 },
  },
  {
    slug: "cookie-jar", category: "website", name: { zh: "Cookie 同意罐", en: "Cookie Jar" }, tier: "pro", version: "0.1.0",
    preview: "#3a3147", defaults: { color: "#ffd28d", density: 22, speed: 25, size: 24, opacity: 100, seed: 175 },
  },
  {
    slug: "infinite-marquee", category: "website", name: { zh: "无限跑马灯", en: "Infinite Marquee" }, tier: "pro", version: "0.1.0",
    preview: "#233451", defaults: { color: "#9fe5ef", density: 22, speed: 25, size: 26, opacity: 100, seed: 169 },
  },
  {
    slug: "before-after-slider", category: "website", name: { zh: "前后对比滑块", en: "Before/After Slider" }, tier: "pro", version: "0.1.0",
    preview: "#34405b", defaults: { color: "#ffd38e", density: 20, speed: 25, size: 24, opacity: 100, seed: 170 },
  },
  {
    slug: "typewriter", category: "website", name: { zh: "打字机标题", en: "Typewriter" }, tier: "pro", version: "0.1.0",
    preview: "#1c3046", defaults: { color: "#8fe8e0", density: 22, speed: 25, size: 24, opacity: 100, seed: 171 },
  },
  {
    slug: "light-switch", category: "website", name: { zh: "灯光开关", en: "Light Switch" }, tier: "pro", version: "0.1.0",
    preview: "#302b43", defaults: { color: "#ffd08c", density: 20, speed: 25, size: 28, opacity: 100, seed: 172 },
  },
  {
    slug: "reading-ruler", category: "website", name: { zh: "阅读标尺", en: "Reading Ruler" }, tier: "pro", version: "0.1.0",
    preview: "#2e3047", defaults: { color: "#ffd089", density: 22, speed: 25, size: 30, opacity: 100, seed: 165 },
  },
  {
    slug: "tab-whisper", category: "website", name: { zh: "标签静默提示", en: "Tab Whisper" }, tier: "pro", version: "0.1.0",
    preview: "#19364d", defaults: { color: "#ffbf91", density: 20, speed: 25, size: 24, opacity: 100, seed: 166 },
  },
  {
    slug: "quote-share", category: "website", name: { zh: "引用分享", en: "Quote Share" }, tier: "pro", version: "0.1.0",
    preview: "#402a45", defaults: { color: "#8fe8ed", density: 23, speed: 25, size: 24, opacity: 100, seed: 167 },
  },
  {
    slug: "image-zoom", category: "website", name: { zh: "图片缩放", en: "Image Zoom" }, tier: "pro", version: "0.1.0",
    preview: "#1d3c4a", defaults: { color: "#8be1d2", density: 21, speed: 25, size: 24, opacity: 100, seed: 168 },
  },
  {
    slug: "reading-comfort", category: "website", name: { zh: "阅读舒适度", en: "Reading Comfort" }, tier: "pro", version: "0.1.0",
    preview: "#31354f", defaults: { color: "#ffd59a", density: 21, speed: 25, size: 24, opacity: 100, seed: 161 },
  },
  {
    slug: "local-time", category: "website", name: { zh: "当地时间", en: "Local Time" }, tier: "pro", version: "0.1.0",
    preview: "#173347", defaults: { color: "#8fe9e5", density: 23, speed: 25, size: 24, opacity: 100, seed: 162 },
  },
  {
    slug: "reading-progress", category: "website", name: { zh: "阅读进度", en: "Reading Progress" }, tier: "pro", version: "0.1.0",
    preview: "#2d3144", defaults: { color: "#ffd089", density: 22, speed: 25, size: 24, opacity: 100, seed: 163 },
  },
  {
    slug: "carbon-meter", category: "website", name: { zh: "碳计量", en: "Carbon Meter" }, tier: "pro", version: "0.1.0",
    preview: "#173c39", defaults: { color: "#8be0ad", density: 20, speed: 25, size: 24, opacity: 100, seed: 164 },
  },
  {
    slug: "read-aloud", category: "website", name: { zh: "朗读文章", en: "Read Aloud" }, tier: "pro", version: "0.1.0",
    preview: "#162a43", defaults: { color: "#a4e6ff", density: 23, speed: 25, size: 24, opacity: 100, seed: 157 },
  },
  {
    slug: "table-of-contents", category: "website", name: { zh: "文章目录", en: "Table of Contents" }, tier: "pro", version: "0.1.0",
    preview: "#26324c", defaults: { color: "#ffd793", density: 24, speed: 25, size: 24, opacity: 100, seed: 158 },
  },
  {
    slug: "copy-code", category: "website", name: { zh: "复制代码", en: "Copy Code" }, tier: "pro", version: "0.1.0",
    preview: "#17273e", defaults: { color: "#78e4d1", density: 22, speed: 25, size: 24, opacity: 100, seed: 159 },
  },
  {
    slug: "back-to-top", category: "website", name: { zh: "返回顶部", en: "Back to Top" }, tier: "pro", version: "0.1.0",
    preview: "#1c3046", defaults: { color: "#ffbd88", density: 20, speed: 25, size: 24, opacity: 100, seed: 160 },
  },
  {
    slug: "faq-accordion", category: "website", name: { zh: "FAQ 折叠面板", en: "FAQ accordion" }, tier: "pro", version: "0.1.0",
    preview: "#142d4a", defaults: { color: "#89ecd3", density: 24, speed: 25, size: 24, opacity: 100, seed: 153 },
  },
  {
    slug: "quote-card", category: "website", name: { zh: "引用卡片", en: "Quote card" }, tier: "pro", version: "0.1.0",
    preview: "#432344", defaults: { color: "#ffcb8e", density: 22, speed: 25, size: 24, opacity: 100, seed: 154 },
  },
  {
    slug: "breathing-break", category: "website", name: { zh: "呼吸放松", en: "Breathing break" }, tier: "pro", version: "0.1.0",
    preview: "#112b48", defaults: { color: "#81f2df", density: 30, speed: 25, size: 24, opacity: 100, seed: 155 },
  },
  {
    slug: "empathy-lens", category: "website", name: { zh: "视觉模拟镜", en: "Empathy Lens" }, tier: "pro", version: "0.1.0",
    preview: "#19374b", defaults: { color: "#b7adff", density: 21, speed: 25, size: 24, opacity: 100, seed: 156 },
  },
  {
    slug: "exit-popup", category: "website", name: { zh: "退出弹窗", en: "Exit popup" }, tier: "pro", version: "0.1.0",
    preview: "#243252", defaults: { color: "#ffd186", density: 22, speed: 25, size: 24, opacity: 100, seed: 149 },
  },
  {
    slug: "shipping-bar", category: "website", name: { zh: "免邮进度条", en: "Shipping bar" }, tier: "pro", version: "0.1.0",
    preview: "#143952", defaults: { color: "#80eacb", density: 24, speed: 25, size: 24, opacity: 100, seed: 150 },
  },
  {
    slug: "age-gate", category: "website", name: { zh: "年龄确认", en: "Age gate" }, tier: "pro", version: "0.1.0",
    preview: "#332853", defaults: { color: "#c9adff", density: 18, speed: 25, size: 24, opacity: 100, seed: 151 },
  },
  {
    slug: "lite-video", category: "website", name: { zh: "轻量视频播放器", en: "Lite video" }, tier: "pro", version: "0.1.0",
    preview: "#133450", defaults: { color: "#9bf0ec", density: 20, speed: 25, size: 24, opacity: 100, seed: 152 },
  },
  {
    slug: "page-feedback", category: "website", name: { zh: "页面反馈", en: "Page feedback" }, tier: "pro", version: "0.1.0",
    preview: "#203a51", defaults: { color: "#91e9c4", density: 28, speed: 25, size: 24, opacity: 100, seed: 145 },
  },
  {
    slug: "anchor-links", category: "website", name: { zh: "锚点链接", en: "Anchor links" }, tier: "pro", version: "0.1.0",
    preview: "#303348", defaults: { color: "#94ddff", density: 24, speed: 25, size: 24, opacity: 100, seed: 146 },
  },
  {
    slug: "offline-notice", category: "website", name: { zh: "离线提醒", en: "Offline notice" }, tier: "pro", version: "0.1.0",
    preview: "#402747", defaults: { color: "#ffc888", density: 18, speed: 25, size: 24, opacity: 100, seed: 147 },
  },
  {
    slug: "contact-button", category: "website", name: { zh: "联系按钮", en: "Contact button" }, tier: "pro", version: "0.1.0",
    preview: "#162e44", defaults: { color: "#76e8da", density: 27, speed: 25, size: 24, opacity: 100, seed: 148 },
  },
  {
    slug: "newsletter-slide", category: "website", name: { zh: "邮件订阅侧栏", en: "Newsletter slide" }, tier: "pro", version: "0.1.0",
    preview: "#243c54", defaults: { color: "#97f2cc", density: 24, speed: 25, size: 24, opacity: 100, seed: 141 },
  },
  {
    slug: "link-preview", category: "website", name: { zh: "链接预览", en: "Link preview" }, tier: "pro", version: "0.1.0",
    preview: "#17354b", defaults: { color: "#83dcca", density: 26, speed: 25, size: 24, opacity: 100, seed: 142 },
  },
  {
    slug: "footnotes", category: "website", name: { zh: "脚注", en: "Footnotes" }, tier: "pro", version: "0.1.0",
    preview: "#54314b", defaults: { color: "#ffd38d", density: 20, speed: 25, size: 24, opacity: 100, seed: 143 },
  },
  {
    slug: "form-autosave", category: "website", name: { zh: "表单自动保存", en: "Form autosave" }, tier: "pro", version: "0.1.0",
    preview: "#242748", defaults: { color: "#beb0ff", density: 25, speed: 25, size: 24, opacity: 100, seed: 144 },
  },
  {
    slug: "lightbox", category: "website", name: { zh: "图片灯箱", en: "Lightbox" }, tier: "pro", version: "0.1.0",
    preview: "#192d4f", defaults: { color: "#8cebd7", density: 24, speed: 25, size: 24, opacity: 100, seed: 137 },
  },
  {
    slug: "cart-timer", category: "website", name: { zh: "购物车倒计时", en: "Cart timer" }, tier: "pro", version: "0.1.0",
    preview: "#361d44", defaults: { color: "#ffb778", density: 28, speed: 25, size: 24, opacity: 100, seed: 138 },
  },
  {
    slug: "count-up", category: "website", name: { zh: "数字滚动", en: "Count up" }, tier: "pro", version: "0.1.0",
    preview: "#122d32", defaults: { color: "#86f4b7", density: 24, speed: 25, size: 24, opacity: 100, seed: 139 },
  },
  {
    slug: "section-dots", category: "website", name: { zh: "页面分区导航", en: "Section dots" }, tier: "pro", version: "0.1.0",
    preview: "#242955", defaults: { color: "#fdde92", density: 18, speed: 25, size: 24, opacity: 100, seed: 140 },
  },
  {
    slug: "testimonial-slider", category: "website", name: { zh: "客户评价轮播", en: "Testimonial slider" }, tier: "pro", version: "0.1.0",
    preview: "#271840", defaults: { color: "#b69bff", density: 24, speed: 25, size: 24, opacity: 100, seed: 133 },
  },
  {
    slug: "sticky-buy-bar", category: "website", name: { zh: "悬浮购买栏", en: "Sticky buy bar" }, tier: "pro", version: "0.1.0",
    preview: "#163449", defaults: { color: "#7cebd6", density: 26, speed: 25, size: 24, opacity: 100, seed: 134 },
  },
  {
    slug: "social-proof", category: "website", name: { zh: "社交证明", en: "Social proof" }, tier: "pro", version: "0.1.0",
    preview: "#182952", defaults: { color: "#8fe5ff", density: 19, speed: 25, size: 24, opacity: 100, seed: 135 },
  },
  {
    slug: "star-rating", category: "website", name: { zh: "星级评分", en: "Star rating" }, tier: "pro", version: "0.1.0",
    preview: "#392147", defaults: { color: "#ffcf60", density: 32, speed: 25, size: 24, opacity: 100, seed: 136 },
  },
  {
    slug: "open-now", category: "website", name: { zh: "营业状态", en: "Open now" }, tier: "pro", version: "0.1.0",
    preview: "#163a35", defaults: { color: "#68ebbc", density: 26, speed: 25, size: 24, opacity: 100, seed: 129 },
  },
  {
    slug: "recently-viewed", category: "website", name: { zh: "最近浏览", en: "Recently viewed" }, tier: "pro", version: "0.1.0",
    preview: "#26234d", defaults: { color: "#ab9aff", density: 30, speed: 25, size: 24, opacity: 100, seed: 130 },
  },
  {
    slug: "reading-time", category: "website", name: { zh: "阅读时长", en: "Reading time" }, tier: "pro", version: "0.1.0",
    preview: "#343057", defaults: { color: "#ffe28a", density: 23, speed: 25, size: 24, opacity: 100, seed: 131 },
  },
  {
    slug: "page-preloader", category: "website", name: { zh: "页面加载动画", en: "Page preloader" }, tier: "pro", version: "0.1.0",
    preview: "#101b48", defaults: { color: "#73dfff", density: 36, speed: 25, size: 24, opacity: 100, seed: 132 },
  },
  {
    slug: "announcement-bar", category: "website", name: { zh: "公告栏", en: "Announcement bar" }, tier: "pro", version: "0.1.0",
    preview: "#16344e", defaults: { color: "#61efd4", density: 28, speed: 25, size: 24, opacity: 100, seed: 125 },
  },
  {
    slug: "image-hotspots", category: "website", name: { zh: "图片热点", en: "Image hotspots" }, tier: "pro", version: "0.1.0",
    preview: "#14394b", defaults: { color: "#ffbd4a", density: 26, speed: 25, size: 24, opacity: 100, seed: 126 },
  },
  {
    slug: "wishlist-hearts", category: "website", name: { zh: "收藏爱心", en: "Wishlist hearts" }, tier: "pro", version: "0.1.0",
    preview: "#55203c", defaults: { color: "#ff6786", density: 30, speed: 25, size: 24, opacity: 100, seed: 127 },
  },
  {
    slug: "command-palette", category: "website", name: { zh: "命令面板", en: "Command palette" }, tier: "pro", version: "0.1.0",
    preview: "#231e54", defaults: { color: "#b29bff", density: 38, speed: 25, size: 24, opacity: 100, seed: 128 },
  },
  {
    slug: "page-asteroids", category: "interactive", name: { zh: "页面小行星", en: "Page asteroids" }, tier: "pro", version: "0.1.0",
    preview: "#0a1131", defaults: { color: "#58eaff", density: 68, speed: 25, size: 24, opacity: 100, seed: 121 },
  },
  {
    slug: "page-breakout", category: "interactive", name: { zh: "页面打砖块", en: "Prism paddle" }, tier: "pro", version: "0.1.0",
    preview: "#141139", defaults: { color: "#70ffdc", density: 40, speed: 25, size: 24, opacity: 100, seed: 122 },
  },
  {
    slug: "page-gravity", category: "interactive", name: { zh: "页面重力", en: "Page gravity" }, tier: "pro", version: "0.1.0",
    preview: "#46256d", defaults: { color: "#ffca68", density: 24, speed: 25, size: 24, opacity: 100, seed: 123 },
  },
  {
    slug: "secret-code", category: "interactive", name: { zh: "暗号彩蛋", en: "Secret code" }, tier: "pro", version: "0.1.0",
    preview: "#241854", defaults: { color: "#ffce53", density: 44, speed: 25, size: 24, opacity: 100, seed: 117 },
  },
  {
    slug: "marker-highlight", category: "interactive", name: { zh: "手绘荧光笔", en: "Marker highlight" }, tier: "pro", version: "0.1.0",
    preview: "#155051", defaults: { color: "#ffce50", density: 29, speed: 25, size: 24, opacity: 100, seed: 118 },
  },
  {
    slug: "page-snap", category: "interactive", name: { zh: "响指消散", en: "Page snap" }, tier: "pro", version: "0.1.0",
    preview: "#161738", defaults: { color: "#68eaff", density: 88, speed: 25, size: 24, opacity: 100, seed: 119 },
  },
  {
    slug: "page-burn", category: "interactive", name: { zh: "页面燃烧", en: "Page burn" }, tier: "pro", version: "0.1.0",
    preview: "#441734", defaults: { color: "#ff7832", density: 66, speed: 25, size: 24, opacity: 100, seed: 120 },
  },
  {
    slug: "glass-nav", category: "interactive", name: { zh: "玻璃导航", en: "Glass navigation" }, tier: "pro", version: "0.1.0",
    preview: "#182349", defaults: { color: "#67e9ff", density: 29, speed: 25, size: 24, opacity: 100, seed: 113 },
  },
  {
    slug: "glass-toasts", category: "interactive", name: { zh: "玻璃通知", en: "Glass toasts" }, tier: "pro", version: "0.1.0",
    preview: "#222355", defaults: { color: "#6cf5c2", density: 24, speed: 25, size: 24, opacity: 100, seed: 114 },
  },
  {
    slug: "dynamic-island", category: "interactive", name: { zh: "灵动岛", en: "Dynamic island" }, tier: "pro", version: "0.1.0",
    preview: "#482783", defaults: { color: "#aa91ff", density: 28, speed: 25, size: 24, opacity: 100, seed: 115 },
  },
  {
    slug: "page-transitions", category: "interactive", name: { zh: "页面转场", en: "Page transitions" }, tier: "pro", version: "0.1.0",
    preview: "#102d4e", defaults: { color: "#3bddcd", density: 32, speed: 25, size: 24, opacity: 100, seed: 116 },
  },
  {
    slug: "wrapped-story", category: "celebration", name: { zh: "年度故事", en: "Wrapped story" }, tier: "pro", version: "0.1.0",
    preview: "#301955", defaults: { color: "#ff9880", density: 36, speed: 25, size: 24, opacity: 100, seed: 109 },
  },
  {
    slug: "flip-countdown", category: "celebration", name: { zh: "翻页倒计时", en: "Flip countdown" }, tier: "pro", version: "0.1.0",
    preview: "#101938", defaults: { color: "#ffd277", density: 45, speed: 25, size: 24, opacity: 100, seed: 110 },
  },
  {
    slug: "treasure-hunt", category: "interactive", name: { zh: "宝藏猎人", en: "Treasure hunt" }, tier: "pro", version: "0.1.0",
    preview: "#073348", defaults: { color: "#ffce52", density: 24, speed: 25, size: 24, opacity: 100, seed: 111 },
  },
  {
    slug: "idle-screensaver", category: "interactive", name: { zh: "闲置屏保", en: "Idle screensaver" }, tier: "pro", version: "0.1.0",
    preview: "#060922", defaults: { color: "#49edff", density: 64, speed: 25, size: 24, opacity: 100, seed: 112 },
  },
  {
    slug: "love-birds", category: "celebration", name: { zh: "比翼鸟", en: "Love birds" }, tier: "pro", version: "0.1.0",
    preview: "#662747", defaults: { color: "#f25e76", density: 24, speed: 25, size: 24, opacity: 100, seed: 105 },
  },
  {
    slug: "midnight", category: "celebration", name: { zh: "午夜钟声", en: "Midnight" }, tier: "pro", version: "0.1.0",
    preview: "#16264d", defaults: { color: "#ffce71", density: 72, speed: 25, size: 24, opacity: 100, seed: 106 },
  },
  {
    slug: "prize-wheel", category: "celebration", name: { zh: "幸运转盘", en: "Prize wheel" }, tier: "pro", version: "0.1.0",
    preview: "#561f63", defaults: { color: "#ee4063", density: 40, speed: 25, size: 24, opacity: 100, seed: 107 },
  },
  {
    slug: "scratch-card", category: "celebration", name: { zh: "刮刮卡", en: "Scratch card" }, tier: "pro", version: "0.1.0",
    preview: "#103e50", defaults: { color: "#14a999", density: 36, speed: 25, size: 24, opacity: 100, seed: 108 },
  },
  {
    slug: "gift-wrap", category: "celebration", name: { zh: "礼物包装", en: "Gift wrap" }, tier: "pro", version: "0.1.0",
    preview: "#462448", defaults: { color: "#f23c65", density: 62, speed: 24, size: 24, opacity: 100, seed: 101 },
  },
  {
    slug: "champagne", category: "celebration", name: { zh: "香槟庆祝", en: "Champagne" }, tier: "pro", version: "0.1.0",
    preview: "#112f30", defaults: { color: "#ffd35e", density: 85, speed: 26, size: 24, opacity: 100, seed: 102 },
  },
  {
    slug: "disco-ball", category: "celebration", name: { zh: "迪斯科球", en: "Disco ball" }, tier: "pro", version: "0.1.0",
    preview: "#190e42", defaults: { color: "#76e4ff", density: 58, speed: 23, size: 26, opacity: 100, seed: 103 },
  },
  {
    slug: "emoji-burst", category: "celebration", name: { zh: "表情爆发", en: "Emoji burst" }, tier: "pro", version: "0.1.0",
    preview: "#5032a0", defaults: { color: "#ffd23b", density: 21, speed: 26, size: 24, opacity: 100, seed: 104 },
  },
  {
    slug: "scroll-snowman", category: "interactive", name: { zh: "滚动雪人", en: "Scroll snowman" }, tier: "pro", version: "0.1.0",
    preview: "#2466a1", defaults: { color: "#e83354", density: 55, speed: 25, size: 23, opacity: 100, seed: 91 },
  },
  {
    slug: "love-note", category: "celebration", name: { zh: "浪漫情书", en: "Love note" }, tier: "pro", version: "0.1.0",
    preview: "#75244f", defaults: { color: "#eb305c", density: 30, speed: 22, size: 24, opacity: 100, seed: 92 },
  },
  {
    slug: "santa-hat", category: "celebration", name: { zh: "圣诞帽", en: "Santa hat" }, tier: "pro", version: "0.1.0",
    preview: "#0c5455", defaults: { color: "#ef283e", density: 48, speed: 24, size: 24, opacity: 100, seed: 93 },
  },
  {
    slug: "advent-calendar", category: "celebration", name: { zh: "圣诞倒数日历", en: "Advent calendar" }, tier: "pro", version: "0.1.0",
    preview: "#0b3943", defaults: { color: "#bb253e", density: 38, speed: 24, size: 25, opacity: 100, seed: 94 },
  },
  {
    slug: "lion-dance", category: "celebration", name: { zh: "醒狮纳福", en: "Lion dance" }, tier: "pro", version: "0.1.0",
    preview: "#510e27", defaults: { color: "#eb2838", density: 48, speed: 25, size: 23, opacity: 100, seed: 81 },
  },
  {
    slug: "four-seasons", category: "nature", name: { zh: "四季变换", en: "Four seasons" }, tier: "pro", version: "0.1.0",
    preview: "#6e91ae", defaults: { color: "#593743", density: 44, speed: 24, size: 25, opacity: 100, seed: 82 },
  },
  {
    slug: "cupids-arrow", category: "celebration", name: { zh: "丘比特之箭", en: "Cupid’s arrow" }, tier: "pro", version: "0.1.0",
    preview: "#56254d", defaults: { color: "#ff3869", density: 64, speed: 28, size: 24, opacity: 100, seed: 83 },
  },
  {
    slug: "snow-globe", category: "nature", name: { zh: "雪景水晶球", en: "Snow globe" }, tier: "pro", version: "0.1.0",
    preview: "#192947", defaults: { color: "#518aca", density: 93, speed: 24, size: 24, opacity: 100, seed: 71 },
  },
  {
    slug: "snowball-fight", category: "nature", name: { zh: "雪球大战", en: "Snowball fight" }, tier: "pro", version: "0.1.0",
    preview: "#31558d", defaults: { color: "#e63159", density: 63, speed: 28, size: 25, opacity: 100, seed: 72 },
  },
  {
    slug: "frosted-window", category: "nature", name: { zh: "冰霜窗", en: "Frosted window" }, tier: "pro", version: "0.1.0",
    preview: "#204579", defaults: { color: "#9adfff", density: 92, speed: 23, size: 24, opacity: 100, seed: 73 },
  },
  {
    slug: "liquid-glass", category: "interactive", name: { zh: "液态玻璃", en: "Liquid glass" }, tier: "pro", version: "0.1.0",
    preview: "#403887", defaults: { color: "#9dfaff", density: 56, speed: 24, size: 25, opacity: 100, seed: 61 },
  },
  {
    slug: "magnetic-buttons", category: "interactive", name: { zh: "磁吸按钮", en: "Magnetic buttons" }, tier: "pro", version: "0.1.0",
    preview: "#271932", defaults: { color: "#ffce4d", density: 88, speed: 26, size: 25, opacity: 100, seed: 62 },
  },
  {
    slug: "text-scramble", category: "interactive", name: { zh: "文字扰动", en: "Text scramble" }, tier: "pro", version: "0.1.0",
    preview: "#041a21", defaults: { color: "#59ffbb", density: 54, speed: 26, size: 23, opacity: 100, seed: 63 },
  },
  {
    slug: "spotlight", category: "interactive", name: { zh: "舞台聚光灯", en: "Stage spotlight" }, tier: "pro", version: "0.1.0",
    preview: "#17132e", defaults: { color: "#ffcd78", density: 86, speed: 25, size: 24, opacity: 100, seed: 43 },
  },
  {
    slug: "page-doodle", category: "interactive", name: { zh: "页面涂鸦", en: "Page doodle" }, tier: "pro", version: "0.1.0",
    preview: "#152740", defaults: { color: "#ff7599", density: 60, speed: 25, size: 22, opacity: 100, seed: 44 },
  },
  {
    slug: "custom-cursor", category: "interactive", name: { zh: "星晶光标", en: "Crystal cursor" }, tier: "pro", version: "0.1.0",
    preview: "#161335", defaults: { color: "#68f5ff", density: 45, speed: 30, size: 26, opacity: 100, seed: 45 },
  },
  {
    slug: "black-hole", category: "interactive", name: { zh: "黑洞引力", en: "Black hole" }, tier: "pro", version: "0.1.0",
    preview: "#0d0c24", defaults: { color: "#ff8843", density: 86, speed: 28, size: 25, opacity: 100, seed: 56 },
  },
  {
    slug: "glitch", category: "interactive", name: { zh: "故障艺术", en: "Glitch art" }, tier: "pro", version: "0.1.0",
    preview: "#1a1038", defaults: { color: "#ff408e", density: 62, speed: 27, size: 24, opacity: 100, seed: 31 },
  },
  {
    slug: "parallax", category: "interactive", name: { zh: "鼠标视差", en: "Forest parallax" }, tier: "pro", version: "0.1.0",
    preview: "#565499", defaults: { color: "#ffdd92", density: 55, speed: 27, size: 25, opacity: 100, seed: 15 },
  },
  {
    slug: "origami", category: "interactive", name: { zh: "折纸世界", en: "Origami world" }, tier: "pro", version: "0.1.0",
    preview: "#ca7580", defaults: { color: "#ea4856", density: 51, speed: 27, size: 24, opacity: 100, seed: 37 },
  },
  {
    slug: "tiny-builders", category: "interactive", name: { zh: "迷你建筑工", en: "Tiny builders" }, tier: "pro", version: "0.1.0",
    preview: "#4982a9", defaults: { color: "#f29639", density: 65, speed: 30, size: 25, opacity: 100, seed: 19 },
  },
  {
    slug: "moon-explorer", category: "interactive", name: { zh: "月球探索", en: "Moon explorer" }, tier: "pro", version: "0.1.0",
    preview: "#252553", defaults: { color: "#ffad42", density: 54, speed: 30, size: 23, opacity: 100, seed: 17 },
  },
  {
    slug: "tiny-train", category: "interactive", name: { zh: "山谷小火车", en: "Valley train" }, tier: "pro", version: "0.1.0",
    preview: "#5386a7", defaults: { color: "#da493d", density: 48, speed: 28, size: 23, opacity: 100, seed: 23 },
  },
  {
    slug: "living-garden", category: "nature", name: { zh: "生长花园", en: "Living garden" }, tier: "pro", version: "0.1.0",
    preview: "#417967", defaults: { color: "#eb628c", density: 55, speed: 27, size: 24, opacity: 100, seed: 42 },
  },
  {
    slug: "claw-machine", category: "interactive", name: { zh: "星光抓娃娃机", en: "Claw machine" }, tier: "pro", version: "0.1.0",
    preview: "#44367d", defaults: { color: "#ed518e", density: 60, speed: 30, size: 24, opacity: 100, seed: 8 },
  },
  {
    slug: "santa-sleigh", category: "celebration", name: { zh: "星夜雪橇", en: "Santa’s sleigh" }, tier: "pro", version: "0.1.0",
    preview: "#25325a", defaults: { color: "#ea354c", density: 66, speed: 28, size: 25, opacity: 100, seed: 34 },
  },
  {
    slug: "spider", category: "interactive", name: { zh: "蛛丝秋千", en: "Spider swing" }, tier: "pro", version: "0.1.0",
    preview: "#393459", defaults: { color: "#b687fa", density: 53, speed: 30, size: 23, opacity: 100, seed: 18 },
  },
  {
    slug: "mouse-house", category: "interactive", name: { zh: "蘑菇鼠屋", en: "Mouse house" }, tier: "pro", version: "0.1.0",
    preview: "#355359", defaults: { color: "#e95844", density: 46, speed: 29, size: 23, opacity: 100, seed: 22 },
  },
  {
    slug: "easter-bunny", category: "celebration", name: { zh: "彩蛋兔兔", en: "Easter bunny" }, tier: "pro", version: "0.1.0",
    preview: "#609e7b", defaults: { color: "#ef6f9d", density: 50, speed: 28, size: 25, opacity: 100, seed: 31 },
  },
  {
    slug: "googly-eyes", category: "interactive", name: { zh: "咕噜眼睛", en: "Googly eyes" }, tier: "pro", version: "0.1.0",
    preview: "#65468e", defaults: { color: "#46d9ce", density: 55, speed: 30, size: 26, opacity: 100, seed: 12 },
  },
  {
    slug: "snow-fox", category: "interactive", name: { zh: "踏雪小狐", en: "Snow fox" }, tier: "pro", version: "0.1.0",
    preview: "#526996", defaults: { color: "#db4367", density: 60, speed: 30, size: 25, opacity: 100, seed: 11 },
  },
  {
    slug: "pocket-dragon", category: "interactive", name: { zh: "口袋小龙", en: "Pocket dragon" }, tier: "pro", version: "0.1.0",
    preview: "#363263", defaults: { color: "#31c7a5", density: 57, speed: 28, size: 22, opacity: 100, seed: 41 },
  },
  {
    slug: "climbing-goat", category: "interactive", name: { zh: "攀岩山羊", en: "Climbing goat" }, tier: "pro", version: "0.1.0",
    preview: "#9f7160", defaults: { color: "#63ac70", density: 62, speed: 30, size: 25, opacity: 100, seed: 54 },
  },
  {
    slug: "night-owl", category: "interactive", name: { zh: "月下夜枭", en: "Night owl" }, tier: "pro", version: "0.1.0",
    preview: "#232950", defaults: { color: "#ffbe49", density: 46, speed: 27, size: 25, opacity: 100, seed: 16 },
  },
  {
    slug: "robin", category: "interactive", name: { zh: "枝头知更鸟", en: "Garden robin" }, tier: "pro", version: "0.1.0",
    preview: "#437769", defaults: { color: "#f56532", density: 52, speed: 29, size: 24, opacity: 100, seed: 32 },
  },
  {
    slug: "penguins", category: "interactive", name: { zh: "企鹅跳跳队", en: "Penguin parade" }, tier: "pro", version: "0.1.0",
    preview: "#60aece", defaults: { color: "#f45059", density: 60, speed: 30, size: 23, opacity: 100, seed: 42 },
  },
  {
    slug: "paper-boats", category: "nature", name: { zh: "纸船浅湾", en: "Paper boats" }, tier: "pro", version: "0.1.0",
    preview: "#4d80ad", defaults: { color: "#1c9bc4", density: 52, speed: 24, size: 25, opacity: 100, seed: 43 },
  },
  {
    slug: "icicles", category: "nature", name: { zh: "水晶冰凌", en: "Crystal icicles" }, tier: "pro", version: "0.1.0",
    preview: "#33619c", defaults: { color: "#8be0ff", density: 47, speed: 28, size: 27, opacity: 98, seed: 36 },
  },
  {
    slug: "red-envelopes", category: "celebration", name: { zh: "新春红包", en: "Lucky red envelopes" }, tier: "pro", version: "0.1.0",
    preview: "#7e1336", defaults: { color: "#ec2531", density: 40, speed: 24, size: 25, opacity: 100, seed: 21 },
  },
  {
    slug: "sparkler", category: "interactive", name: { zh: "指尖仙女棒", en: "Sparkler" }, tier: "pro", version: "0.1.0",
    preview: "#281635", defaults: { color: "#ffbc54", density: 95, speed: 34, size: 23, opacity: 100, seed: 21 },
  },
  {
    slug: "rose-petals", category: "nature", name: { zh: "玫瑰花雨", en: "Rose petals" }, tier: "pro", version: "0.1.0",
    preview: "#95234f", defaults: { color: "#ee2857", density: 55, speed: 27, size: 21, opacity: 99, seed: 68 },
  },
  {
    slug: "hearts", category: "celebration", name: { zh: "漂浮爱心", en: "Floating hearts" }, tier: "pro", version: "0.1.0",
    preview: "#942852", defaults: { color: "#ff4382", density: 38, speed: 27, size: 31, opacity: 100, seed: 19 },
  },
  {
    slug: "fairy-dust", category: "interactive", name: { zh: "星尘尾迹", en: "Fairy dust" }, tier: "pro", version: "0.1.0",
    preview: "#202763", defaults: { color: "#8af5ff", density: 116, speed: 25, size: 24, opacity: 100, seed: 93 },
  },
  {
    slug: "bunting", category: "celebration", name: { zh: "节日彩旗", en: "Festive bunting" }, tier: "pro", version: "0.1.0",
    preview: "#519fba", defaults: { color: "#f7495a", density: 60, speed: 26, size: 25, opacity: 100, seed: 42 },
  },
  {
    slug: "winter", category: "nature", name: { zh: "交互积雪", en: "Winter snowdrifts" }, tier: "pro", version: "0.1.0",
    preview: "#31547b", defaults: { color: "#daf6ff", density: 116, speed: 32, size: 21, opacity: 98, seed: 51 },
  },
  {
    slug: "fairy-lights", category: "celebration", name: { zh: "圣诞灯串", en: "Fairy lights" }, tier: "pro", version: "0.1.0",
    preview: "#362147", defaults: { color: "#ffb755", density: 58, speed: 26, size: 19, opacity: 100, seed: 73 },
  },
  {
    slug: "koi-pond", category: "nature", name: { zh: "锦鲤池", en: "Koi pond" }, tier: "pro", version: "0.1.0",
    preview: "#084956", defaults: { color: "#ff542e", density: 55, speed: 26, size: 23, opacity: 98, seed: 15 },
  },
  {
    slug: "black-cat", category: "interactive", name: { zh: "黑猫探头", en: "Black cat" }, tier: "pro", version: "0.1.0",
    preview: "#993f5c", defaults: { color: "#fbd557", density: 58, speed: 30, size: 27, opacity: 100, seed: 34 },
  },
  {
    slug: "ghost", category: "interactive", name: { zh: "星夜幽灵", en: "Starlight ghost" }, tier: "pro", version: "0.1.0",
    preview: "#322266", defaults: { color: "#c1faff", density: 53, speed: 24, size: 25, opacity: 96, seed: 71 },
  },
  {
    slug: "glow-border", category: "interactive", name: { zh: "追光边框", en: "Glow border" }, tier: "pro", version: "0.1.0",
    preview: "#132444", defaults: { color: "#53efff", density: 68, speed: 25, size: 23, opacity: 99, seed: 37 },
  },
  {
    slug: "fluid-cursor", category: "interactive", name: { zh: "流体鼠标", en: "Fluid cursor" }, tier: "pro", version: "0.1.0",
    preview: "#19133a", defaults: { color: "#39edff", density: 80, speed: 31, size: 24, opacity: 96, seed: 42 },
  },
  {
    slug: "aurora", category: "nature", name: { zh: "极光帷幕", en: "Aurora curtains" }, tier: "pro", version: "0.1.0",
    preview: "#122347", defaults: { color: "#5fffd5", density: 78, speed: 18, size: 18, opacity: 93, seed: 45 },
  },
  {
    slug: "shooting-stars", category: "nature", name: { zh: "流星长夜", en: "Meteor shower" }, tier: "pro", version: "0.1.0",
    preview: "#151637", defaults: { color: "#91caff", density: 100, speed: 34, size: 5, opacity: 98, seed: 72 },
  },
  {
    slug: "waves", category: "nature", name: { zh: "潮汐叠浪", en: "Tidal layers" }, tier: "pro", version: "0.1.0",
    preview: "#2498b4", defaults: { color: "#169cbd", density: 55, speed: 21, size: 25, opacity: 92, seed: 48 },
  },
  {
    slug: "fog", category: "nature", name: { zh: "山间浮雾", en: "Mountain mist" }, tier: "pro", version: "0.1.0",
    preview: "#324962", defaults: { color: "#f1fcff", density: 68, speed: 22, size: 21, opacity: 84, seed: 16 },
  },
  {
    slug: "moon-phase", category: "nature", name: { zh: "今夜月相", en: "Lunar phase" }, tier: "pro", version: "0.1.0",
    preview: "#15182c", defaults: { color: "#ffefd4", density: 85, speed: 20, size: 23, opacity: 97, seed: 25 },
  },
  {
    slug: "local-sky", category: "nature", name: { zh: "此刻天空", en: "Sky by the hour" }, tier: "pro", version: "0.1.0",
    preview: "#303766", defaults: { color: "#ffedbf", density: 84, speed: 30, size: 19, opacity: 100, seed: 37 },
  },
  {
    slug: "constellation", category: "interactive", name: { zh: "星图连线", en: "Star map" }, tier: "pro", version: "0.1.0",
    preview: "#141840", defaults: { color: "#98deff", density: 79, speed: 16, size: 6, opacity: 96, seed: 31 },
  },
  {
    slug: "bubble-pop", category: "interactive", name: { zh: "虹彩泡泡", en: "Iridescent bubbles" }, tier: "pro", version: "0.1.0",
    preview: "#295970", defaults: { color: "#82eeff", density: 26, speed: 32, size: 25, opacity: 94, seed: 91 },
  },
  {
    slug: "lanterns", category: "celebration", name: { zh: "万家灯火", en: "Wish lanterns" }, tier: "pro", version: "0.1.0",
    preview: "#381639", defaults: { color: "#ff562b", density: 32, speed: 24, size: 28, opacity: 99, seed: 82 },
  },
  {
    slug: "mesh-gradient", category: "interactive", name: { zh: "流彩渐变", en: "Silk gradient" }, tier: "pro", version: "0.1.0",
    preview: "#432069", defaults: { color: "#7af2e7", density: 86, speed: 14, size: 20, opacity: 95, seed: 7 },
  },
  {
    slug: "snow", category: "nature", name: { zh: "飘雪", en: "Snowfall" }, tier: "free", version: "0.1.0",
    preview: "#16356b", defaults: { color: "#ffffff", density: 64, speed: 18, size: 4, opacity: 86, seed: 42 },
  },
  {
    slug: "cherry-blossoms", category: "nature", name: { zh: "樱花", en: "Cherry blossoms" }, tier: "free", version: "0.1.0",
    preview: "#6d345a", defaults: { color: "#ffcfdf", density: 28, speed: 22, size: 12, opacity: 92, seed: 17 },
  },
  {
    slug: "confetti", category: "celebration", name: { zh: "庆祝彩带", en: "Confetti" }, tier: "free", version: "0.1.0",
    preview: "#413286", defaults: { color: "#ffcf60", density: 84, speed: 48, size: 9, opacity: 100, seed: 75 },
  },
  {
    slug: "star-trail", category: "interactive", name: { zh: "鼠标星光", en: "Star trail" }, tier: "free", version: "0.1.0",
    preview: "#09566b", defaults: { color: "#92fff6", density: 20, speed: 36, size: 7, opacity: 94, seed: 9 },
  },
  {
    slug: "fireworks", category: "celebration", name: { zh: "互动烟花", en: "Interactive fireworks" }, tier: "pro", version: "0.1.0",
    preview: "#301c4d", defaults: { color: "#ffae72", density: 72, speed: 58, size: 3, opacity: 98, seed: 88 },
  },
  {
    slug: "glass-rain", category: "nature", name: { zh: "玻璃雨滴", en: "Rain on glass" }, tier: "pro", version: "0.1.0",
    preview: "#23495b", defaults: { color: "#d0f4ff", density: 42, speed: 12, size: 14, opacity: 70, seed: 32 },
  },
] as const;

export type Effect = typeof effects[number];
