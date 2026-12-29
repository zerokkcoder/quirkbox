export const feedbackKinds = ["bug", "idea", "other"] as const;
export type FeedbackKind = (typeof feedbackKinds)[number];

export const feedbackStatuses = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] as const;
export type FeedbackStatus = (typeof feedbackStatuses)[number];

export const feedbackStatusLabels: Record<FeedbackStatus, string> = {
  OPEN: "待处理",
  IN_PROGRESS: "处理中",
  RESOLVED: "已解决",
  CLOSED: "已关闭",
};

export function feedbackKind(value: unknown): FeedbackKind | null {
  return typeof value === "string" && feedbackKinds.includes(value as FeedbackKind) ? value as FeedbackKind : null;
}

export function feedbackStatus(value: unknown): FeedbackStatus | null {
  return typeof value === "string" && feedbackStatuses.includes(value as FeedbackStatus) ? value as FeedbackStatus : null;
}

export function parseFeedbackInput(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const body = value as Record<string, unknown>;
  const kind = feedbackKind(body.kind);
  const message = typeof body.message === "string" ? body.message.replace(/\0/g, "").trim() : "";
  const contact = typeof body.contact === "string" ? body.contact.replace(/\0/g, "").trim() : "";
  const page = typeof body.page === "string" ? body.page.trim() : "";
  const locale = body.locale === "zh" ? "zh" : body.locale === "en" ? "en" : null;
  if (!kind || message.length < 5 || message.length > 2000 || contact.length > 254 ||
    /[\u0000-\u001f\u007f]/.test(contact) || !page.startsWith("/") || page.startsWith("//") ||
    page.length > 255 || /[\u0000-\u001f\u007f\s]/.test(page) || !locale) return null;
  return { kind, message, contact: contact || null, page, locale };
}
