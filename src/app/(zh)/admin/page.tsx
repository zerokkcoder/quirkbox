import { AdminConsole } from "@/features/admin/console";

export const metadata = {
  title: "管理后台 | 星舵工坊",
  description: "星舵工坊管理员登录与运营管理",
  robots: { index: false, follow: false },
  alternates: null,
  openGraph: null,
};

export default function Page() {
  return <AdminConsole />;
}
