type NavigatorExtras = {
  userAgentData?: {
    platform: string;
    mobile: boolean;
    getHighEntropyValues: (keys: string[]) => Promise<{
      architecture?: string; bitness?: string; model?: string; platformVersion?: string;
      fullVersionList?: { brand: string; version: string }[];
    }>;
  };
  gpu?: { requestAdapter(): Promise<{ info?: { vendor: string; architecture: string; description: string } } | null> };
  deviceMemory?: number;
  connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean };
  getBattery?: () => Promise<{ level: number; charging: boolean; chargingTime: number; dischargingTime: number }>;
  doNotTrack?: string | null;
};

export type DisplayWindow = Window & {
  getScreenDetails?: () => Promise<{ screens: Screen[] }>;
};

function safely<T>(read: () => T) {
  try { return read(); } catch { return undefined; }
}

async function optional<T>(read: () => Promise<T> | undefined) {
  let timeout: number | undefined;
  try {
    return await Promise.race([read(), new Promise<undefined>(resolve => {
      timeout = window.setTimeout(resolve, 2400);
    })]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timeout);
  }
}

export function dimensions(width: number, height: number) {
  return width && height ? Math.round(width) + " × " + Math.round(height) : undefined;
}

function size(bytes?: number) {
  if (bytes === undefined) return;
  const index = Math.max(0, Math.min(4, Math.floor(Math.log2(bytes) / 10)));
  return Number((bytes / 1024 ** index).toFixed(2)) + " " + ["B", "KiB", "MiB", "GiB", "TiB"][index];
}

function graphics() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
  if (!gl) return;
  try {
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer: string = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
    return {
      renderer,
      vendor: gl.getParameter(debug?.UNMASKED_VENDOR_WEBGL ?? gl.VENDOR) as string,
      backend: renderer.match(/Direct3D\d*|Metal|Vulkan|OpenGL(?: ES)?/i)?.[0],
      WebGL: gl.getParameter(gl.VERSION) as string,
      GLSL: gl.getParameter(gl.SHADING_LANGUAGE_VERSION) as string,
      texture: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
      cube: gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE) as number,
      buffer: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number,
      extensions: gl.getSupportedExtensions()?.length,
    };
  } finally {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

function frameRate() {
  return new Promise<number | undefined>(resolve => {
    let start = 0, frames = 0;
    function sample(time: number) {
      if (document.hidden) return resolve(undefined);
      if (!start) start = time;
      else frames++;
      if (time - start >= 500) return resolve(Math.round(frames * 1000 / (time - start)));
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
}

function seconds(time?: number) {
  return time !== undefined && Number.isFinite(time) ? Math.ceil(time / 60) + " min" : undefined;
}

export async function detect() {
  const nav = navigator as Navigator & NavigatorExtras;
  const ua = nav.userAgent;
  const hints = nav.userAgentData;
  const [info, adapter, storage, battery, media, fps] = await Promise.all([
    optional(() => hints?.getHighEntropyValues(["architecture", "bitness", "model", "platformVersion", "fullVersionList"])),
    optional(() => nav.gpu?.requestAdapter()),
    optional(() => nav.storage?.estimate()),
    optional(() => nav.getBattery?.()),
    optional(() => nav.mediaDevices?.enumerateDevices()),
    optional(frameRate),
  ]);
  const gl = safely(graphics);
  const gpu = adapter?.info;
  const platform = hints?.platform || (/Android/.test(ua) ? "Android" :
    /iPhone|iPad|iPod/.test(ua) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1) ? "iOS / iPadOS" :
    /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "ChromeOS" :
    /Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : nav.platform);
  const version = parseInt(info?.platformVersion ?? "", 10);
  const os = platform === "Windows" && version >= 13 ? "Windows 11+" :
    platform === "Windows" && version >= 1 ? "Windows 10" : platform;
  const brand = info?.fullVersionList?.find(b => !/not|chromium/i.test(b.brand));
  const browser = ua.match(/(?:EdgA?|EdgiOS|OPR|Firefox|FxiOS|CriOS|SamsungBrowser)\/[\d.]+/) ??
    ua.match(/Chrome\/[\d.]+/) ?? ua.match(/Version\/[\d.]+(?=.*Safari)/);
  const heap = (performance as Performance & { memory?: { jsHeapSizeLimit: number; usedJSHeapSize: number } }).memory;
  const net = nav.connection;
  const match = (query: string) => matchMedia("(" + query + ")").matches;
  const ratio = devicePixelRatio;
  return {
    stamp: new Date().toISOString(),
    sections: {
      system: { os, platform: info?.platformVersion, model: info?.model, mobile: hints?.mobile ?? /Mobile|Android/.test(ua),
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      cpu: { threads: nav.hardwareConcurrency, arch: info?.architecture, bits: info?.bitness },
      gpu: {
        renderer: gl?.renderer, vendor: gl?.vendor, backend: gl?.backend, WebGL: gl?.WebGL, GLSL: gl?.GLSL,
        WebGPU: !!nav.gpu, adapter: gpu && [gpu.vendor, gpu.architecture, gpu.description].filter(Boolean).join(" · "),
        texture: gl?.texture, cube: gl?.cube, buffer: gl?.buffer, extensions: gl?.extensions,
      },
      memory: { ram: nav.deviceMemory && "≈ " + nav.deviceMemory + " GiB", heap: size(heap?.jsHeapSizeLimit),
        usedHeap: size(heap?.usedJSHeapSize), quota: size(storage?.quota), usage: size(storage?.usage) },
      display: {
        screen: dimensions(screen.width, screen.height), physical: dimensions(screen.width * ratio, screen.height * ratio),
        available: dimensions(screen.availWidth, screen.availHeight), viewport: dimensions(innerWidth, innerHeight),
        window: dimensions(outerWidth, outerHeight), ratio, depth: screen.colorDepth + " bit",
        orientation: screen.orientation?.type, gamut: ["rec2020", "p3", "srgb"].find(g => match("color-gamut: " + g)),
        HDR: match("dynamic-range: high") || (match("dynamic-range: standard") ? false : undefined),
        fps: fps ? "≈ " + fps + " fps" : undefined, screens: (screen as Screen & { isExtended?: boolean }).isExtended as boolean | string | undefined,
      },
      browser: {
        name: brand ? brand.brand + " " + brand.version : browser?.[0].replace("Version/", "Safari/").replace("/", " "),
        "User-Agent": ua, languages: nav.languages.join(", "), cookies: nav.cookieEnabled,
        LocalStorage: safely(() => !!localStorage), SessionStorage: safely(() => !!sessionStorage),
        IndexedDB: safely(() => !!indexedDB), "Service Worker": "serviceWorker" in nav, WebAssembly: "WebAssembly" in window,
        WebRTC: "RTCPeerConnection" in window, WebSocket: "WebSocket" in window, secure: isSecureContext,
        scheme: match("prefers-color-scheme: dark"), motion: match("prefers-reduced-motion: reduce"), "Do Not Track": nav.doNotTrack,
      },
      network: { online: nav.onLine, effective: net?.effectiveType,
        speed: net?.downlink !== undefined ? net.downlink + " Mbps" : undefined,
        rtt: net?.rtt !== undefined ? net.rtt + " ms" : undefined, saving: net?.saveData },
      devices: {
        level: battery && Math.round(battery.level * 100) + "%", charging: battery?.charging,
        chargeTime: battery?.charging ? seconds(battery.chargingTime) : undefined,
        dischargeTime: !battery?.charging ? seconds(battery?.dischargingTime) : undefined,
        touch: nav.maxTouchPoints, media: media && ["videoinput", "audioinput", "audiooutput"]
          .map(kind => media.filter(d => d.kind === kind).length).join(" / "),
        gamepad: safely(() => nav.getGamepads().filter(Boolean).length),
        "Bluetooth API": "bluetooth" in nav, "USB API": "usb" in nav,
      },
    },
  };
}

export type Snapshot = Awaited<ReturnType<typeof detect>>;
