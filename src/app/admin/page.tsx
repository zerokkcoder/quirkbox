import { AdminPanel } from "@/components/admin/admin-panel";
import { getMessages } from "@/lib/i18n";

export const metadata = {
  title: "星舵工坊后台管理 | StarRudder",
  robots: { index: false, follow: false },
};

// shortcut: admin UI is Chinese-only; it reads the Chinese message copy.
export default function AdminPage() {
  return <AdminPanel labels={getMessages("zh-Hant").admin} />;
}
