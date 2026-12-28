# StarRudder 服务器源码部署

首版开放中英文工具、特效库、邮箱登录、个人中心和中文后台。Pro 与 Business 只展示价格。生产结账和付费托管保持关闭。此版本不接收正式支付回调，不能替换已有真实收款业务的服务。

## 已上线官网切换到一次性付款

Pro 19 美元 30 天，Business 49 美元 365 天。确认收款后开始计时，到期停止授权，同一套餐有效期内重复购买会返回原订单。Test 和 Production 已启用两款一次性商品，旧商品已停用。无需重新创建、发布或改价。

1. 本机检查 git status，确认包含 src/features/billing/fulfillment.ts 和旧文件删除，不包含 .env。由项目负责人提交并推送 main。
2. 在 Waffo 核对旧待付订单是否已关闭。不要支付旧链接。若发现旧单成交，请单独核对付款及权益，新版不再处理订阅事件。保存当前提交号，备份数据库和服务器配置，启用维护页，停旧 Node 服务和写库任务。
3. 编辑服务器 .env，删除 SUBSCRIPTION_CHECKOUT_ENABLED，检查面板没有覆盖新值。保留原商户和店铺 ID、独立的测试和生产私钥、数据库和 SMTP 设置。不要复制本机 .env。

```dotenv
NEXT_PUBLIC_SITE_URL=https://starrudder.cc
NEXT_PUBLIC_EFFECTS_GALLERY=true
LOGIN_ENABLED=true
SEND_REAL_EMAIL=true
CHECKOUT_ENABLED=true
EFFECT_HOSTING_ENABLED=true
WAFFO_ENV=production
WAFFO_LIVE_PROCESSING_ENABLED=true
WAFFO_TEST_RECEIPT_TO=
```

4. 在服务器执行以下命令。迁移会运行 plans:init，仅切换匹配旧版本和价格的已知绑定，保留历史订单。遇绑定冲突先核对套餐，禁止重置数据库。--save 在两档核对通过后保存本库核验结果，不修改 Waffo。

```sh
cd /xp/www/starrudder.cc &&
git pull --ff-only &&
npm ci --include=dev &&
npm run db:migrate &&
npm run waffo:check -- --production --save &&
npm run build:paid
```

到期提醒为可选功能。先确认迁移 `202612280002_expiry_reminders` 已应用，再决定是否在服务器 .env 中开启 `EXPIRY_REMINDERS_ENABLED=true`。需要 `SEND_REAL_EMAIL=true` 和有效 SMTP。进程启动后会立即检查已有订单，每 5 分钟再检查一次。无需另设定时任务。到期前 7、3、1 天各提醒一次，错过窗口不补发。后台「订单与收款」可查看投递状态。暂停提醒只需将提醒开关设为 false 并重启，保留登录发信开关。

5. 成功后从面板启动 npm start，解除维护。核对[中文定价](https://starrudder.cc/zh/pricing)及[我的订单](https://starrudder.cc/zh/dashboard/orders)。官网回调 https://starrudder.cc/api/waffo/webhook 已配置 order.completed、refund.succeeded、refund.failed、chargeback.filed、chargeback.updated。配置通过仍需验收真实投递。

紧急停售时将 CHECKOUT_ENABLED=false 并重启，重建静态页。保留正式处理、密钥、回调和托管。已签发的收银台链接可能继续有效至超时。

### 指定账号实付 1 美元购买 Pro 30 天

在服务器 .env 设置 WAFFO_PRO_TEST_USER_ID 为一个已注册用户的 UUID，重启应用。公开价格和其他用户不变。用该账号从「我的订单」重新发起，在确认框和 Waffo 核对一次性付款、USD 1.00、税费及可用钱包。金额不符或出现自动续费就停止。微信支付和支付宝是否展示以实际收银台为准。

付款后核对 Waffo 投递和后台实收。以下 Bash 命令只读核验已付款、有效、无退款和争议的订单。输入星舵订单 UUID，不填 Waffo 的 ORD_ 编号。

```bash
read -rs -p '星舵订单号：' order_id && echo && ORDER_ID="$order_id" npm run waffo:first-payment
unset order_id
```

核对六项特效、SEO 和确认邮件。测试后清空 WAFFO_PRO_TEST_USER_ID= 并重启，不影响已有订单和已签发链接，无需取消续费。

## 免费站首次部署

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
CHECKOUT_ENABLED=false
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

安装依赖会生成 Prisma Client。构建需要 TypeScript 等开发依赖。迁移命令应用待执行迁移、补齐缺失套餐并切换已知旧商品绑定。后台初始化仅在管理员表为空时创建超级管理员。免费首版预检要求新结账和付费托管均明确设为 false，沿用 .env.example 中的开发值会阻止构建。预检还会检查域名、迁移记录、套餐、管理员和 SMTP 认证，不发邮件。若邮件尚未就绪，可先设置 LOGIN_ENABLED=false，预检会跳过 SMTP，登录暂停期间仍可使用公开工具。

在面板中设置项目工作目录，启动命令用 `npm start`，使用一个常驻进程以免重复推送飞书告警。已由面板启动时无需再开第二个进程。首次访问 /admin 使用账号 admin 和服务器 .env 里的 ADMIN_INITIAL_PASSWORD，立即改密并删除该配置行。

## 更新已有免费部署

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

通过后从 HTTPS 域名复核首页、/zh/login、/zh/dashboard、/zh/tools/seo-scan、/pricing 和 /admin。用自己的邮箱验证登录和退出，核对浏览器没有混用测试域名，免费部署的付费套餐没有结账按钮。启用登录前在邮件服务商核实发件域名、SPF、DKIM 和 DMARC。

预检或构建失败时保留维护页，修复报错后重试。需要回退时切回上一个与当前数据库兼容的提交，重新安装依赖并按该版构建说明启动，或切换至保留的上版目录。保留现有数据库和迁移记录，不在生产库运行专项测试、恢复演练或重置命令。
