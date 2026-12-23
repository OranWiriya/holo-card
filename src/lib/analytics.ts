declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
  }
}

const GA_ID = import.meta.env.VITE_GA_ID as string | undefined;
const KEY = "ga-consent";
let scriptLoaded = false;

function setupGtag() {
  window.dataLayer = window.dataLayer || [];
  // gtag ต้องส่ง `arguments` (ไม่ใช่ array) เข้า dataLayer จึงต้องใช้ function ธรรมดา ห้ามใช้ arrow
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
}

function loadScript() {
  if (scriptLoaded || !GA_ID) return;
  scriptLoaded = true;
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
  window.gtag("js", new Date());
  window.gtag("config", GA_ID, {
    debug_mode:
      import.meta.env.DEV || new URLSearchParams(location.search).has("debug"),
  });
}

/** เรียกครั้งเดียวตอนเริ่มแอป: ตั้งค่าเริ่มต้นเป็น "ไม่ยินยอม" ก่อนเสมอ */
export function initAnalytics() {
  if (!GA_ID || !import.meta.env.PROD || location.hostname === "localhost")
    return;
  setupGtag();
  window.gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
  });
  if (getConsent() === "granted") enableAnalytics();
}

export function getConsent(): "granted" | "denied" | null {
  try {
    return localStorage.getItem(KEY) as "granted" | "denied" | null;
  } catch {
    return null;
  }
}

export function enableAnalytics() {
  try {
    localStorage.setItem(KEY, "granted");
  } catch {
    // ignore
  }
  if (!GA_ID) return;
  if (!window.gtag) setupGtag();

  window.gtag("consent", "update", {
    ad_storage: "granted",
    ad_user_data: "granted",
    ad_personalization: "granted",
    analytics_storage: "granted",
  });

  loadScript();
}

export function disableAnalytics() {
  try {
    localStorage.setItem(KEY, "denied");
  } catch {
    // ignore
  }
  window.gtag?.("consent", "update", { analytics_storage: "denied" });
}

type Params = Record<string, string | number | boolean>;
/** ส่งเหตุการณ์: ใส่เฉพาะค่าที่ไม่ใช่ข้อมูลส่วนบุคคล (ห้ามใส่ข้อมูลตั๋ว) */
export function track(name: string, params?: Params) {
  if (getConsent() !== "granted") return;
  try {
    window.gtag?.("event", name, params);
  } catch {
    // Analytics must not break the app.
  }
}
