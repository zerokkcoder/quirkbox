export type PublishArticleInput = {
  title: string;
  summary: string;
  content: string;
  slug: string;
};

export type PublishCheckOptions = {
  platforms: ("wechat" | "x")[];
  wechatConfigured: boolean;
  xConnected: boolean;
  siteUrl: string;
};

export type PublishIssue = {
  level: "block" | "warn";
  code: string;
  message: string;
};

export function checkArticle(
  article: PublishArticleInput,
  options: PublishCheckOptions
): PublishIssue[] {
  const issues: PublishIssue[] = [];
  const add = (level: PublishIssue["level"], code: string, message: string) =>
    issues.push({ level, code, message });

  if (!article.title.trim()) add("block", "title_required", "标题不能为空");
  if (!article.summary.trim()) add("block", "summary_required", "摘要不能为空");
  if (!article.content.trim()) add("block", "content_required", "正文不能为空");

  const slug = article.slug.trim();
  if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
    add("block", "slug_invalid", "slug 无效，无法生成文章链接");
  }
  if (!options.siteUrl.trim()) {
    add("block", "site_url_required", "SITE_URL 未配置，无法生成文章链接");
  }

  if (options.platforms.includes("wechat") && !options.wechatConfigured) {
    add("block", "wechat_not_configured", "微信公众号 App ID 或 App Secret 未配置");
  }
  if (options.platforms.includes("x") && !options.xConnected) {
    add("block", "x_not_connected", "X 尚未连接，请先在设置中完成授权");
  }

  if (Array.from(article.title).length > 64) {
    add("warn", "title_truncated", "标题超过微信 64 字限制，发布时将截断");
  }
  if (Array.from(article.summary).length > 120) {
    add("warn", "digest_truncated", "摘要超过微信 120 字限制，发布时将截断");
  }

  return issues;
}
