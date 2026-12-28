# StarRudder 星舵工坊 · 新窗口交接

更新于 2026-12-28。项目根目录 `C:\Codes\quirkbox`，分支 `main`。线上 [starrudder.cc](https://starrudder.cc/) 已部署正式收款环境，用户已确认 Pro 一次性实付 USD 1 成功，用户已确认添加网站可用。后台列表改版已提交。特效库及详情页改版已本地提交。中英文托管安装指南及跨源专项待发布。

## 最新变更，第三至第十一批特效待用户推送部署

新增指尖仙女棒、玫瑰花雨、漂浮爱心、星尘尾迹、节日彩旗、纸船浅湾、水晶冰凌、新春红包、月下夜枭、枝头知更鸟、企鹅跳跳队、踏雪小狐、口袋小龙、攀岩山羊、蘑菇鼠屋、彩蛋兔兔、咕噜眼睛、星夜雪橇、蛛丝秋千、山谷小火车、生长花园、星光抓娃娃机、折纸世界、迷你建筑工、月球探索、黑洞引力、故障艺术和鼠标视差。特效目录数量会反映在定价页和 llms 文件中，新增后运行 `npm run llms:update` 并更新 [参考清单](STARRUDDER_EFFECTS.md)。本批不需要变更数据库或 Waffo 商品。

StarRudder 统一为 USD 19.98 一次买断，永久使用现在和未来的付费项目，不限自有或客户域名，含 SEO 联网扫描、站点统计及定时发布。托管和更新至少 3 年，服务运行期间继续提供。若托管结束，客户可获得自行托管的特效版本。原 4 款免费下载，其他 47 款须登录并持有有效付费授权。旧订单保留原期限与域名额度。

Waffo 两环境已发布并回读新商品，未实付。已在本地应用 202612290001_unlimited_sites 并保存核验结果。官网按 DEPLOYMENT.md 先迁移、核验并保存，再构建。支付周期使用 9999 年末作为永久授权的内部日期。下文的限期价格及专属测试价仅为历史记录。

## 新窗口从这里开始

1. 先读 [AGENTS.md](AGENTS.md)、[开发清单](STARRUDDER_PRO_TODO.md)、[SEO 规划](SEO_PRO_RESEARCH.md)、[README](README.md) 和 [服务器部署说明](DEPLOYMENT.md)。本文件是交接快照，进度以实际代码、工作区和最新 TODO 为准。
2. 运行 `git status --short --branch`、`git log -5 --oneline`、`git diff --stat`、`git diff --cached --stat`。保留用户改动及未跟踪文件。确认 4000 端口现有服务，避免重复启动。
3. 服务器原 **4 项 npm 高危告警**已清零。用户提供的服务器输出确认依赖修复已安装，全量和省略开发依赖的在线审计均为 0。另有 npm 全局配置 `--init.module` 警告，详见 TODO 顶部。
4. 用户已确认生产邮箱收件、账号登录、退出后回到首页、再进工作台跳到登录页及管理员登录。不要再次发信。旧商品已停用，不要自行发起真实交易。用户确认本阶段免验 Safari、Firefox 和真实读屏。

## 版本边界

| 状态 | 内容 |
| --- | --- |
| 用户确认已上线 | 免费工具、特效展示、登录、工作台、价格展示及中文后台。公网已核对中英文各 41 条公开路由、站点地图、访客状态、私有页面跳转。 |
| 服务器与远端分支 | 请以 git status -sb 为准。未直接读取服务器提交号。 |
| 已进入远端 | 8955fea 修复账号切换遗留订单号和分页，1649ee9 核对 SEO 付款账期及权益来源，9d76e41 加入注销校验和站点清理，e8f9b7c 修复 Prisma 配置依赖告警。 |
| 本轮工作区 | 两环境已启用一次性商品及五项回调，旧商品已停用。新开关 CHECKOUT_ENABLED。已移除专属测试价。只读核对用 npm run waffo:first-payment。用户已实付，未执行退款。 |

公网直连曾遇到 ECONNRESET，使用系统代理后路由及本机 SEO_SCAN_LIVE 验收通过。Chrome 已确认首页、中文条款和登录页的联系邮箱渲染正确，中文登录与后台登录表单可见。经用户授权的单次生产 SEO 首页扫描已完成，游客剩余额度从 3 次变为 2 次，详见 H06。该授权已用完。

## 本轮验收

- [特效清单](STARRUDDER_EFFECTS.md)已完成 51 项，剩余 90 项。

- S04 新订单保存 benefitSnapshot，原订单留空并按原有权益处理。部署前需应用 202612280003_order_benefits 并生成 Prisma Client。未改 Waffo 店铺、商品或价格。到期后同账号复购同版套餐，首次确认收款时事务内接续上一期已验证站点。保留原脚本、发布、暂停、统计，连接状态等待新请求。已完成的历史复购不自动改写。本机已测过期脚本 404、复购后原地址 200、统计保留、暂停与路径保留、旧订单操作失效、模拟回调及 MySQL 恢复。未执行生产复购。

- G06 用户确认保留到期后重买。工作台增加剩余天数、最后 24 小时提示及复购入口。后台「订单与收款」按付款期限筛选，展开订单查看提醒。部署 202612280002_expiry_reminders 后，生产需显式开启 EXPIRY_REMINDERS_ENABLED 和 SEND_REAL_EMAIL 才会实际投递。现有会员在提醒窗口内也会收到邮件。本地仅做 Test 预览，未发信。

- ADM06 网站管理位于 /admin?view=sites。仅超级管理员可查看当前商户和环境的网站。后台暂停后站主可以自行恢复。回滚仅支持上一版，保留暂停状态。解绑会级联删除发布与访问统计。test:admin、test:commerce 和 test-admin-menu.mjs 本机通过。部署前需生成 Prisma 客户端并执行 202612280001_admin_sites 迁移，追加四个审计动作。生产未操作。

- C06 本机通过发布检查、模拟 Waffo、商业接口与 Chrome 双语结账。定价页仅通过私有会话接口读取套餐状态。已付款仍在期限内但授权缺失或暂停时，只允许查看原订单。到期后可重新购买。无需迁移或新增环境变量，待用户推送部署。真实收银台失败重试见 G05。

- C05、D04 本机通过。使用 npm run test:hosted 复验严格 CSP、断网、连接确认、清理和卸载。npm run test:commerce 新增第二账号、会话过期与站点隔离检查。均只在本机 Test 执行。
- 公网安装、生产订单、备份和财务验收仍需单独核对。当前优先项见 [开发清单](STARRUDDER_PRO_TODO.md#上线后优先待办)。

## 上轮完成的注销流程

- [账号服务](src/features/account/server/auth.ts) 和 [认证接口](src/app/api/auth/%5Baction%5D/route.ts) 在请求注销验证码前检查一次，验证提交时在事务内复查。订单未结、退款处理中、拒付未结案、有效付费授权均会阻止注销。不会自动退款。
- [账号安全界面](src/features/account/account-actions.tsx) 提供中英文原因、查看订单和邮件联系支持。有效授权到期后再申请。
- 用户主动确认并验证成功后，清除本人站点、发布配置和日统计，删除账号、会话及关联 SEO 记录。订单解除账号关联，保留支付、退款、争议等账务记录。不批量清理历史账号。
- 完整发布检查通过。常规测试 52 项通过、1 项跳过，中英文各 1985 个文案键，TypeScript、ESLint 通过，生产构建生成 169 个静态页面。
- 本机 MySQL 账号和商业专项通过。Chrome 159 验证中文 320、1366px 及英文 390px，被拦截时未生成验证码。使用临时测试数据，未对真实客户执行注销。正式一次性交易完整生命周期、账务留存期限仍待验收和确认。

## 产品规则与实现位置

- 技术栈为 Node 24、Next.js 16.4.6、React 19.3、TypeScript、Tailwind、Prisma 6.19.3、MySQL 8.0.12、SMTP 与 Nodemailer。按项目规则先看本机 `node_modules/next/dist/docs/` 对应指南。
- 使用本机 `.env` 和现有 MySQL，已应用 25 条迁移。不要重置数据库、重复建表、迁回 SQLite 或输出任何凭据。数据库专项只用本机测试环境。不要将本地配置和测试库复制到生产。
- 邮箱验证码登录，首次自动注册。工作台支持中英文、明暗主题和移动端，不在工作台菜单加入特效库。游客联网 SEO 共 3 次，登录合并、跨设备共享，失败不扣费，粘贴 HTML 免费。付费期内不限次。见 [额度逻辑](src/features/seo-scan/lib/quota.ts) 和 [授权期限](src/features/billing/orders.ts)。
- 新订单统一买断。保留旧版授权快照，后台套餐列表不再展示旧版。公开页面不展示竞品信息。
- Waffo Pancake 商店 StarRudder，商店 ID 为 STO_14zmvV0Fbo5KTNi9GOo3DJ。正式接入前使用已安装的 waffo-pancake-sdk 技能。商品描述用英文、自动翻译开启。旧模式曾完成沙箱首付与部分公网回调，见 H04。生产权限已开通，买断商品与回调配置已核对，最新检查未提示额外事件。已支持受开关控制的官网结账。用户自行推送并按 [付费部署步骤](DEPLOYMENT.md) 部署，正式回调投递及授权明细仍待核对。
- 数字产品原则上不退款，前台不设退款申请入口。联系邮箱 huanggz0315@gmail.com。后台独立管理员用户表，中文路由 /admin 和 /admin/dashboard，不要 /zh/admin。超级管理员独享订单预警和运营操作。站外告警只用飞书 FEISHU_WEBHOOK_URL，无签名配置、不用邮件告警。登录验证码仍走 SMTP。
- 本机曾完成 MySQL 整库临时实例恢复演练，生产独立备份、私有文件备份及恢复策略仍需落实。

## 本机与服务器

- 本机 PowerShell 使用 `npm.cmd run dev`。开发服务默认 4000。完整发布检查在独立 PowerShell 设置 `$env:NEXT_DIST_DIR=".next-build"` 后运行 `npm.cmd run verify:release`，避免覆盖开发缓存。常用专项为 test:auth、test:commerce、test:admin、test:waffo、test:checkout，具体条件见 README。
- 服务器由用户直接拉源码在线构建，不打包上传。只有提交并推送到服务器所用分支的代码才能通过 git pull 更新。更新前核对远端和备份，同目录构建先停旧服务。按 DEPLOYMENT.md 运行 git pull --ff-only、npm ci --include=dev、npm run db:migrate、npm run waffo:check -- --production --save、npm run build:paid，成功后由面板启动 npm start。不要在服务器跑本地数据库测试。
- 当前官网使用付费部署配置，保留 LIVE 回调及托管，不要套用免费首版预检。只读复验命令为 `npm run verify:routes -- https://starrudder.cc --production`。
- 用户偏好中文、直接开发，常规技术决策无需反复询问。每阶段同步更新 TODO 和 README，明确区分本地模拟、沙箱、公网和生产结果。未获明确授权不要推送、部署、真实收款、发送消息或修改线上数据。
