export const views = ["dashboard", "users", "guests", "grants", "usage", "visits", "feedback", "audit", "admins", "effects", "plans", "orders", "sites"] as const;
export type View = typeof views[number];

export const differences: Record<string, string> = {
  identity: "订单、商品或买家信息不匹配", unpaid: "支付状态不明确", period: "授权期限、订单状态或成功扣款笔数异常",
  payment: "支付单号或实付金额不匹配", refund: "退款明细或累计金额不匹配",
};

export function adminView(search: string): View {
  const name = new URLSearchParams(search).get("view");
  return views.find(view => view === name) ?? "dashboard";
}
