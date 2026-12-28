# StarRudder 服务器源码部署

首版开放中英文工具、特效库、邮箱登录、个人中心和中文后台。Pro 与 Business 只展示价格。生产结账和付费托管保持关闭。此版本不接收正式支付回调，不能替换已有真实收款业务的服务。

## 已上线免费站接入 Waffo 正式店铺

本机提交时包含新增的 checkout-button.tsx 和删除的 test-checkout.tsx，核对 git status，切勿提交 .env。推送 main 后按以下顺序操作。免费版继续用下文的 build:production。收费版用 build:paid。

### 第一次构建，接通回调并保留关闭结账

备份数据库和服务器 .env，保留上一版本。若在原目录覆盖构建，先在面板停旧进程。编辑服务器 /xp/www/starrudder.cc/.env 的对应行，保留现有数据库、管理员、SMTP 和告警配置。替换中文占位符，不要覆盖整个文件。检查面板环境变量没有覆盖这些值。

```dotenv
NEXT_PUBLIC_SITE_URL=https://starrudder.cc
NEXT_PUBLIC_EFFECTS_GALLERY=true
LOGIN_ENABLED=true
SEND_REAL_EMAIL=true
WAFFO_ENV=production
WAFFO_STORE_ID=STO_14zmvV0Fbo5KTNi9GOo3DJ
WAFFO_MERCHANT_ID=同一商户的MER编号
WAFFO_PRIVATE_KEY=Test私钥
WAFFO_PROD_PRIVATE_KEY=Production独立私钥
WAFFO_TEST_RECEIPT_TO=
WAFFO_LIVE_PROCESSING_ENABLED=true
EFFECT_HOSTING_ENABLED=true
SUBSCRIPTION_CHECKOUT_ENABLED=false
```

私钥使用单行 Base64 PKCS#8 或以字面量 \n 分隔的 PEM。清除手工设置的 WAFFO_WEBHOOK_PUBLIC_KEY、WAFFO_WEBHOOK_TEST_PUBLIC_KEY 和 WAFFO_WEBHOOK_PROD_PUBLIC_KEY，使用 SDK 正式验签公钥。不要把密钥写进命令行、Git 或截图。

```bash
cd /xp/www/starrudder.cc &&
git pull --ff-only &&
npm ci --include=dev &&
npm run db:migrate &&
npm run build:paid
```

成功后在面板启动 npm start，保持单进程。反向代理保留原始 Host 和 Origin，允许 /api/waffo/webhook 接收未改写正文的 HTTPS POST，跳过缓存及浏览器挑战。前往 [后台套餐管理](https://starrudder.cc/admin?view=plans) 对 Pro、Business 分别点「核对版本」，确认两档均已启用且无差异。现有生产商品无需再次发布。核对会保存本库状态，命令行只读检查不会保存。

### 验收回调和开放结账

Waffo Production 的 HTTP 地址为 https://starrudder.cc/api/waffo/webhook 。已查到该地址，不要重复新增。建议此端点只订阅以下 12 项，其他事件可能被拒绝并触发重试。保留其他业务独立端点。

```text
subscription.activated
subscription.payment_succeeded
subscription.renewed
subscription.recovered
subscription.canceling
subscription.uncanceled
subscription.canceled
subscription.past_due
refund.succeeded
refund.failed
chargeback.filed
chargeback.updated
```

运行 npm run waffo:check -- --production 只读复核两档商品和回调配置。核对 Waffo 投递记录与后台事件，确认生产签名、商店、环境和订单归属正确。没有匹配订单的模拟通知可能被拒绝。配置核对成功不能证明正式付款或投递成功。真实扣款和退款须单独安排。不要用 Test 订单验证生产回调。

准备开放时，只把服务器 SUBSCRIPTION_CHECKOUT_ENABLED 改为 true。先执行 npm run check:paid，若提示核对版本，先回后台处理。通过后在面板停旧服务，执行以下命令，成功后重新启动 npm start。

```bash
cd /xp/www/starrudder.cc && npm run build:paid
```

检查 [中文定价](https://starrudder.cc/zh/pricing) 和 [我的订单](https://starrudder.cc/zh/dashboard/orders) 的两档金额及续费提示。取消确认不会创建订单。真实付款须核对 Waffo 投递、后台实收、账期、SEO 和托管授权，回跳本身不授予权益。

紧急停售时先将 SUBSCRIPTION_CHECKOUT_ENABLED=false 并重启，随后重建更新静态定价页。保留正式处理、密钥、回调、托管及数据库，已有收银台链接可能继续有效至超时。已收款后不要切回免费版配置。

### 指定一个官网账号按 USD 1/月真实购买 Pro

这是 Waffo Production 的真实订阅，会自动续费。公开定价页与 Waffo 商品保持 USD 19/月，Business 保持 USD 49/年。无需编辑套餐、同步或重新发布商品。

1. 用购买邮箱登录官网普通账号。在后台「注册用户」按完整邮箱查找，展开详情，复制注册时间和会话数旁的用户 ID（UUID）。不要用管理员 ID、额度编号、邮箱或 Waffo 编号。
2. 在服务器 .env 中设置 `WAFFO_PRO_TEST_USER_ID=购买账号的用户ID`，只填一个 UUID。确保面板未覆盖此项。按付费部署流程更新源码，执行 `npm run build:paid` 并启动服务。预检确认 UUID 存在，仍需人工核对选中的邮箱。后续只变更此项可运行 `npm run check:paid` 后重启服务。
3. 使用指定账号刷新 [我的订单](https://starrudder.cc/zh/dashboard/orders)，检查 Pro 按钮和确认框为 USD 1.00/月。收银台再次核对币种、金额、税费和自动续费。若显示 USD 19 或金额不符，请停止付款。不要使用旧链接。已有订阅不会改价，未完成的原价订单需先核对状态，系统不会用新价格覆盖旧订单。
4. 付款后检查订单状态和授权，按下节核验。测试结束请在「我的订单」取消自动续费，并确认显示已关闭续费。清空 `WAFFO_PRO_TEST_USER_ID=`，重启服务，刷新订单页确认恢复原价。清空变量只影响新结账，已签发的链接在过期前仍可能有效，已有订阅不会自动取消或改回原价。

### 只读验收一笔正式首期订单

仅用于已经付款、仍在首个有效账期、未退款且无争议的订单。用户取消自动续费但仍在付费期内时也可以检查。在服务器项目目录使用 Bash，按提示粘贴「我的订单」中的星舵订单 UUID。不要填 Waffo 的 ORD_ 编号。命令不需要把订单号写进历史记录。

```bash
cd /xp/www/starrudder.cc &&
read -rs -p '星舵订单号：' order_id && echo &&
ORDER_ID="$order_id" npm run waffo:first-payment
unset order_id
```

命令按正式商户和 LIVE 环境读取 MySQL，使用 Waffo Production 查询同一订单。输出不包含邮箱、订单号或密钥，不创建支付、不补发、不修改订单。每项通过才返回成功。支付与激活通知分别核对，不能用对账补齐的数据证明回调投递。SMTP 接收仍需与买家实际收件区分。

若通知尚在投递，稍后对同一订单复查。若出现多笔成功扣款、金额差异或授权缺失，保留原订单，先在 Waffo 核对付款和投递记录，再查后台异常通知及对账差异。不要重复购买或自动退款。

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
