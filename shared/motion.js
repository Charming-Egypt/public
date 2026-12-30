/* Discover Sharm motion + navigation engine.
 * One module for everything that moves between screens:
 *   1. directional page transitions (push / pop / tab) and the card-to-detail hero morph
 *   2. scroll position restore when coming back
 *   3. the system back button / back swipe closes sheets and dialogs before leaving the page
 *   4. edge swipe to go back
 *   5. drag-down to dismiss bottom sheets
 *   6. sliding indicator for tab bars
 *   7. link warm-up on touch
 * Everything is optional: a browser without a given API simply keeps the plain behaviour.
 * Loaded in <head> because "pagereveal" can fire before the end of <body>. */
(function () {
  'use strict';
  if (window.DSMotion) return;

  var doc = document, root = doc.documentElement;
  var calm = function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; };
  var rtl = function () { return root.dir === 'rtl' || doc.dir === 'rtl'; };
  var safe = function (fn) { try { return fn(); } catch (e) { return undefined; } };
  var store = {
    get: function (k) { return safe(function () { return sessionStorage.getItem(k); }); },
    set: function (k, v) { safe(function () { sessionStorage.setItem(k, v); }); },
    del: function (k) { safe(function () { sessionStorage.removeItem(k); }); }
  };

  /* ---------- 1. page transitions ---------------------------------------------------------------------------------- */
  function isDetail(u) { return /\/view\/?$/.test(u.pathname); }
  function classify(from, to, navType, back) {
    if (navType === 'reload') return '';
    var fd = isDetail(from), td = isDetail(to);
    if (back) return 'pop';
    if (!fd && td) return 'push';
    if (fd && !td) return 'pop';
    if (fd && td) return 'push';
    return 'tab';
  }
  function direction(a) {
    if (a.navigationType !== 'traverse') return false;
    var fi = a.from && a.from.index, ti = a.entry && a.entry.index;
    return typeof fi === 'number' && typeof ti === 'number' && ti < fi;
  }
  function addType(vt, type) { if (type && vt && vt.types && vt.types.add) safe(function () { vt.types.add(type); }); }

  var HERO = 'ds-hero';
  function nameHeroSource(to) {
    var id = to.searchParams.get('id');
    if (!id || !/^[\w-]{1,80}$/.test(id)) return;
    var card = doc.querySelector('[onclick*="\'' + id + '\'"]');
    var img = card && (card.tagName === 'IMG' ? card : card.querySelector('img'));
    if (!img || !img.currentSrc) return;
    img.style.viewTransitionName = HERO;
    store.set('ds_hero_src', img.currentSrc);
  }
  function nameHeroTarget() {
    var src = store.get('ds_hero_src'); store.del('ds_hero_src');
    var sk = doc.querySelector('.sk-detail-hero');
    if (!src || !sk) return;
    sk.style.backgroundImage = 'url("' + src.replace(/"/g, '%22') + '")';
    sk.style.backgroundSize = 'cover';
    sk.style.backgroundPosition = 'center';
    sk.style.viewTransitionName = HERO;
  }

  window.addEventListener('pageswap', function (e) {
    var vt = e.viewTransition, a = e.activation;
    if (!vt || !a || !a.from || !a.entry) return;
    safe(function () {
      var to = new URL(a.entry.url), from = new URL(a.from.url);
      var type = classify(from, to, a.navigationType, direction(a));
      addType(vt, type);
      if (type === 'push') nameHeroSource(to);
    });
  });
  window.addEventListener('pagereveal', function (e) {
    var vt = e.viewTransition; if (!vt) return;
    safe(function () {
      var a = window.navigation && navigation.activation;
      if (!a || !a.from || calm()) { vt.skipTransition(); return; }
      var to = new URL(a.entry.url), from = new URL(a.from.url);
      if (to.origin !== from.origin) { vt.skipTransition(); return; }
      var type = classify(from, to, a.navigationType, direction(a));
      if (!type) { vt.skipTransition(); return; }
      addType(vt, type);
      if (type === 'push') nameHeroTarget();
    });
  });
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    doc.querySelectorAll('[style*="view-transition-name"]').forEach(function (n) { n.style.viewTransitionName = ''; });
  });

  /* ---------- 2. scroll restore ------------------------------------------------------------------------------------ */
  var SCROLL_KEY = 'ds_scroll_v2';
  var scrollMap = safe(function () { return JSON.parse(store.get(SCROLL_KEY) || '{}'); }) || {};
  function keyOf() { return location.pathname + location.search; }
  function saveScroll() {
    scrollMap[keyOf()] = Math.round(window.pageYOffset);
    var keys = Object.keys(scrollMap);
    if (keys.length > 40) delete scrollMap[keys[0]];
    store.set(SCROLL_KEY, JSON.stringify(scrollMap));
  }
  var scrollTick = 0;
  window.addEventListener('scroll', function () {
    if (scrollTick) return;
    scrollTick = requestAnimationFrame(function () { scrollTick = 0; scrollMap[keyOf()] = Math.round(window.pageYOffset); });
  }, { passive: true });
  window.addEventListener('pagehide', saveScroll);
  doc.addEventListener('visibilitychange', function () { if (doc.visibilityState === 'hidden') saveScroll(); });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  function restoreScroll() {
    var nav = safe(function () { return performance.getEntriesByType('navigation')[0]; });
    var back = (nav && nav.type === 'back_forward') || (window.navigation && navigation.activation && navigation.activation.navigationType === 'traverse');
    if (!back) return;
    var y = scrollMap[keyOf()];
    if (!y) return;
    var done = false, t0 = Date.now(), until = t0 + 3000;
    var stop = function () { done = true; };
    ['wheel', 'touchstart', 'keydown'].forEach(function (ev) { window.addEventListener(ev, stop, { once: true, passive: true }); });
    (function step() {
      if (done) return;
      window.scrollTo(0, y);
      var reached = Math.abs(window.pageYOffset - y) < 3;
      if (Date.now() > until || (reached && Date.now() - t0 > 900)) return;   // keep holding briefly: the page's own init scrolls to 0 once more
      requestAnimationFrame(step);
    })();
  }

  /* ---------- 3. overlays and the back button --------------------------------------------------------------------- */
  var OVERLAYS = [
    { sel: '.modal-overlay', open: function (el) { return !el.classList.contains('hidden'); }, close: function (el) { el.classList.add('hidden'); } },
    { sel: '#photoLightbox', open: function (el) { return !el.classList.contains('hidden'); }, close: function (el) { if (typeof window.closeLightbox === 'function') window.closeLightbox(); else el.classList.add('hidden'); } },
    { sel: '#authPage', open: function (el) { return !el.classList.contains('hidden'); }, close: function (el) { el.classList.add('hidden'); doc.body.style.overflow = ''; } },
    { sel: '#sideDrawer', open: function (el) { return el.classList.contains('open'); }, close: function () { if (typeof sidebar !== 'undefined') sidebar.close(); } },
    { sel: '.ds-sheet', open: function (el) { return el.style.display === 'flex'; }, close: closeSheet }
  ];
  function closeSheet(el) {
    var s = (typeof search !== 'undefined') ? search : null;
    if (el.id === 'searchCategoryDropdown' && s && s.closeCategoryDropdown) return s.closeCategoryDropdown();
    if (el.id === 'searchGuestDropdown' && s && s.closeGuestDropdown) return s.closeGuestDropdown();
    el.style.display = 'none'; doc.body.classList.remove('ds-sheet-open');
  }
  function defFor(el) { for (var i = 0; i < OVERLAYS.length; i++) if (el.matches(OVERLAYS[i].sel)) return OVERLAYS[i]; return null; }

  var stack = [];            // open overlays, oldest first: { el, seq }
  var seq = 0, selfBack = 0, unwinding = false, pendingUrl = null, scanQueued = false;
  var canHistory = !!(window.navigation && window.history && history.pushState);

  function scan() {
    scanQueued = false;
    var open = [];
    OVERLAYS.forEach(function (d) { doc.querySelectorAll(d.sel).forEach(function (el) { if (d.open(el)) open.push(el); }); });
    // closed by the page itself
    for (var i = stack.length - 1; i >= 0; i--) {
      if (open.indexOf(stack[i].el) === -1) {
        var entry = stack.splice(i, 1)[0];
        if (!entry.byBack && !unwinding && i === stack.length && history.state && history.state.dsOv === entry.seq) { selfBack++; history.back(); }
      }
    }
    // opened
    open.forEach(function (el) {
      if (stack.some(function (s) { return s.el === el; })) return;
      var n = ++seq; stack.push({ el: el, seq: n });
      history.pushState({ dsOv: n }, '');
    });
  }
  function queueScan() { if (!scanQueued) { scanQueued = true; requestAnimationFrame(scan); } }

  function initOverlays() {
    if (!canHistory) return;
    if (history.state && history.state.dsOv) history.replaceState(null, '');
    new MutationObserver(queueScan).observe(doc.body, { subtree: true, attributes: true, attributeFilter: ['class', 'style'] });

    window.addEventListener('popstate', function () {
      if (selfBack > 0) { selfBack--; if (pendingUrl && !selfBack && !stack.length) go(); return; }
      if (unwinding) { unwinding = false; stack.length = 0; go(); return; }
      var top = stack[stack.length - 1];
      if (!top) return;
      top.byBack = true;
      var d = defFor(top.el); if (d) d.close(top.el);
      queueScan();
    });
    function go() { var u = pendingUrl; pendingUrl = null; if (u) location.assign(u); }

    // leaving the page while overlays still own history entries: unwind them first, then navigate
    navigation.addEventListener('navigate', function (e) {
      var depth = stack.length + selfBack;
      if (!depth || e.destination.sameDocument || e.navigationType !== 'push' || !e.cancelable || e.hashChange || e.downloadRequest || unwinding) return;
      e.preventDefault();
      pendingUrl = e.destination.url; unwinding = true; stack.length = 0; selfBack = 0;
      history.go(-depth);
      setTimeout(function () { if (unwinding) { unwinding = false; go(); } }, 500);
    });
  }

  /* ---------- 4. edge swipe back ----------------------------------------------------------------------------------- */
  function canGoBack() {
    if (stack.length) return true;
    var route = doc.body && doc.body.dataset.route;
    if (!route || (route === 'home' && !doc.body.dataset.detail)) return false;
    var internal = false;
    try { internal = !!doc.referrer && new URL(doc.referrer).origin === location.origin; } catch (e) { }
    return internal && history.length > 1;
  }
  function initSwipeBack() {
    var sw = null, ind = null;
    function mk() {
      ind = doc.createElement('div'); ind.className = 'ds-swipe-ind'; ind.setAttribute('aria-hidden', 'true');
      ind.innerHTML = '<i class="fa-solid fa-chevron-left"></i>';
      doc.body.appendChild(ind);
    }
    function drop() { if (ind) { var n = ind; ind = null; n.classList.remove('on'); setTimeout(function () { n.remove(); }, 260); } }
    doc.addEventListener('touchstart', function (e) {
      sw = null;
      if (e.touches.length !== 1 || !canGoBack()) return;
      var t = e.touches[0], edge = rtl() ? innerWidth - t.clientX : t.clientX;
      if (edge > 22) return;
      if (e.target.closest && e.target.closest('input,textarea,select,[data-no-swipe],.lightbox-overlay')) return;
      sw = { x: t.clientX, y: t.clientY, t0: Date.now(), dx: 0, locked: false };
    }, { passive: true });
    doc.addEventListener('touchmove', function (e) {
      if (!sw) return;
      var t = e.touches[0], dx = (rtl() ? -1 : 1) * (t.clientX - sw.x), dy = t.clientY - sw.y;
      if (!sw.locked) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
        if (dx > 10) { sw.locked = true; mk(); } else return;
      }
      sw.dx = dx;
      if (e.cancelable) e.preventDefault();
      var pull = Math.min(dx * 0.55, 96);
      ind.style.setProperty('--pull', pull + 'px');
      ind.style.setProperty('--ready', dx > 78 ? 1 : 0);
      ind.classList.add('on');
      ind.classList.toggle('ready', dx > 78);
    }, { passive: false });
    function end() {
      if (!sw) return;
      var fast = sw.dx / Math.max(1, Date.now() - sw.t0) > 0.45;
      var commit = sw.locked && (sw.dx > 78 || (fast && sw.dx > 36));
      sw = null;
      if (commit) { if (ind) ind.classList.add('go'); history.back(); setTimeout(drop, 120); } else drop();
    }
    doc.addEventListener('touchend', end, { passive: true });
    doc.addEventListener('touchcancel', function () { sw = null; drop(); }, { passive: true });
  }

  /* ---------- 5. drag down to dismiss sheets ----------------------------------------------------------------------- */
  function initSheetDrag() {
    var drag = null;
    doc.addEventListener('pointerdown', function (e) {
      var panel = e.target.closest && e.target.closest('.ds-sheet-panel');
      if (!panel || e.button > 0) return;
      var r = panel.getBoundingClientRect();
      if (e.clientY - r.top > 72) return;
      if (e.target.closest('input,textarea,select')) return;
      drag = { panel: panel, y: e.clientY, t0: Date.now(), dy: 0, id: e.pointerId };
      panel.style.transition = 'none';
      try { panel.setPointerCapture(e.pointerId); } catch (err) { }
    });
    doc.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag.dy = Math.max(0, e.clientY - drag.y);
      drag.panel.style.transform = 'translateY(' + drag.dy + 'px)';
      var sheet = drag.panel.parentElement; if (sheet) sheet.style.setProperty('--sheet-fade', String(1 - Math.min(1, drag.dy / 360)));
    });
    function finish() {
      if (!drag) return;
      var d = drag; drag = null;
      var fast = d.dy / Math.max(1, Date.now() - d.t0) > 0.6;
      var sheet = d.panel.parentElement;
      d.panel.style.transition = 'transform .28s cubic-bezier(.16,1,.3,1)';
      if (d.dy > 110 || (fast && d.dy > 40)) {
        d.panel.style.transform = 'translateY(105%)';
        setTimeout(function () {
          var def = defFor(sheet); if (def) def.close(sheet);
          d.panel.style.transition = ''; d.panel.style.transform = ''; if (sheet) sheet.style.removeProperty('--sheet-fade');
        }, 240);
      } else {
        d.panel.style.transform = '';
        if (sheet) sheet.style.removeProperty('--sheet-fade');
        setTimeout(function () { d.panel.style.transition = ''; }, 300);
      }
    }
    doc.addEventListener('pointerup', finish);
    doc.addEventListener('pointercancel', finish);
  }

  /* ---------- 6. sliding tab indicator ----------------------------------------------------------------------------- */
  function initTabs() {
    var ro = window.ResizeObserver ? new ResizeObserver(function (list) { list.forEach(function (r) { place(r.target); }); }) : null;
    function activeOf(bar) { return bar.querySelector('[role="tab"].active, [role="tab"][aria-selected="true"]'); }
    function place(bar) {
      var ind = bar._dsInd, a = activeOf(bar);
      if (!ind || !a || !a.offsetWidth) { if (ind) ind.style.opacity = '0'; return; }
      ind.style.opacity = '1';
      ind.style.width = a.offsetWidth + 'px'; ind.style.height = a.offsetHeight + 'px';
      ind.style.transform = 'translate(' + a.offsetLeft + 'px,' + a.offsetTop + 'px)';
    }
    function attach(bar) {
      if (bar._dsInd || bar.dataset.noIndicator != null) return;
      var a = activeOf(bar); if (!a) return;
      var cs = getComputedStyle(a);
      var bg = cs.backgroundImage !== 'none' ? cs.backgroundImage : cs.backgroundColor;
      var ind = doc.createElement('span'); ind.className = 'ds-tab-ind'; ind.setAttribute('aria-hidden', 'true');
      ind.style.background = bg; ind.style.borderRadius = cs.borderRadius; ind.style.boxShadow = cs.boxShadow;
      if (getComputedStyle(bar).position === 'static') bar.style.position = 'relative';
      bar.insertBefore(ind, bar.firstChild); bar._dsInd = ind; bar.classList.add('has-ind');
      place(bar);
      requestAnimationFrame(function () { ind.classList.add('ready'); });
      new MutationObserver(function () { place(bar); }).observe(bar, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-selected', 'style'] });
      if (ro) ro.observe(bar);
    }
    doc.querySelectorAll('[role="tablist"]').forEach(attach);
  }

  /* ---------- 7. warm-up on touch ---------------------------------------------------------------------------------- */
  var warmed = {};
  function warm(url) {
    if (!url || warmed[url]) return; warmed[url] = 1;
    var l = doc.createElement('link'); l.rel = 'prefetch'; l.href = url; l.as = 'document'; doc.head.appendChild(l);
  }
  function initWarm() {
    var conn = navigator.connection; if (conn && (conn.saveData || /2g/.test(conn.effectiveType || ''))) return;
    doc.addEventListener('pointerdown', function (e) {
      var el = e.target.closest && e.target.closest('[data-page]');
      if (!el || typeof pathForPage !== 'function' || typeof ROUTES === 'undefined') return;
      var p = el.dataset.page; if (p && ROUTES[p]) warm(pathForPage(p));
    }, { passive: true });
  }

  /* ---------- boot ------------------------------------------------------------------------------------------------- */
  function ready() {
    initOverlays(); initSwipeBack(); initSheetDrag(); initWarm();
    initTabs();
    restoreScroll();
    window.addEventListener('load', initTabs);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', ready); else ready();

  window.DSMotion = {
    reduced: calm, overlays: OVERLAYS, tabs: initTabs, warm: warm,
    ease: { out: 'cubic-bezier(.16,1,.3,1)', inOut: 'cubic-bezier(.65,0,.35,1)' },
    dur: { micro: 180, base: 300, sheet: 400, shared: 460 }
  };
})();
