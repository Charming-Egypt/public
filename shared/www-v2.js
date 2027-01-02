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

  /* ---------------------------------------------------------------- 2. home (editorial sections, all from the live catalog) */
  var catalogOK = function () { return window.__catalogReady && typeof CATALOG !== 'undefined'; };
  var real = function (u) { return u && String(u).indexOf('data:') !== 0 ? u : ''; };
  var pick = function (x) { return real(img(x && x.image)) || real(img(x && x.images && x.images[0])); };
  var href = function (section, id) { try { return pathForDetail(section, id); } catch (e) { return '/' + section + '/view/?id=' + encodeURIComponent(id); } };
  var firstPart = function (s) { return String(s || '').split(',')[0]; };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var picture = function (u, cls) { return u ? '<img class="' + (cls || '') + '" src="' + esc(u) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : ''; };

  var sdesc = function (x) { return String(x || ''); };
  var locOf = function (x) { var m = firstPart(x.meetingPoint); return m && m.length < 34 ? m : tr('sharmElSheikhShort', 'Sharm El Sheikh'); };
  var perOf = function (x) { return x.priceMode === 'package' ? tr('pkgPerPackage', 'package') : tr('perPersonLabel', 'person'); };
  function priceOf(x) {
    var bk = typeof dsBookable === 'function' ? dsBookable(x.id) : true;
    if (window.DS_GUIDE && !bk) return '';
    return '<span class="wm-from">' + esc(tr('fromLabel', 'From')) + '</span> <b>' + esc(utils.formatPrice(x.price)) + '</b> <span class="wm-per">/ ' + esc(perOf(x)) + '</span>';
  }
  /* one marketplace card: photo, category, title, duration and place, rating, price. No badges, no buttons. */
  function card(x, extra) {
    var rate = Number(x.rating) > 0 ? '<p class="wm-rate"><i class="fa-solid fa-star" aria-hidden="true"></i><b>' + Number(x.rating).toFixed(1) + '</b>' + (x.reviews ? ' <span>(' + esc(x.reviews) + ')</span>' : '') + '</p>' : '';
    var meta = [x.duration, locOf(x)].filter(Boolean).map(esc).join('<i aria-hidden="true"> · </i>');
    return '<a class="wm-card' + (extra ? ' ' + extra : '') + '" href="' + href('excursions', x.id) + '"><div class="wm-ph">' + picture(pick(x)) + '</div><div class="wm-cb"><p class="wm-cat">' + esc(excursionsUi.categoryLabel(x.category)) + '</p><h3>' + esc(x.title) + '</h3><p class="wm-meta">' + meta + '</p>' + rate + '<p class="wm-price">' + priceOf(x) + '</p></div></a>';
  }
  var slugs = function () {
    var seen = {}, out = [];
    (CATALOG.excursions || []).forEach(function (x) { var s = excursionsUi.categorySlug(x.category); if (!seen[s]) { seen[s] = { slug: s, label: tr({ diving: 'catDiving', desert: 'catDesert', boat: 'catBoat', city: 'catCity', other: 'catOther' }[s], excursionsUi.categoryLabel(x.category)), items: [] }; out.push(seen[s]); } seen[s].items.push(x); });
    return out;
  };
  var withPhoto = function (arr) { for (var i = 0; i < arr.length; i++) if (pick(arr[i])) return arr[i]; return arr[0]; };

  function renderCats() {
    var box = $('#whTiles'); if (!box || !catalogOK()) return;
    var tile = function (label, n, item, hr, slug, cls) {
      return '<li' + (cls ? ' class="' + cls + '"' : '') + '><a class="wm-cat-tile" href="' + hr + '"' + (slug ? ' data-slug="' + slug + '"' : '') + '><span class="wm-ph">' + (item ? picture(pick(item)) : '') + '</span><span class="wm-ct-t">' + esc(label) + '</span>' + (n > 1 ? '<span class="wm-ct-n">' + esc(tr('wmCount', '{n} experiences').replace('{n}', n)) + '</span>' : '') + '</a></li>';
    };
    var html = slugs().filter(function (g) { return g.slug !== 'other' || g.items.length > 1; }).map(function (g) { return tile(g.label, g.items.length, withPhoto(g.items), '/excursions/', g.slug); }).join('');
    var R = CATALOG.restaurants || [], N = CATALOG.nightlife || [], T = CATALOG.transfers || [], H = CATALOG.hotels || [];
    if (R.length) html += tile(tr('navRestaurants', 'Restaurants'), 0, withPhoto(R), '/restaurants/');
    if (N.length) html += tile(tr('navNightlife', 'Nightlife'), 0, withPhoto(N), '/nightlife/');
    if (T.length) html += tile(tr('navTransfers', 'Transfers'), 0, withPhoto(T), '/transfers/');
    if (H.length) html += tile(tr('navHotels', 'Hotels'), 0, withPhoto(H), '/hotels/', '', 'ds-hotels-ui');
    box.innerHTML = html;
  }
  function renderFeatured() {
    var box = $('#featuredExcursions'); if (!box || !catalogOK()) return;
    if (typeof SHOW_EXCURSIONS !== 'undefined' && !SHOW_EXCURSIONS) return;
    var list = (CATALOG.excursions || []).slice(0, 8); if (!list.length) return;
    box.innerHTML = list.map(function (x) { return card(x); }).join('');
  }
  function renderTrending() {
    var sec = $('#trending'), ol = $('#wvTrending'); if (!sec || !ol || !catalogOK()) return;
    var all = (CATALOG.excursions || []).filter(function (x) { return Number(x.reviews) > 0; });
    var list = all.slice().sort(function (a, b) { return (b.reviews || 0) - (a.reviews || 0); }).slice(0, 6);
    sec.hidden = list.length < 4;
    ol.innerHTML = sec.hidden ? '' : list.map(function (x, i) { return '<li><span class="wm-rank" aria-hidden="true">' + (i + 1) + '</span>' + card(x) + '</li>'; }).join('');
  }
  function renderPlaces() {
    var box = $('#wvPlaces'); if (!box || !catalogOK()) return;
    var d = (CATALOG.destinations || []).slice(0, 5); if (!d.length) { box.innerHTML = ''; return; }
    box.className = 'wm-dest wm-dest-' + Math.min(d.length, 5);
    box.innerHTML = d.map(function (x, i) {
      return '<a class="wm-d' + (i === 0 ? ' wm-d-lead' : '') + '" href="' + href('destinations', x.id) + '"><span class="wm-ph">' + picture(pick(x)) + '</span><span class="wm-d-b"><b>' + esc(x.name) + '</b>' + (x.tagline && i === 0 ? '<small>' + esc(x.tagline) + '</small>' : '') + '</span></a>';
    }).join('');
  }
  function renderCollections() {
    var sec = $('#collections'), box = $('#wvCollections'); if (!sec || !box || !catalogOK()) return;
    var gs = slugs().filter(function (g) { return g.slug !== 'other' && g.items.length >= 2; }).slice(0, 3);
    sec.hidden = !gs.length;
    box.innerHTML = gs.map(function (g, i) {
      var lead = withPhoto(g.items);
      return '<div class="wm-cr' + (i % 2 ? ' flip' : '') + '"><a class="wm-cr-lead" href="/excursions/" data-slug="' + g.slug + '"><span class="wm-ph">' + picture(pick(lead)) + '</span><span class="wm-cr-b"><b>' + esc(g.label) + '</b><small>' + esc(tr('wmCount', '{n} experiences').replace('{n}', g.items.length)) + '</small><em>' + esc(tr('wmSeeAll', 'See all')) + '</em></span></a><div class="wm-cr-items">' + g.items.slice(0, 3).map(function (x) { return card(x); }).join('') + '</div></div>';
    }).join('');
  }

  function renderEat() {
    var ul = $('#wvEatList'); if (!ul || !catalogOK()) return;
    var r = (CATALOG.restaurants || []).slice(0, 6);
    ul.innerHTML = r.map(function (x) {
      return '<li><a href="' + href('restaurants', x.id) + '"><span class="wv-r-n">' + esc(x.name) + '</span><span class="wv-r-c">' + esc(x.cuisine || '') + '</span><span class="wv-r-l">' + esc(firstPart(x.location)) + '</span></a></li>';
    }).join('');
    var nl = (CATALOG.nightlife || []).slice(0, 5), ul2 = $('#wvNightList'), nb = $('#wvNight');
    if (ul2) ul2.innerHTML = nl.map(function (x) {
      return '<li><a href="' + href('nightlife', x.id) + '"><span class="wv-r-n">' + esc(x.name || x.title) + '</span><span class="wv-r-l">' + esc(firstPart(x.location)) + '</span></a></li>';
    }).join('');
    if (nb) nb.hidden = !nl.length;
    var inn = $('.wv-dine-in'); if (inn) inn.classList.toggle('solo', !nl.length);
  }

  function renderJournal() {
    var box = $('#wvJournal'); if (!box || !catalogOK()) return;
    var a = CATALOG.articles || []; if (!a.length) { box.innerHTML = ''; return; }
    var min = function (x) { return x.readTimeMinutes ? esc(tr('wv2MinRead', '{n} min read').replace('{n}', x.readTimeMinutes)) : ''; };
    var lead = a[0];
    var html = '<a class="wv-jl" href="' + href('articles', lead.id) + '"><div class="wv-ph">' + picture(pick(lead)) + '</div><div class="wv-jl-b"><p class="wv-meta">' + min(lead) + '</p><h3>' + esc(lead.title) + '</h3>' + (lead.excerpt ? '<p class="wv-desc">' + esc(lead.excerpt) + '</p>' : '') + '</div></a>';
    if (a.length > 1) html += '<ul class="wv-jr">' + a.slice(1, 5).map(function (x) {
      return '<li><a href="' + href('articles', x.id) + '"><h3>' + esc(x.title) + '</h3><p class="wv-meta">' + min(x) + '</p></a></li>';
    }).join('') + '</ul>';
    box.innerHTML = html;
  }

  function renderVoices() {
    var box = $('#wvVoices'); if (!box || !catalogOK()) return;
    var rv = (CATALOG.reviews || []).filter(function (r) { var n = String(r.text || '').length; return Number(r.rating) >= 4 && n > 50 && n < 260; });
    var out = [], used = {};
    for (var i = 0; i < rv.length && out.length < 3; i++) { var k = rv[i].nationality || i; if (used[k]) continue; used[k] = 1; out.push(rv[i]); }
    for (var j = 0; j < rv.length && out.length < 3; j++) if (out.indexOf(rv[j]) < 0) out.push(rv[j]);
    box.innerHTML = out.map(function (r) {
      return '<figure class="wv-q"><blockquote><p>' + esc(r.text) + '</p></blockquote><figcaption><b>' + esc(r.name) + '</b>' + (r.nationality ? ' <span>' + esc(r.nationality) + '</span>' : '') + (r.itemName ? '<em>' + esc(r.itemName) + '</em>' : '') + '</figcaption></figure>';
    }).join('');
  }

  function renderHome() {
    if (!$('#homePage')) return;
    [renderCats, renderFeatured, renderTrending, renderPlaces, renderCollections, renderEat, renderJournal, renderVoices].forEach(function (f) { try { f(); } catch (e) { console.warn('www-v2', f.name, e); } });
  }
  function initSlugLinks() {
    doc.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[data-slug]') : null; if (!a) return;
      try { state.currentExcursionFilter = a.getAttribute('data-slug'); if (window.persistUiState) persistUiState(); } catch (err) { }
    }, true);
  }
  function initHome() {
    if (!$('#homePage')) return;
    var prev = window.DS_renderSiteBits;   // refreshCatalogUI() calls this after every catalog / language change
    window.DS_renderSiteBits = function () { if (prev) prev.apply(this, arguments); renderHome(); try { initHero(); } catch (e) { console.warn('www-v2 hero', e); } };
    // the base renderer still writes its own slider cards into #featuredExcursions: replace it with the editorial layout
    if (typeof excursionsUi !== 'undefined' && !excursionsUi.__v2) { excursionsUi.renderFeatured = renderFeatured; excursionsUi.__v2 = 1; }
    renderHome();
  }

  /* ---------------------------------------------------------------- listing pages: breadcrumb, filter sidebar (desktop), results bar with sort.
   * Every control drives the existing filters (LF sections -> excursionsUi / hotels / ... state), so nothing here is decorative. */
  var LIST_IDS = { excursions: 'excursionsList', hotels: 'hotelsList', transfers: 'transfersList', restaurants: 'restaurantsFullList', photographers: 'photographersList' };
  var CLOSED = {};
  function sideHtml(kind) {
    var secs = LF[kind].sections(), out = '';
    secs.forEach(function (sec) {
      if (sec.key === 'sort') return;
      var title = '<summary>' + esc(tr(sec.title, sec.title)) + '</summary>';
      if (sec.kind === 'price') {
        var p = sec.get(), a = p[0], b = p[1];
        out += '<details class="wl-f" data-key="price"' + (CLOSED[kind + 'price'] ? '' : ' open') + '>' + title + '<div class="wl-price"><label><span>' + esc(tr('minPriceLabel', 'Min')) + '</span><input type="number" inputmode="numeric" min="0" data-wl="min" value="' + esc(lfFromEgp(a)) + '" placeholder="0"></label><i aria-hidden="true">–</i><label><span>' + esc(tr('maxPriceLabel', 'Max')) + '</span><input type="number" inputmode="numeric" min="0" data-wl="max" value="' + esc(lfFromEgp(b)) + '" placeholder="∞"></label><em>' + esc(lfCur()) + '</em></div></details>';
      } else {
        var cur = sec.get();
        out += '<details class="wl-f" data-key="' + esc(sec.key) + '"' + (CLOSED[kind + sec.key] ? '' : ' open') + '>' + title + '<div class="wl-opts" role="radiogroup">' + sec.options.map(function (o, i) {
          var on = o.v === cur;
          return '<button type="button" role="radio" aria-checked="' + on + '" class="wl-opt' + (on ? ' on' : '') + '" data-wl="opt" data-sec="' + esc(sec.key) + '" data-i="' + i + '"><span class="wl-dot" aria-hidden="true"></span>' + esc(o.label) + '</button>';
        }).join('') + '</div></details>';
      }
    });
    return out;
  }
  function renderSide(kind) {
    var c = LF[kind], host = $('#' + c.page); if (!host) return;
    var page = host.closest('.page'), aside = page && $('.wl-side', page); if (!aside) return;
    var total = c.ui().filteredSorted().length;
    var focus = doc.activeElement && aside.contains(doc.activeElement) ? doc.activeElement : null;
    if (!(focus && focus.matches && focus.matches('input'))) {
      aside.innerHTML = '<div class="wl-side-h"><h2>' + esc(tr('filtersTitle', 'Filters')) + '</h2><button type="button" data-wl="clear">' + esc(tr('clearAll', 'Clear all')) + '</button></div>' + sideHtml(kind);
    }
    var cnt = $('.wl-count', page); if (cnt) cnt.textContent = tr('resultsCountLabel', '{n} results').replace('{n}', total);
    var sel = $('.wl-sort select', page), sort = c.sections().filter(function (x) { return x.key === 'sort'; })[0];
    if (sel && sort) { sel.innerHTML = sort.options.map(function (o, i) { return '<option value="' + i + '"' + (o.v === sort.get() ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join(''); }
  }
  function mountListing(kind) {
    var c = LF[kind], host = $('#' + c.page), list = $('#' + LIST_IDS[kind]);
    if (!host || !list) return;
    var page = host.closest('.page'); if (!page || page.dataset.wl) return; page.dataset.wl = '1';
        var wrap = host.parentElement, lay = doc.createElement('div'); lay.className = 'wl-layout';
    var aside = doc.createElement('aside'); aside.className = 'wl-side'; aside.setAttribute('aria-label', tr('filtersTitle', 'Filters'));
    var main = doc.createElement('div'); main.className = 'wl-main';
    var bar = doc.createElement('div'); bar.className = 'wl-bar';
    bar.innerHTML = '<p class="wl-count" aria-live="polite"></p><label class="wl-sort"><span>' + esc(tr('sortByLabel', 'Sort by')) + '</span><select aria-label="' + esc(tr('sortByLabel', 'Sort by')) + '"></select></label>';
    wrap.parentNode.insertBefore(lay, wrap);
    var col = doc.createElement('div'); col.className = 'wl-side-col'; col.appendChild(wrap); col.appendChild(aside);
    lay.appendChild(col); lay.appendChild(main); main.appendChild(bar); main.appendChild(list);
    aside.addEventListener('toggle', function (e) { var d = e.target; if (d && d.dataset && d.dataset.key) CLOSED[kind + d.dataset.key] = !d.open; }, true);
    aside.addEventListener('click', function (e) {
      var b = e.target.closest('[data-wl]'); if (!b) return;
      if (b.dataset.wl === 'clear') { c.ui().clearFilters(); var inp = $('#' + c.input); if (inp) inp.value = ''; return; }
      if (b.dataset.wl === 'opt') { var sec = c.sections().filter(function (x) { return x.key === b.dataset.sec; })[0]; if (sec) sec.set(sec.options[+b.dataset.i].v); }
    });
    aside.addEventListener('change', function (e) {
      var el = e.target; if (!el.dataset || (el.dataset.wl !== 'min' && el.dataset.wl !== 'max')) return;
      var sec = c.sections().filter(function (x) { return x.kind === 'price'; })[0]; if (!sec) return;
      sec.set(lfToEgp($('[data-wl="min"]', aside).value), lfToEgp($('[data-wl="max"]', aside).value));
      renderSide(kind);
    });
    $('.wl-sort select', bar).addEventListener('change', function (e) {
      var sort = c.sections().filter(function (x) { return x.key === 'sort'; })[0]; if (sort) sort.set(sort.options[+e.target.value].v);
    });
    renderSide(kind); paginate(kind);
  }
  function initListing() {
    if (typeof LF === 'undefined' || typeof lf === 'undefined') return;
    var kinds = Object.keys(LF).filter(function (k) { return LIST_IDS[k] && $('#' + LF[k].page); });
    if (!kinds.length) return;
    var go = function () { if (!window.__catalogReady) return false; kinds.forEach(function (k) { try { mountListing(k); renderSide(k); } catch (e) { console.warn('www-v2 listing', e); } }); return true; };
    if (!lf.__v2) { var s0 = lf.sync.bind(lf); lf.sync = function (k) { s0(k); try { renderSide(k); if (LIST_IDS[k]) paginate(k); } catch (e) { } }; lf.__v2 = 1; }
    var n = 0, iv = setInterval(function () { if (go() || ++n > 80) clearInterval(iv); }, 150);
    var prev = window.DS_renderSiteBits; window.DS_renderSiteBits = function () { if (prev) prev.apply(this, arguments); kinds.forEach(function (k) { try { renderSide(k); paginate(k); } catch (e) { } }); };
  }

  /* ---------------------------------------------------------------- detail pages: title in the header, photo strip with arrows */
  function initDetail() {
    var busy = false;
    function scan() {
      try { initStage(); } catch (e) { console.warn('www-v2 stage', e); }
      busy = false;
      var nav = $('#desktopNav'), h = $('.rd-title');
      if (nav) {
        var t = $('.dn-title', nav);
        if (h && !t) { t = doc.createElement('span'); t.className = 'dn-title'; var pill = $('.dn-pill', nav); nav.insertBefore(t, pill); }
        if (t) { var txt = h ? h.textContent.trim() : ''; if (t.textContent !== txt) t.textContent = txt; }
        nav.classList.toggle('has-title', !!h);
        var tabs = $$('#rdTabs .rd-tab'), sn = $('.dn-secnav', nav);
        if (tabs.length && !sn) {
          sn = doc.createElement('div'); sn.className = 'dn-secnav'; sn.setAttribute('role', 'navigation');
          tabs.forEach(function (tb) { var b = doc.createElement('button'); b.type = 'button'; b.dataset.t = tb.dataset.t; b.textContent = tb.textContent; b.addEventListener('click', function () { if (typeof rdGo === 'function') rdGo(tb.dataset.t); }); sn.appendChild(b); });
          nav.insertBefore(sn, $('.dn-pill', nav));
        }
        if (!tabs.length && sn) { sn.remove(); nav.classList.remove('sec-on'); }
      }
      var g = $('.photo-grid:not([data-wg])');
      if (g) {
        g.dataset.wg = '1';
        var w = doc.createElement('div'); w.className = 'wg'; g.parentNode.insertBefore(w, g); w.appendChild(g);
        [['prev', -1], ['next', 1]].forEach(function (d) {
          var b = doc.createElement('button'); b.type = 'button'; b.className = 'wg-btn wg-' + d[0]; b.setAttribute('aria-label', d[0] === 'prev' ? 'Previous photo' : 'Next photo');
          b.innerHTML = '<i class="fa-solid fa-arrow-' + (d[0] === 'prev' ? 'left' : 'right') + ' rtl-flip" aria-hidden="true"></i>';
          b.addEventListener('click', function () { var c = g.firstElementChild, step = (c ? c.offsetWidth : 300) + 16, rtl = doc.documentElement.dir === 'rtl'; g.scrollBy({ left: d[1] * step * (rtl ? -1 : 1), behavior: 'smooth' }); });
          w.appendChild(b);
        });
        requestAnimationFrame(function () { var c = g.children[Math.min(1, g.children.length - 1)]; if (c && g.children.length > 2) g.scrollLeft = 0; });
      }
    }
    new MutationObserver(function () { if (!busy) { busy = true; requestAnimationFrame(scan); } }).observe(doc.body, { childList: true, subtree: true });
    var tick = false;
    function spy() {
      tick = false;
      var nav = $('#desktopNav'), sn = nav && $('.dn-secnav', nav), hd = $('.rd-head');
      if (!sn || !hd) return;
      nav.classList.toggle('sec-on', window.scrollY > 80);
      var on = $('#rdTabs .rd-tab.on'); $$('button', sn).forEach(function (b) { b.classList.toggle('on', !!on && b.dataset.t === on.dataset.t); });
    }
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(spy); } }, { passive: true });
    scan();
  }

  /* ---------------------------------------------------------------- 3. reveals */
  function initReveal() {
    var els = $$('.wm-sec, .wv-feature, .wv-places, .wv-stay, .wv-dine, .wv-trf, .wv-journal, .wv-voices, .wv-phg, .wv-em, .wv-footer'); if (!els.length) return;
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

  /* ---------------------------------------------------------------- 4. reference mock-up port (owner's HTML): hero slider, header search pills, detail gallery + sticky booking card, listing pager */
  var SVG = {
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
    smile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 3.9M15.4 6.5l-6.8 3.9"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M12 20.5s-8.5-4.9-8.5-11A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 8.5 2.9c0 6.1-8.5 11-8.5 11z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.5 2.1L8 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2z"/></svg>'
  };
  var PILL_ICO = [SVG.pin, SVG.cal, SVG.grid, SVG.smile];

  /* hero: infinite slider with the neighbours peeking, D-shaped edge arrows and dot pill. Slide 1 is the configured hero photo; the others are real catalog photos */
  function heroSources() {
    var out = [], seen = {};
    function add(u) { u = img(u); if (u && !seen[u]) { seen[u] = 1; out.push(u); } }
    try {
      var C = typeof CATALOG !== 'undefined' ? CATALOG : null;
      ((C && C.destinations) || []).forEach(function (x) { add(x.image || (x.images && x.images[0])); });
      ((C && C.excursions) || []).forEach(function (x) { add(x.image || (x.images && x.images[0])); });
    } catch (e) { }
    return out.slice(0, 3);
  }
  function adminHero() { return (window.DS_HERO_IMAGES || []).filter(Boolean).slice(0, 5); }
  window.DS_onHeroImages = function () { try { initHero(); } catch (e) { console.warn('www-v2 hero', e); } };
  function initHero() {
    var hero = $('#whHero'); if (!hero) return;
    var S = hero.__wj = hero.__wj || { sig: null, index: 1, busy: false, timer: 0, N: 0 };
    var bg = S.bg = S.bg || $('#heroBgImage'); if (!bg) return;   // kept by reference: the static slide leaves the DOM when admin pictures replace it
    if (!S.slider) {
      S.slider = doc.createElement('div'); S.slider.className = 'wj-slider';
      S.track = doc.createElement('div'); S.track.className = 'wj-track'; S.slider.appendChild(S.track);
      hero.insertBefore(S.slider, hero.firstChild);
      S.first = doc.createElement('div'); S.first.className = 'wj-slide'; S.first.innerHTML = '<div class="wj-frame"></div>'; $('.wj-frame', S.first).appendChild(bg);
      bg.removeAttribute('loading');
      S.ctl = doc.createElement('div'); S.ctl.innerHTML = '<button type="button" class="g-arrow g-arrow--prev" aria-label="' + esc(tr('wv3Prev', 'Previous')) + '">' + SVG.prev + '</button><button type="button" class="g-arrow g-arrow--next" aria-label="' + esc(tr('wv3Next', 'Next')) + '">' + SVG.next + '</button><div class="wj-dots"></div>';
      while (S.ctl.firstChild) hero.appendChild(S.ctl.firstChild);
      $('.g-arrow--prev', hero).addEventListener('click', function () { go(-1); });
      $('.g-arrow--next', hero).addEventListener('click', function () { go(1); });
      S.track.addEventListener('transitionend', function (e) { if (e.propertyName === 'transform' && S.busy) end(); });
      window.addEventListener('resize', function () { if (!S.busy) place(false); });
      doc.addEventListener('keydown', function (e) { if (!hero.offsetParent || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return; if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); });
      new MutationObserver(function () { if (!S.admin) $$('.wj-clone-first img', S.track).forEach(function (i) { i.src = bg.src; }); }).observe(bg, { attributes: true, attributeFilter: ['src'] });
    }
    var admin = adminHero(), srcs = heroSources().filter(function (u) { return u !== bg.getAttribute('src') && admin.indexOf(u) < 0; });
    srcs = admin.concat(srcs);   // admin hero pictures come first and replace the static photo; catalog photos follow
    var sig = admin.length + ':' + srcs.join('|'); if (sig === S.sig) return; S.sig = sig; S.admin = admin.length > 0;
    var slides = (S.admin ? [] : [S.first]).concat(srcs.map(function (u) {
      var d = doc.createElement('div'); d.className = 'wj-slide'; d.innerHTML = '<div class="wj-frame"><img alt="" referrerpolicy="no-referrer" src="' + esc(u) + '"></div>';
      $('img', d).addEventListener('error', function () { S.sig = ''; d.remove(); srcs.splice(srcs.indexOf(u), 1); rebuild(slides.filter(function (x) { return x !== d; })); });
      return d;
    }));
    rebuild(slides);
    function rebuild(list) {
      S.N = list.length; S.index = 1;
      while (S.track.firstChild) S.track.removeChild(S.track.firstChild);
      hero.classList.toggle('wj-multi', S.N > 1);
      if (S.N > 1) {
        var cl = list[S.N - 1].cloneNode(true), cf = list[0].cloneNode(true);
        cl.classList.add('wj-clone'); cf.classList.add('wj-clone', 'wj-clone-first'); [cl, cf].forEach(function (c) { c.setAttribute('aria-hidden', 'true'); $$('img', c).forEach(function (i) { i.removeAttribute('id'); i.removeAttribute('fetchpriority'); }); });
        S.track.appendChild(cl); list.forEach(function (s) { S.track.appendChild(s); }); S.track.appendChild(cf);
      } else { list.forEach(function (s) { S.track.appendChild(s); }); }
      var dots = $('.wj-dots', hero); dots.innerHTML = '';
      list.forEach(function (_, i) { var b = doc.createElement('button'); b.type = 'button'; b.className = 'wj-dot'; b.setAttribute('aria-label', String(i + 1)); b.addEventListener('click', function () { if (!S.busy) { S.index = i + 1; S.busy = true; hero.classList.add('is-moving'); place(true); } }); dots.appendChild(b); });
      place(false); timer();
    }
    function place(anim) {
      if (S.N < 2) { S.track.style.transform = 'none'; return; }
      var w = $('.wj-slide', S.track).getBoundingClientRect().width || 1260, vw = hero.getBoundingClientRect().width;
      S.track.style.transition = anim ? 'transform .55s cubic-bezier(.22,.61,.36,1)' : 'none';
      S.track.style.transform = 'translate3d(' + (vw / 2 - w / 2 - S.index * w) + 'px,0,0)';
      var real = ((S.index - 1) % S.N + S.N) % S.N;
      $$('.wj-dot', hero).forEach(function (d, i) { d.classList.toggle('on', i === real); });
    }
    function end() {
      S.busy = false; hero.classList.remove('is-moving');
      if (S.index === 0) { S.index = S.N; place(false); } else if (S.index === S.N + 1) { S.index = 1; place(false); }
      timer();
    }
    function go(d) { if (S.busy || S.N < 2) return; S.index += d; S.busy = true; hero.classList.add('is-moving'); place(true); }
    function timer() { clearInterval(S.timer); if (calm || S.N < 2) return; S.timer = setInterval(function () { if (!S.busy && !doc.hidden) go(1); }, 6000); }
  }

  /* header: once the hero has scrolled away, the nav is replaced by search pills that mirror the hero form */
  function initPills() {
    var nav = $('#desktopNav'); if (!nav || !$('#whHero')) return;
    var box = doc.createElement('div'); box.className = 'dn-pills'; box.hidden = true;
    var pill = $('.dn-pill', nav); nav.insertBefore(box, pill.nextSibling);
    var last = '', tick = false;
    function vals() {
      var f = $$('#searchCard .ds-form').filter(function (x) { return x.offsetParent !== null; })[0]; if (!f) return [];
      return $$('.ds-cells .ds-value, .ds-cells .ds-pax b', f).map(function (v) { return (v.value != null && v.tagName === 'INPUT' ? v.value || v.placeholder : v.textContent).trim(); }).filter(Boolean);
    }
    function render() {
      tick = false;
      var on = window.scrollY > 300 && !!$('#whHero').offsetParent;
      nav.classList.toggle('pills-on', on); box.hidden = !on; if (!on) return;
      var list = [tr('wxLocation', 'Sharm El Sheikh')].concat(vals()), sig = list.join('|');
      if (sig === last) return; last = sig;
      box.innerHTML = list.map(function (t, i) { return '<span class="cpill">' + (PILL_ICO[i] || SVG.pin) + esc(t) + '</span>'; }).join('') + '<button type="button" class="cpill cpill--search" aria-label="' + esc(tr('searchBtn', 'Search')) + '">' + SVG.search + '</button>';
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.cpill--search');
      if (b && window.search && search.performSearch) { search.performSearch(); return; }
      window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    });
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(render); } }, { passive: true });
    render();
  }

  /* detail page: photo collage slider in the left column, sticky booking card with info tiles and an icon action row */
  function initStage() {
    var main = $('.detail-main'), grid = $('.photo-grid');
    if (main && grid && !$('.gallery-stage', main)) {
      var cells = $$('.photo-grid-cell', grid); if (cells.length) {
        var stage = doc.createElement('div'); stage.className = 'gallery-stage';
        var track = doc.createElement('div'); track.className = 'gallery-track'; stage.appendChild(track);
        for (var i = 0; i < cells.length;) {
          var left = cells.length - i, n = left >= 3 ? 3 : left, s = doc.createElement('div'); s.className = 'gallery-slide';
          var g = doc.createElement('div'); g.className = 'slide-grid grid-' + n; s.appendChild(g);
          for (var k = 0; k < n; k++) { var c = cells[i + k]; c.classList.add('cell'); g.appendChild(c); }
          track.appendChild(s); i += n;
        }
        var slides = $$('.gallery-slide', track), N = slides.length, idx = 0, dots = null;
        if (N > 1) {
          stage.insertAdjacentHTML('beforeend', '<button type="button" class="hg-arrow hg-arrow--prev" aria-label="' + esc(tr('wv3Prev', 'Previous')) + '">' + SVG.prev + '</button><button type="button" class="hg-arrow hg-arrow--next" aria-label="' + esc(tr('wv3Next', 'Next')) + '">' + SVG.next + '</button><div class="hg-dots"></div>');
          dots = $('.hg-dots', stage);
          slides.forEach(function (_, j) { var d = doc.createElement('button'); d.type = 'button'; d.className = 'hg-dot'; d.setAttribute('aria-label', String(j + 1)); d.addEventListener('click', function () { go(j); }); dots.appendChild(d); });
          $('.hg-arrow--prev', stage).addEventListener('click', function () { go(idx - 1); });
          $('.hg-arrow--next', stage).addEventListener('click', function () { go(idx + 1); });
        }
        var go = function (j) {
          idx = ((j % N) + N) % N; stage.classList.add('is-moving'); track.style.transform = 'translate3d(' + (doc.dir === 'rtl' || root.dir === 'rtl' ? '' : '-') + idx * 100 + '%,0,0)';
          if (dots) $$('.hg-dot', dots).forEach(function (d, q) { d.classList.toggle('on', q === idx); });
          clearTimeout(go.t); go.t = setTimeout(function () { stage.classList.remove('is-moving'); }, 520);
        };
        if (dots) go(0);
        main.insertBefore(stage, main.firstChild);
      }
    }
    var card = $('.detail-sidebar-card');
    if (card && !card.dataset.wb) {
      card.dataset.wb = '1';
      var facts = $$('.ex-facts .ex-fact'), btn = $('.btn-gold', card), id = (new URLSearchParams(location.search)).get('id') || '';
      if (facts.length) {
        var f = doc.createElement('div'); f.className = 'wb-fields';
        f.innerHTML = facts.map(function (x) {
          var ic = $('i', x), lb = $('small', x), v = $('b', x);
          return '<div class="wb-field' + (x.classList.contains('ex-fact-wide') ? ' wb-wide' : '') + '"><div class="wb-field__label">' + esc(lb ? lb.textContent : '') + '</div><div class="wb-field__box"><span class="wb-field__val">' + esc(v ? v.textContent : '') + '</span>' + (ic ? '<i class="' + esc(ic.className) + '" aria-hidden="true"></i>' : '') + '</div></div>';
        }).join('');
        var note = $('.detail-sidebar-note', card); if (note) note.remove();
        card.insertBefore(f, btn);
      }
      if (btn) {
        var row = doc.createElement('div'); row.className = 'wb-actions';
        var fav = doc.createElement('button'); fav.type = 'button'; fav.className = 'wb-ico'; fav.setAttribute('aria-label', tr('favorites', 'Favorites')); fav.innerHTML = SVG.heart;
        fav.addEventListener('click', function () { try { if (window.favorites && id) favorites.toggle(id); fav.classList.toggle('on'); } catch (e) { } });
        var sh = doc.createElement('button'); sh.type = 'button'; sh.className = 'wb-ico'; sh.setAttribute('aria-label', tr('wv3Share', 'Share')); sh.innerHTML = SVG.share; sh.addEventListener('click', share);
        btn.parentNode.insertBefore(row, btn); row.appendChild(fav); row.appendChild(btn); row.appendChild(sh);
      }
    }
    var head = $('.rd-head');
    if (head && !head.dataset.acts) {
      head.dataset.acts = '1';
      var a = doc.createElement('div'); a.className = 'hhead__actions';
      a.innerHTML = '<button type="button" class="hact" data-a="share">' + SVG.share + '<span>' + esc(tr('wv3Share', 'Share')) + '</span></button><a class="hact" href="/contact/" data-nl>' + SVG.phone + '<span>' + esc(tr('wv3Contact', 'Contact me')) + '</span></a><button type="button" class="hact" data-a="save">' + SVG.heart + '<span>' + esc(tr('wv3Save', 'Save')) + '</span></button>';
      head.appendChild(a);
      a.addEventListener('click', function (e) {
        var b = e.target.closest('[data-a]'); if (!b) return;
        if (b.dataset.a === 'share') share(); else { try { var fid = (new URLSearchParams(location.search)).get('id'); if (window.favorites && fid) favorites.toggle(fid); } catch (x) { } }
      });
    }
  }
  function share() {
    var d = { title: doc.title, url: location.href };
    if (navigator.share) { navigator.share(d).catch(function () { }); return; }
    try { navigator.clipboard.writeText(d.url); toast(tr('wv3Copied', 'Link copied')); } catch (e) { }
  }
  function toast(m) {
    var t = doc.createElement('div'); t.className = 'wj-toast'; t.textContent = m; doc.body.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 300); }, 1800);
  }

  /* listing: pager pill under the results (10 per page), re-applied after every filter / sort change */
  var PAGE = 10, PG = {};
  function paginate(kind) {
    var list = $('#' + LIST_IDS[kind]); if (!list) return;
    var items = $$(':scope > .lc, :scope > article', list), n = items.length, st = PG[kind] = PG[kind] || { p: 1, n: -1 }, pages = Math.max(1, Math.ceil(n / PAGE));
    if (st.n !== n) { st.p = 1; st.n = n; } if (st.p > pages) st.p = pages;
    items.forEach(function (el, i) { el.hidden = i < (st.p - 1) * PAGE || i >= st.p * PAGE; });
    var bar = list.nextElementSibling && list.nextElementSibling.classList.contains('pgwrap') ? list.nextElementSibling : null;
    if (pages < 2) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = doc.createElement('div'); bar.className = 'pgwrap'; list.parentNode.insertBefore(bar, list.nextSibling);
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-p]'); if (!b || b.disabled) return;
        st.p = +b.dataset.p; paginate(kind); var top = list.getBoundingClientRect().top + window.scrollY - 110; window.scrollTo({ top: top, behavior: calm ? 'auto' : 'smooth' });
      });
    }
    var rtl = root.dir === 'rtl', first = rtl ? SVG.next : SVG.prev, nxt = rtl ? SVG.prev : SVG.next, b = '', p;
    b += '<button type="button" class="pg-nav" data-p="1" aria-label="1"' + (st.p === 1 ? ' disabled' : '') + '>' + first + first + '</button><button type="button" class="pg-nav" data-p="' + (st.p - 1) + '"' + (st.p === 1 ? ' disabled' : '') + '>' + first + '</button>';
    var shown = {}; [1, 2, st.p - 1, st.p, st.p + 1, pages - 1, pages].forEach(function (x) { if (x >= 1 && x <= pages) shown[x] = 1; });
    var prev = 0; Object.keys(shown).map(Number).sort(function (x, y) { return x - y; }).forEach(function (x) {
      if (prev && x - prev > 1) b += '<button type="button" class="pg-more" tabindex="-1">…</button>'; prev = x;
      b += '<button type="button" data-p="' + x + '"' + (x === st.p ? ' class="on" aria-current="page"' : '') + '>' + x + '</button>';
    });
    b += '<button type="button" class="pg-nav" data-p="' + (st.p + 1) + '"' + (st.p === pages ? ' disabled' : '') + '>' + nxt + '</button><button type="button" class="pg-nav" data-p="' + pages + '"' + (st.p === pages ? ' disabled' : '') + '>' + nxt + nxt + '</button>';
    bar.innerHTML = '<div class="pgbar">' + b + '</div>';
  }

  function initHelp() {
    if ($('.wj-help')) return;
    var a = doc.createElement('a'); a.className = 'wj-help'; a.href = '/contact/'; a.setAttribute('data-i18n-aria', 'contactUs'); a.setAttribute('aria-label', 'Contact Us');
    a.innerHTML = '<i class="fa-solid fa-headset" aria-hidden="true"></i>'; doc.body.appendChild(a);
  }
  function ready() { initHelp(); initHeader(); initPills(); initHero(); initSlugLinks(); initHome(); initListing(); initDetail(); initReveal(); initFooterLast(); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', ready); else ready();
})();
