export type RobotsRule = { allow: boolean; pattern: string };
export type RobotsGroup = { agents: string[]; rules: RobotsRule[]; crawlDelay?: string };
export type ParsedRobots = {
  groups: RobotsGroup[];
  sitemaps: string[];
  valid: boolean;
  html: boolean;
};

export type RobotsVerdict = {
  allowed: boolean;
  rule: string;
  matchedAgent: string | null;
};

/** Parse robots.txt into user-agent groups, rules and sitemap declarations. */
export function parseRobots(text: string): ParsedRobots {
  const clean = text.replace(/^\uFEFF/, "");
  const html = /^\s*<(?:!doctype|html)\b/i.test(clean);
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let current: RobotsGroup | null = null;
  let hasRules = false;

  for (const rawLine of clean.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon < 1) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "sitemap") {
      if (value) sitemaps.push(value);
      continue;
    }
    if (key === "user-agent") {
      if (!value) continue;
      if (!current || hasRules) {
        current = { agents: [], rules: [] };
        groups.push(current);
        hasRules = false;
      }
      current.agents.push(value.toLowerCase());
      continue;
    }
    if (!current) continue;
    if (key === "allow" || key === "disallow") {
      if (key === "disallow" && !value) continue; // empty Disallow means allow everything
      current.rules.push({ allow: key === "allow", pattern: value });
      hasRules = true;
    } else if (key === "crawl-delay" && value) {
      current.crawlDelay = value;
    }
  }
  return { groups, sitemaps, valid: !html && (groups.length > 0 || sitemaps.length > 0 || !clean.trim()), html };
}

function ruleRegex(pattern: string): RegExp {
  let body = "";
  let anchored = false;
  let source = pattern;
  if (source.endsWith("$")) {
    anchored = true;
    source = source.slice(0, -1);
  }
  for (const char of source) {
    if (char === "*") body += ".*";
    else body += char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp("^" + body + (anchored ? "$" : ""));
}

/** Pick the most specific user-agent group(s), then the longest matching rule (Allow wins ties). */
export function resolveRobots(parsed: ParsedRobots, userAgent: string, pathWithQuery: string): RobotsVerdict {
  const agent = userAgent.trim().toLowerCase();
  let matchedAgent: string | null = null;
  for (const group of parsed.groups) {
    for (const token of group.agents) {
      if (token === "*") continue;
      if (agent === token || agent.startsWith(token)) {
        if (!matchedAgent || token.length > matchedAgent.length) matchedAgent = token;
      }
    }
  }
  let groups: RobotsGroup[];
  if (matchedAgent) {
    groups = parsed.groups.filter((g) => g.agents.includes(matchedAgent as string));
  } else {
    groups = parsed.groups.filter((g) => g.agents.includes("*"));
    matchedAgent = groups.length ? "*" : null;
  }
  const path = pathWithQuery || "/";
  let best: { allow: boolean; pattern: string; length: number } | null = null;
  for (const group of groups) {
    for (const rule of group.rules) {
      if (!rule.pattern) continue;
      let matches = false;
      try {
        matches = ruleRegex(rule.pattern.startsWith("/") || rule.pattern.startsWith("*") ? rule.pattern : "/" + rule.pattern).test(path);
      } catch {
        matches = false;
      }
      if (!matches) continue;
      const length = rule.pattern.length;
      if (!best || length > best.length || (length === best.length && rule.allow && !best.allow)) {
        best = { allow: rule.allow, pattern: rule.pattern, length };
      }
    }
  }
  if (!best) return { allowed: true, rule: "", matchedAgent };
  return {
    allowed: best.allow,
    rule: `${best.allow ? "Allow" : "Disallow"}: ${best.pattern}`,
    matchedAgent,
  };
}

export type CrawlerDef = {
  key: string;
  ua: string;
  vendor: string;
  purpose: "search" | "user" | "training";
};

/** Search, user-triggered fetch and model-training crawlers worth checking separately. */
export const crawlers: CrawlerDef[] = [
  { key: "googlebot", ua: "Googlebot", vendor: "Google", purpose: "search" },
  { key: "bingbot", ua: "bingbot", vendor: "Microsoft", purpose: "search" },
  { key: "oai-searchbot", ua: "OAI-SearchBot", vendor: "OpenAI", purpose: "search" },
  { key: "perplexitybot", ua: "PerplexityBot", vendor: "Perplexity", purpose: "search" },
  { key: "claude-searchbot", ua: "Claude-SearchBot", vendor: "Anthropic", purpose: "search" },
  { key: "amazonbot", ua: "Amazonbot", vendor: "Amazon", purpose: "search" },
  { key: "chatgpt-user", ua: "ChatGPT-User", vendor: "OpenAI", purpose: "user" },
  { key: "perplexity-user", ua: "Perplexity-User", vendor: "Perplexity", purpose: "user" },
  { key: "claude-user", ua: "Claude-User", vendor: "Anthropic", purpose: "user" },
  { key: "gptbot", ua: "GPTBot", vendor: "OpenAI", purpose: "training" },
  { key: "claudebot", ua: "ClaudeBot", vendor: "Anthropic", purpose: "training" },
  { key: "google-extended", ua: "Google-Extended", vendor: "Google", purpose: "training" },
  { key: "applebot-extended", ua: "Applebot-Extended", vendor: "Apple", purpose: "training" },
  { key: "meta-externalagent", ua: "Meta-ExternalAgent", vendor: "Meta", purpose: "training" },
  { key: "ccbot", ua: "CCBot", vendor: "Common Crawl", purpose: "training" },
  { key: "bytespider", ua: "Bytespider", vendor: "ByteDance", purpose: "training" },
];
