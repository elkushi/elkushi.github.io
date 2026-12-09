// Google Analytics 4 and Яндекс Метрика (tag 114272486, Вебвизор on): visit counts, nothing for ads.
// Метрика was added 2026-11-16: most clinic owners who open /ru/clinics/ are in Russia, and
// Вебвизор shows where they stop reading.
//
// The tag Google hands out is an inline script, which the CSP refuses, so the
// same few lines live here. gtag.js itself loads after the page, so it never
// competes with the first paint (it is slow from Moscow).
//
// Consent: visitors are counted normally, except in the EEA, the UK and
// Switzerland, where Google starts with analytics cookies off (it places the
// visitor by IP). Visitors whose clock says Europe get a small banner to turn
// them on or keep them off; the answer is remembered.
const GA_ID = "G-12P8KBRHXK";
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }

const EEA = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV",
  "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH"];
const NO_ADS = { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
gtag("consent", "default", { ...NO_ADS, analytics_storage: "granted" });
gtag("consent", "default", { ...NO_ADS, analytics_storage: "denied", region: EEA });

let choice = null;
try { choice = localStorage.getItem("analytics-consent"); } catch (e) { /* private mode */ }
if (choice === "granted" || choice === "denied") gtag("consent", "update", { analytics_storage: choice });

gtag("js", new Date());
gtag("config", GA_ID, { allow_google_signals: false });

addEventListener("load", () => {
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
  document.head.appendChild(s);
}, { once: true });

// Яндекс Метрика. Same lines as Yandex's own snippet, kept in this file because the CSP refuses
// inline scripts. It has no consent mode of its own, so European visitors get it only after they
// press «Accept»; everyone else gets it after the page has loaded.
const YM_ID = 114272486;
let ymStarted = false;
function startMetrika() {
  if (ymStarted) return;
  ymStarted = true;
  window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
  window.ym.l = 1 * new Date();
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://mc.yandex.ru/metrika/tag.js?id=" + YM_ID;
  document.head.appendChild(s);
  // Options as in the snippet Метрика generated for this tag, minus ecommerce: "dataLayer" (that array is
  // Google's here, and this site sells nothing).
  window.ym(YM_ID, "init", { ssr: true, webvisor: true, clickmap: true, referrer: document.referrer,
    url: location.href, accurateTrackBounce: true, trackLinks: true });
}

// The banner, for visitors in a European time zone outside Russia, Belarus,
// Ukraine, Moldova, Turkey and the non-EU Balkans.
const NOT_EEA = /^Europe\/(Moscow|Minsk|Kaliningrad|Volgograd|Samara|Saratov|Ulyanovsk|Kirov|Astrakhan|Simferopol|Istanbul|Kiev|Kyiv|Chisinau|Belgrade|Sarajevo|Skopje|Podgorica|Tirane)$/;
let tz = "";
try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { /* old browser */ }
const european = (/^Europe\//.test(tz) && !NOT_EEA.test(tz)) || /^Atlantic\/(Canary|Madeira|Azores|Reykjavik)$/.test(tz);

if (choice === "granted" || (!european && choice !== "denied")) {
  if (document.readyState === "complete") startMetrika();
  else addEventListener("load", startMetrika, { once: true });
}

if (!choice && european) {
  const TEXT = {
    en: ["This site counts visits with Google Analytics and Yandex Metrica, which use cookies.", "Accept", "Decline"],
    ar: ["يحسب هذا الموقع الزيارات باستخدام Google Analytics و«ياندكس ميتريكا»، وهما يستخدمان ملفات تعريف الارتباط.", "موافق", "رفض"],
    ru: ["Сайт считает посещения с помощью Google Analytics и Яндекс Метрики, которые используют cookie.", "Принять", "Отклонить"],
  };
  const [msg, yes, no] = TEXT[document.documentElement.lang] || TEXT.en;
  const bar = document.createElement("div");
  bar.className = "consent";
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Cookies");
  bar.innerHTML = `<p></p><div><button class="btn btn-primary btn-sm" type="button" data-v="granted"></button>`
    + `<button class="btn btn-secondary btn-sm" type="button" data-v="denied"></button></div>`;
  bar.querySelector("p").textContent = msg;
  bar.querySelector('[data-v="granted"]').textContent = yes;
  bar.querySelector('[data-v="denied"]').textContent = no;
  bar.addEventListener("click", (e) => {
    const v = e.target.closest("button")?.dataset.v;
    if (!v) return;
    gtag("consent", "update", { analytics_storage: v });
    if (v === "granted") startMetrika();
    try { localStorage.setItem("analytics-consent", v); } catch (err) { /* private mode */ }
    bar.remove();
  });
  document.body.appendChild(bar);
}
