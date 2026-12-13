/* Discover Sharm — Nightlife: discos / clubs / beach parties, their events, and ticket / table booking.
 * Data: CATALOG.nightlife = venues; each venue has events[] { id, title, date, doorsOpen, startTime, lineup, description, dressCode, minAge,
 * tickets[] { id, type: 'ticket'|'table', name, price, seats, capacity, perks } }.
 * The server (database) decides price, date and the places left; this file only shows them and collects the booking. */
(function () {
  const E = (v) => esc(String(v == null ? '' : v));
  const L = (v) => (v && typeof v === 'object') ? (v[I18N.get()] || v.en || v.ar || '') : (v || '');
  const TYPES = [['all', 'nlAll', 'All', 'fa-glass-cheers'], ['disco', 'nlDisco', 'Discos', 'fa-record-vinyl'], ['club', 'nlClub', 'Clubs', 'fa-music'], ['beach', 'nlBeach', 'Beach parties', 'fa-umbrella-beach'], ['lounge', 'nlLounge', 'Lounges & bars', 'fa-martini-glass-citrus']];
  const ui = { type: 'all', when: 'all' };
  const pad = (n) => String(n).padStart(2, '0'), iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  // dates a guest can book: a one-off event = its date (if not past); a weekly event = the next 6 matching weekdays
  const occ = (ev) => {
    const today = utils.todayIso();
    if (ev.repeat === 'weekly') { const wd = Number(ev.weekday); if (!(wd >= 0 && wd <= 6) || ev.weekday === '' || ev.weekday == null) return []; const d = new Date(today + 'T12:00:00'); d.setDate(d.getDate() + ((wd - d.getDay() + 7) % 7)); const r = []; for (let i = 0; i < 6; i++) { r.push(iso(d)); d.setDate(d.getDate() + 7); } return r; }
    return /^\d{4}-\d{2}-\d{2}$/.test(ev.date || '') && ev.date >= today ? [ev.date] : [];
  };
  const upcoming = (v) => (v.events || []).filter(ev => occ(ev).length).sort((a, b) => (occ(a)[0] + (a.startTime || '')).localeCompare(occ(b)[0] + (b.startTime || '')));
  const AR_WD = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];   // "كل يوم أحد" (no "ال")
  const wdName = (n) => I18N.get() === 'ar' ? AR_WD[Number(n)] : new Date(2023, 0, 1 + Number(n), 12).toLocaleDateString(I18N.get(), { weekday: 'long' });   // 2023-01-01 was a Sunday
  const pick = {};                                                                                       // chosen date per weekly event
  const minPrice = (v) => { const p = upcoming(v).flatMap(ev => (ev.tickets || []).map(tk => Number(tk.price)).filter(x => x > 0)); return p.length ? Math.min(...p) : 0; };
  const hhmm = (s) => { if (!/^\d{1,2}:\d{2}/.test(s || '')) return ''; const [h, m] = s.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString(I18N.get() === 'ar' ? 'ar-EG' : undefined, { hour: 'numeric', minute: '2-digit' }); };
  const dateBits = (d) => { const x = new Date(d + 'T12:00:00'); const loc = I18N.get(); return { day: x.getDate(), mon: x.toLocaleDateString(loc, { month: 'short' }), wd: x.toLocaleDateString(loc, { weekday: 'long' }) }; };
  const typeLabel = (k) => { const r = TYPES.find(x => x[0] === k); return r ? t(r[1], r[2]) : t('nlNightlife', 'Nightlife'); };

  async function availability(id) {   // tickets already taken: { "eventId|ticketId": n }
    try { const r = await apiFetch('/api/nightlife/availability?id=' + encodeURIComponent(id)); return r && typeof r === 'object' && !r.error ? r : {}; } catch (e) { return {}; }
  }
  const left = (tk, ev, sold, date) => { const cap = Number(tk.capacity) || 0; if (tk.soldOut || ev.soldOut) return 0; return cap > 0 ? Math.max(0, cap - (Number(sold[ev.id + '|' + tk.id + '|' + date]) || 0)) : Infinity; };

  window.nightlifeUi = {
    card(v) {
      const next = upcoming(v)[0], from = minPrice(v);
      return lcCard({ click: `showNightlifePage('${E(v.id)}')`, img: getImageUrl(v.image), badge: typeLabel(v.venueType), loc: E(L(v.location)), title: E(L(v.name)),
        meta: [next ? ['fa-regular fa-calendar', `${next.repeat === 'weekly' ? E(t('nlEvery', 'Every {d}').replace('{d}', wdName(next.weekday))) : E(utils.formatDate(occ(next)[0]))}${next.startTime ? ' · ' + E(hhmm(next.startTime)) : ''}`] : ['fa-regular fa-calendar', t('nlNoEvents', 'No upcoming events')], L(next && next.title) ? ['fa-solid fa-music', E(L(next.title))] : null],
        from: from ? t('fromLabel', 'From') : '', price: from ? utils.formatPrice(from) : '', cta: t('nlView', 'View events') });
    },
    render() {
      const list = document.getElementById('nightlifeList'); if (!list) return;
      const tb = document.getElementById('nightlifeToolbar');
      if (tb) tb.innerHTML = TYPES.map(([k, key, en, ic]) => `<button type="button" class="nl-chip ${ui.type === k ? 'on' : ''}" onclick="nightlifeUi.setType('${k}')"><i class="fa-solid ${ic}" aria-hidden="true"></i>${t(key, en)}</button>`).join('')
        + `<button type="button" class="nl-chip nl-chip-when ${ui.when === 'week' ? 'on' : ''}" onclick="nightlifeUi.toggleWeek()"><i class="fa-regular fa-calendar" aria-hidden="true"></i>${t('nlThisWeek', 'This week')}</button>`;
      const today = utils.todayIso(), end = utils.addDays(today, 7);
      let rows = (CATALOG.nightlife || []).filter(v => ui.type === 'all' || v.venueType === ui.type);
      if (ui.when === 'week') rows = rows.filter(v => upcoming(v).some(ev => occ(ev)[0] <= end));
      rows.sort((a, b) => { const x = upcoming(a)[0], y = upcoming(b)[0]; return (x ? occ(x)[0] : '9999').localeCompare(y ? occ(y)[0] : '9999'); });
      const c = document.getElementById('nightlifeCount'); if (c) c.textContent = rows.length;
      list.innerHTML = rows.length ? `<div class="lc-grid">${rows.map(v => this.card(v)).join('')}</div>`
        : `<div class="rd-empty"><i class="fa-solid fa-champagne-glasses" aria-hidden="true"></i><p>${t('nlEmpty', 'No venues yet — check back soon.')}</p></div>`;
    },
    setType(k) { ui.type = k; this.render(); },
    toggleWeek() { ui.when = ui.when === 'week' ? 'all' : 'week'; this.render(); },
  };

  // ---------- venue page ----------
  window.showNightlifePage = async function (id, opts = {}) {
    const v = (CATALOG.nightlife || []).find(x => x.id === id); if (!v) return;
    const old = document.getElementById('nightlifeDetailPage'); if (old) old.remove();
    const page = document.createElement('div'); page.id = 'nightlifeDetailPage'; page.className = 'page';
    const imgs = (v.images && v.images.length ? v.images : [v.image]).filter(Boolean), gallery = imgs.length ? imgs : [PLACEHOLDER_IMG];
    const phone = v.phone ? String(v.phone).trim() : '', tel = phone.replace(/[^\d+]/g, '');
    const coords = v.coordinates && v.coordinates.lat && v.coordinates.lng ? v.coordinates : null, mapUrl = v.google_maps_url || (coords ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}` : '');
    const desc = L(v.fullDescription) || L(v.description), address = v.address_full || L(v.location) || '';
    const evs = upcoming(v);
    const draw = (sold) => {
      const evHtml = evs.length ? evs.map(ev => {
        const dates = occ(ev), weekly = ev.repeat === 'weekly', sel = dates.includes(pick[ev.id]) ? pick[ev.id] : dates[0];
        const b = dateBits(sel), tks = (ev.tickets || []).filter(tk => Number(tk.price) > 0);
        const allGone = tks.length && tks.every(tk => left(tk, ev, sold, sel) <= 0);
        return `<article class="nl-ev ${allGone ? 'is-gone' : ''}">
          <div class="nl-date ${weekly ? 'is-weekly' : ''}"><b>${b.day}</b><span>${E(b.mon)}</span></div>
          <div class="nl-ev-main">
            <h4>${E(L(ev.title))}</h4>
            ${weekly ? `<p class="nl-every"><i class="fa-solid fa-rotate" aria-hidden="true"></i>${E(t('nlEvery', 'Every {d}').replace('{d}', wdName(ev.weekday)))}</p>
              <div class="nl-dates" role="group">${dates.map(d => { const x = dateBits(d); return `<button type="button" class="nl-dchip ${d === sel ? 'on' : ''}" onclick="nlPickDate('${E(ev.id)}','${d}')"><b>${x.day}</b> ${E(x.mon)}</button>`; }).join('')}</div>` : ''}
            <p class="nl-when"><i class="fa-regular fa-clock" aria-hidden="true"></i>${E(b.wd)}${ev.doorsOpen ? ' · ' + t('nlDoors', 'Doors') + ' ' + E(hhmm(ev.doorsOpen)) : ''}${ev.startTime ? ' · ' + t('nlStarts', 'Starts') + ' ' + E(hhmm(ev.startTime)) : ''}</p>
            ${L(ev.lineup) ? `<p class="nl-line"><i class="fa-solid fa-music" aria-hidden="true"></i>${E(L(ev.lineup))}</p>` : ''}
            ${L(ev.description) ? `<p class="nl-desc">${E(L(ev.description))}</p>` : ''}
            <p class="nl-facts">${Number(ev.minAge) ? `<span><i class="fa-solid fa-id-card" aria-hidden="true"></i>${E(ev.minAge)}+</span>` : ''}${L(ev.dressCode) ? `<span><i class="fa-solid fa-shirt" aria-hidden="true"></i>${E(L(ev.dressCode))}</span>` : ''}</p>
            <div class="nl-tickets">${tks.map(tk => {
              const n = left(tk, ev, sold, sel), gone = n <= 0, few = n > 0 && n <= 10;
              return `<div class="nl-tk ${gone ? 'is-gone' : ''}"><div class="nl-tk-info"><b>${tk.type === 'table' ? '<i class="fa-solid fa-chair" aria-hidden="true"></i> ' : '<i class="fa-solid fa-ticket" aria-hidden="true"></i> '}${E(L(tk.name))}</b>
                <small>${tk.type === 'table' && Number(tk.seats) ? t('nlSeats', 'Up to {n} guests').replace('{n}', E(tk.seats)) + (L(tk.perks) ? ' · ' : '') : ''}${E(L(tk.perks))}</small>
                ${few ? `<small class="nl-few">${t('nlFew', 'Only {n} left').replace('{n}', n)}</small>` : ''}</div>
                <div class="nl-tk-buy"><b>${utils.formatPrice(Number(tk.price))}</b><button type="button" class="nl-book" ${gone ? 'disabled' : ''} onclick="startNightlifeBooking('${E(v.id)}','${E(ev.id)}','${E(tk.id)}','${sel}')">${gone ? t('nlSoldOut', 'Sold out') : t('nlBook', 'Book')}</button></div></div>`;
            }).join('')}</div>
          </div></article>`;
      }).join('') : `<div class="rd-empty"><i class="fa-solid fa-calendar-xmark" aria-hidden="true"></i><p>${t('nlNoEventsLong', 'No upcoming events right now. Check back soon.')}</p></div>`;
      const el = page.querySelector('#nlEvents'); if (el) el.innerHTML = evHtml;
    };
    const infoRows = `${v.openHours ? `<div class="rd-row"><i class="fa-regular fa-clock" aria-hidden="true"></i><div><small>${t('rdHours', 'Opening hours')}</small><p>${E(L(v.openHours))}</p></div></div>` : ''}
      ${address ? `<div class="rd-row"><i class="fa-solid fa-location-dot" aria-hidden="true"></i><div><small>${t('rdAddress', 'Address')}</small><p>${E(address)}</p></div></div>` : ''}
      ${phone ? `<div class="rd-row"><i class="fa-solid fa-phone" aria-hidden="true"></i><div><small>${t('phPhoneNumber', 'Phone number')}</small><p dir="ltr" style="text-align:start"><a href="tel:${E(tel)}">${E(phone)}</a></p></div></div>` : ''}`;
    const actions = [phone ? `<a class="rd-act rd-act-main" href="tel:${E(tel)}" aria-label="${t('branchCall', 'Call')}"><i class="fa-solid fa-phone"></i><span class="rd-sr">${t('branchCall', 'Call')}</span></a>` : '',
      mapUrl ? `<a class="rd-act ${phone ? '' : 'rd-act-main'}" href="${E(mapUrl)}" target="_blank" rel="noopener" aria-label="${t('branchDirections', 'Directions')}"><i class="fa-solid fa-location-arrow"></i><span class="rd-sr">${t('branchDirections', 'Directions')}</span></a>` : '',
      `<button type="button" class="rd-act" onclick="dhShare()" aria-label="${t('rdShare', 'Share')}"><i class="fa-solid fa-share-nodes"></i><span class="rd-sr">${t('rdShare', 'Share')}</span></button>`].join('');
    page.innerHTML = `
      <div class="min-h-screen pb-28 restaurant-lux rd nl" style="background:var(--bg-card)">
        ${detailHero({ favId: v.id, images: imgs, icon: 'fa-champagne-glasses', back: 'closeNightlifePage()', cls: 'detail-gallery rd-hero' })}
        ${renderPhotoGrid(gallery)}
        <div class="detail-layout">
          <div class="detail-main relative -mt-6 rounded-t-[28px] p-5 rd-main" style="background:var(--bg-card)">
            <header class="rd-head"><div class="rd-badges"><span class="rd-badge"><i class="fa-solid fa-champagne-glasses"></i>${E(typeLabel(v.venueType))}</span></div>
              <h1 class="rd-title">${E(L(v.name))}</h1>${L(v.location) ? `<p class="rd-loc"><i class="fa-solid fa-location-dot" aria-hidden="true"></i>${E(L(v.location))}</p>` : ''}</header>
            <div class="rd-actions">${actions}</div>
            ${desc ? `<section class="rd-sec" id="rd-about"><h3 class="rd-h">${t('aboutPlace', 'About')}</h3><p class="rd-about">${E(desc)}</p></section>` : ''}
            ${infoRows.trim() ? `<section class="rd-sec rd-info-m" id="rd-info"><h3 class="rd-h">${t('rdAddress', 'Info')}</h3><div class="rd-card">${infoRows}</div></section>` : ''}
            <section class="rd-sec" id="rd-events"><h3 class="rd-h">${t('nlUpcoming', 'Upcoming events')}${evs.length ? `<em>${evs.length}</em>` : ''}</h3><div id="nlEvents" class="nl-events"></div></section>
          </div>
          <aside class="detail-sidebar"><div class="detail-sidebar-card rd-side"><p class="rd-side-title">${E(L(v.name))}</p>${infoRows}<div class="rd-actions rd-actions-side">${actions}</div></div></aside>
        </div>
      </div>`;
    document.getElementById('mainApp').appendChild(page);
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    page.classList.add('active'); window.scrollTo(0, 0);
    routeToDetail('nightlife', v.id, L(v.name), opts);
    let lastSold = {}; window.nlPickDate = (eid, d) => { pick[eid] = d; draw(lastSold); };
    draw({});                                   // show at once, then refine with the live "places left"
    availability(v.id).then(s => { lastSold = s; draw(s); });
  };
  window.closeNightlifePage = function () { const p = document.getElementById('nightlifeDetailPage'); if (p) p.remove(); nav.go('nightlife'); };

  // ---------- booking ----------
  const find = (venueId, eventId, ticketId) => { const v = (CATALOG.nightlife || []).find(x => x.id === venueId), ev = v && (v.events || []).find(e => e.id === eventId), tk = ev && (ev.tickets || []).find(x => x.id === ticketId); return v && ev && tk ? { v, ev, tk } : null; };
  window.startNightlifeBooking = async function (venueId, eventId, ticketId, date) {
    if (!authToken) { auth.require(() => startNightlifeBooking(venueId, eventId, ticketId, date), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
    const hit = find(venueId, eventId, ticketId); if (!hit) return;
    date = date || occ(hit.ev)[0]; if (!date) return;
    const sold = await availability(venueId), rest = left(hit.tk, hit.ev, sold, date);
    if (rest <= 0) { toast(t('nlSoldOut', 'Sold out'), 'error'); return; }
    state.currentNightlife = { ...hit, date, rest: Math.min(20, rest === Infinity ? 20 : rest) };
    state.bookingDraft = { name: currentUser?.displayName || currentUser?.name || '', email: currentUser?.email || '', phone: (currentUser?.countryCode || '') + (currentUser?.phone || ''), quantity: 1, payment: 'card', date };
    renderNightlifeBookingStep(2);
  };
  const sub = () => { const c = state.currentNightlife; return Number(c.tk.price) * state.bookingDraft.quantity; };
  window.renderNightlifeBookingStep = function (step) {
    state.bookingStep = step;
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const ex = document.getElementById('nightlifeBookingFlowPage'); if (ex) ex.remove();
    const c = state.currentNightlife, d = state.bookingDraft, subtotal = sub(), q = bkQuote('nightlife', subtotal, planOf('nightlife')), taxes = q.tax + q.fee, total = q.total;
    const page = document.createElement('div'); page.id = 'nightlifeBookingFlowPage'; page.className = 'page bk-flow';
    const evTitle = L(c.ev.title), tkName = L(c.tk.name);
    const summary = bkSummary({ img: c.v.image, title: E(L(c.v.name)), sub: `${E(evTitle)} · ${E(utils.formatDate(c.date))}${c.ev.startTime ? ' · ' + E(hhmm(c.ev.startTime)) : ''}`, total,
      rows: [[`${E(tkName)} × ${d.quantity}`, utils.formatPrice(subtotal)], [t('taxesFeesLabel'), `<span data-bk-tax>${utils.formatPrice(taxes)}</span>`]] });
    let main = '';
    if (step === 2) {
      main = `${bkGuestCard()}
        <form id="bkForm" onsubmit="event.preventDefault();renderNightlifeBookingStep(3)">
          ${bkCard('fa-champagne-glasses', t('nlYourNight', 'Your night'), `
            <div class="nl-pick"><b>${E(evTitle)}</b><small>${E(utils.formatDate(c.date))}${c.ev.startTime ? ' · ' + E(hhmm(c.ev.startTime)) : ''}</small><small>${E(tkName)} — ${utils.formatPrice(Number(c.tk.price))}${c.tk.type === 'table' && Number(c.tk.seats) ? ' · ' + t('nlSeats', 'Up to {n} guests').replace('{n}', E(c.tk.seats)) : ''}</small></div>
            ${bkCounter(c.tk.type === 'table' ? 'fa-chair' : 'fa-ticket', c.tk.type === 'table' ? t('nlTablesCount', 'Tables') : t('nlTicketsCount', 'Tickets'), 'nlQty', String(d.quantity), 'nightlifeQty(-1)', 'nightlifeQty(1)')}
            ${Number(c.ev.minAge) ? `<p class="bk-note"><i class="fa-solid fa-id-card" aria-hidden="true"></i><span>${t('nlAgeNote', 'Guests must be {n}+ and carry a photo ID.').replace('{n}', E(c.ev.minAge))}</span></p>` : ''}`)}
          ${bkCard('fa-pen', t('specialRequestsLabel', 'Special requests'), `<textarea id="bkRequests" class="bk-input" rows="3" maxlength="500" placeholder="${t('nlRequestsPh', 'Birthday, bottle service, seating wishes… (optional)')}">${E(d.requests || '')}</textarea>`)}
        </form>
        <div class="bk-bar"><div class="bk-bar-total"><small>${t('totalLabel')}</small><b>${utils.formatPrice(total)}</b></div>
          <button type="submit" form="bkForm" class="btn-violet bk-cta">${t('continueBtn')}<i class="fa-solid fa-arrow-right rtl-flip" aria-hidden="true"></i></button></div>`;
    } else {
      main = `${bkCard('fa-coins', t('choosePaymentOptionLabel'), paymentPlanSelector(subtotal, 'nightlife'))}
        ${bkCard('fa-credit-card', t('paymentMethodHeader'), paymentMethodsBlock(d.payment, 'setNightlifePaymentMethod'))}
        <div class="bk-bar"><button onclick="payAndConfirmNightlife(${subtotal})" id="nightlifePayBtn" class="btn-violet bk-cta bk-cta-wide"><i class="fa-solid fa-lock" aria-hidden="true"></i>${payBtnLabel('nightlife', subtotal)}</button></div>`;
    }
    page.innerHTML = bkShell({ step, main, side: summary, backAction: step === 2 ? 'closeNightlifeBooking()' : 'renderNightlifeBookingStep(2)', title: step === 2 ? t('bookingDetailsHeader') : t('paymentStepLabel') });
    document.getElementById('mainApp').appendChild(page); page.classList.add('active'); window.scrollTo(0, 0);
  };
  window.nightlifeQty = function (delta) {
    const c = state.currentNightlife, d = state.bookingDraft, v = d.quantity + delta;
    if (v < 1) return; if (v > c.rest) { toast(t('nlFew', 'Only {n} left').replace('{n}', c.rest), 'error'); return; }
    d.requests = (document.getElementById('bkRequests') || {}).value ?? d.requests; d.quantity = v; renderNightlifeBookingStep(2);
  };
  window.setNightlifePaymentMethod = function (m) { state.bookingDraft.payment = m; renderNightlifeBookingStep(3); };
  window.closeNightlifeBooking = function () { const p = document.getElementById('nightlifeBookingFlowPage'); if (p) p.remove(); showNightlifePage(state.currentNightlife.v.id); };
  // the shared "pay in full / deposit" selector re-renders through bkRefresh(); the nightlife flow is part of that list (see booking.js)
  window.payAndConfirmNightlife = async function (subtotal) {
    await loadBkPricing(); const c = state.currentNightlife, d = state.bookingDraft; const total = bkQuote('nightlife', subtotal, planOf('nightlife')).total;
    if (!authToken) { auth.require(() => payAndConfirmNightlife(subtotal), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
    const btn = document.getElementById('nightlifePayBtn'); btn.disabled = true; btn.innerHTML = 'Processing…';
    const orderId = utils.generateId();
    try {
      const bookingData = { id: orderId, type: 'nightlife', nightlifeId: c.v.id, eventId: c.ev.id, ticketId: c.tk.id, quantity: d.quantity,
        title: `${L(c.v.name)} — ${L(c.ev.title)}`, category: L(c.tk.name), image: getImageUrl(c.v.image), name: d.name, email: d.email, phone: d.phone, date: c.date, requests: d.requests || '',
        participants: d.quantity, payment: d.payment, total, paymentPlan: planOf('nightlife'), currency: 'EGP', priceFormatted: utils.formatPrice(total), status: 'pending_payment', reviewed: false, createdAt: new Date().toISOString() };
      await apiFetch('/api/user/bookings', { method: 'POST', body: JSON.stringify({ booking: bookingData }) });
      const ok = await processKashierPayment(orderId, amountDueNow('nightlife', subtotal), 'EGP', btn);
      if (!ok) { btn.disabled = false; btn.innerHTML = payBtnLabel('nightlife', subtotal); return; }
      bookingData.status = 'completed'; state.bookings.unshift(bookingData); bookings.render(); renderBookingConfirmation(bookingData);
    } catch (e) {
      const sold = /sold|places left|Not enough/i.test(e.message || '');
      toast(sold ? t('nlSoldOutMsg', 'Sorry — these places just sold out.') : 'Payment error: ' + e.message, 'error');
      btn.disabled = false; btn.innerHTML = t('payNowBtn');
    }
  };
})();
