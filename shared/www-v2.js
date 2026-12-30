/* Discover Sharm: public website (www) redesign layer. Loaded on www only; the app site never ships this file.
 *   1. header: "Things to Do" dropdown, search button, language + currency pop-overs
 *   2. home: experience tiles, trust figures and the nightlife band, all built from the live catalog (nothing is hard-coded)
 *   3. scroll reveals
 * It only reads existing globals (CATALOG, I18N, state, nav, excursionsUi …) and never touches booking or payment code. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var tr = function (k, fb) { try { var v = window.t ? t(k) : ''; return v && v !== k ? v : fb; } catch (e) { return fb; } };
  var img = function (v) { try { return typeof getImageUrl === 'function' ? getImageUrl(v) : (typeof v === 'string' ? v : ''); } catch (e) { return ''; } };

  /* ---------------------------------------------------------------- 1. header */
  function closeAll(except) {
    $$('#desktopNav .dn-more.open, #desktopNav .dn-pop.open').forEach(function (el) {
      if (el === except) return; el.classList.remove('open');
      var b = $('button', el); if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
  function toggle(el, force) {
    var open = force === undefined ? !el.classList.contains('open') : force;
    closeAll(open ? el : null);
    el.classList.toggle('open', open);
    var b = $('button', el); if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function syncLang() {
    var c = $('#dnLangCode'); if (!c) return;
    var l = 'en'; try { l = I18N.get(); } catch (e) { }
    c.textContent = String(l).toUpperCase();
  }
  function syncCur() {
    var c = $('#dnCurCode'); if (!c) return;
    var cur = 'EGP'; try { cur = state.currency || 'EGP'; } catch (e) { }
    c.textContent = cur;
  }
  function fillLang() {
    var p = $('#dnLangPanel'); if (!p) return;
    var codes = (typeof SUPPORTED_LANGS !== 'undefined' && SUPPORTED_LANGS.length) ? SUPPORTED_LANGS : ['en'];
    var labels = (typeof LANG_LABELS !== 'undefined') ? LANG_LABELS : {};
    var cur = I18N.get();
    p.innerHTML = codes.map(function (c) {
      return '<button type="button" role="option" data-lang="' + esc(c) + '" aria-selected="' + (c === cur) + '"' + (c === cur ? ' class="on"' : '') + '><b>' + esc(c.toUpperCase()) + '</b><span>' + esc(labels[c] || c) + '</span></button>';
    }).join('');
  }
  function fillCur() {
    var p = $('#dnCurPanel'); if (!p) return;
    var ok = typeof currencyAvailable !== 'undefined' && currencyAvailable;
    var list = ok ? DISPLAY_CURRENCIES : ['EGP'], cur = state.currency || 'EGP';
    p.innerHTML = list.map(function (c) {
      return '<button type="button" role="option" data-cur="' + c + '" aria-selected="' + (c === cur) + '"' + (c === cur ? ' class="on"' : '') + '><b>' + c + '</b><span>' + esc(CURRENCY_SYMBOLS[c] || '') + '</span></button>';
    }).join('');
  }

  function initHeader() {
    var nv = $('#desktopNav'); if (!nv) return;
    var things = $('.dn-things', nv);
    if (things) {
      var btn = $('.dn-more-btn', things), t0 = 0;
      btn.addEventListener('click', function (e) { e.stopPropagation(); toggle(things); });
      things.addEventListener('mouseenter', function () { if (matchMedia('(hover:hover)').matches) { clearTimeout(t0); toggle(things, true); } });
      things.addEventListener('mouseleave', function () { if (matchMedia('(hover:hover)').matches) { t0 = setTimeout(function () { toggle(things, false); }, 180); } });
      $('.dn-more-panel', things).addEventListener('click', function () { toggle(things, false); });
    }
    var lw = $('#dnLangWrap'), cw = $('#dnCurWrap');
    if (lw) {
      $('#dnLang').addEventListener('click', function (e) { e.stopPropagation(); fillLang(); toggle(lw); });
      $('#dnLangPanel').addEventListener('click', function (e) {
        var b = e.target.closest('[data-lang]'); if (!b) return;
        toggle(lw, false); I18N.set(b.getAttribute('data-lang')); syncLang();
      });
    }
    if (cw) {
      $('#dnCur').addEventListener('click', function (e) { e.stopPropagation(); fillCur(); toggle(cw); });
      $('#dnCurPanel').addEventListener('click', function (e) {
        var b = e.target.closest('[data-cur]'); if (!b) return;
        toggle(cw, false); changeCurrency(b.getAttribute('data-cur')); syncCur();
      });
    }
    var s = $('#dnSearch');
    if (s) s.addEventListener('click', function () {
      var card = $('#searchCard');
      if (card) card.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' }); else nav.go('excursions');
    });
    doc.addEventListener('click', function (e) { if (!e.target.closest('#desktopNav .dn-more, #desktopNav .dn-pop')) closeAll(); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
    // keep the language / currency labels in step with the rest of the site
    if (typeof I18N !== 'undefined' && !I18N.__v2) { var set0 = I18N.set.bind(I18N); I18N.set = function (l) { set0(l); syncLang(); }; I18N.__v2 = 1; }
    syncLang(); syncCur();
    var n = 0, iv = setInterval(function () { syncCur(); syncLang(); if (++n > 12) clearInterval(iv); }, 600);   // the saved currency / language arrive a moment after load
  }

  /* ---------------------------------------------------------------- 2. home */
  function tile(o) {
    var bg = o.img ? '<img src="' + esc(o.img) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">' : '';
    return '<a class="wv-tile' + (o.cls ? ' ' + o.cls : '') + '" href="' + o.href + '"' + (o.slug ? ' data-slug="' + o.slug + '"' : '') + '>' + bg +
      '<span class="wv-tile-ic"><i class="' + o.icon + '" aria-hidden="true"></i></span>' +
      '<span class="wv-tile-b"><span class="wv-tile-t">' + esc(o.label) + '</span>' + (o.count ? '<span class="wv-tile-c">' + esc(o.count) + '</span>' : '') + '</span>' +
      '<i class="fa-solid fa-arrow-right wv-tile-go rtl-flip" aria-hidden="true"></i></a>';
  }
  function renderTiles() {
    var box = $('#whTiles'); if (!box || !window.__catalogReady) return;
    var ex = CATALOG.excursions || [], groups = {}, order = [];
    ex.forEach(function (x) {
      var s = excursionsUi.categorySlug(x.category);
      if (!groups[s]) { groups[s] = { slug: s, n: 0, img: '', raw: x.category }; order.push(s); }
      groups[s].n++; if (!groups[s].img) { var u0 = img(x.image); if (u0 && u0.indexOf('data:') !== 0) groups[s].img = u0; }
    });
    var icons = { diving: 'fa-solid fa-water', desert: 'fa-solid fa-sun', boat: 'fa-solid fa-sailboat', city: 'fa-solid fa-landmark', other: 'fa-solid fa-compass' };
    var toursWord = tr('wv2Tours', 'tours'), html = '';
    order.forEach(function (s) {
      var g = groups[s];
      html += tile({ href: '/excursions/', slug: s, img: g.img, icon: icons[s] || icons.other, label: excursionsUi.categoryLabel(g.raw), count: toursWord + ': ' + g.n, cls: 'wv-tile-cat' });
    });
    var first = function (a) { for (var i = 0; i < (a || []).length; i++) { var x = a[i] || {}, u = img(x.image) || img(x.banner) || img(x.cover) || (x.images && img(x.images[0])) || (x.gallery && img(x.gallery[0])); if (u && u.indexOf('data:') !== 0) return u; } return ''; };
    var rest = CATALOG.restaurants || [], nl = CATALOG.nightlife || [], tf = CATALOG.transfers || [], ho = CATALOG.hotels || [];
    if (rest.length) html += tile({ href: '/restaurants/', img: first(rest), icon: 'fa-solid fa-utensils', label: tr('navRestaurants', 'Restaurants'), count: '' });
    if (nl.length) html += tile({ href: '/nightlife/', img: first(nl), icon: 'fa-solid fa-champagne-glasses', label: tr('navNightlife', 'Nightlife'), count: '' });
    if (tf.length) html += tile({ href: '/transfers/', img: first(tf), icon: 'fa-solid fa-shuttle-van', label: tr('navTransfers', 'Transfers'), count: '' });
    if (ho.length) html += tile({ href: '/hotels/', img: first(ho), icon: 'fa-solid fa-hotel', label: tr('navHotels', 'Hotels'), count: '', cls: 'ds-hotels-ui' });
    if (html) { box.innerHTML = html; box.classList.add('is-live'); }
  }
  function renderStats() {
    var box = $('#wvStats'); if (!box || !window.__catalogReady) return;
    var rv = CATALOG.reviews || [], ex = CATALOG.excursions || [], parts = [];
    var rated = rv.filter(function (r) { return Number(r.rating) > 0; });
    if (rated.length) {
      var avg = rated.reduce(function (a, r) { return a + Number(r.rating); }, 0) / rated.length;
      parts.push(['<i class="fa-solid fa-star" aria-hidden="true"></i> ' + avg.toFixed(1), tr('wv2StatRating', 'Average rating')]);
      parts.push([String(rated.length), tr('wv2StatReviews', 'Guest reviews')]);
    }
    if (ex.length) parts.push([String(ex.length), tr('wv2StatTours', 'Tours & activities')]);
    var nl = (typeof SUPPORTED_LANGS !== 'undefined') ? SUPPORTED_LANGS.length : 0;
    if (nl > 1) parts.push([String(nl), tr('wv2StatLangs', 'Languages')]);
    box.hidden = !parts.length;
    box.innerHTML = parts.map(function (p) { return '<div class="wv-stat"><dt>' + esc(p[1]) + '</dt><dd>' + p[0] + '</dd></div>'; }).join('');
  }
  function renderNight() {
    var band = $('#wvNight'); if (!band || !window.__catalogReady) return;
    var nl = CATALOG.nightlife || [], u = '';
    for (var i = 0; i < nl.length && !u; i++) u = img(nl[i].image) || img(nl[i].banner);
    if (u) band.style.setProperty('--nl-img', 'url("' + u.replace(/"/g, '%22') + '")');
    band.classList.toggle('has-img', !!u);
    band.hidden = !nl.length;
  }
  function renderHome() {
    if (!$('#homePage')) return;
    try { renderTiles(); renderStats(); renderNight(); } catch (e) { console.warn('www-v2 render', e); }
  }
  function initHome() {
    if (!$('#homePage')) return;
    var box = $('#whTiles');
    if (box) box.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-slug]'); if (!a) return;
      try { state.currentExcursionFilter = a.getAttribute('data-slug'); if (window.persistUiState) persistUiState(); } catch (err) { }
    });
    var prev = window.DS_renderSiteBits;   // refreshCatalogUI() calls this after every catalog / language change
    window.DS_renderSiteBits = function () { if (prev) prev.apply(this, arguments); renderHome(); };
    // featured tours use the same full card as the tours page (price, duration, rating, Book Now), not the slim slider card
    if (window.excursionsUi && !excursionsUi.__v2) {
      excursionsUi.renderFeatured = function () {
        if (typeof SHOW_EXCURSIONS !== 'undefined' && !SHOW_EXCURSIONS) return;
        var el = $('#featuredExcursions'); if (!el) return;
        el.className = 'wv-grid';
        el.innerHTML = (CATALOG.excursions || []).slice(0, 4).map(function (x) { return excursionsUi.renderCard(x); }).join('');
      };
      excursionsUi.__v2 = 1;
      if (window.__catalogReady) excursionsUi.renderFeatured();
    }
    renderHome();
  }

  /* ---------------------------------------------------------------- 3. reveals */
  function initReveal() {
    var els = $$('.wv-sec, .wv-footer'); if (!els.length) return;
    if (calm || !('IntersectionObserver' in window)) return;
    root.classList.add('wv-js');
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    els.forEach(function (el) { io.observe(el); });
    setTimeout(function () { els.forEach(function (el) { el.classList.add('in'); }); }, 6000);   // never leave content hidden
  }

  /* the footer ships in every www page; detail pages render their content into #mainApp afterwards, so keep the footer last */
  function initFooterLast() {
    var main = $('#mainApp'), ft = $('#siteFooter.wv-footer'); if (!main || !ft) return;
    var fix = function () { if (ft.parentNode === main && main.lastElementChild !== ft) main.appendChild(ft); };
    fix(); new MutationObserver(fix).observe(main, { childList: true });
  }

  function ready() { initHeader(); initHome(); initReveal(); initFooterLast(); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', ready); else ready();
})();
