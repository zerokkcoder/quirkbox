import type {
  Block,
  Heading,
  ImageInfo,
  JsonLdBlock,
  LinkTag,
  MicrodataInfo,
  ParsedPage,
  RawAnchor,
  RawMeta,
  ScriptInfo,
  StylesheetInfo,
} from "./types.ts";

const namedEntities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  copy: "©",
  reg: "®",
  trade: "™",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
  laquo: "«",
  raquo: "»",
  middot: "·",
  bull: "•",
};

export function decodeEntities(input: string): string {
  if (!input.includes("&")) return input;
  return input.replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const num = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      if (!Number.isFinite(num) || num <= 0 || num > 0x10ffff || (num >= 0xd800 && num <= 0xdfff)) return match;
      return String.fromCodePoint(num);
    }
    return namedEntities[code.toLowerCase()] ?? match;
  });
}

export function normalizeText(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}

const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const skipTags = new Set(["script", "style", "noscript", "template", "svg", "math"]);
const blockTags = new Set([
  "address", "article", "aside", "blockquote", "br", "dd", "div", "dl", "dt", "fieldset", "figcaption", "figure",
  "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr", "li", "main", "nav", "ol", "p", "pre",
  "section", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul",
]);
const landmarks = ["main", "header", "nav", "footer", "article", "section", "aside"];

type Tag = { closing: boolean; name: string; attrs: Record<string, string>; selfClosing: boolean; end: number };

function readTag(html: string, start: number): Tag | null {
  let j = start + 1;
  let closing = false;
  if (html[j] === "/") {
    closing = true;
    j++;
  }
  const nameStart = j;
  while (j < html.length && /[a-zA-Z0-9:-]/.test(html[j])) j++;
  if (j === nameStart) return null;
  const name = html.slice(nameStart, j).toLowerCase();
  const attrs: Record<string, string> = {};
  let selfClosing = false;
  while (j < html.length) {
    while (j < html.length && /\s/.test(html[j])) j++;
    if (j >= html.length) break;
    if (html[j] === ">") {
      j++;
      break;
    }
    if (html[j] === "/") {
      selfClosing = true;
      j++;
      continue;
    }
    const attrStart = j;
    while (j < html.length && !/[\s=/>]/.test(html[j])) j++;
    if (j === attrStart) {
      j++;
      continue;
    }
    const attrName = html.slice(attrStart, j).toLowerCase();
    while (j < html.length && /\s/.test(html[j])) j++;
    let value = "";
    if (html[j] === "=") {
      j++;
      while (j < html.length && /\s/.test(html[j])) j++;
      if (html[j] === '"' || html[j] === "'") {
        const quote = html[j++];
        const valStart = j;
        while (j < html.length && html[j] !== quote) j++;
        value = html.slice(valStart, j);
        if (html[j] === quote) j++;
      } else {
        const valStart = j;
        while (j < html.length && !/[\s>]/.test(html[j])) j++;
        value = html.slice(valStart, j);
      }
    }
    if (!(attrName in attrs)) attrs[attrName] = decodeEntities(value);
  }
  return { closing, name, attrs, selfClosing, end: j };
}

function lastSegment(value: string): string {
  const clean = value.trim().replace(/\/+$/, "");
  const slash = clean.lastIndexOf("/");
  return slash >= 0 ? clean.slice(slash + 1) : clean;
}

export function parseHtml(html: string): ParsedPage {
  const lower = html.toLowerCase();
  const meta: RawMeta[] = [];
  const links: LinkTag[] = [];
  const anchors: RawAnchor[] = [];
  const headings: Heading[] = [];
  const blocks: Block[] = [];
  const images: ImageInfo[] = [];
  const scripts: ScriptInfo[] = [];
  const stylesheets: StylesheetInfo[] = [];
  const jsonLd: JsonLdBlock[] = [];
  const microdata: MicrodataInfo = { types: [], props: [] };
  const landmarksCount: Record<string, number> = {};
  const times: string[] = [];
  let doctype: string | null = null;
  let htmlLang: string | null = null;
  let title: string | null = null;
  let titleCount = 0;
  let metaAuthor: string | null = null;
  let baseHref: string | null = null;
  let inlineStyleCount = 0;
  let tables = 0;
  let lists = 0;
  let iframes = 0;
  let videos = 0;
  let inHead = false;
  let mainDepth = 0;
  let articleDepth = 0;
  let headingLevel = 0;
  let textBuf = "";
  let anchor: { href: string; rel: string; text: string } | null = null;
  const skipStack: string[] = [];
  let rawTag: string | null = null;
  let rawEndTag = "";
  let lastScriptIndex = -1;

  function flush(tagOverride?: string) {
    const text = normalizeText(textBuf);
    textBuf = "";
    if (!text) return;
    const tag = tagOverride ?? "p";
    blocks.push({ tag, text, main: mainDepth > 0 || articleDepth > 0 });
  }

  function addText(raw: string) {
    const decoded = decodeEntities(raw);
    if (anchor) anchor.text += raw;
    textBuf += decoded;
  }

  function closeAnchor() {
    if (!anchor) return;
    anchors.push({ href: anchor.href, text: normalizeText(decodeEntities(anchor.text)), rel: anchor.rel });
    anchor = null;
  }

  function handleStart(tag: Tag) {
    const { name, attrs } = tag;
    if (name === "html") {
      if (attrs.lang) htmlLang = attrs.lang.trim();
      return;
    }
    if (name === "head") {
      inHead = true;
      return;
    }
    if (name === "body") {
      inHead = false;
      return;
    }
    if (name === "base" && attrs.href) {
      baseHref = attrs.href;
      return;
    }
    if (name === "meta") {
      if (attrs.charset) meta.push({ key: "charset", content: attrs.charset.trim() });
      const key = (attrs.name || attrs.property || attrs["http-equiv"] || "").trim().toLowerCase();
      if (!key) return;
      const content = attrs.content ?? "";
      meta.push({ key, content });
      if (key === "author" && !metaAuthor) metaAuthor = content.trim() || null;
      return;
    }
    if (name === "title") {
      if (!tag.selfClosing) {
        rawTag = "title";
        rawEndTag = "title";
      }
      return;
    }
    if (name === "link") {
      const rel = (attrs.rel || "").toLowerCase().trim();
      if (rel) links.push({ rel, href: attrs.href || "", hreflang: attrs.hreflang || null });
      if (rel.split(/\s+/).includes("stylesheet")) {
        stylesheets.push({ href: attrs.href || "", media: (attrs.media || "").toLowerCase(), inHead });
      }
      return;
    }
    if (name === "style") {
      inlineStyleCount++;
      if (!tag.selfClosing) {
        rawTag = "style";
        rawEndTag = "style";
      }
      return;
    }
    if (name === "script") {
      const type = (attrs.type || "").trim().toLowerCase();
      scripts.push({
        src: attrs.src ? attrs.src.trim() : null,
        type,
        inHead,
        async: "async" in attrs,
        defer: "defer" in attrs,
        inlineLength: 0,
      });
      lastScriptIndex = scripts.length - 1;
      if (!tag.selfClosing) {
        rawTag = type.includes("ld+json") ? "jsonld" : "script";
        rawEndTag = "script";
      }
      return;
    }
    if (name === "textarea") {
      if (!tag.selfClosing) {
        rawTag = "textarea";
        rawEndTag = "textarea";
      }
      return;
    }
    if (name === "img") {
      images.push({
        src: attrs.src || attrs["data-src"] || "",
        alt: "alt" in attrs ? attrs.alt : null,
        width: attrs.width || null,
        height: attrs.height || null,
        loading: (attrs.loading || "").toLowerCase() || null,
      });
      return;
    }
    if (name === "a") {
      anchor = { href: attrs.href || "", rel: (attrs.rel || "").toLowerCase(), text: "" };
      return;
    }
    if (name === "time" && attrs.datetime) times.push(attrs.datetime.trim());
    if (attrs.itemscope || attrs.itemtype) {
      for (const token of (attrs.itemtype || "").split(/\s+/).filter(Boolean)) {
        const type = lastSegment(token);
        if (type && !microdata.types.includes(type)) microdata.types.push(type);
      }
    }
    if (attrs.itemprop) {
      for (const token of attrs.itemprop.split(/\s+/).filter(Boolean)) {
        if (!microdata.props.includes(token)) microdata.props.push(token);
      }
    }
    if (landmarks.includes(name)) landmarksCount[name] = (landmarksCount[name] || 0) + 1;
    if (name === "main") mainDepth++;
    if (name === "article") articleDepth++;
    if (name === "ul" || name === "ol") lists++;
    if (name === "table") tables++;
    if (name === "iframe") iframes++;
    if (name === "video") videos++;

    if (name.length === 2 && name[0] === "h" && name[1] >= "1" && name[1] <= "6") {
      flush();
      headingLevel = Number(name[1]);
      return;
    }
    if (skipTags.has(name)) {
      if (!tag.selfClosing) skipStack.push(name);
      return;
    }
    if (blockTags.has(name)) flush();
  }

  function handleEnd(name: string) {
    if (name === "head") {
      inHead = false;
      return;
    }
    if (name === "main") {
      flush();
      if (mainDepth > 0) mainDepth--;
      return;
    }
    if (name === "article") {
      flush();
      if (articleDepth > 0) articleDepth--;
      return;
    }
    if (name.length === 2 && name[0] === "h" && name[1] >= "1" && name[1] <= "6") {
      const level = headingLevel || Number(name[1]);
      const text = normalizeText(textBuf);
      textBuf = "";
      if (text) {
        headings.push({ level, text });
        blocks.push({ tag: `h${level}`, text, main: mainDepth > 0 || articleDepth > 0 });
      }
      headingLevel = 0;
      return;
    }
    if (blockTags.has(name)) flush();
  }

  let i = 0;
  while (i < html.length) {
    if (rawTag) {
      const close = lower.indexOf("</" + rawEndTag, i);
      const content = close === -1 ? html.slice(i) : html.slice(i, close);
      let end = html.length;
      if (close !== -1) {
        const gt = html.indexOf(">", close);
        end = gt === -1 ? html.length : gt + 1;
      }
      if (rawTag === "title") {
        titleCount++;
        const value = normalizeText(decodeEntities(content));
        if (title === null && value) title = value;
      } else if (rawTag === "jsonld") {
        const raw = content.trim();
        try {
          jsonLd.push({ raw, value: JSON.parse(raw), valid: true });
        } catch (error) {
          jsonLd.push({ raw, valid: false, error: error instanceof Error ? error.message : "Invalid JSON" });
        }
        if (lastScriptIndex >= 0) scripts[lastScriptIndex].inlineLength = content.length;
      } else if (rawTag === "script") {
        if (lastScriptIndex >= 0) scripts[lastScriptIndex].inlineLength = content.length;
      } else if (rawTag === "textarea" && skipStack.length === 0 && !inHead) {
        addText(content);
      }
      rawTag = null;
      rawEndTag = "";
      i = end;
      continue;
    }

    const lt = html.indexOf("<", i);
    if (lt === -1) {
      if (skipStack.length === 0 && !inHead) addText(html.slice(i));
      break;
    }
    if (lt > i && skipStack.length === 0 && !inHead) addText(html.slice(i, lt));

    if (html.startsWith("<!--", lt)) {
      const close = html.indexOf("-->", lt + 4);
      i = close === -1 ? html.length : close + 3;
      continue;
    }
    if (html.startsWith("<![CDATA[", lt)) {
      const close = html.indexOf("]]>", lt + 9);
      if (close === -1) break;
      if (skipStack.length === 0 && !inHead) addText(html.slice(lt + 9, close));
      i = close + 3;
      continue;
    }
    if (html[lt + 1] === "!" || html[lt + 1] === "?") {
      const gt = html.indexOf(">", lt + 2);
      const block = html.slice(lt + 2, gt === -1 ? html.length : gt).trim();
      if (/^doctype\b/i.test(block)) doctype = block.replace(/^doctype\s*/i, "").toLowerCase().split(/\s+/)[0] || "";
      i = gt === -1 ? html.length : gt + 1;
      continue;
    }

    const tag = readTag(html, lt);
    if (!tag) {
      if (skipStack.length === 0 && !inHead) addText("<");
      i = lt + 1;
      continue;
    }
    i = tag.end;

    if (skipStack.length > 0) {
      if (!tag.closing && skipTags.has(tag.name) && !voidTags.has(tag.name)) skipStack.push(tag.name);
      else if (tag.closing) {
        const index = skipStack.lastIndexOf(tag.name);
        if (index >= 0) skipStack.splice(index, 1);
      }
      continue;
    }

    if (tag.closing) {
      if (tag.name === "a") closeAnchor();
      handleEnd(tag.name);
    } else {
      if (tag.name === "a") closeAnchor();
      handleStart(tag);
    }
  }
  flush();
  closeAnchor();

  const visibleText = blocks.map((block) => block.text).join(" ");

  return {
    doctype,
    htmlLang,
    title,
    titleCount,
    meta,
    links,
    anchors,
    headings,
    blocks,
    images,
    scripts,
    stylesheets,
    inlineStyleCount,
    jsonLd,
    microdata,
    landmarks: landmarksCount,
    tables,
    lists,
    iframes,
    videos,
    times,
    metaAuthor,
    baseHref,
    visibleText,
  };
}
