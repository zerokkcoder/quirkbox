import type languages from "./languages.json";

export const categories = ["analytics", "marketing", "preferences"] as const;
export type Settings = {
  text: typeof languages[number];
  enabled: (typeof categories[number])[];
  layout: "left" | "right" | "bar" | "center";
  dark: boolean;
  color: string;
  url: string;
  days: number;
  google: boolean;
};

export function validSettings(c: Settings) {
  if (!c.text.heading.trim() || !c.text.message.trim() || !c.text.accept.trim() ||
      !c.text.reject.trim() || c.text.accept.trim() === c.text.reject.trim() ||
      !Number.isInteger(c.days) || c.days < 1 || c.days > 365 ||
      !/^#[\da-f]{6}$/i.test(c.color) || !c.enabled.length ||
      c.enabled.some(k => !c.text[k].trim())) return false;
  if (!c.url) return true;
  try {
    const url = new URL(c.url, "https://example.org");
    return !/[\s\\]/.test(c.url) && (/^https?:\/\//i.test(c.url) || /^\/(?!\/)/.test(c.url)) &&
      ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function generate(c: Settings, preview = false) {
  if (!validSettings(c)) throw Error("Invalid banner options");
  const json = JSON.stringify(c).replaceAll("<", "\\u003c");
  const google = c.google && !preview ? `
  function consent(mode, value) {
    const flag = key => value[key] ? "granted" : "denied";
    const ads = flag("marketing");
    window.dataLayer = window.dataLayer || [];
    function gtag(){ window.dataLayer.push(arguments); }
    gtag("consent", mode, {
      analytics_storage: flag("analytics"), ad_storage: ads,
      ad_user_data: ads, ad_personalization: ads,
      functionality_storage: flag("preferences"), personalization_storage: flag("preferences")
    });
  }
  consent("default", {});` : "";
  return `<script>
(function(c){
  "use strict";
  const t = c.text, preview = ${preview};
  const key = "cookie-choice:v1";
  const scope = c.enabled.join(",") + ":" + c.days + ":" + c.google;
  const duration = c.days * 86400000;
  function read(){
    if (preview) return null;
    try {
      const v = JSON.parse(localStorage.getItem(key));
      if (v && v.scope === scope && Number.isSafeInteger(v.until) && v.until > Date.now() &&
          v.until <= Date.now() + duration && c.enabled.every(k => typeof v[k] === "boolean"))
        return Object.fromEntries(c.enabled.map(k => [k, v[k]]));
    } catch {}
    return null;
  }${google}
  let choice = read();
  ${google ? 'if (choice) consent("update", choice);' : ""}
  function start(){
    const host = document.createElement("div");
    host.lang = t.lang;
    document.body.append(host);
    const root = host.attachShadow({mode:"open"});
    function el(tag, text, parent = root){
      const node = document.createElement(tag);
      node.textContent = text;
      parent.append(node);
      return node;
    }
    el("style", ${JSON.stringify(`
      :host{all:initial;color-scheme:${c.dark ? "dark" : "light"};--paper:${c.dark ? "#182232" : "#fff"};--ink:${c.dark ? "#f1f5fc" : "#172234"};--brand:${c.color}}
      *{box-sizing:border-box}
      [hidden]{display:none!important}
      section,button{color:var(--ink);background:var(--paper);font:14px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
      section,.reopen{position:fixed;z-index:2147483646;bottom:14px;right:14px;box-shadow:0 8px 40px #12274326;border:1px solid #8796ab66}
      section{width:min(400px,100vw - 28px);padding:20px;border-radius:18px;border-top:4px solid var(--brand);max-height:calc(100dvh - 28px);overflow:auto}
      section.left{left:14px;right:auto}
      section.center{top:50%;left:50%;transform:translate(-50%,-50%);bottom:auto;right:auto}
      section.bar{width:auto;left:0;right:0;bottom:0;border-radius:0;padding-inline:max(18px,(100vw - 880px)/2)}
      h2{font-size:18px;line-height:1.3;margin:0}p{margin:10px 0;white-space:pre-wrap}
      a,button{color:inherit}a{text-decoration:underline}
      div{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
      button{background:var(--paper);border:1px solid #8995a9;border-radius:10px;padding:9px 12px;font-weight:600;cursor:pointer;flex:1 1 110px}
      button:hover{background:color-mix(in srgb,var(--brand) 10%,var(--paper))}
      button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid currentColor;outline-offset:2px}
      button.reopen{color:var(--ink);font-size:13px}
      label{display:flex;align-items:center;gap:10px;margin:9px 0}
      input{accent-color:var(--brand);width:18px;height:18px}
      details{margin-top:12px}summary{cursor:pointer;font-weight:600}
    `)});
    const box = el("section", "");
    box.className = c.layout;
    box.setAttribute("aria-label", t.heading);
    el("h2", t.heading, box);
    el("p", t.message, box);
    if (c.url) {
      const a = el("a", t.policy, box);
      if (!preview) { a.href=c.url; a.target="_blank"; a.rel="noopener noreferrer"; }
    }
    const details = el("details","",box);
    el("summary",t.manage,details);
    const inputs = {};
    for (const k of ["essential", ...c.enabled]){
      const label = el("label", "", details);
      const check = el("input","",label);
      check.type="checkbox";
      check.disabled = k === "essential";
      check.checked = check.disabled;
      label.append(t[k]);
      inputs[k]=check;
    }
    el("button",t.save,details).onclick = () => save(k => inputs[k].checked);
    const actions = el("div","",box);
    const reject = el("button",t.reject,actions);
    reject.onclick = () => save(() => false);
    el("button",t.accept,actions).onclick = () => save(() => true);
    const reopen = el("button",t.settings);
    reopen.className="reopen";
    reopen.onclick = () => { show(true); details.open=true; details.querySelector("summary").focus(); };
    function show(open){
      box.hidden = !open;
      reopen.hidden = open;
      for (const k of c.enabled) inputs[k].checked = !!choice?.[k];
    }
    function activate(){
      if (preview || !choice) return;
      document.querySelectorAll('script[type="text/plain"][data-consent]').forEach(source => {
        const category = source.dataset.consent;
        if (!c.enabled.includes(category) || !choice[category]) return;
        const script = document.createElement("script");
        for (const a of source.attributes)
          if (!["type","data-consent"].includes(a.name)) script.setAttribute(a.name,a.value);
        script.async = source.hasAttribute("async");
        script.textContent = source.textContent;
        source.replaceWith(script);
      });
    }
    function save(allow){
      const next = Object.fromEntries(c.enabled.map(k => [k,allow(k)]));
      const withdrawn = c.enabled.some(k => choice?.[k] && !next[k]);
      choice = next;
      let stored = false;
      if (!preview) {
        try {
          localStorage.setItem(key, JSON.stringify({...choice, scope, until: Date.now()+duration}));
          stored = true;
        } catch { try { localStorage.removeItem(key); } catch {} }
        ${google ? 'consent("update", choice);' : ""}
        window.dispatchEvent(new CustomEvent("cookie-choice", {detail:{...choice}}));
      }
      show(false);
      reopen.focus({preventScroll:true});
      if (!preview && withdrawn && (stored || !read())) location.reload();
      else activate();
    }
    show(!choice);
    activate();
    if (!preview) window.addEventListener("storage", event => {
      if (event.key !== key && event.key !== null) return;
      const next = read();
      if (c.enabled.some(k => choice?.[k] && !next?.[k])) { location.reload(); return; }
      choice = next;
      ${google ? 'consent("update", choice || {});' : ""}
      show(!choice);
      activate();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})(${json});
</script>`;
}
