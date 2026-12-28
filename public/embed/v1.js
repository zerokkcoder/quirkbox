(() => {
  "use strict";
  const script = document.currentScript;
  const key = script?.dataset.site;
  if (!key || !/^[a-f0-9-]{36}$/.test(key)) return;
  const endpoint = new URL("/api/embed/" + key + "?rules=1", script.src).href;
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  if (script.dataset.loveNote) host.dataset.loveNote = script.dataset.loveNote.slice(0, 16);
  if (script.dataset.scramble) host.dataset.scramble = script.dataset.scramble.slice(0, 16);
  if (script.dataset.bunting) host.dataset.bunting = script.dataset.bunting;
  host.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483000";
  let layer, current, timer, expiry, watch, loading = false, stopped = false;
  function matches(path) {
    if (!path) return true;
    try {
      const page = decodeURI(location.pathname);
      return page === path || page.startsWith(path + "/");
    } catch { return false; }
  }
  function clear() {
    layer?.destroy();
    layer = current = undefined;
    host.remove();
  }
  const options = { credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" };
  let consent = false, enabled = false, counted, pending;
  function report() {
    if (!consent || !enabled || !current || counted === current || stopped || !script.isConnected || document.hidden ||
      navigator.globalPrivacyControl || navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
    counted = current;
    const controller = pending = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    fetch(endpoint + "&revision=" + current + "&view=consented", {
      ...options, method: "POST", signal: controller.signal,
    }).catch(() => {}).finally(() => clearTimeout(timeout));
  }
  function setConsent(value) {
    consent = value === true;
    if (!consent) pending?.abort();
    else report();
  }
  async function refresh() {
    if (stopped) return;
    if (!script.isConnected) return stop();
    loading = true;
    const start = performance.now();
    let delay = 60000;
    try {
      const response = await fetch(endpoint, { ...options, signal: AbortSignal.timeout(6000) });
      if (!response.ok) throw Error();
      const { revision, ttl, confirm, path, analytics } = await response.json();
      if (stopped) return;
      if (!Number.isSafeInteger(revision) || revision < 1 || !(ttl > 0 && ttl <= 60000)) throw Error();
      clearInterval(watch);
      const active = matches(path);
      if (path) watch = setInterval(() => {
        if (matches(path) !== active) {
          if (active) clear();
          if (loading) return;
          clearInterval(watch);
          clearTimeout(timer);
          timer = setTimeout(refresh, 0);
        }
      }, 500);
      if (!active) return clear();
      const url = endpoint + "&revision=" + revision;
      if (current !== revision) {
        clear();
        const { default: mount } = await Promise.race([import(url), new Promise((_, reject) => setTimeout(reject, 8000))]);
        if (stopped || !matches(path) || !script.isConnected || performance.now() - start >= ttl) return;
        document.body.append(host);
        layer = mount(host);
        current = revision;
      }
      if (confirm && !stopped) {
        fetch(url, { ...options, method: "POST", signal: AbortSignal.timeout(6000) }).catch(() => {});
      }
      if (stopped) return;
      const remaining = ttl - (performance.now() - start);
      enabled = analytics === true;
      report();
      clearTimeout(expiry);
      expiry = setTimeout(clear, Math.max(0, remaining));
      if (remaining > 8000) delay = remaining - 5000;
    } catch {
      clear();
    } finally {
      loading = false;
      if (!stopped) timer = setTimeout(refresh, delay);
    }
  }
  function stop() {
    stopped = true;
    setConsent(false);
    document.removeEventListener("visibilitychange", report);
    clearInterval(watch);
    clearTimeout(timer);
    clearTimeout(expiry);
    clear();
  }
  script.starRudderEffect = { destroy: stop, setConsent };
  document.addEventListener("visibilitychange", report);
  refresh();
})();
