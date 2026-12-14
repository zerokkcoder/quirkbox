import { AdminPanel } from "@/components/admin/admin-panel";
import { getMessages } from "@/lib/i18n";

export const metadata = {
  title: "StarRudder",
  robots: { index: false, follow: false },
};

// shortcut: admin UI is Chinese-only; it reads the Chinese message copy.
export default function AdminPage() {
  return <AdminPanel labels={getMessages("zh-Hant").admin} />;
}
