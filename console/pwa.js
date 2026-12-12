/* Discover Sharm — consoles (admin / owner) as an installable app.
 * Registers the service worker and exposes DS_PWA { canInstall(), install(), isIOS(), standalone() } for the "Install app" row in the sheet / picker. */
(function () {
  'use strict';
  let deferred = null;
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  const ping = () => { try { window.dispatchEvent(new Event('ds-pwa')); } catch (e) {} };
  window.DS_PWA = {
    standalone,
    isIOS: () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    canInstall: () => !!deferred && !standalone(),
    async install() {
      if (!deferred) return false;
      deferred.prompt();
      let res = null; try { res = await deferred.userChoice; } catch (e) {}
      deferred = null; ping();
      return !!(res && res.outcome === 'accepted');
    },
  };

  // Launch screen (installed app only, once per start): flat colour from edge to edge, following light / dark, with the logo; fades out when the page is ready.
  try {
    if (standalone() && !sessionStorage.getItem('ds_splash')) {
      sessionStorage.setItem('ds_splash', '1');
      const st = document.createElement('style');
      st.textContent = '#dss{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:#f6f5f3;transition:opacity .35s}#dss img{width:min(58vw,260px);height:auto}#dss.o{opacity:0;pointer-events:none}@media(prefers-color-scheme:dark){#dss{background:#0d0d0f}}';
      const d = document.createElement('div'); d.id = 'dss'; d.innerHTML = '<img src="/icons/logo-wide.a2af1a24.webp" alt="Discover Sharm">';
      document.documentElement.appendChild(st); document.documentElement.appendChild(d);
      const t0 = Date.now(), done = () => { setTimeout(() => { d.classList.add('o'); setTimeout(() => d.remove(), 400); }, Math.max(0, 700 - (Date.now() - t0))); };
      if (document.readyState === 'complete') done(); else window.addEventListener('load', done);
      setTimeout(() => d.remove(), 6000);
    }
  } catch (e) {}
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; ping(); });
  window.addEventListener('appinstalled', () => { deferred = null; ping(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') {
    window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {}); });
  }
})();
