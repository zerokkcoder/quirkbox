import { connection } from "next/server";
import { PublishPreparation } from "@/components/admin/publish-preparation";
import { siteConfig } from "@/config/site";
import { listPublishRecords } from "@/features/publishing/lib/records";
import { getPublishSettings } from "@/features/publishing/lib/settings";
import { isAuthenticated } from "@/lib/nav/auth";
import { prisma } from "@/lib/nav/db";
import { getMessages } from "@/lib/i18n";

export const metadata = {
  title: "Publish preparation · StarRudder",
  robots: { index: false, follow: false },
};

export const instant = false;

function redirectPage(to: string) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <meta httpEquiv="refresh" content={`0;url=${to}`} />
      <a className="text-sm text-primary underline" href={to}>
        正在跳转…
      </a>
    </main>
  );
}

export default async function PublishPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  if (!(await isAuthenticated())) return redirectPage("/admin");
  const { id } = await params;
  const articleId = Number(id);
  if (!Number.isInteger(articleId) || articleId <= 0)
    return redirectPage("/admin?view=drafts");

  const article = await prisma.article.findUnique({
    where: { id: articleId },
    select: {
      id: true,
      title: true,
      summary: true,
      content: true,
      slug: true,
      status: true,
      updated_at: true,
      category: { select: { name: true } },
    },
  });
  if (!article) return redirectPage("/admin?view=drafts");

  const settings = await getPublishSettings();
  const records = await listPublishRecords(articleId);
  return (
    <PublishPreparation
      labels={getMessages("zh-Hant").admin}
      article={{
        id: article.id,
        title: article.title,
        summary: article.summary,
        content: article.content,
        slug: article.slug,
        status: article.status,
        categoryName: article.category?.name ?? "",
        updatedAt: article.updated_at.toISOString(),
      }}
      records={records}
      siteUrl={siteConfig.url}
      wechatConfigured={Boolean(settings.wechat_app_id && settings.wechat_app_secret)}
      xConnected={Boolean(settings.x_access_token)}
    />
  );
}
