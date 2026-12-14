/* GoatCounter 按路由统计访问，GA4 提供按日和实时用户报告。 */
(function () {
  const id = (window.SITE_CONFIG || {}).ga4MeasurementId;
  if (!/^G-[A-Z0-9]+$/.test(id || "")) return;
  if (["", "localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return;

  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  gtag("js", new Date());
  gtag("config", id, { allow_google_signals: false, allow_ad_personalization_signals: false });

  const tag = document.createElement("script");
  tag.async = true;
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.appendChild(tag);
})();

(function () {
  const code = (window.SITE_CONFIG || {}).goatcounter;
  if (!/^[a-z0-9-]+$/.test(code || "") || !location.hostname.includes(".")) return;
  if (/^(127\.|192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)|\.localhost$/.test(location.hostname)) return;
  if (navigator.webdriver || navigator.doNotTrack === "1") return;
  let lastPath;
  function hit() {
    const path = "/" + (location.hash.replace(/^#\/?/, "").split("?")[0] || "home");
    if (path === lastPath) return;
    lastPath = path;
    const params = new URLSearchParams({ p: path, rnd: String(Date.now()) });
    new Image().src = `https://${code}.goatcounter.com/count?${params}`;
  }
  hit();
  window.addEventListener("hashchange", hit);
})();
