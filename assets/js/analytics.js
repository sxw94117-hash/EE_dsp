/* 访问统计（GoatCounter，无 Cookie，不收集个人信息）。哈希路由需手动上报页面。 */
(function () {
  const code = (window.SITE_CONFIG || {}).goatcounter;
  if (!code) return;
  window.goatcounter = { no_onload: true, allow_local: false };
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.dataset.goatcounter = `https://${code}.goatcounter.com/count`;
  s.onload = () => hit();
  document.head.appendChild(s);
  function hit() {
    if (!window.goatcounter || !window.goatcounter.count) return;
    window.goatcounter.count({ path: "/" + (location.hash.replace(/^#\/?/, "").split("?")[0] || "home") });
  }
  window.addEventListener("hashchange", hit);
})();
