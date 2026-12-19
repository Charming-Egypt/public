/* Discover Sharm — Photographers: a list page, one page per photographer (profile, portfolio, packages, reviews) and package booking.
 * Data: CATALOG.photographers = [{ id, name, tagline, image (profile photo), banner, images[] (portfolio), description, fullDescription, location, phone, whatsapp,
 * rating, reviews, verified, online, experienceYears, packages[] { id, name, hours, photos, price, image, perks } }].
 * A booking goes through the normal booking system (type 'photographer'); the database recomputes the price from the package. */
(function () {
  const money = (n) => String(utils.formatPriceAlways(Number(n))).replace(/^ج\.م\s*/, 'EGP ');   // photographer prices always show (also in guide-only mode), as EGP
  const E = (v) => esc(String(v == null ? '' : v));
  const L = (v) => (v && typeof v === 'object') ? (v[I18N.get()] || v.en || v.ar || '') : (v || '');
  const pkgs = (v) => (v.packages || []).filter(p => p && Number(p.price) > 0);
  const minPrice = (v) => { const p = pkgs(v).map(x => Number(x.price)); return p.length ? Math.min(...p) : 0; };
  const hoursTxt = (h) => { h = Number(h) || 0; if (!h) return ''; return (h === 1 ? t('phgHour1', '{n} Hour Shooting') : t('phgHourN', '{n} Hours Shooting')).replace('{n}', h); };
  const photosTxt = (n) => { n = Number(n) || 0; return n ? t('phgPhotosN', '{n} Edited Photos').replace('{n}', n) : ''; };
  const lines = (v) => String(L(v) || '').split(/\r?\n|;|،/).map(s => s.trim()).filter(Boolean);
  const pkgFeats = (p) => [hoursTxt(p.hours), photosTxt(p.photos), ...lines(p.perks)].filter(Boolean);
  const waLink = (v) => { const n = String(v.whatsapp || v.phone || '').replace(/\D/g, ''); return n ? 'https://wa.me/' + n : ''; };
  const WHY = [['phgW1', 'Professional Quality', 'camera'], ['phgW2', 'On-Time Service', 'clock'], ['phgW3', 'Affordable Prices', 'coins'], ['phgW4', '100% Customer Satisfaction', 'heart']];
  const find = (id) => (CATALOG.photographers || []).find(x => x.id === id);

  window.photographersUi = {
    card(v) {
      const from = minPrice(v), n = reviewsN(v);
      return lcCard({ click: `showPhotographerPage('${E(v.id)}')`, img: getImageUrl(v.banner || v.image || (v.images || [])[0]), badge: v.verified ? t('phgVerified', 'Verified') : '', loc: E(L(v.location)), title: E(L(v.name)),
        rating: hasRating(v) ? ratingNum(v) : '', reviews: n || '',
        meta: [L(v.tagline) ? ['fa-solid fa-camera', E(L(v.tagline))] : null, Number(v.experienceYears) ? ['fa-regular fa-clock', E(t('phgYearsShort', '{n}+ years experience').replace('{n}', v.experienceYears))] : null],
        from: from ? t('fromLabel', 'From') : '', price: from ? money(from) : '', cta: t('phgView', 'View profile') });
    },
    fromPrice: minPrice,
    filteredSorted() {
      const q = (state.phgSearchQuery || '').trim().toLowerCase(), by = state.phgSortBy;
      const list = (CATALOG.photographers || []).filter(v => {
        if (q && !([L(v.name), L(v.tagline), L(v.location), L(v.description), ...pkgs(v).map(p => L(p.name))].join(' ').toLowerCase().includes(q))) return false;
        const f = minPrice(v);
        if (state.phgMinPrice != null && (!f || f < state.phgMinPrice)) return false;
        if (state.phgMaxPrice != null && (!f || f > state.phgMaxPrice)) return false;
        if (state.phgMinRating && Number(v.rating || 0) < state.phgMinRating) return false;
        return true;
      });
      const pr = (v) => minPrice(v) || Infinity;
      if (by === 'rating') list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
      else if (by === 'priceLow') list.sort((a, b) => pr(a) - pr(b));
      else if (by === 'priceHigh') list.sort((a, b) => (minPrice(b) || 0) - (minPrice(a) || 0));
      else if (by === 'experience') list.sort((a, b) => (Number(b.experienceYears) || 0) - (Number(a.experienceYears) || 0));
      else list.sort((a, b) => (Number(b.reviews) || 0) - (Number(a.reviews) || 0));
      return list;
    },
    render() {
      const list = document.getElementById('photographersList'); if (!list) return;
      const rows = this.filteredSorted();
      const c = document.getElementById('photographersCount'); if (c) c.textContent = rows.length;
      const inp = document.getElementById('photographerSearchInput');
      if (inp && inp.value.trim().toLowerCase() !== (state.phgSearchQuery || '').trim().toLowerCase()) inp.value = state.phgSearchQuery;
      list.innerHTML = rows.length ? `<div class="lc-grid">${rows.map(v => this.card(v)).join('')}</div>`
        : `<div class="text-center py-16"><p class="mb-2">${t('phgNoneFound', 'No photographers match your search.')}</p><p class="text-xs" style="color:var(--text-secondary)">${t('noResultsFilterHint')}</p></div>`;
    },
    onSearchInput(q) { state.phgSearchQuery = q; clearTimeout(this._tm); this._tm = setTimeout(() => this.render(), 250); },
    onSortChange(v) { state.phgSortBy = v; this.render(); },
    onPriceChange(min, max) { state.phgMinPrice = min === '' || min == null ? null : Number(min); state.phgMaxPrice = max === '' || max == null ? null : Number(max); this.render(); },
    onMinRatingChange(v) { state.phgMinRating = Number(v) || 0; this.render(); },
    clearFilters() { Object.assign(state, { phgSearchQuery: '', phgSortBy: 'popular', phgMinPrice: null, phgMaxPrice: null, phgMinRating: 0 }); this.render(); },
    // home page: one big profile card at a time (swipe), same look as the photographer's profile header
    homeCard(v) {
      const ps = pkgs(v).map(p => Number(p.price)), lo = ps.length ? Math.min(...ps) : 0, hi = ps.length ? Math.max(...ps) : 0, n = reviewsN(v);
      const rng = lo ? (lo === hi ? money(lo) : `${money(lo)} – ${money(hi).replace(/^\D*\s*/, '')}`) : '';
      return `<article class="phh-card" onclick="showPhotographerPage('${E(v.id)}')" role="link" tabindex="0" onkeydown="if(event.key==='Enter')showPhotographerPage('${E(v.id)}')">
        <div class="phh-banner">${v.banner || (v.images || [])[0] ? `<img alt="" loading="lazy" referrerpolicy="no-referrer" src="${getImageUrl(v.banner || v.images[0])}" onerror="this.onerror=null;this.remove()">` : ''}
          <svg class="phh-wave" viewBox="0 0 841 60" preserveAspectRatio="none" aria-hidden="true"><path class="o" d="M0 24C140 4 300 46 480 30S760 -2 841 10V60H0Z"/><path class="w" d="M0 40C140 20 300 62 480 46S760 14 841 26V60H0Z"/></svg></div>
        <div class="phh-body">
          <div class="phh-av">${v.image ? `<img alt="" loading="lazy" referrerpolicy="no-referrer" src="${getImageUrl(v.image)}" onerror="this.onerror=null;this.remove()">` : '<i class="fa-solid fa-camera" aria-hidden="true"></i>'}${v.verified ? '<i class="fa-solid fa-circle-check phh-vb" aria-hidden="true"></i>' : ''}</div>
          <div class="phh-id"><h3>${E(L(v.name))}${v.verified ? '<i class="fa-solid fa-circle-check phh-v" aria-hidden="true"></i>' : ''}</h3><p><i class="fa-solid fa-camera" aria-hidden="true"></i>${E(t('phgProRole', 'Professional Photographer'))}</p></div>
          ${favBtn(v.id, 'phh-fav')}
          <div class="phh-pill">${rng ? `<span><i class="fa-solid fa-tags" aria-hidden="true"></i><b>${rng}</b></span>` : ''}${rng && hasRating(v) ? '<em></em>' : ''}${hasRating(v) ? `<span><i class="fa-solid fa-star" aria-hidden="true"></i><b>${ratingNum(v)}</b>${n ? `<small>(${n} ${E(t('phgReviewsWord', 'Reviews'))})</small>` : ''}</span>` : ''}</div>
        </div></article>`;
    },
    renderHomeRow() {
      const row = document.getElementById('photographersRow'); if (!row) return;
      const rows = (CATALOG.photographers || []).slice().sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
      const sec = row.closest('.mb-8'); if (sec) sec.toggleAttribute('data-empty', !rows.length);
      row.innerHTML = rows.map(v => this.homeCard(v)).join('');
    },
    rerender() { const p = document.getElementById('photographerDetailPage'); if (p && p.dataset.pid) window.showPhotographerPage(p.dataset.pid, { render: true, relang: true }); },
  };

  // ---------- photographer page ----------
  window.showPhotographerPage = function (id, opts = {}) {
    const v = find(id); if (!v) return;
    if (window.DS_GUIDE && typeof dsBookable === 'function' && dsBookable(v.id)) dsFullMode();   // this photographer has the booking system switched on
    const old = document.getElementById('photographerDetailPage'); if (old) old.remove();
    const page = document.createElement('div'); page.id = 'photographerDetailPage'; page.className = 'page'; page.dataset.pid = v.id;
    const name = L(v.name), first = name.split(/\s+/)[0] || name;
    const port = (v.images || []).filter(Boolean), banner = v.banner || port[0] || v.image || '';
    const phone = v.phone ? String(v.phone).trim() : '', tel = phone.replace(/[^\d+]/g, ''), wa = waLink(v);
    const desc = L(v.fullDescription) || L(v.description), n = reviewsN(v), list = pkgs(v);
    const yrs = Number(v.experienceYears) || 0;
    const act = (cls, icon, label, a) => `<${a.href ? 'a' : 'button type="button"'} class="ph-act ${cls}" ${a.href ? `href="${E(a.href)}"` : ''} ${a.target ? 'target="_blank" rel="noopener"' : ''} ${a.on ? `onclick="${a.on}"` : ''}><i class="fa-${icon === 'whatsapp' ? 'brands' : 'solid'} fa-${icon}" aria-hidden="true"></i><span>${label}</span></${a.href ? 'a' : 'button'}>`;
    const tiles = port.slice(0, 4), more = port.length - tiles.length;
    window.__reviewPhotoSets = window.__reviewPhotoSets || {}; window.__reviewPhotoSets['ph_' + v.id] = port.slice();
    page.innerHTML = `
      <div class="min-h-screen pb-28 restaurant-lux rd rx ph">
        ${detailHero({ favId: v.id, images: banner ? [banner] : [], icon: 'fa-camera', back: 'closePhotographerPage()', cls: 'detail-gallery rx-hero ph-hero' }).replace('<div class="dh-track"', RX_WAVES + '<div class="dh-track"')}
        <div class="rx-sheet ph-sheet">
          <div class="rx-head ph-head">
            <div class="rx-logo ph-av">${v.image ? `<img alt="" referrerpolicy="no-referrer" src="${getImageUrl(v.image)}" onerror="this.onerror=null;this.remove()">` : '<i class="fa-solid fa-camera" aria-hidden="true"></i>'}${v.online !== false ? '<span class="ph-on" title="' + E(t('phgOnline', 'Online')) + '"></span>' : ''}</div>
            <div class="rx-id ph-id">
              <h1 class="rx-title ph-name">${E(name)}${v.verified ? `<i class="fa-solid fa-circle-check ph-ver" aria-label="${E(t('phgVerified', 'Verified'))}"></i>` : ''}</h1>
              ${hasRating(v) ? `<div class="rx-rate"><span class="rx-stars">${utils.renderStars(v.rating)}</span><b>${ratingNum(v)}</b>${n ? `<span class="rx-cnt">(${n} ${E(t('phgReviewsWord', 'Reviews'))})</span>` : ''}</div>` : ''}
              ${L(v.location) ? `<p class="rx-loc"><i class="fa-solid fa-location-dot" aria-hidden="true"></i>${E(L(v.location))}</p>` : ''}
            </div>
          </div>
          ${L(v.tagline) ? `<p class="ph-tag"><span>“${E(L(v.tagline))}”</span></p>` : ''}
          <div class="ph-acts">
            <button type="button" class="ph-book" onclick="phScrollTo('phPkgs')"><i class="fa-regular fa-calendar-check" aria-hidden="true"></i>${t('phgBookNow', 'Book Now')}</button>
            ${phone ? act('', 'phone', t('branchCall', 'Call'), { href: 'tel:' + tel }) : act('dis', 'phone', t('branchCall', 'Call'), {})}
            ${wa ? act('', 'whatsapp', t('phgChat', 'Chat'), { href: wa, target: 1 }) : act('dis', 'comment-dots', t('phgChat', 'Chat'), {})}
            ${act('', 'share-nodes', t('rdShare', 'Share'), { on: 'dhShare()' })}
          </div>
          ${desc || yrs ? `<section class="ph-about"><div class="ph-about-t">
              <h2 class="rx-h"><i class="fa-solid fa-camera" aria-hidden="true"></i>${E(t('phgAbout', 'About {name}').replace('{name}', first))}</h2>
              ${desc ? `<p class="rx-about" id="rxAbout">${E(desc)}</p><button type="button" class="rx-aboutmore" id="rxAboutMore" hidden onclick="rxAboutToggle()" data-more="${E(t('showMore', 'Show more'))}" data-less="${E(t('rxLess', 'Show less'))}">${t('showMore', 'Show more')}</button>` : ''}</div>
            ${yrs ? `<div class="ph-exp"><i class="fa-solid fa-camera" aria-hidden="true"></i><b>${yrs}+</b><span>${t('phgYearsExp', 'Years Experience')}</span></div>` : ''}</section>` : ''}
          ${port.length ? `<section class="ph-sec" id="phPort"><div class="ph-sec-h"><h2 class="rx-h">${t('phgPortfolio', 'Portfolio Gallery')}</h2><button type="button" class="ph-all" onclick="openLightboxSet('ph_${E(v.id)}',0)">${t('phgViewAll', 'View All')}<i class="fa-solid fa-arrow-right rtl-flip" aria-hidden="true"></i></button></div>
            <div class="ph-port">${tiles.map((u, i) => `<button type="button" class="ph-tile" onclick="openLightboxSet('ph_${E(v.id)}',${i})"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="${getImageUrl(u)}" onerror="this.onerror=null;this.parentNode.remove()">${i === tiles.length - 1 && more > 0 ? `<span class="ph-more">+${more}</span>` : ''}</button>`).join('')}</div></section>` : ''}
          <section class="ph-sec" id="phPkgs"><div class="ph-sec-h"><h2 class="rx-h">${t('phgPackages', 'Photography Packages')}</h2></div>
            ${list.length ? `<div class="ph-pk">${list.map(p => `<article class="ph-card">
                <div class="ph-card-img">${p.image ? `<img alt="" loading="lazy" referrerpolicy="no-referrer" src="${getImageUrl(p.image)}" onerror="this.onerror=null;this.remove()">` : '<i class="fa-solid fa-camera" aria-hidden="true"></i>'}</div>
                <h3>${E(L(p.name))}</h3>
                <ul>${pkgFeats(p).slice(0, 3).map(f => `<li><i class="fa-solid fa-check" aria-hidden="true"></i>${E(f)}</li>`).join('')}</ul>
                <b class="ph-price">${money(Number(p.price))}</b>
                <button type="button" class="ph-pbook" onclick="startPhotographerBooking('${E(v.id)}','${E(p.id)}')">${t('phgBookNow', 'Book Now')}</button></article>`).join('')}</div>`
              : `<div class="rd-empty"><i class="fa-solid fa-camera" aria-hidden="true"></i><p>${t('phgNoPackages', 'Packages will be available soon.')}</p></div>`}</section>
          <section class="ph-sec ph-why"><h2 class="rx-h">${E(t('phgWhy', 'Why Choose {name}?').replace('{name}', first))}</h2>
            <div class="ph-whys">${WHY.map(([k, en, ic]) => `<div class="ph-w"><span><i class="fa-solid fa-${ic}" aria-hidden="true"></i></span><b>${t(k, en)}</b></div>`).join('')}</div>
            <p class="ph-script">${t('phgScript', 'Capture More, Create Memories')}</p></section>
          <section class="ph-sec" id="phRev"><div class="ph-sec-h"><h2 class="rx-h">${t('phgReviewsH', 'Customer Reviews')}</h2><a class="ph-all" href="/reviews/">${t('phgViewAll', 'View All')}<i class="fa-solid fa-arrow-right rtl-flip" aria-hidden="true"></i></a></div>
            <div id="phRevList" class="rx-revs ph-revs"><div class="rx-load"><i class="fa-solid fa-spinner fa-spin"></i></div></div></section>
        </div>
        ${list.length ? `<button type="button" class="ph-float" onclick="phScrollTo('phPkgs')">${t('phgBookNow', 'Book Now')}<i class="fa-solid fa-arrow-right rtl-flip" aria-hidden="true"></i></button>` : ''}
      </div>`;
    document.getElementById('mainApp').appendChild(page);
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    page.classList.add('active'); if (!opts.relang) window.scrollTo(0, 0);
    routeToDetail('photographers', v.id, name, opts);
    requestAnimationFrame(() => { const a = document.getElementById('rxAbout'), b = document.getElementById('rxAboutMore'); if (a && b && a.scrollHeight > a.clientHeight + 2) b.hidden = false; });
    loadReviews(v);
  };
  window.closePhotographerPage = function () { const p = document.getElementById('photographerDetailPage'); if (p) p.remove(); nav.go('photographers'); };
  window.phScrollTo = (id) => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  async function loadReviews(v) {
    const box = document.getElementById('phRevList'); if (!box) return;
    let list = [];
    try { list = (await apiFetch(`/api/reviews?type=photographer&id=${v.id}`, {}, true)).reviews || []; } catch (e) { /* none */ }
    try { list = list.concat(await defaultReviewsFor('photographer', v.id)); } catch (e) { /* none */ }
    if (!document.getElementById('phRevList')) return;
    window.__reviewPhotoSets = window.__reviewPhotoSets || {};
    box.innerHTML = list.length ? list.slice(0, 6).map((rv, ri) => {
      const photos = rv.images && rv.images.length ? rv.images : (rv.image ? [rv.image] : []), key = `phrv_${v.id}_${ri}`; window.__reviewPhotoSets[key] = photos;
      const ini = (rv.name || 'G').trim().charAt(0).toUpperCase();
      return `<div class="rx-rv ph-rv"><div class="ph-rv-main"><div class="rx-rv-head"><div class="rx-rv-av">${rv.photoURL ? `<img src="${E(rv.photoURL)}" alt="">` : ini}</div>
        <div><span class="rx-rv-stars">${utils.renderStars(rv.rating)}</span><p class="rx-rv-name">${E(rv.name || t('guest'))}${reviewFlag(rv.nationality)}</p></div></div>
        ${L(rv.comment) ? `<p class="ph-rv-q">“${E(L(rv.comment))}”</p>` : ''}</div>
        ${photos.length ? `<button type="button" class="ph-rv-ph" onclick="openLightboxSet('${key}',0)"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="${getImageUrl(photos[0])}" onerror="this.onerror=null;this.parentNode.remove()"></button>` : ''}</div>`;
    }).join('') : `<p class="rx-nores">${t('phgNoReviews', 'No reviews yet.')}</p>`;
  }

  // ---------- booking ----------
  const todayPlus = (n) => utils.addDays(utils.todayIso(), n);
  window.startPhotographerBooking = function (pid, pkgId) {
    if (!authToken) { auth.require(() => startPhotographerBooking(pid, pkgId), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
    const v = find(pid), pk = v && pkgs(v).find(x => x.id === pkgId); if (!pk) return;
    state.currentPhotographer = { v, pk };
    state.bookingDraft = { name: currentUser?.displayName || currentUser?.name || '', email: currentUser?.email || '', phone: (currentUser?.countryCode || '') + (currentUser?.phone || ''), participants: 2, payment: 'card', date: todayPlus(1), time: '09:00', place: '', requests: '' };
    renderPhotographerBookingStep(2);
  };
  window.renderPhotographerBookingStep = function (step) {
    state.bookingStep = step;
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const ex = document.getElementById('photographerBookingFlowPage'); if (ex) ex.remove();
    const c = state.currentPhotographer, d = state.bookingDraft, subtotal = Number(c.pk.price), q = bkQuote('photographer', subtotal, planOf('photographer')), total = q.total, taxes = q.tax + q.fee;
    const page = document.createElement('div'); page.id = 'photographerBookingFlowPage'; page.className = 'page bk-flow';
    const pkName = L(c.pk.name);
    const summary = bkSummary({ img: c.pk.image || c.v.image || c.v.banner, title: E(L(c.v.name)), sub: `${E(pkName)} · ${E(utils.formatDate(d.date))}`, total,
      rows: [[E(pkName), money(subtotal)], [t('taxesFeesLabel'), `<span data-bk-tax>${money(taxes)}</span>`]] });
    let main = '';
    if (step === 2) {
      main = `${bkGuestCard()}
        <form id="bkForm" onsubmit="event.preventDefault();phSaveDraft();renderPhotographerBookingStep(3)">
          ${bkCard('fa-camera', t('phgYourSession', 'Your photo session'), `
            <div class="nl-pick"><b>${E(pkName)}</b><small>${E(pkgFeats(c.pk).join(' · '))}</small><small>${money(subtotal)}</small></div>
            ${bkDateField('phDate', t('dateLabel'), d.date)}
            <label class="bk-lbl" for="phTime">${t('phgTime', 'Preferred start time')}</label><input id="phTime" type="time" class="bk-input" value="${E(d.time)}" required>
            ${bkCounter('fa-user-group', t('phgPeople', 'People in the photos'), 'phPeople', String(d.participants), 'phPeopleStep(-1)', 'phPeopleStep(1)')}
            <label class="bk-lbl" for="phPlace">${t('phgPlace', 'Meeting point / hotel')}</label><input id="phPlace" type="text" class="bk-input" maxlength="160" value="${E(d.place)}" placeholder="${E(t('phgPlacePh', 'Hotel name or beach'))}">`)}
          ${bkCard('fa-pen', t('specialRequestsLabel', 'Special requests'), `<textarea id="bkRequests" class="bk-input" rows="3" maxlength="500" placeholder="${E(t('phgRequestsPh', 'Outfits, locations, ideas… (optional)'))}">${E(d.requests || '')}</textarea>`)}
        </form>
        <div class="bk-bar"><div class="bk-bar-total"><small>${t('totalLabel')}</small><b>${money(total)}</b></div>
          <button type="submit" form="bkForm" class="btn-violet bk-cta">${t('continueBtn')}<i class="fa-solid fa-arrow-right rtl-flip" aria-hidden="true"></i></button></div>`;
    } else {
      main = `${bkCard('fa-coins', t('choosePaymentOptionLabel'), paymentPlanSelector(subtotal, 'photographer'))}
        ${bkCard('fa-credit-card', t('paymentMethodHeader'), paymentMethodsBlock(d.payment, 'setPhotographerPaymentMethod'))}
        <div class="bk-bar"><button onclick="payAndConfirmPhotographer(${subtotal})" id="photographerPayBtn" class="btn-violet bk-cta bk-cta-wide"><i class="fa-solid fa-lock" aria-hidden="true"></i>${payBtnLabel('photographer', subtotal)}</button></div>`;
    }
    page.innerHTML = bkShell({ step, main, side: summary, backAction: step === 2 ? 'closePhotographerBooking()' : 'renderPhotographerBookingStep(2)', title: step === 2 ? t('bookingDetailsHeader') : t('paymentStepLabel') });
    document.getElementById('mainApp').appendChild(page); page.classList.add('active'); window.scrollTo(0, 0);
  };
  window.phSaveDraft = function () {
    const d = state.bookingDraft, g = (i) => document.getElementById(i);
    if (g('phDate')) d.date = g('phDate').dataset.value || d.date; if (g('phTime')) d.time = g('phTime').value || d.time; if (g('phPlace')) d.place = g('phPlace').value; if (g('bkRequests')) d.requests = g('bkRequests').value;
  };
  window.phPeopleStep = function (delta) { const d = state.bookingDraft, v = d.participants + delta; if (v < 1 || v > 20) return; phSaveDraft(); d.participants = v; renderPhotographerBookingStep(2); };
  window.setPhotographerPaymentMethod = function (m) { state.bookingDraft.payment = m; renderPhotographerBookingStep(3); };
  window.closePhotographerBooking = function () { const p = document.getElementById('photographerBookingFlowPage'); if (p) p.remove(); showPhotographerPage(state.currentPhotographer.v.id); };
  window.payAndConfirmPhotographer = async function (subtotal) {
    await loadBkPricing(); const c = state.currentPhotographer, d = state.bookingDraft; const total = bkQuote('photographer', subtotal, planOf('photographer')).total;
    if (!authToken) { auth.require(() => payAndConfirmPhotographer(subtotal), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
    const btn = document.getElementById('photographerPayBtn'); btn.disabled = true; btn.innerHTML = 'Processing…';
    const orderId = utils.generateId();
    try {
      const bookingData = { id: orderId, type: 'photographer', photographerId: c.v.id, packageId: c.pk.id, quantity: 1,
        title: `${L(c.v.name)} — ${L(c.pk.name)}`, category: L(c.pk.name), image: getImageUrl(c.v.image || c.v.banner), name: d.name, email: d.email, phone: d.phone, date: d.date, time: d.time, place: d.place || '', requests: d.requests || '',
        participants: d.participants, payment: d.payment, total, paymentPlan: planOf('photographer'), currency: 'EGP', priceFormatted: money(total), status: 'pending_payment', reviewed: false, createdAt: new Date().toISOString() };
      await apiFetch('/api/user/bookings', { method: 'POST', body: JSON.stringify({ booking: bookingData }) });
      const ok = await processKashierPayment(orderId, amountDueNow('photographer', subtotal), 'EGP', btn);
      if (!ok) { btn.disabled = false; btn.innerHTML = payBtnLabel('photographer', subtotal); return; }
      bookingData.status = 'completed'; state.bookings.unshift(bookingData); bookings.render(); renderBookingConfirmation(bookingData);
    } catch (e) { toast('Payment error: ' + e.message, 'error'); btn.disabled = false; btn.innerHTML = t('payNowBtn'); }
  };
})();
