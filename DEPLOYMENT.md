# StarRudder 服务器源码部署

首版开放中英文工具、特效库、邮箱登录、个人中心和中文后台。Pro 与 Business 只展示价格。生产结账和付费托管保持关闭。此版本不接收正式支付回调，不能替换已有真实收款业务的服务。

## 首次部署

在服务器的项目根目录使用 Node.js 24 和 MySQL 8.0，默认存储引擎选 InnoDB。将反向代理指向本机 4000 端口，对外只开放 HTTPS。静态文件根目录不要指向项目根目录。代理保留 Host，设置 X-Forwarded-Proto，覆盖 X-Real-IP 和 X-Forwarded-For。不要缓存 /api、/admin、/dashboard、/checkout 及其中文路径。

先拉取已发布的代码，已有配置文件会保留。

```sh
git pull --ff-only
test -f .env || cp .env.example .env
chmod 600 .env
```

在服务器面板编辑根目录 `.env`。填写服务器自己的 DATABASE_URL 和 SMTP 参数。数据库账号和密码中的特殊字符按 URL 编码。SMTP 使用 465 隐式 TLS 或 587 STARTTLS。飞书只填写 FEISHU_WEBHOOK_URL，留空关闭通知。不要复制开发库、测试商户凭据或本地管理员密码。面板环境变量和其他 Next.js 环境文件中不要重复定义这些值。

```dotenv
NEXT_PUBLIC_SITE_URL=https://starrudder.cc
NEXT_PUBLIC_EFFECTS_GALLERY=true
LOGIN_ENABLED=true
SEND_REAL_EMAIL=true
SUBSCRIPTION_CHECKOUT_ENABLED=false
EFFECT_HOSTING_ENABLED=false
WAFFO_ENV=
WAFFO_LIVE_PROCESSING_ENABLED=false
WAFFO_TEST_RECEIPT_TO=
```

有旧数据先做备份，确认 DATABASE_URL 指向正确的库。初次接入 Prisma 时，如果库中已有同名业务表却没有迁移记录，先核对基线。不要重置、清空或手工重复建表。

```sh
npm ci --include=dev &&
npm run db:migrate &&
npm run admin:init &&
npm run build:production
```

安装依赖会生成 Prisma Client。构建需要 TypeScript 等开发依赖。迁移命令只应用待执行迁移并补齐缺失套餐。后台初始化仅在管理员表为空时创建超级管理员。免费首版预检要求新结账和付费托管均明确设为 false，沿用 .env.example 中的开发值会阻止构建。预检还会检查域名、迁移记录、套餐、管理员和 SMTP 认证，不发邮件。若邮件尚未就绪，可先设置 LOGIN_ENABLED=false，预检会跳过 SMTP，登录暂停期间仍可使用公开工具。

在面板中设置项目工作目录，启动命令用 `npm start`，使用一个常驻进程以免重复推送飞书告警。已由面板启动时无需再开第二个进程。首次访问 /admin 使用账号 admin 和服务器 .env 里的 ADMIN_INITIAL_PASSWORD，立即改密并删除该配置行。

## 更新已有部署

先保存当前 Git 提交号和数据库备份。直接在同一目录更新时，先启用维护页并停止旧 Node 服务及写库任务，避免替换正在使用的依赖和构建文件。保留服务器的 .env。

```sh
git rev-parse HEAD
git pull --ff-only &&
npm ci --include=dev &&
npm run db:migrate &&
npm run build:production
```

第一次从无后台版本升级时，在迁移后额外执行一次 `npm run admin:init`。构建成功再从面板启动服务。若使用独立发布目录，可保留上一版供切换。

## 验收和回退

在服务器实际运行目录的另一个终端核对提交号和两项在线审计，再检查正式域名、访客状态、站点地图、中英文页面、后台和私有页跳转。

```sh
git rev-parse HEAD
npm audit --offline=false --include=dev
npm audit --offline=false --omit=dev
npm run verify:routes -- http://127.0.0.1:4000 --production
```

公网复验可执行 `npm run verify:routes -- https://starrudder.cc --production`。若提示 Cloudflare 改写了联系链接，在浏览器中检查页脚邮箱实际指向 huanggz0315@gmail.com。服务器本地直连验收仍要求原始邮件链接正确。

通过后从 HTTPS 域名复核首页、/zh/login、/zh/dashboard、/zh/tools/seo-scan、/pricing 和 /admin。用自己的邮箱验证登录和退出，核对浏览器没有混用测试域名，付费套餐没有结账按钮。启用登录前在邮件服务商核实发件域名、SPF、DKIM 和 DMARC。

预检或构建失败时保留维护页，修复报错后重试。需要回退时切回上一个与当前数据库兼容的提交，重新安装依赖并按该版构建说明启动，或切换至保留的上版目录。保留现有数据库和迁移记录，不在生产库运行专项测试、恢复演练或重置命令。
