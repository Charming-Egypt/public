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
    window.DS_renderSiteBits = function () { if (prev) prev.apply(this, arguments); renderHome(); };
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
    lay.appendChild(aside); lay.appendChild(main); main.appendChild(wrap); main.appendChild(bar); main.appendChild(list);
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
    renderSide(kind);
  }
  function initListing() {
    if (typeof LF === 'undefined' || typeof lf === 'undefined') return;
    var kinds = Object.keys(LF).filter(function (k) { return LIST_IDS[k] && $('#' + LF[k].page); });
    if (!kinds.length) return;
    var go = function () { if (!window.__catalogReady) return false; kinds.forEach(function (k) { try { mountListing(k); renderSide(k); } catch (e) { console.warn('www-v2 listing', e); } }); return true; };
    if (!lf.__v2) { var s0 = lf.sync.bind(lf); lf.sync = function (k) { s0(k); try { renderSide(k); } catch (e) { } }; lf.__v2 = 1; }
    var n = 0, iv = setInterval(function () { if (go() || ++n > 80) clearInterval(iv); }, 150);
    var prev = window.DS_renderSiteBits; window.DS_renderSiteBits = function () { if (prev) prev.apply(this, arguments); kinds.forEach(function (k) { try { renderSide(k); } catch (e) { } }); };
  }

  /* ---------------------------------------------------------------- detail pages: title in the header, photo strip with arrows */
  function initDetail() {
    var busy = false;
    function scan() {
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
      nav.classList.toggle('sec-on', hd.getBoundingClientRect().bottom < 90);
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

  function initHelp() {
    if ($('.wj-help')) return;
    var a = doc.createElement('a'); a.className = 'wj-help'; a.href = '/contact/'; a.setAttribute('data-i18n-aria', 'contactUs'); a.setAttribute('aria-label', 'Contact Us');
    a.innerHTML = '<i class="fa-solid fa-headset" aria-hidden="true"></i>'; doc.body.appendChild(a);
  }
  function ready() { initHelp(); initHeader(); initSlugLinks(); initHome(); initListing(); initDetail(); initReveal(); initFooterLast(); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', ready); else ready();
})();
