// Shows a "Play in VR" button only on devices with a VR headset (Meta Quest browser). Does nothing anywhere else.
(function () {
  'use strict';
  if (!navigator.xr || !navigator.xr.isSessionSupported) return;
  var me = document.currentScript, list = (me && me.dataset.vr || '').split(',').map(function (x) { return x.split('|'); });
  navigator.xr.isSessionSupported('immersive-vr').then(function (ok) {
    if (!ok) return;
    var add = function () {
      var box = document.createElement('div'); box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:60;display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;max-width:calc(100vw - 32px)';
      list.forEach(function (g) { var a = document.createElement('a'); a.href = g[0]; a.textContent = g[1]; a.style.cssText = 'padding:15px 22px;border-radius:99px;background:linear-gradient(#ffb547,#ff8a1f);color:#1b1206;font:900 17px system-ui,sans-serif;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.45)'; box.appendChild(a); });
      document.body.appendChild(box);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else setTimeout(add, 0);
  }).catch(function () {});
})();
