import initialPlans from "../../../prisma/plans.json";
import { orderBenefits } from "../billing/benefits";
import { expiryMessage } from "../billing/expiry";
import { receipt } from "../billing/delivery";
import { proBundle, sandboxMerchant, transactionScope } from "../billing/pancake";
import { checkoutSeconds } from "../billing/reconcile";
import { paidSeoPeriods } from "../billing/orders";
import { periodLabels } from "../billing/plan-sync";
import { plans } from "../../config/plans.ts";
import { effects } from "../effects/catalog.ts";
import { feedbackStatusLabels, feedbackStatuses } from "../feedback/lib/validation.ts";
import { getMessages } from "@/lib/i18n";
import { db } from "../../lib/db.ts";

import { OrderStatus, Prisma } from "@prisma/client";
import { differences, type View } from "./views";
export type { View } from "./views";

const regionNames = new Intl.DisplayNames(["zh-CN"], { type: "region" });

export async function exportReviews(actorId: string, reason: string) {
  const rows = await db.paymentEvent.findMany({
    where: { eventType: "reconcile.review", processedAt: null, paymentRequestId: { not: null } },
    orderBy: { id: "desc" },
    select: { id: true, receivedAt: true, environment: true, providerStatus: true,
      payment: { select: { orderId: true, order: { select: { sku: true, amountMinor: true, currency: true } } } } },
  });
  const reference = crypto.randomUUID();
  const lines = ["记录编号,发现时间(UTC),环境,订单号,套餐,订单金额(最小货币单位),币种,待核对原因"];
  for (const row of rows) {
    const payment = row.payment!;
    const { sku, amountMinor, currency } = payment.order;
    lines.push([row.id, row.receivedAt.toISOString(), row.environment === "LIVE" ? "正式" : "沙箱", payment.orderId,
      sku, amountMinor, currency, differences[row.providerStatus] ?? "需要核对"].map(value => {
      const text = String(value).replaceAll('"', '""');
      return '"' + (/^\s*[=+@-]/.test(text) ? "'" : "") + text + '"';
    }).join(","));
  }
  await db.adminAudit.create({ data: { actorId, reference, reason, action: "EXPORT_REVIEWS", result: String(rows.length) } });
  return { csv: lines.join("\r\n"), reference };
}

export async function exportEvidence(reference: string, disputeRef: string, updatedAt: string, actorId: string, requestId: string, reason: string) {
  const merchantId = sandboxMerchant();
  if (!merchantId) return null;
  const item = await db.dispute.findFirst({ where: { providerId: disputeRef, environment: "SANDBOX", merchantId,
    payment: { orderId: reference } } });
  if (!item?.evidence || item.updatedAt.toISOString() !== updatedAt) return null;
  const evidence = ["星舵工坊 · 沙箱拒付案件 " + item.providerId, "快照时间 " + item.createdAt.toISOString(),
    item.evidence, "", "以下为导出时的渠道记录", "渠道状态 " + item.status,
    "争议金额 " + (item.amountMinor == null ? "待核对" : "USD " + (item.amountMinor / 100).toFixed(2)),
    "申诉截止 " + (item.respondBy?.toISOString() ?? "待核对"), "平台更新 " + (item.reportedAt?.toISOString() ?? "待核对"),
    "站点连接时间为订单级记录，不能单独证明本期使用。"].join("\r\n");
  await db.adminAudit.create({ data: { actorId, reference, disputeRef, requestId, reason, action: "EXPORT_EVIDENCE", result: "evidenceReady" } });
  return { evidence, disputeRef };
}

function alertFilters(now: Date): Record<string, Prisma.OrderWhereInput> {
  const since = new Date(+now - 86400000);
  return {
    订单积压: { status: "PENDING", createdAt: { lte: new Date(+now - checkoutSeconds * 1000) } },
    近期支付失败: { payments: { some: { status: "FAILED", updatedAt: { gte: since } } } },
    近期退款失败: { payments: { some: { refunds: { some: { status: "FAILED", updatedAt: { gte: since } } } } } },
    对账差异: { payments: { some: { events: { some: { eventType: "reconcile.review", processedAt: null } } } } },
    异常通知: { payments: { some: { events: { some: { providerStatus: "review", processedAt: null } } } } },
    待结案: { payments: { some: { disputes: { some: { decision: null } } } } },
  };
}

// Match the payment and its own period. Another paid period cannot cover a missing grant.
function missingGrants(now: Date, environment?: "LIVE") {
  const resources = [...proBundle.resources, "seo-unlimited"];
  return Prisma.sql`
    FROM \`Order\` o
    WHERE o.status IN ('PAID', 'PENDING') AND o.userId IS NOT NULL
      ${environment ? Prisma.sql`AND o.environment = ${environment}` : Prisma.empty}
      AND o.sku IN (${proBundle.sku}, 'business-v1', 'all-access-v1') AND o.billingPeriod IN ('days30', 'days365', 'lifetime')
      AND EXISTS (
        SELECT 1 FROM Payment p WHERE p.orderId = o.id AND p.status = 'SUCCEEDED'
          AND p.periodNumber > 0 AND p.refundedMinor < o.amountMinor
          AND NOT EXISTS (SELECT 1 FROM Dispute d WHERE d.paymentRequestId = p.paymentRequestId
            AND (d.held = TRUE OR d.decision = 'lostRevoked'))
          AND (((p.periodStart IS NULL OR p.periodEnd IS NULL) AND p.updatedAt <= ${new Date(+now - 300000)})
            OR (p.periodStart <= ${now} AND p.periodEnd > ${now} AND (
              SELECT COUNT(*) FROM Entitlement e WHERE e.orderId = o.id AND e.period = CAST(p.periodNumber AS CHAR)
                AND e.resource IN (${Prisma.join(resources)}) AND e.version = ${proBundle.version}
                AND e.startsAt = p.periodStart AND e.expiresAt = p.periodEnd
            ) < ${resources.length}))
      )`;
}

export async function monitoring(environment?: "LIVE") {
  const now = new Date();
  const start = new Date(+now - 23 * 3600000);
  start.setUTCMinutes(0, 0, 0);
  const [counts, [missing], failures] = await Promise.all([
    Promise.all(Object.entries(alertFilters(now)).map(async ([label, where]) => [label, await db.order.count({ where: { ...where, environment } })] as const)),
    db.$queryRaw<{ total: bigint }[]>`SELECT COUNT(*) AS total ${missingGrants(now, environment)}`,
    db.serviceFailure.groupBy({ by: ["kind"], where: { hour: { gte: start, lte: now } }, _sum: { count: true } }),
  ]);
  return { orders: Object.fromEntries([...counts, ["权益缺失", Number(missing.total)] as const]),
    failures: Object.fromEntries(failures.map(row => [row.kind, row._sum.count ?? 0])), start };
}

export async function overview() {
  const now = new Date();
  const [users, sessions, [pro], scans] = await Promise.all([
    db.user.count(),
    db.session.count({ where: { expiresAt: { gt: now } } }),
    db.$queryRaw<{ total: bigint }[]>`SELECT COUNT(*) AS total FROM SeoQuota q WHERE q.userId IS NOT NULL AND (
      EXISTS (SELECT 1 FROM SeoGrant g WHERE g.reference = q.reference AND g.revokedAt IS NULL AND g.expiresAt > ${now})
      OR EXISTS (SELECT 1 ${paidSeoPeriods(now)} AND o.userId = q.userId))`,
    db.seoUsage.count({ where: { createdAt: { gte: new Date(Date.now() - 86400000) } } }),
  ]);
  return { users, sessions, pro: Number(pro.total), scans };
}

export async function records(view: Exclude<View, "dashboard">, query: string, page: number) {
  const limit = 12;
  const paging = { skip: page * limit, take: limit + 1 };
  const filter = query ? { OR: [{ reference: query }, { user: { email: query } }, { userId: query }] } : {};
  const now = new Date();
  const newest = { id: "desc" } as const;
  async function fetchRows() {
    switch (view) {
      case "sites": {
        const scope = transactionScope();
        if (!scope) return [];
        const sites = await db.effectSite.findMany({
          ...paging, orderBy: [{ createdAt: "desc" }, { key: "desc" }],
          where: { order: scope, ...(query && { OR: [
            { domain: { contains: query } }, { key: query }, { orderId: query }, { order: { user: { email: query } } },
          ] }) },
          select: { key: true, orderId: true, domain: true, verifiedAt: true, revision: true, paused: true, connectedAt: true,
            releases: { orderBy: { revision: "desc" }, take: 2, select: { revision: true, effect: true, path: true, endsAt: true, startsAt: true } },
            order: { select: { sku: true, status: true, user: { select: { email: true } },
              payments: { where: { status: "SUCCEEDED" }, orderBy: { periodEnd: "desc" }, take: 1, select: { periodEnd: true } } } } },
        });
        return sites.map(site => {
          const end = site.order.payments[0]?.periodEnd;
          return { kind: "site" as const, ...site, expired: !!end && end <= now };
        });
      }
      case "orders": {
        const scope = transactionScope();
        const labels = getMessages("zh").commerce;
        const status = Object.values(OrderStatus).find(s => labels[s] === query || s === query.toUpperCase());
        const expiry = query === "7 天内到期" || query === "已到期";
        if (expiry && !scope) return [];
        const filters = alertFilters(now);
        const missing = query === "权益缺失" ? await db.$queryRaw<{ id: string }[]>`
          SELECT o.id ${missingGrants(now)} ORDER BY o.createdAt DESC, o.id DESC LIMIT ${paging.take} OFFSET ${paging.skip}` : null;
        return (await db.order.findMany({
          ...(missing ? {} : paging), orderBy: [{ createdAt: "desc" }, newest],
          where: expiry ? {
            ...scope, userId: { not: null }, status: "PAID", billingPeriod: { in: ["days30", "days365", "lifetime"] },
            payments: { some: { status: "SUCCEEDED", periodNumber: 1, periodEnd: query === "已到期"
              ? { lte: now } : { gt: now, lte: new Date(+now + 7 * 86400000) } } },
          } : missing ? { id: { in: missing.map(row => row.id) } } : Object.hasOwn(filters, query) ? filters[query] :
            query === "拒付记录" ? { payments: { some: { disputes: { some: {} } } } } :
            query === "退款处理中" || query === "退款失败" ? { payments: { some: { refunds: { some: {
              status: query === "退款处理中" ? "PENDING" : "FAILED",
            } } } } } :
            query ? { OR: [
            { id: query }, { sites: { some: { domain: query } } }, { providerOrderId: query }, { userId: query }, { user: { email: query } }, ...(status ? [{ status }] : []),
            { payments: { some: { OR: [{ providerId: query }, { paymentRequestId: query },
              { disputes: { some: { providerId: query } } },
              { refunds: { some: { OR: [{ refundRequestId: query }, { providerId: query }] } } }] } } },
          ] } : {},
          select: {
            entitlements: { select: { period: true, resource: true, revokedAt: true, suspended: true, startsAt: true, expiresAt: true } },
            sites: { select: { domain: true, verifiedAt: true, revision: true, paused: true, connectedAt: true }, orderBy: { slot: "asc" } },
            reminders: { orderBy: { days: "desc" } },
            benefitSnapshot: true, receiptStatus: true, receiptAt: true, checkoutLocale: true, nextCheckAt: true,
            merchantId: true, billingPeriod: true, id: true, createdAt: true, environment: true, sku: true, providerOrderId: true, status: true, currency: true, amountMinor: true,
            user: { select: { email: true } },
            payments: { orderBy: { periodNumber: "desc" }, select: {
              periodNumber: true, periodStart: true, periodEnd: true, refundedMinor: true,
              providerId: true, paymentRequestId: true, status: true,
              refunds: { orderBy: { createdAt: "desc" }, select: { refundRequestId: true, operatorId: true,
                reason: true, amountMinor: true, status: true, createdAt: true, providerId: true } },
              events: { where: { OR: [{ providerStatus: "review" }, { eventType: { startsWith: "reconcile." } },
                { eventType: { in: ["chargeback.filed", "chargeback.updated", "refund.succeeded", "refund.failed", "order.completed"] } }] }, orderBy: newest,
                select: { id: true, eventType: true, eventId: true, amountMinor: true, receivedAt: true, processedAt: true, providerStatus: true } },
              disputes: { orderBy: { reportedAt: "desc" }, select: {
                providerId: true, amountMinor: true, status: true, respondBy: true, reportedAt: true,
                held: true, updatedAt: true, evidence: true, createdAt: true, decision: true, decidedAt: true,
              } },
            } },
          },
        })).map(({ merchantId, billingPeriod, benefitSnapshot, entitlements, ...item }) => {
          const current = scope?.merchantId === merchantId && scope.environment === item.environment;
          return { kind: "order" as const, ...item,
          benefits: orderBenefits({ sku: item.sku, billingPeriod, benefitSnapshot }),
          previewOnly: item.environment === "SANDBOX" && !process.env.WAFFO_TEST_RECEIPT_TO?.trim(),
          reviewable: item.environment === "SANDBOX" && merchantId === sandboxMerchant(),
          canResend: current && item.status === "PAID" && !!item.user && ["en", "zh"].includes(item.checkoutLocale ?? "") &&
            [proBundle.sku, "business-v1", "all-access-v1"].includes(item.sku) &&
            ["preview", "sent", "unconfirmed"].includes(item.receiptStatus ?? "") &&
            item.payments.some(p => p.periodNumber === 1 && p.status === "SUCCEEDED" && p.refundedMinor < item.amountMinor),
          payments: item.payments.map(p => ({ ...p,
            grants: entitlements.filter(g => g.period === String(p.periodNumber ?? "once")).map(g => ({
              resource: g.resource === "seo-unlimited" ? "SEO 不限次数" : effects.find(effect => effect.slug === g.resource)?.name.zh ?? g.resource,
              state: g.revokedAt ? "已撤销" : g.expiresAt && g.expiresAt <= now ? "已到期" : g.suspended ? "已暂停" : g.startsAt > now ? "未生效" : "有效",
            })),
            activePayment: item.environment === "SANDBOX" && merchantId === sandboxMerchant() && !!item.user && !!item.providerOrderId &&
              item.status === "PAID" && p.status === "SUCCEEDED" && p.refundedMinor < item.amountMinor &&
              !!p.periodNumber && !!p.periodStart && p.periodStart <= now && !!p.periodEnd && p.periodEnd > now,
            canReplay: !p.disputes.length &&
              !p.refunds.some(r => r.status === "PENDING") &&
              !item.payments.some(other => other.events.some(e => e.eventType === "reconcile.review" && !e.processedAt)),
          })),
          reminders: item.reminders.map(reminder => {
            const end = item.payments.find(p => p.periodNumber === 1)?.periodEnd;
            return { ...reminder, preview: reminder.status === "preview" && end && item.checkoutLocale
              ? expiryMessage(item.sku, item.checkoutLocale, end).text : null };
          }),
          preview: item.receiptStatus && current ? receipt(item) : null,
          canReconcile: ["days30", "days365", "lifetime"].includes(billingPeriod ?? "") && current && ["PENDING", "PAID", "REFUNDED"].includes(item.status),
          statusLabel: labels[item.status] };
        });
      }
      case "effects":
        return effects.filter(item => item.name.zh.includes(query) || item.slug.includes(query))
          .slice(paging.skip, paging.skip + paging.take).map(item => ({ kind: "effect" as const, ...item }));
      case "plans": {
        const copy = getMessages("zh").pricing;
        const saved = await db.paidPlan.findMany({ where: { name: { notIn: ["Free", "Pro", "Business"] } }, orderBy: { name: "asc" } });
        const liveCheckoutSwitch = process.env.NODE_ENV === "production" && process.env.CHECKOUT_ENABLED === "true";
        const names = new Set([...plans.map(p => p.name), ...saved.map(p => p.name)]);
        return Array.from(names, name => {
          const base = plans.find(p => p.name === name);
          const plan = saved.find(p => p.name === name);
          const initial = initialPlans.find(p => p.id === plan?.id && p.description === plan.description && p.benefits === plan.benefits);
          const linked = plan?.syncState === "synced";
          const state = linked ? (plan.differences ? "存在差异" : "已同步")
            : plan?.syncState === "pending" ? "同步中" : plan?.syncState === "review" ? "待核对" : "本地草稿";
          return {
            kind: "plan" as const, name, fixed: !!base, plan, liveCheckoutSwitch,
            editable: plan?.syncState !== "pending" || plan.updatedAt.getTime() <= Date.now() - 360000,
            status: plan ? state : copy.planned,
            billing: plan ? periodLabels[plan.period as keyof typeof periodLabels] + " · USD " + (plan.amountMinor / 100).toFixed(2) : copy[base!.billing],
            description: plan?.descriptionZh ?? initial?.descriptionZh ?? "暂无中文描述",
            features: (plan?.benefitsZh ?? initial?.benefitsZh)?.split("\n") ?? (plan ? [] : base!.features.map(key => copy.features[key].replace("{count}", String(effects.length)))),
          };
        }).filter(row => [row.name, row.billing, row.plan?.productId].some(value => value?.toLowerCase().includes(query.toLowerCase())))
          .slice(paging.skip, paging.skip + paging.take);
      }
      case "admins":
        return (await db.adminUser.findMany({
          ...paging, orderBy: [{ createdAt: "desc" }, newest], where: query ? { username: query } : {},
          select: { id: true, username: true, superAdmin: true, disabled: true, mustChange: true, createdAt: true },
        })).map(item => ({ kind: "admin" as const, ...item }));
      case "feedback": {
        const status = feedbackStatuses.find(item => feedbackStatusLabels[item] === query);
        const rows = await db.feedback.findMany({
          ...paging, orderBy: [{ createdAt: "desc" }, newest],
          where: query ? { OR: [
            { message: { contains: query } }, { contact: { contains: query } }, { page: { contains: query } },
            ...(status ? [{ status }] : []),
          ] } : {},
        });
        return rows.map(({ kind: feedbackKind, ...item }) => ({
          kind: "feedback" as const, feedbackKind, ...item, statusLabel: feedbackStatusLabels[item.status],
        }));
      }
      case "visits": {
        const exact = /^\d{4}-\d{2}-\d{2}$/u.test(query) ? new Date(query + "T00:00:00.000Z") : null;
        if (exact && (Number.isNaN(exact.getTime()) || exact.toISOString().slice(0, 10) !== query)) return [];
        const matchingDays = query && !exact ? await db.siteTrafficDaily.findMany({
          where: { path: { contains: query } }, select: { day: true }, distinct: ["day"], orderBy: { day: "desc" },
        }) : null;
        const days = await db.siteTrafficDaily.groupBy({
          by: ["day"],
          where: exact ? { day: exact } : matchingDays ? { day: { in: matchingDays.map(row => row.day) } } : {},
          _sum: { views: true },
          orderBy: { day: "desc" },
          skip: paging.skip,
          take: paging.take,
        });
        const selected = days.slice(0, limit).map(row => row.day);
        const [visitors, pages] = await Promise.all([
          selected.length ? db.siteVisitorDaily.findMany({
            where: { day: { in: selected } }, orderBy: [{ day: "desc" }, { visitorHash: "asc" }],
            select: { day: true, ip: true, country: true, region: true, city: true },
          }) : [],
          selected.length ? db.siteTrafficDaily.findMany({ where: { day: { in: selected } }, orderBy: { views: "desc" }, select: { day: true, path: true, views: true } }) : [],
        ]);
        return days.map(row => {
          const dayVisitors = visitors.filter(item => item.day.getTime() === row.day.getTime());
          const addresses = new Map<string, string>();
          for (const visitor of dayVisitors) {
            const ip = visitor.ip ?? "历史记录未保存";
            if (addresses.has(ip)) continue;
            const country = visitor.country ? regionNames.of(visitor.country) ?? visitor.country : null;
            addresses.set(ip, [...new Set([visitor.city, visitor.region, country].filter(Boolean))].join(" · ") || "位置未知");
          }
          return {
            kind: "visit" as const,
            day: row.day,
            views: row._sum.views ?? 0,
            visitors: dayVisitors.length,
            addresses: Array.from(addresses, ([ip, location]) => ({ ip, location })),
            pages: pages.filter(page => page.day.getTime() === row.day.getTime()).map(({ path, views }) => ({ path, views })),
          };
        });
      }
      case "audit":
        return (await db.adminAudit.findMany({
          ...paging, orderBy: newest, where: query ? { OR: [{ reference: query }, { actorId: query }, { disputeRef: query }] } : {},
        })).map(item => ({ kind: "audit" as const, ...item }));
      case "usage":
        return (await db.seoUsage.findMany({
          ...paging, orderBy: newest, where: { quota: filter },
          select: { createdAt: true, reference: true, pro: true, grantId: true },
        })).map(item => ({ kind: "usage" as const, ...item }));
      case "grants":
        return (await db.seoGrant.findMany({
          ...paging, orderBy: newest, where: { quota: filter },
        })).map(item => ({ kind: "grant" as const, ...item }));
      default: {
        const quotas = await db.seoQuota.findMany({
          ...paging, orderBy: view === "guests" ? [{ expiresAt: "desc" }, { reference: "desc" }] :
            [{ user: { createdAt: "desc" } }, { reference: "desc" }],
          where: { ...filter, ...(view === "guests" ? { userId: null, claimedAt: null, expiresAt: { gt: now } } : { userId: { not: null } }) },
          select: {
            reference: true, used: true, expiresAt: true,
            user: { select: { email: true, id: true, createdAt: true,
              _count: { select: { sessions: { where: { expiresAt: { gt: now } } } } } } },
            grants: { where: { revokedAt: null, expiresAt: { gt: now } }, orderBy: [{ expiresAt: "desc" }, newest],
              take: 1, select: { id: true, expiresAt: true } },
          },
        });
        const ids = quotas.flatMap(q => q.user ? [q.user.id] : []);
        const paid = ids.length ? await db.$queryRaw<{ userId: string; expiresAt: Date }[]>`
          SELECT o.userId, MAX(e.expiresAt) AS expiresAt ${paidSeoPeriods(now)}
          AND o.userId IN (${Prisma.join(ids)}) GROUP BY o.userId` : [];
        return quotas.map(item => ({ kind: "quota" as const, ...item,
          paidUntil: paid.find(p => p.userId === item.user?.id)?.expiresAt }));
      }
    }
  }
  const rows = await fetchRows();
  return { rows: rows.slice(0, limit), more: rows.length > limit };
}
