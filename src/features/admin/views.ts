export const views = ["dashboard", "users", "guests", "grants", "usage", "audit", "admins", "effects", "plans", "orders"] as const;
export type View = typeof views[number];

export function adminView(search: string): View {
  const name = new URLSearchParams(search).get("view");
  return views.find(view => view === name) ?? "dashboard";
}
