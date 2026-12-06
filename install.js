// Youooo Games: "Install app" button (Android / desktop) and Add-to-Home-Screen tip (iPhone/iPad).
(function () {
  "use strict";
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(function () {});

  var portal = !!document.querySelector('script[src*="platform.js"]');
  var standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (standalone) { document.documentElement.classList.add("is-app"); return; }
  if (!portal) return;

  var arabic = function () {
    var b = document.body;
    return (b && b.getAttribute("data-ui-language") === "arabic") || document.documentElement.lang === "ar";
  };
  var T = {
    install: ["Install app", "ثبّت التطبيق"],
    iosTitle: ["Add Youooo Games to your Home Screen", "أضف Youooo Games إلى الشاشة الرئيسية"],
    iosSteps: ["Play full screen, even offline. Tap the Share button {share}, then choose “Add to Home Screen”.", "اضغط زر المشاركة {share} ثم اختر “إضافة إلى الشاشة الرئيسية”."],
    later: ["Not now", "ليس الآن"],
    done: ["Installed. Open it from your home screen.", "تم التثبيت. افتحه من الشاشة الرئيسية."]
  };
  var t = function (k) { return T[k][arabic() ? 1 : 0]; };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage off */ } }
  };

  var css = document.createElement("style");
  css.textContent =
    ".qy-install{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:999px;padding:.45rem .9rem;background:linear-gradient(180deg,#ffb547,#ff8a1f);color:#1b1206;font:600 .88rem/1 Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.18)}" +
    ".qy-install:hover{filter:brightness(1.06)}.qy-install img{width:18px;height:18px;border-radius:4px}" +
    ".qy-install.float{position:fixed;right:16px;bottom:16px;z-index:60}" +
    ".qy-tip{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:70;display:flex;gap:12px;align-items:flex-start;max-width:520px;margin:0 auto;padding:14px 16px;border-radius:16px;background:#191c33;color:#f3f3fa;border:1px solid rgba(255,255,255,.12);box-shadow:0 12px 32px rgba(0,0,0,.25);font:500 .92rem/1.45 Inter,system-ui,sans-serif}" +
    ".qy-tip img{width:44px;height:44px;border-radius:10px;flex:none}.qy-tip b{display:block;margin-bottom:2px}" +
    ".qy-tip button{margin-top:8px;border:0;background:none;color:#ffb547;font-weight:700;padding:0;cursor:pointer}" +
    ".qy-share{display:inline-block;width:16px;height:18px;vertical-align:-3px}" +
    "@media (max-width:640px){.qy-install span{display:none}.qy-install{padding:.45rem}.qy-install img{width:22px;height:22px}}" +
    "";
  document.head.appendChild(css);

  var ICON = "/icon-192.png";
  var deferred = null, btn = null;

  function placeButton() {
    if (btn) return;
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "qy-install";
    btn.innerHTML = '<img src="' + ICON + '" alt=""><span></span>';
    btn.querySelector("span").textContent = t("install");
    var bar = document.querySelector(".topbar");
    var menu = bar && bar.querySelector(".menu-button");
    if (bar && menu) bar.insertBefore(btn, menu); else if (bar) bar.appendChild(btn); else { btn.classList.add("float"); document.body.appendChild(btn); }
    btn.addEventListener("click", function () {
      if (!deferred) return;
      deferred.prompt();
      deferred.userChoice.finally(function () { deferred = null; if (btn) btn.remove(); btn = null; });
    });
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(placeButton, 0); });
    else placeButton();
  });
  window.addEventListener("appinstalled", function () {
    if (btn) btn.remove();
    btn = null;
  });

  // iPhone / iPad Safari has no install prompt: show a one-time tip.
  var ua = navigator.userAgent;
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);
  var last = Number(store.get("qy_ios_tip") || 0);
  if (isIOS && isSafari && Date.now() - last > 14 * 864e5) {
    setTimeout(function () {
      var tip = document.createElement("div");
      tip.className = "qy-tip";
      tip.setAttribute("role", "dialog");
      tip.setAttribute("aria-label", t("iosTitle"));
      if (arabic()) tip.dir = "rtl";
      var share = '<svg class="qy-share" viewBox="0 0 16 20" aria-label="Share"><path d="M8 1v12M4 5l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 8H2v11h12V8h-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
      tip.innerHTML = '<img src="' + ICON + '" alt=""><div><b></b><span class="qy-steps"></span><br><button type="button"></button></div>';
      tip.querySelector("b").textContent = t("iosTitle");
      tip.querySelector(".qy-steps").innerHTML = t("iosSteps").replace("{share}", share);
      var close = tip.querySelector("button");
      close.textContent = t("later");
      close.addEventListener("click", function () { tip.remove(); });
      store.set("qy_ios_tip", String(Date.now()));
      document.body.appendChild(tip);
    }, 6000);
  }
})();
