// rating helpers: items without a rating yet (new listings) show nothing instead of "NaN" / "undefined"
const hasRating = (o) => Number(o && o.rating) > 0;
const ratingNum = (o) => Number(o.rating).toFixed(1);
const reviewsN = (o) => Number(o && o.reviews) || 0;
const ratingChip = (o) => hasRating(o) ? `<div class="detail-sidebar-rating"><i class="fa-solid fa-star text-gold-400"></i> ${ratingNum(o)}${reviewsN(o) ? ` <span>(${reviewsN(o)})</span>` : ''}</div>` : '';
const ratingRow = (o, cls = '') => hasRating(o) ? `<div class="flex items-center gap-2 text-sm mb-1 ${cls}">${utils.renderStars(o.rating)}<span class="text-xs">${ratingNum(o)}${reviewsN(o) ? ` (${reviewsN(o)} ${t('reviewsCountSuffix')})` : ''}</span></div>` : '';
// ==================== PAYMENT & BOOKING ====================
// Desktop-only Booking.com/GetYourGuide-style photo mosaic: one big photo
// plus smaller ones, with a "+N Photos" overlay if there are more than fit.
// Adapts to how many photos actually exist so there's never an empty cell.
// Clicking any cell opens the full lightbox gallery (see openLightbox below).
function renderPhotoGrid(images) {
  const list = (images && images.length ? images : [images]).filter(Boolean);
  window.__lightboxImages = list;
  const cell = (img, i, extra = '') => `
    <div class="photo-grid-cell ${extra}" onclick="openLightbox(${i})">
      <img src="${getImageUrl(img)}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'" alt="">
    </div>`;
  if (list.length <= 1) {
    return `<div class="photo-grid photo-grid-1">${cell(list[0], 0, 'photo-grid-main')}</div>`;
  }
  if (list.length === 2) {
    return `<div class="photo-grid photo-grid-2">${list.map((img, i) => cell(img, i)).join('')}</div>`;
  }
  if (list.length === 3) {
    return `<div class="photo-grid photo-grid-3">${cell(list[0], 0, 'photo-grid-main')}${list.slice(1).map((img, i) => cell(img, i + 1)).join('')}</div>`;
  }
  const shown = list.slice(0, 5);
  const remaining = list.length - shown.length;
  const cells = shown.map((img, i) => `
    <div class="photo-grid-cell ${i === 0 ? 'photo-grid-main' : ''}" onclick="openLightbox(${i})">
      <img src="${getImageUrl(img)}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'" alt="">
      ${(i === shown.length - 1 && remaining > 0) ? `<div class="photo-grid-more"><i class="fa-solid fa-images"></i> ${t('morePhotosLabel').replace('{n}', remaining)}</div>` : ''}
    </div>`).join('');
  return `<div class="photo-grid photo-grid-5">${cells}</div>`;
}

let __lightboxIndex = 0;
function openLightbox(index) {
  const imgs = window.__lightboxImages || [];
  if (!imgs.length) return;
  __lightboxIndex = index;
  renderLightbox();
  document.getElementById('photoLightbox').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}
// Opens a lightbox for a photo set stored by loadReviews() under a safe key
// (avoids inlining large base64 image data into an onclick="" attribute,
// which used to break the HTML — quotes inside the data corrupted the markup).
function openLightboxSet(key, index) {
  const set = (window.__reviewPhotoSets || {})[key];
  if (!set || !set.length) return;
  window.__lightboxImages = set;
  openLightbox(index);
}
function closeLightbox() {
  document.getElementById('photoLightbox').classList.add('hidden');
  document.body.style.overflow = '';
}
function lightboxStep(dir) {
  const imgs = window.__lightboxImages || [];
  if (!imgs.length) return;
  __lightboxIndex = (__lightboxIndex + dir + imgs.length) % imgs.length;
  renderLightbox();
}
function renderLightbox() {
  const imgs = window.__lightboxImages || [];
  const img = document.getElementById('lightboxImage');
  if (img) img.src = getImageUrl(imgs[__lightboxIndex]);
  const counter = document.getElementById('lightboxCounter');
  if (counter) counter.textContent = `${__lightboxIndex + 1} / ${imgs.length}`;
}
// swipe left / right in the lightbox (touch screens)
(function () {
  let x0 = null, y0 = 0;
  document.addEventListener('touchstart', (e) => { const b = document.getElementById('photoLightbox'); if (!b || b.classList.contains('hidden') || !b.contains(e.target)) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) lightboxStep(dx < 0 ? 1 : -1);
  }, { passive: true });
})();
document.addEventListener('keydown', (e) => {
  const box = document.getElementById('photoLightbox');
  if (!box || box.classList.contains('hidden')) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') lightboxStep(-1);
  if (e.key === 'ArrowRight') lightboxStep(1);
});

async function submitContactForm(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  const name = document.getElementById('contactName').value;
  const email = document.getElementById('contactEmail').value;
  const message = document.getElementById('contactMessage').value;
  if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
  try {
    if (!navigator.onLine && window.DS_OUTBOX && await DS_OUTBOX.add('contact', { name, email, message })) {
      toast(t('pwaQueued'), 'info'); e.target.reset(); return;
    }
    await apiFetch('/api/contact', { method: 'POST', body: JSON.stringify({ name, email, message }) }, true);
    toast(t('messageSentSuccess'), 'success');
    e.target.reset();
  } catch (err) {
    toast(err.message || t('errCouldNotSendMessage'), 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Send Message'; }
  }
}

// ---- document uploads shared by the partner and the seller (affiliate) applications ----
// Each group has zones (a container id + its slots); files are kept as data-URLs; images are shrunk before upload so the request stays small.
const DS_DOCS = {
  partner: { store: {}, req: ['commercialRegistration', 'taxCard', 'ownerId', 'license', 'signedContract'], zones: [
    ['partnerDocSlots', [
      { key: 'commercialRegistration', get label() { return t('docCommercialRegistration'); } },
      { key: 'taxCard', get label() { return t('docTaxCard'); } },
      { key: 'ownerId', get label() { return t('docOwnerId'); } },
      { key: 'license', get label() { return t('docLicense'); } }]],
    ['partnerContractSlot', [{ key: 'signedContract', get label() { return t('docSignedContract', 'Signed agreement (PDF or photo)'); } }]]] },
  aff: { store: {}, req: ['idFront', 'signedContract'], zones: [
    ['affDocSlots', [
      { key: 'idFront', get label() { return t('docIdFront', 'National ID (front) or passport photo page'); } },
      { key: 'idBack', get label() { return t('docIdBack', 'National ID (back) — optional'); } }]],
    ['affContractSlot', [{ key: 'signedContract', get label() { return t('docSignedContract', 'Signed agreement (PDF or photo)'); } }]]] }
};
const partnerDocs = DS_DOCS.partner.store;   // kept for older callers

function dsContractUrl(kind) { return '/contracts/' + kind + '-' + (I18N.get() === 'ar' ? 'ar' : 'en') + '.pdf'; }
function dsRenderDocs(g) {
  const grp = DS_DOCS[g]; if (!grp) return;
  const ct = document.getElementById(g === 'aff' ? 'ct_affiliate' : 'ct_partner'); if (ct) ct.href = dsContractUrl(g === 'aff' ? 'affiliate' : 'partner');
  grp.zones.forEach(([id, slots]) => {
    const el = document.getElementById(id); if (!el) return;
    el.innerHTML = slots.map(slot => {
      const doc = grp.store[slot.key], req = grp.req.includes(slot.key);
      return `
      <div class="partner-doc-slot">
        <input type="file" id="dsDoc_${g}_${slot.key}" accept="image/*,.pdf,application/pdf" class="hidden" onchange="dsDocSelect('${g}','${slot.key}', this.files[0]); this.value=''">
        <label class="partner-doc-label">${slot.label}${req ? ' <span style="color:#dc2626">*</span>' : ''}</label>
        ${doc
          ? `<div class="partner-doc-filled" onclick="document.getElementById('dsDoc_${g}_${slot.key}').click()">
               <i class="fa-solid ${doc.isImage ? 'fa-image' : 'fa-file-pdf'}"></i>
               <span>${esc(doc.name)}</span>
               <button type="button" onclick="event.stopPropagation(); dsDocRemove('${g}','${slot.key}')"><i class="fa-solid fa-xmark"></i></button>
             </div>`
          : `<button type="button" class="partner-doc-empty" onclick="document.getElementById('dsDoc_${g}_${slot.key}').click()"><i class="fa-solid fa-cloud-arrow-up"></i> ${t('uploadLabel')}</button>`}
      </div>`;
    }).join('');
  });
}
function dsShrinkImage(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error('read'));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('image'));
      img.onload = () => {
        const max = 1600, k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
async function dsDocSelect(g, key, file) {
  if (!file) return;
  const isImage = file.type.startsWith('image/'), isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (!isImage && !isPdf) { toast(t('docBadType', 'Please upload a photo or a PDF'), 'error'); return; }
  if (isPdf && file.size > 1.5 * 1024 * 1024) { toast(t('docPdfTooBig', 'Please keep PDF files under 1.5 MB'), 'error'); return; }
  if (isImage && file.size > 15 * 1024 * 1024) { toast(t('docImgTooBig', 'This photo is too large'), 'error'); return; }
  try {
    const data = isImage ? await dsShrinkImage(file) : await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
    DS_DOCS[g].store[key] = { name: file.name, data, isImage };
    dsRenderDocs(g);
  } catch (e) { toast(t('docBadType', 'Please upload a photo or a PDF'), 'error'); }
}
function dsDocRemove(g, key) { delete DS_DOCS[g].store[key]; dsRenderDocs(g); }
function dsDocsPayload(g) { return Object.entries(DS_DOCS[g].store).map(([key, d]) => ({ name: `${key}_${d.name}`, data: d.data })); }
function dsDocsMissing(g) { return DS_DOCS[g].req.filter(k => !DS_DOCS[g].store[k]); }

function renderPartnerDocSlots() { if (document.getElementById('partnerDocSlots')) { dsRenderDocs('partner'); partnerTypeChanged(); } }

// restaurant statistics: one 'view' (or 'scan' when the page was opened from the printed QR) per restaurant per browser session; calls / directions per tap
function dsTrack(id, event) {
  try {
    if (event === 'view' || event === 'scan') { const k = 'ds_tr_' + id; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); }
    apiFetch('/api/track', { method: 'POST', body: JSON.stringify({ id, event }) }, true).catch(() => {});
  } catch (e) {}
}
window.dsTrack = dsTrack;
function partnerTypeChanged() {
  const r = (document.querySelector('input[name="partnerType"]:checked') || {}).value === 'Restaurant';
  [['partnerDocsSec', r], ['partnerContractSec', r]].forEach(([id, hide]) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', hide); });
  const n = document.getElementById('partnerFreeNote'); if (n) n.classList.toggle('hidden', !r);
}
window.partnerTypeChanged = partnerTypeChanged;
async function submitPartnerForm(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  const partnerType = document.querySelector('input[name="partnerType"]:checked').value;
  const businessName = document.getElementById('partnerBusinessName').value;
  const contactName = document.getElementById('partnerContactName').value;
  const phone = document.getElementById('partnerPhone').value;
  const email = document.getElementById('partnerEmail').value;
  const message = document.getElementById('partnerMessage').value;
  const isRest = partnerType === 'Restaurant';   // restaurants & cafés join free: no documents, no contract
  if (!isRest && dsDocsMissing('partner').length) { toast(t('docsRequiredPartner', 'Please upload the owner / manager ID and the signed agreement'), 'error'); return; }
  const documents = isRest ? [] : dsDocsPayload('partner');

  if (btn) { btn.disabled = true; btn.textContent = 'Submitting…'; }
  try {
    await apiFetch('/api/partner-application', {
      method: 'POST',
      body: JSON.stringify({ partnerType, businessName, contactName, phone, email, message, documents })
    }, true);
    toast('Application submitted — our partnerships team will be in touch!', 'success');
    e.target.reset();
    Object.keys(DS_DOCS.partner.store).forEach(k => delete DS_DOCS.partner.store[k]);
    renderPartnerDocSlots();
  } catch (err) {
    toast(err.message || t('errCouldNotSubmitApplication'), 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Submit Application'; }
  }
}

// ==================== AFFILIATE PROGRAMME (a customer applies to work as a seller) ====================
async function renderAffiliatePage() {
  const status = document.getElementById('affStatus'), gate = document.getElementById('affGate'), form = document.getElementById('affForm');
  if (!status || !gate || !form) return;
  const hide = (el, on) => el.classList.toggle('hidden', !!on);
  // seller accounts are separate from guest accounts: the application is made inside the seller portal
  { const url = window.DS_SELLER_URL || 'https://seller.discover-sharm.com';
    status.innerHTML = `<div class="pt-status wait"><span class="pt-ico"><i class="fa-solid fa-user-plus" aria-hidden="true"></i></span><div><h3>${t('afPortalTitle', 'Seller accounts are separate')}</h3><p>${t('afPortalText', 'Seller accounts are separate from guest accounts. Create your seller account in the seller portal to apply.')}</p><a class="pt-cta-btn" href="${url}">${t('afPortalCta', 'Open the seller portal')}</a></div></div>`;
    hide(gate, true); hide(form, true); return; }
  if (!auth.isLoggedIn()) { status.innerHTML = ''; hide(gate, false); hide(form, true); return; }
  hide(gate, true);
  let app = null;
  try { app = (await apiFetch('/api/seller-application', {}, true)).application; } catch (e) { console.error(e); }
  const u = (typeof currentUser !== 'undefined' && currentUser) || {};
  const sellerUrl = window.DS_SELLER_URL || 'https://seller.discover-sharm.com';
  const card = (cls, icon, title, text, extra) => `<div class="pt-status ${cls}"><span class="pt-ico"><i class="fa-solid ${icon}" aria-hidden="true"></i></span><div><h3>${title}</h3><p>${text}</p>${extra || ''}</div></div>`;
  let showForm = true;
  if (u.isSeller || (app && app.status === 'approved')) {
    status.innerHTML = card('ok', 'fa-circle-check', t('afApprovedTitle', "You're a seller!"), t('afApprovedText', 'Your application was approved. Open the seller dashboard to get your code and start earning.'), `<a class="pt-cta-btn" href="${sellerUrl}" target="_blank" rel="noopener">${t('afOpenDash', 'Open seller dashboard')}</a>`);
    showForm = false;
  } else if (app && app.status === 'new') {
    status.innerHTML = card('wait', 'fa-hourglass-half', t('afPendingTitle', 'Your application is under review'), t('afPendingText', "Thanks! We'll notify you as soon as it's reviewed."));
    showForm = false;
  } else if (app && app.status === 'rejected') {
    status.innerHTML = card('no', 'fa-circle-info', t('afRejectedTitle', 'Your last application was not approved'), (app.note ? esc(app.note) + ' — ' : '') + t('afRejectedText', 'You can apply again after a few days.'));
  } else status.innerHTML = '';
  hide(form, !showForm);
  if (showForm) {
    const set = (id, v) => { const el = document.getElementById(id); if (el && !el.value && v) el.value = v; };
    set('affFullName', u.displayName || u.name || ''); set('affPhone', u.phone || '');
    dsRenderDocs('aff');
  }
}

async function submitAffiliateForm(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]'), v = id => (document.getElementById(id).value || '').trim();
  if (dsDocsMissing('aff').length) { toast(t('docsRequiredAff', 'Please upload your ID / passport photo and the signed agreement'), 'error'); return; }
  const channels = [...document.querySelectorAll('input[name="afChannel"]:checked')].map(x => x.value);
  const label = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = t('afSubmitting', 'Submitting…'); }
  try {
    await apiFetch('/api/seller-application', { method: 'POST', body: JSON.stringify({
      fullName: v('affFullName'), phone: v('affPhone'), whatsapp: v('affWhatsapp'), city: v('affCity'), experience: v('affExp'),
      channels, link: v('affLink'), message: v('affMessage'), terms: document.getElementById('affTerms').checked, documents: dsDocsPayload('aff') }) }, true);
    toast(t('afSubmitted', 'Application sent — we will notify you once it is reviewed.'), 'success');
    e.target.reset(); Object.keys(DS_DOCS.aff.store).forEach(k => delete DS_DOCS.aff.store[k]);
    await renderAffiliatePage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    toast(err.message || t('errCouldNotSubmitApplication', 'Could not submit your application'), 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label; }
  }
}

// ==================== CURRENCY EXCHANGE PAGE ====================
const FX_LIST = ['EGP', 'USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD', 'RUB', 'TRY', 'CHF', 'CAD', 'AUD', 'JPY', 'CNY', 'PLN', 'CZK', 'SEK', 'NOK', 'DKK', 'UAH'];
const FX_TILES = ['USD', 'EUR', 'GBP', 'SAR', 'AED', 'RUB', 'TRY', 'CHF'];
const fxName = (c) => { try { return new Intl.DisplayNames([I18N.get()], { type: 'currency' }).of(c) || c; } catch { return c; } };
const fxNum = (n, max) => { try { return new Intl.NumberFormat(I18N.get(), { maximumFractionDigits: max, minimumFractionDigits: 0 }).format(n); } catch { return String(n); } };
const fxParse = (v) => parseFloat(String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬,\s]/g, '').replace('٫', '.')) || 0;
const fxRate = (from, to) => currencyRates && currencyRates[from] && currencyRates[to] ? currencyRates[to] / currencyRates[from] : null;   // rates are "per 1 EGP"
const fxDigits = (n) => (n >= 100 ? 2 : n >= 1 ? 3 : 4);

async function renderExchangePage(force) {
  const from = document.getElementById('fxFrom'), to = document.getElementById('fxTo'); if (!from || !to) return;
  if (force || !currencyRates) { try { localStorage.removeItem('ds_fx_cache'); } catch {} await initCurrency(); }
  const err = document.getElementById('fxError');
  if (!currencyRates) { err.classList.remove('hidden'); document.getElementById('fxGrid').innerHTML = ''; document.getElementById('fxToLine').textContent = '—'; return; }
  err.classList.add('hidden');
  const codes = FX_LIST.filter(c => currencyRates[c]);
  const keepF = from.value || 'USD', keepT = to.value || 'EGP';
  const opts = codes.map(c => `<option value="${c}" title="${esc(fxName(c))}">${c}</option>`).join('');
  from.innerHTML = opts; to.innerHTML = opts; from.value = codes.includes(keepF) ? keepF : codes[0]; to.value = codes.includes(keepT) ? keepT : 'EGP';
  document.getElementById('fxGrid').innerHTML = FX_TILES.filter(c => currencyRates[c]).map(c => {
    const perUnit = 1 / currencyRates[c];   // EGP for 1 unit of c
    return `<button type="button" class="fx-tile" onclick="fxPick('${c}')"><span class="fx-code">${c}</span><span class="fx-name">${esc(fxName(c))}</span><span class="fx-val" dir="ltr">${fxNum(perUnit, 2)} <small>EGP</small></span><span class="fx-sub" dir="ltr">1 EGP = ${fxNum(currencyRates[c], 4)} ${c}</span></button>`;
  }).join('');
  fxUpdate();
}
function fxUpdate() {
  const f = document.getElementById('fxFrom').value, tt = document.getElementById('fxTo').value, amt = fxParse(document.getElementById('fxAmount').value), r = fxRate(f, tt);
  if (r === null) return;
  const out = amt * r;
  document.getElementById('fxFromLine').textContent = `${fxNum(amt, 2)} ${f} =`;
  document.getElementById('fxToLine').textContent = `${fxNum(out, out >= 1000 ? 0 : 2)} ${tt}`;
  document.getElementById('fxRateLine').textContent = `1 ${f} = ${fxNum(r, fxDigits(r))} ${tt}  ·  1 ${tt} = ${fxNum(1 / r, fxDigits(1 / r))} ${f}`;
  const u = document.getElementById('fxUpdated');
  if (u) u.textContent = currencyUpdatedAt ? t('fxUpdated', 'Rates updated') + ': ' + new Date(currencyUpdatedAt).toLocaleString(I18N.get(), { dateStyle: 'medium', timeStyle: 'short' }) : '';
}
function fxSwap() { const f = document.getElementById('fxFrom'), tt = document.getElementById('fxTo'), v = f.value; f.value = tt.value; tt.value = v; fxUpdate(); }
function fxPick(c) { const f = document.getElementById('fxFrom'), tt = document.getElementById('fxTo'); f.value = c; tt.value = 'EGP'; fxUpdate(); window.scrollTo({ top: 0, behavior: 'smooth' }); }

function renderJournalPage() {
  const grid = document.getElementById('journalGrid');
  if (!grid) return;
  grid.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-28';
  const countEl = document.getElementById('journalCount'); if (countEl) countEl.textContent = (CATALOG.articles || []).length;
  if (!CATALOG.articles || !CATALOG.articles.length) { grid.innerHTML = `<p class="text-center py-16" style="color:var(--text-secondary)">${t('noStoriesYetMsg')}</p>`; return; }
  grid.innerHTML = CATALOG.articles.map(a => `
    <div onclick="showArticlePage('${a.id}')" class="article-card cursor-pointer">
      <img alt="" src="${getImageUrl(a.image)}" class="article-card-img" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'">
      <div class="article-card-body">
        <p class="font-display font-bold text-base mb-1 leading-snug line-clamp-2" style="color:var(--text-primary)">${a.title}</p>
        <p class="text-xs mb-2 line-clamp-2" style="color:var(--text-secondary)">${a.excerpt}</p>
        ${a.readTimeMinutes ? `<p class="text-[10px]" style="color:var(--text-secondary)"><i class="fa-regular fa-clock"></i> ${a.readTimeMinutes} min read</p>` : ''}
      </div>
    </div>`).join('');
}

// ==================== SHARED BOOKING-FLOW UI ====================
// Every booking flow (hotel / excursion / transfer) is built from the same
// pieces so they look and behave identically on the app and on www:
//   header + stepper  →  main column (cards)  +  order summary (side)  +  action bar
// Phones: summary is a collapsible card on top, the action bar is fixed at the bottom.
// Desktop (www): two columns, sticky summary, the action bar sits inline under the form.
// Live refresh of the booking form: capture what was typed, re-render the step (summary + totals) and keep the scroll position
function bkCapture() {
  const g = (id) => document.getElementById(id), d = state.bookingDraft; if (!d) return;
  if (g('bkRequests')) d.requests = g('bkRequests').value;
  if (g('tkFlightNo')) d.flightNo = g('tkFlightNo').value;
  if (g('tkAddress')) d.address = g('tkAddress').value;
  if (g('tkTime')) d.time = g('tkTime').value;
}
function bkRefresh() {
  const flows = [['bookingFlowPage', () => renderBookingStep(2)], ['excursionBookingFlowPage', () => renderExcursionBookingStep(2)], ['transferBookingFlowPage', () => renderTransferBookingStep(2)], ['nightlifeBookingFlowPage', () => renderNightlifeBookingStep(2)], ['photographerBookingFlowPage', () => renderPhotographerBookingStep(2)]];
  const hit = flows.find(([id]) => document.getElementById(id)); if (!hit || state.bookingStep !== 2) return;
  const y = window.scrollY; bkCapture(); window.__bkKeep = true;
  try { hit[1](); } finally { window.__bkKeep = false; }
  window.scrollTo(0, y);
}
function bkInitial(name) { return ((name || '').trim().charAt(0) || '?').toUpperCase(); }

function bkGuestCard() {
  const d = state.bookingDraft;
  return `
    <div class="bk-guest">
      <span class="bk-avatar" aria-hidden="true">${esc(bkInitial(d.name))}</span>
      <div class="bk-guest-info">
        <p class="bk-guest-label">${t('bookingForLabel')}</p>
        <p class="bk-guest-name">${esc(d.name || t('guest'))}</p>
        ${d.email ? `<p class="bk-guest-line"><i class="fa-regular fa-envelope" aria-hidden="true"></i><span dir="ltr">${esc(d.email)}</span></p>` : ''}
        ${d.phone ? `<p class="bk-guest-line"><i class="fa-solid fa-phone" aria-hidden="true"></i><span dir="ltr">${esc(d.phone)}</span></p>` : ''}
      </div>
    </div>`;
}

function bkCard(icon, title, inner) {
  return `<section class="bk-card"><h3 class="bk-card-title"><span class="bk-card-ico"><i class="fa-solid ${icon}" aria-hidden="true"></i></span>${title}</h3>${inner}</section>`;
}

// rows: [[label, value], ...]; extra: raw html placed between the rows and the total
function bkSummary(o) {
  return `
    <aside class="booking-summary-card bk-summary">
      <button type="button" class="bk-sum-head" onclick="toggleBkSummary(this)" aria-expanded="false">
        <img alt="" src="${getImageUrl(o.img)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'">
        <span class="bk-sum-title"><b>${o.title}</b><small>${o.sub || ''}</small></span>
        <span class="bk-sum-mini"><small>${t('totalLabel')}</small><b data-bk-total>${utils.formatPrice(o.total)}</b></span>
        <i class="fa-solid fa-chevron-down bk-sum-chev" aria-hidden="true"></i>
      </button>
      <div class="bk-sum-body">
        ${o.rows.map(r => `<div class="booking-summary-row"><span>${r[0]}</span><span>${r[1]}</span></div>`).join('')}
        ${o.extra || ''}
        <div class="booking-summary-total"><span>${t('totalLabel')}</span><span data-bk-total>${utils.formatPrice(o.total)}</span></div>
      </div>
    </aside>`;
}
function toggleBkSummary(btn) {
  const card = btn.closest('.bk-summary'); if (!card) return;
  const open = card.classList.toggle('is-open');
  btn.setAttribute('aria-expanded', String(open));
}

function bkStepper(step) {
  const labels = [t('bkStepSelect'), t('bkStepDetails'), t('bkStepPayment')];
  return `<ol class="bk-stepper">${labels.map((l, i) => {
    const n = i + 1, cls = n < step ? 'is-done' : n === step ? 'is-active' : '';
    return `<li class="${cls}"><span>${n < step ? '<i class="fa-solid fa-check" aria-hidden="true"></i>' : n}</span><em>${l}</em></li>`;
  }).join('')}</ol>`;
}

function bkShell(o) {
  return `
    <div class="bk-page">
      <header class="bk-head dark-scene">
        <div class="stars-container"></div>
        <div class="bk-head-inner">
          <div class="bk-head-row">
            <button type="button" class="bk-back" onclick="${o.backAction}" aria-label="${t('backBtn')}"><i class="fa-solid fa-arrow-left rtl-flip" aria-hidden="true"></i></button>
            <h1>${o.title}</h1>
          </div>
          ${bkStepper(o.step)}
        </div>
      </header>
      <div class="booking-step-layout">
        <div class="booking-step-main">${o.main}</div>
        <div class="booking-step-side">${o.side}</div>
      </div>
    </div>`;
}

function bkCounter(icon, label, labelId, valueText, minusFn, plusFn) {
  return `
    <div class="bk-counter">
      <span class="bk-card-ico"><i class="fa-solid ${icon}" aria-hidden="true"></i></span>
      <div class="bk-counter-text"><small>${label}</small><b id="${labelId}">${valueText}</b></div>
      <div class="bk-counter-btns">
        <button type="button" class="counter-btn" aria-label="−" onclick="${minusFn}">−</button>
        <button type="button" class="counter-btn" aria-label="+" onclick="${plusFn}">+</button>
      </div>
    </div>`;
}
function bkDateField(id, label, value, icon = 'fa-calendar-days') {
  return `
    <div id="${id}" class="date-field bk-date" data-date-field="${id}" data-value="${value}" onclick="datepicker.open('${id}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click();}">
      <i class="fa-solid ${icon} bk-date-ico" aria-hidden="true"></i>
      <span class="bk-date-text"><label>${label}</label><span class="date-field-value">${utils.formatDate(value)}</span></span>
    </div>`;
}

// Optional "charge the remaining balance automatically" consent — only when the feature is switched on at build time (DS_AUTO_BALANCE=on) and the deposit plan is selected.
function autoBalanceRow() {
  return '';   // the remaining amount is paid to the provider on site now — no automatic collection
  if (!(window.DS_CONFIG && window.DS_CONFIG.AUTO_BALANCE)) return '';
  const dep = Object.values(state.bookingDraft.paymentPlan || {}).includes('deposit');
  return `<label class="bk-check" id="autoBalanceRow" style="${dep ? '' : 'display:none'}"><input type="checkbox" id="payAutoBalance"><span class="bk-check-box" aria-hidden="true"><i class="fa-solid fa-check"></i></span><span>${t('autoBalanceLabel', 'I authorize Discover Sharm to charge the remaining balance to this card automatically, about 24 hours before the payment deadline.')}</span></label>`;
}
function paymentMethodsBlock(currentMethod, onchangeFn) {
  const methods = [
    { id: 'card', label: t('payMethodCard'), icon: '<i class="fa-brands fa-cc-visa"></i><i class="fa-brands fa-cc-mastercard"></i>' },
    { id: 'instapay', label: t('payMethodWallet'), icon: '<i class="fa-solid fa-wallet"></i>' },
  ];
  const radios = methods.map(m => `
    <label class="pay-option ${currentMethod === m.id ? 'is-selected' : ''}">
      <input type="radio" name="paymethod" value="${m.id}" ${currentMethod === m.id ? 'checked' : ''} onchange="${onchangeFn}('${m.id}')">
      <span class="pay-radio" aria-hidden="true"></span>
      <span class="pay-option-label">${m.label}</span>
      <span class="pay-option-icons" aria-hidden="true">${m.icon}</span>
    </label>`).join('');

  let detailFields = '';
  if (currentMethod === 'card') {
    detailFields = `
      <div class="bk-fields">
        <div class="bk-field">
          <label for="payCardNumber">${t('cardNumberLabel')}</label>
          <input type="text" id="payCardNumber" inputmode="numeric" autocomplete="cc-number" maxlength="23" placeholder="1234 5678 9012 3456" class="bk-input" dir="ltr" oninput="formatCardNumberInput(this)">
        </div>
        <div class="bk-field-row">
          <div class="bk-field">
            <label for="payCardMonth">MM</label>
            <input type="text" id="payCardMonth" inputmode="numeric" maxlength="2" placeholder="MM" autocomplete="cc-exp-month" class="bk-input text-center" dir="ltr">
          </div>
          <div class="bk-field">
            <label for="payCardYear">YY</label>
            <input type="text" id="payCardYear" inputmode="numeric" maxlength="2" placeholder="YY" autocomplete="cc-exp-year" class="bk-input text-center" dir="ltr">
          </div>
          <div class="bk-field">
            <label for="payCardCvv">${t('cvvLabel')}</label>
            <input type="password" id="payCardCvv" inputmode="numeric" maxlength="4" placeholder="•••" autocomplete="cc-csc" class="bk-input text-center" dir="ltr">
          </div>
        </div>
        <div class="bk-field">
          <label for="payCardName">${t('nameOnCardLabel')}</label>
          <input type="text" id="payCardName" autocomplete="cc-name" placeholder="${t('phNameOnCard')}" class="bk-input">
        </div>
        <label class="bk-check"><input type="checkbox" id="payCardSave"><span class="bk-check-box" aria-hidden="true"><i class="fa-solid fa-check"></i></span><span>${t('saveCardLabel')}</span></label>
        ${autoBalanceRow()}
      </div>`;
  } else if (currentMethod === 'instapay') {
    detailFields = `
      <div class="bk-fields">
        <div class="bk-field">
          <label for="payWalletPhone">${t('walletMobileLabel')}</label>
          <input type="tel" id="payWalletPhone" inputmode="numeric" maxlength="11" placeholder="01xxxxxxxxx" autocomplete="tel" class="bk-input" dir="ltr">
        </div>
        <p class="bk-note"><i class="fa-solid fa-circle-info" aria-hidden="true"></i>${t('payWalletNote')}</p>
      </div>`;
  }
  return `<div class="pay-options">${radios}</div>${detailFields}
    <p class="bk-secure"><i class="fa-solid fa-lock" aria-hidden="true"></i>${t('securePaymentNote')}</p>`;
}

// ==================== KASHIER DIRECT PAYMENT (in-page, no redirect) ====================
// Card/wallet fields live inside paymentMethodsBlock() below and are read
// here at charge time. Only one booking flow is ever on screen at once, so
// plain getElementById on the shared field ids is safe.

function formatCardNumberInput(el) {
  el.value = el.value.replace(/[^\d]/g, '').replace(/(.{4})/g, '$1 ').trim().slice(0, 23);
}

// ---- Pricing (must match compute_booking_price in the database exactly — the server recomputes and rejects any other figure) ----
// The platform collects online ONLY the deposit (50% of the pre-tax price) or the full price. Taxes and the card-gateway fee are charged on
// top of that collected amount only; whatever is left of a deposit booking is paid straight to the hotel / trip / transfer provider on site.
const BK_PRICING = { gatewayFeeRate: 0.0275, gatewayFixedFee: 3, gatewayFeeVat: 0.14, taxHotel: 0.10, taxOther: 0.05, depositRatio: 0.5 };   // overwritten by public_pricing() when the app starts
let _bkPricingP = null;
function loadBkPricing() {
  if (!_bkPricingP) _bkPricingP = apiFetch('/api/pricing').then(r => { if (r && typeof r.gatewayFeeRate === 'number') Object.assign(BK_PRICING, r); }).catch(() => { _bkPricingP = null; });
  return _bkPricingP;
}
try { setTimeout(loadBkPricing, 0); } catch {}
function bkQuote(type, subtotal, plan) {
  const rate = type === 'hotel' ? BK_PRICING.taxHotel : BK_PRICING.taxOther;
  const coll = plan === 'deposit' ? Math.round(subtotal * BK_PRICING.depositRatio) : subtotal;
  const tax = Math.round(coll * rate);
  const k = 1 + BK_PRICING.gatewayFeeVat;                                           // Kashier: rate x charge + fixed fee, plus VAT on the fee only
  const pay = Math.round((coll + tax + BK_PRICING.gatewayFixedFee * k) / (1 - BK_PRICING.gatewayFeeRate * k));   // grossed up so the platform nets base + tax
  return { coll, tax, fee: pay - coll - tax, pay, onSite: subtotal - coll, total: pay + (subtotal - coll) };
}
// amountDueNow() is the single source of truth both the summary UI and the actual charge call read from.
function amountDueNow(type, subtotal) { return bkQuote(type, subtotal, planOf(type)).pay; }
// A deposit can be taken for any date: the rest is paid on site, so nothing has to be collected online later.
function serviceDayOf(type) { const d = state.bookingDraft || {}; return type === 'hotel' ? d.checkin : d.date; }
function depositAllowed(type) { return true; }
function planOf(type) {
  const plan = (state.bookingDraft.paymentPlan && state.bookingDraft.paymentPlan[type]) || 'full';
  return plan === 'deposit' && !depositAllowed(type) ? 'full' : plan;
}
function payBtnLabel(type, subtotal) {
  return `${t('bookNowBtn')} — ${utils.formatPrice(amountDueNow(type, subtotal))}`;
}
function planNote(type, subtotal, plan) {
  const q = bkQuote(type, subtotal, plan);
  const incl = t('payInclLabel').replace('{tax}', utils.formatPrice(q.tax)).replace('{fee}', utils.formatPrice(q.fee));
  return (plan === 'deposit' ? t('payDepositNoteLabel').replace('{n}', utils.formatPrice(q.onSite)) : t('payFullNoteLabel')) + ' ' + incl;
}
// Two radio options the guest actively picks between — full amount (nothing
// owed later) or a 50% non-refundable deposit (rest due on arrival). Neither
// is charged until they choose; 'full' is the default.
function paymentPlanSelector(subtotal, type) {
  if (!state.bookingDraft.paymentPlan) state.bookingDraft.paymentPlan = {};
  const cur = planOf(type);     // keep the guest's choice when the step re-renders
  state.bookingDraft.paymentPlan[type] = cur;
  const opt = (val, label, amount) => `
    <label class="pay-option ${cur === val ? 'is-selected' : ''}">
      <input type="radio" name="paymentPlan_${type}" value="${val}" ${cur === val ? 'checked' : ''} onchange="updatePaymentPlan('${type}', ${subtotal}, this.value)">
      <span class="pay-radio" aria-hidden="true"></span>
      <span class="pay-option-label">${label}</span>
      <span class="pay-option-price">${utils.formatPrice(amount)}</span>
    </label>`;
  return `
    <div class="payment-plan-selector">
      <div class="pay-options">
        ${opt('full', t('payFullAmountLabel'), bkQuote(type, subtotal, 'full').pay)}
        ${opt('deposit', t('payDepositOptionLabel'), bkQuote(type, subtotal, 'deposit').pay)}
      </div>
      <p class="bk-note" id="paymentPlanNote_${type}"><i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>${planNote(type, subtotal, cur)}</span></p>
    </div>`;
}
function updatePaymentPlan(type, subtotal, plan) {
  if (!state.bookingDraft.paymentPlan) state.bookingDraft.paymentPlan = {};
  state.bookingDraft.paymentPlan[type] = plan;
  document.querySelectorAll(`input[name="paymentPlan_${type}"]`).forEach(i => i.closest('.pay-option')?.classList.toggle('is-selected', i.value === plan));
  const q = bkQuote(type, subtotal, plan);
  const btn = document.getElementById(type + 'PayBtn');
  if (btn) btn.innerHTML = `<i class="fa-solid fa-lock" aria-hidden="true"></i>${payBtnLabel(type, subtotal)}`;
  const note = document.querySelector('#paymentPlanNote_' + type + ' span');
  if (note) note.textContent = planNote(type, subtotal, plan);
  document.querySelectorAll('[data-bk-total]').forEach(e => { e.textContent = utils.formatPrice(q.total); });
  document.querySelectorAll('[data-bk-tax]').forEach(e => { e.textContent = utils.formatPrice(q.tax + q.fee); });
}

// Dispatches to the card or wallet flow based on the selected payment
// method. Resolves true on a confirmed payment, false otherwise — callers
// just re-enable their Pay button on false, no navigation either way.
async function processKashierPayment(orderId, amount, currency, btn) {
  if (state.bookingDraft.payment === 'instapay') return processKashierWallet(orderId, amount, currency, btn);
  return processKashierCard(orderId, amount, currency, btn);
}

async function processKashierCard(orderId, amount, currency, btn) {
  // The guest agreed to automatic collection of the remaining balance: the deposit is paid on Kashier's secure hosted page (3-D Secure + the card is
  // saved there for the later charge) instead of our own card form — so no card number is typed or sent here at all.
  const wantsAutopay = !!(window.DS_CONFIG && window.DS_CONFIG.AUTO_BALANCE) && document.getElementById('autoBalanceRow')?.style.display !== 'none' && !!document.getElementById('payAutoBalance')?.checked;
  if (wantsAutopay) {
    try {
      const sres = await apiFetch('/api/kashier/autopay-session', { method: 'POST', body: JSON.stringify({ orderId, amount, currency, email: state.bookingDraft.email, lang: I18N.get() }) });
      if (sres.status === 'captured') return true;
      if (sres.status === 'redirect' && sres.sessionUrl) { location.href = sres.sessionUrl; return new Promise(() => {}); }   // leaves the page; ?ds_pay=<order> brings the guest back
      toast(sres.error || sres.message || t('payStartFailed', 'Could not open the secure payment page'), 'error');
    } catch (e) { toast(e.message || t('payStartFailed', 'Could not open the secure payment page'), 'error'); }
    return false;
  }
  const number = (document.getElementById('payCardNumber')?.value || '').replace(/\s+/g, '');
  const month = (document.getElementById('payCardMonth')?.value || '').trim().padStart(2, '0');
  const year = (document.getElementById('payCardYear')?.value || '').trim().padStart(2, '0');
  const cvv = (document.getElementById('payCardCvv')?.value || '').trim();
  const name = (document.getElementById('payCardName')?.value || '').trim();
  const save = document.getElementById('payCardSave')?.checked || false;

  if (!/^\d{12,19}$/.test(number)) { toast(t('errCardNumber'), 'error'); return false; }
  if (!/^\d{2}$/.test(month) || !/^\d{2}$/.test(year)) { toast(t('errExpiryDate'), 'error'); return false; }
  if (!/^\d{3,4}$/.test(cvv)) { toast(t('errCvv'), 'error'); return false; }
  if (!name) { toast(t('errCardName'), 'error'); return false; }

  const [firstName, ...rest] = (state.bookingDraft.name || '').split(' ');
  let res;
  try {
    res = await apiFetch('/api/kashier/charge', {
      method: 'POST',
      body: JSON.stringify({
        orderId, amount, currency,
        card: { number, month, year, cvv, name },
        save,
        autopay: !!(document.getElementById('autoBalanceRow')?.style.display !== 'none' && document.getElementById('payAutoBalance')?.checked),
        customer: { firstName: firstName || '', lastName: rest.join(' '), email: state.bookingDraft.email },
      }),
    });
  } finally {
    // Clear sensitive fields from the DOM the instant the request is sent,
    // whatever the outcome — they've already left the browser by then.
    ['payCardNumber', 'payCardMonth', 'payCardYear', 'payCardCvv', 'payCardName'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  }

  if (res.status === '3ds_required') return await handleKashier3ds(res.authentication.redirectUrl, orderId);
  if (res.status === 'captured') return true;
  toast(res.message || 'Payment was declined — please check your card details', 'error');
  return false;
}

async function processKashierWallet(orderId, amount, currency, btn) {
  const phone = (document.getElementById('payWalletPhone')?.value || '').trim();
  if (!/^01\d{9}$/.test(phone)) { toast(t('errEgyptPhone'), 'error'); return false; }

  const initRes = await apiFetch('/api/kashier/wallet/initiate', { method: 'POST', body: JSON.stringify({ orderId, amount, currency, mobilePhone: phone }) });
  if (initRes.status !== 'pending') { toast(initRes.message || 'Could not start the wallet payment', 'error'); return false; }

  toast('Approval request sent — check your wallet app', 'success');
  for (let i = 0; i < 40; i++) { // poll every 3s, ~2 minutes total
    if (btn) btn.innerHTML = `Waiting for approval… <span class="opacity-60">${i + 1}</span>`;
    await new Promise(r => setTimeout(r, 3000));
    let poll;
    try { poll = await apiFetch('/api/kashier/wallet/reconcile', { method: 'POST', body: JSON.stringify({ orderId }) }); }
    catch { continue; }
    if (poll.status === 'captured' || poll.status === 'completed') return true;
    if (poll.status === 'failed') { toast(t('errWalletDeclined'), 'error'); return false; }
  }
  toast('Approval timed out — please try again', 'error');
  return false;
}

// 3D Secure — shown as a small modal on this same page (see #kashier3dsModal
// in index.html), never a redirect. Resolves once Kashier posts the result
// back via postMessage, per Kashier's own 3D Secure handling docs.
let _kashier3dsResolve = null;
let _kashier3dsOrderId = null;
let _kashier3dsMode = 'booking';

function handleKashier3ds(redirectUrl, orderId, mode) {
  return new Promise((resolve) => {
    _kashier3dsResolve = resolve;
    _kashier3dsOrderId = orderId;
    _kashier3dsMode = mode || 'booking';
    const modal = document.getElementById('kashier3dsModal');
    const frame = document.getElementById('kashier3dsFrame');
    if (!modal || !frame) { resolve(false); return; }
    frame.src = redirectUrl;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    window.addEventListener('message', kashier3dsMessageListener);
  });
}

function closeKashier3ds(result) {
  const modal = document.getElementById('kashier3dsModal');
  const frame = document.getElementById('kashier3dsFrame');
  if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
  if (frame) frame.src = 'about:blank';
  window.removeEventListener('message', kashier3dsMessageListener);
  if (_kashier3dsResolve) { _kashier3dsResolve(!!result); _kashier3dsResolve = null; }
}

async function kashier3dsMessageListener(e) {
  const msg = e.data;
  if (!msg || msg.message !== 'merchantStoreRedirect' || !msg.params) return;
  if (msg.params.status !== 'SUCCESS') { closeKashier3ds(false); return; }
  // Confirm against our own backend rather than trusting the postMessage
  // alone — it's the same source the webhook writes to.
  try {
    const endpoint = _kashier3dsMode === 'balance' ? '/api/kashier/charge-balance-status' : '/api/kashier/charge-status';
    const check = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify({ orderId: _kashier3dsOrderId }) });
    closeKashier3ds(check.status === 'completed' || check.status === 'captured');
  } catch { closeKashier3ds(false); }
}

// ==================== PAY THE REMAINING BALANCE ====================
let _balancePayOrderId = null;
let _balancePayAmount = null;

function openPayBalanceModal(orderId, amount) {
  _balancePayOrderId = orderId;
  _balancePayAmount = amount;
  const old = document.getElementById('payBalanceModal'); if (old) old.remove();
  const modal = document.createElement('div');
  modal.id = 'payBalanceModal';
  modal.className = 'fixed inset-0 z-[300] flex items-end sm:items-center justify-center';
  modal.innerHTML = `
    <div class="absolute inset-0" style="background:rgba(0,0,0,.6)" onclick="closePayBalanceModal()"></div>
    <div class="relative w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-5" style="background:var(--bg-card); max-height:90vh; overflow-y:auto;">
      <div class="flex items-center justify-between mb-3">
        <h3 class="font-display text-lg font-bold">${t('payRemainingBtn')}</h3>
        <button onclick="closePayBalanceModal()" class="w-9 h-9 rounded-full field-box flex items-center justify-center"><i class="fa-solid fa-xmark"></i></button>
      </div>
      <p class="text-sm mb-3" style="color:var(--text-secondary)">${t('balanceDueLabel').replace('{n}', utils.formatPrice(amount))}</p>
      <div id="payBalanceCardFields">${balanceCardFieldsBlock()}</div>
      <button id="payBalanceSubmitBtn" onclick="submitBalancePayment()" class="btn-gold w-full py-3.5 rounded-2xl font-bold text-ink-900 mt-3">${t('payRemainingBtn')} — ${utils.formatPrice(amount)}</button>
    </div>`;
  document.body.appendChild(modal);
}
function balanceCardFieldsBlock() {
  return `
    <div class="card rounded-2xl p-4 space-y-3">
      <div>
        <label class="block text-[10px] tracking-widest text-violet-400 font-semibold mb-1.5">${t('cardNumberLabel')}</label>
        <input type="text" id="payCardNumber" inputmode="numeric" autocomplete="cc-number" maxlength="23" placeholder="1234 5678 9012 3456" class="input-field w-full px-3 py-2.5 text-sm" oninput="formatCardNumberInput(this)">
      </div>
      <div class="grid grid-cols-3 gap-2">
        <div>
          <label class="block text-[10px] tracking-widest text-violet-400 font-semibold mb-1.5">MM</label>
          <input type="text" id="payCardMonth" inputmode="numeric" maxlength="2" placeholder="MM" autocomplete="cc-exp-month" class="input-field w-full px-3 py-2.5 text-sm text-center">
        </div>
        <div>
          <label class="block text-[10px] tracking-widest text-violet-400 font-semibold mb-1.5">YY</label>
          <input type="text" id="payCardYear" inputmode="numeric" maxlength="2" placeholder="YY" autocomplete="cc-exp-year" class="input-field w-full px-3 py-2.5 text-sm text-center">
        </div>
        <div>
          <label class="block text-[10px] tracking-widest text-violet-400 font-semibold mb-1.5">${t('cvvLabel')}</label>
          <input type="password" id="payCardCvv" inputmode="numeric" maxlength="4" placeholder="${t('cvvLabel')}" autocomplete="cc-csc" class="input-field w-full px-3 py-2.5 text-sm text-center">
        </div>
      </div>
      <div>
        <label class="block text-[10px] tracking-widest text-violet-400 font-semibold mb-1.5">${t('nameOnCardLabel')}</label>
        <input type="text" id="payCardName" autocomplete="cc-name" placeholder="${t('phNameOnCard')}" class="input-field w-full px-3 py-2.5 text-sm">
      </div>
      <label class="flex items-center gap-2 text-xs text-white/60 pt-1 cursor-pointer">
        <input type="checkbox" id="payCardSave" class="w-4 h-4 accent-violet-600"> ${t('saveCardLabel')}
      </label>
      <p class="text-[10px] text-white/30 flex items-center gap-1.5"><i class="fa-solid fa-lock"></i> ${t('securePaymentNote')}</p>
    </div>`;
}
function closePayBalanceModal() {
  const m = document.getElementById('payBalanceModal');
  if (m) m.remove();
  _balancePayOrderId = null; _balancePayAmount = null;
}

async function submitBalancePayment() {
  const orderId = _balancePayOrderId, amount = _balancePayAmount;
  if (!orderId) return;
  const btn = document.getElementById('payBalanceSubmitBtn');
  const number = (document.getElementById('payCardNumber')?.value || '').replace(/\s+/g, '');
  const month = (document.getElementById('payCardMonth')?.value || '').trim().padStart(2, '0');
  const year = (document.getElementById('payCardYear')?.value || '').trim().padStart(2, '0');
  const cvv = (document.getElementById('payCardCvv')?.value || '').trim();
  const name = (document.getElementById('payCardName')?.value || '').trim();
  const save = document.getElementById('payCardSave')?.checked || false;
  if (!/^\d{12,19}$/.test(number)) { toast(t('errCardNumber'), 'error'); return; }
  if (!/^\d{2}$/.test(month) || !/^\d{2}$/.test(year)) { toast(t('errExpiryDate'), 'error'); return; }
  if (!/^\d{3,4}$/.test(cvv)) { toast(t('errCvv'), 'error'); return; }
  if (!name) { toast(t('errCardName'), 'error'); return; }

  btn.disabled = true; btn.innerHTML = t('processingLabel');
  let res;
  try {
    res = await apiFetch('/api/kashier/charge-balance', {
      method: 'POST',
      body: JSON.stringify({ orderId, amount, currency: 'EGP', card: { number, month, year, cvv, name }, save }),
    });
  } catch (e) {
    toast(e.message || 'Payment failed', 'error');
    btn.disabled = false; btn.innerHTML = `${t('payRemainingBtn')} — ${utils.formatPrice(amount)}`;
    return;
  } finally {
    ['payCardNumber', 'payCardMonth', 'payCardYear', 'payCardCvv', 'payCardName'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  }

  let ok = false;
  if (res.status === '3ds_required') ok = await handleKashier3ds(res.authentication.redirectUrl, orderId, 'balance');
  else if (res.status === 'captured') ok = true;

  if (ok) {
    toast(t('balancePaidLabel'), 'success');
    closePayBalanceModal();
    bookings.load(true); // refresh the list so the badge flips to "paid in full"
  } else {
    toast(res.message || 'Payment was declined — please check your card details', 'error');
    btn.disabled = false; btn.innerHTML = `${t('payRemainingBtn')} — ${utils.formatPrice(amount)}`;
  }
}

function renderBookingConfirmation(b) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  ['bookingFlowPage','hotelDetailPage','excursionDetailPage','transferBookingFlowPage','nightlifeBookingFlowPage','nightlifeDetailPage','photographerBookingFlowPage','photographerDetailPage'].forEach(id => { const el = document.getElementById(id); if (el) el.remove(); });
  const page = document.createElement('div');
  page.id = 'bookingConfirmPage';
  page.className = 'page';
  page.innerHTML = `
    <div class="min-h-screen dark-scene relative overflow-hidden pb-10">
      <div class="stars-container" id="confirmStars"></div>
      <div class="relative z-10 px-5 pt-6">
        <div class="text-center mb-8">
          <div class="w-24 h-24 mx-auto mb-5 relative">
            <div class="absolute inset-0 bg-gold-400/20 rounded-full animate-ping"></div>
            <div class="relative w-full h-full rounded-full bg-gradient-to-br from-violet-400 to-violet-700 flex items-center justify-center shadow-2xl"><i class="fa-solid fa-check text-4xl text-white"></i></div>
          </div>
          <h2 class="font-display text-2xl font-bold text-white mb-1">${t('bookingConfirmedTitle')}</h2>
          <p class="text-white/60 text-sm">${t('paymentReceivedMsg')}</p>
        </div>
      </div>
      <div class="relative z-10 rounded-t-[28px] mt-4 p-5" style="background:var(--bg-card)">
        <div class="card rounded-2xl p-3 flex gap-3 mb-4">
          <img alt="" src="${b.image}" class="w-16 h-16 rounded-xl object-cover" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'">
          <div><h3 class="font-display font-bold">${b.hotelName || b.title || b.vehicleType}</h3><p class="text-[10px]">${b.roomType || b.category || ''}</p></div>
        </div>
        <div class="flex justify-between mb-2"><span>${t('bookingIdLabel2')}</span><span class="font-bold">${b.id}</span></div>
        <div class="flex justify-between mb-2"><span>${t('checkinLabel')}</span><span>${utils.formatDate(b.checkin || b.date)}</span></div>
        <div class="flex justify-between mb-4"><span>${t('totalLabel')}</span><span class="font-bold text-violet-500">${b.priceFormatted}</span></div>
        <button onclick="downloadVoucher('${b.id}', this)" class="btn-gold w-full py-4 rounded-2xl font-bold mb-2"><i class="fa-solid fa-file-pdf"></i> ${voucherLabels().dl}</button>
        <p class="text-center text-[11px] mb-3 opacity-70">${voucherLabels().sent}</p>
        <button onclick="finishBooking('bookings')" class="btn-violet w-full py-4 rounded-2xl font-bold mb-3">${t('viewMyBookingsBtn')}</button>
        <button onclick="finishBooking('home')" class="btn-outline-violet w-full py-4 rounded-2xl font-bold">${t('backToHomeBtn')}</button>
      </div>
    </div>`;
  document.getElementById('mainApp').appendChild(page);
  page.classList.add('active');
  window.scrollTo(0,0);
  utils.createStars('confirmStars');
  utils.confetti();
}

function finishBooking(target) { const p = document.getElementById('bookingConfirmPage'); if (p) p.remove(); nav.go(target || 'home'); }

// ==================== HOTEL DETAILS & BOOKING ====================
function showHotelPage(hotelId, opts = {}) {
  const h = CATALOG.hotels.find(x => x.id === hotelId);
  if (!h) return toast(t('errHotelNotFound'), 'error');
  state.currentHotel = h;
  const old = document.getElementById('hotelDetailPage'); if (old) old.remove();
  const page = document.createElement('div');
  page.id = 'hotelDetailPage';
  page.className = 'page';
  // Reflects whatever was chosen in the search bar (guests, child ages,
  // rooms, and nights if dates were set) rather than always the hotel's
  // flat listed rate — same helper the hotel list cards use.
  const { perNight: startPrice, isEstimate: startPriceIsEstimate } = estimatedHotelPricePerNight(h);
  const bookingCard = `
    <div class="detail-price-row">
      <div><p class="text-[9px] tracking-wider mb-0.5 font-semibold">${t('selectedRoomLabel')}</p><p class="text-xl font-bold text-violet-500 font-display detail-sidebar-price">${utils.formatPrice(startPrice)}<span class="text-xs"> / ${t('nightLabel')}</span></p>${startPriceIsEstimate ? `<p class="text-[9px]" style="color:var(--text-secondary)">${t('estimatedPerNight')}</p>` : ''}</div>
      ${ratingChip(h)}
    </div>
    <button onclick="startBooking('${h.id}', 0)" class="btn-gold w-full py-3.5 rounded-2xl font-bold text-ink-900 detail-book-btn">${t('bookNowBtn')}</button>
    <p class="detail-sidebar-note"><i class="fa-solid fa-location-dot"></i> ${h.location}</p>`;
  page.innerHTML = `
    <div class="min-h-screen" style="background:var(--bg-card)">
      ${detailHero({ images: h.images || [h.image], icon: 'fa-hotel', back: 'closeHotelPage()', cls: 'detail-gallery',
        badge: h.bestseller ? `<span class="dh-badge"><i class="fa-solid fa-crown"></i>${t('bestSellerBadge')}</span>` : '',
        favId: h.id })}
      ${renderPhotoGrid(h.images || [h.image])}
      <div class="detail-layout">
        <div class="detail-main has-mbar relative -mt-6 rounded-t-[28px] p-5 space-y-6 pb-32" style="background:var(--bg-card)">
        <div>
          <p class="text-violet-400 text-[10px] tracking-widest mb-1 font-semibold">— ${(h.category || '').toUpperCase()} HOTEL</p>
          <h2 class="font-display text-2xl font-bold mb-1 leading-tight">${h.name}</h2>
          ${ratingRow(h)}
          <p class="text-xs flex items-center gap-1"><i class="fa-solid fa-location-dot text-violet-500"></i>${h.location}</p>
        </div>
        <div>
          <div class="grid grid-cols-3 lg:grid-cols-6 gap-2 am-grid" id="amGrid">
            ${(h.amenities || []).map((a, i) => `<div class="field-box rounded-xl p-2.5 flex flex-col items-center gap-1.5 text-center${i >= 6 ? ' am-x' : ''}"><i class="fa-solid ${amenityIcon(a)} text-violet-500"></i><span class="text-[9px] leading-tight">${a}</span></div>`).join('')}
          </div>
          ${(h.amenities || []).length > 6 ? `<button type="button" class="am-more" onclick="const g=document.getElementById('amGrid');const o=g.classList.toggle('open');this.firstElementChild.textContent=o?'${t('showFewerFacilities', 'Show fewer')}':'${t('showAllFacilities', 'Show all {n} facilities').replace('{n}', (h.amenities || []).length)}';this.classList.toggle('open',o)"><span>${t('showAllFacilities', 'Show all {n} facilities').replace('{n}', (h.amenities || []).length)}</span><i class="fa-solid fa-chevron-down"></i></button>` : ''}
        </div>
        <div>
          <p class="text-violet-400 text-[10px] tracking-widest mb-1 font-semibold">${t('aboutPlace')}</p>
          <h3 class="font-display text-lg font-bold mb-2">${t('aboutThisHotelHeader')}</h3>
          <p class="text-sm leading-relaxed">${h.fullDescription || h.description || ''}</p>
        </div>
        <div>
          <p class="text-violet-400 text-[10px] tracking-widest mb-1 font-semibold">${t('roomsSectionLabel')}</p>
          <h3 class="font-display text-lg font-bold mb-3">${t('roomOptionsHeader')}</h3>
          <div class="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0" id="hotelRoomsList">
            ${(h.rooms || []).map((r, i) => `
              <div class="card room-option-card rounded-2xl p-3 flex gap-3 ${window.DS_GUIDE ? '' : `cursor-pointer ${i === 0 ? 'room-selected' : ''}" onclick="selectRoomOnDetail('${h.id}', ${i})`}">
                <img alt="" src="${getImageUrl(r.image)}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'" class="w-24 h-24 rounded-xl object-cover flex-shrink-0">
                <div class="flex-1 flex flex-col justify-between">
                  <div>
                    <h4 class="font-display font-bold text-sm mb-1">${r.type}</h4>
                    <div class="flex items-center gap-2 text-[10px] mb-1"><span><i class="fa-solid fa-user-group"></i>${r.guests || 2}</span><span><i class="fa-solid fa-ruler-combined"></i>${r.size || '25m²'}</span></div>
                    <p class="text-[10px]"><i class="fa-solid fa-bed"></i>${r.beds || '1 Queen Bed'}</p>
                  </div>
                  ${window.DS_GUIDE ? '' : `<div class="flex items-center justify-between">
                    <p class="font-display font-bold text-violet-500 text-lg">${utils.formatPrice(r.price)}<span class="text-[10px]"> /${t('nightLabel')}</span></p>
                    <span class="text-[10px] font-bold text-violet-500"><i class="fa-solid fa-circle-check text-amber-500"></i> ${t('roomSelected')}</span>
                  </div>`}
                </div>
              </div>`).join('')}
          </div>
        </div>
        <div class="card rounded-2xl p-4">
          <h3 class="font-display text-lg font-bold mb-4">${t('realStoriesGuestsHeader')}</h3>
          <div class="rating-summary-block">
            <div class="rating-summary-score">
              <p class="rating-summary-number" id="hotelRatingSummary">–</p>
              <div class="text-gold-500 text-sm" id="hotelRatingStars"></div>
              <p class="rating-summary-count" id="hotelRatingCount"></p>
            </div>
            <div class="rating-bar-chart" id="hotelRatingBars"></div>
          </div>
          <button onclick="reviews.openModal('hotel','${h.id}')" class="w-full py-2.5 rounded-xl text-xs font-bold border border-violet-400/40 text-violet-500 mb-3 mt-4"><i class="fa-solid fa-pen"></i> ${t('writeReviewBtn')}</button>
          <div class="space-y-3" id="hotelReviewsList"></div>
        </div>
        </div>
        <aside class="detail-sidebar">
          <div class="detail-sidebar-card">${bookingCard}</div>
        </aside>
      </div>
      <div class="fixed bottom-0 left-0 right-0 max-w-md mx-auto backdrop-blur-xl border-t p-4 flex items-center justify-between z-10 detail-mobile-bar" style="background:var(--bg-card); border-color:var(--border-card)">
        <div><p class="text-[9px] tracking-wider mb-0.5 font-semibold">${t('selectedRoomLabel')}</p><p class="text-xl font-bold text-violet-500 font-display detail-sidebar-price" id="hotelBottomPriceAmount">${utils.formatPrice(startPrice)}<span class="text-xs"> / ${t('nightLabel')}</span></p>${startPriceIsEstimate ? `<p class="text-[9px]" style="color:var(--text-secondary)">${t('estimatedPerNight')}</p>` : ''}</div>
        <button onclick="startBooking('${h.id}', 0)" class="btn-gold px-7 py-3 rounded-2xl font-bold text-ink-900 detail-book-btn">${t('bookNowBtn')}</button>
      </div>
    </div>`;
  document.getElementById('mainApp').appendChild(page);
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  page.classList.add('active');
  window.scrollTo(0, 0);
  routeToDetail('hotels', h.id, h.name, opts);
  loadReviews('hotel', h.id, 'hotelReviewsList', 'hotelRatingSummary', 'hotelRatingBars');
}

function closeHotelPage() { const p = document.getElementById('hotelDetailPage'); if (p) p.remove(); nav.go('hotels'); }
function onGalleryScroll(el) { const idx = Math.round(el.scrollLeft / el.clientWidth); document.querySelectorAll('#galleryDots .gallery-dot').forEach((d, i) => d.classList.toggle('active', i === idx)); }
function amenityIcon(a) {
  const cat = window.DS_AMEN && DS_AMEN.icon(a); if (cat) return cat;   // the standard amenity list (any language) has its own icon
  const n = String(a || '').toLowerCase();
  const map = [
    [/wi-?fi|internet|واي|انترنت|إنترنت/, 'wifi'], [/breakfast|فطار|إفطار|افطار/, 'mug-saucer'], [/all[\s-]*inclusive|شامل/, 'gem'],
    [/kids? pool|children.?s pool|حمام أطفال/, 'child'],
    [/jacuzzi|hot ?tub|جاكوزي/, 'hot-tub-person'], [/pool|swim|حمام سباحة|سباحة|مسبح/, 'water-ladder'], [/sauna|steam|hammam|ساونا|بخار|حمام تركي|حمام مغربي/, 'fire'],
    [/spa|massage|wellness|سبا|مساج|صحي/, 'spa'], [/gym|fitness|workout|جيم|لياقة/, 'dumbbell'], [/yoga|meditat|pray|يوجا|مصلى|صلاة/, 'person-praying'],
    [/beach|shore|شاطئ|شاطيء/, 'umbrella-beach'], [/parking|garage|جراج|موقف|ركن/, 'square-parking'], [/valet|chauffeur|سائق/, 'car-side'],
    [/air.?cond|a\/c|\bac\b|تكييف/, 'snowflake'], [/heat|تدفئة|مدفأة/, 'temperature-high'], [/fan|مروحة/, 'fan'],
    [/room service|خدمة الغرف|خدمة غرف/, 'bell-concierge'], [/concierge|كونسيرج|خدمة العملاء|guest service/, 'concierge-bell'],
    [/restaurant|dining|a la carte|مطعم|مطاعم|اى لا كارت|ألا كارت/, 'utensils'], [/buffet|بوفيه/, 'plate-wheat'], [/kitchen|kitchenette|مطبخ/, 'kitchen-set'],
    [/barbecue|bbq|grill|شواء|مشاوي|باربكيو/, 'fire-burner'], [/pizza|بيتزا/, 'pizza-slice'], [/ice ?cream|آيس|ايس كريم|جيلاتي/, 'ice-cream'], [/bakery|pastry|مخبز|حلويات/, 'cookie'],
    [/cocktail|كوكتيل|كوكتيلات/, 'martini-glass-citrus'], [/\bbar\b|pub|بار|مشروبات/, 'martini-glass'], [/wine|نبيذ/, 'wine-bottle'], [/beer|بيرة/, 'beer-mug-empty'],
    [/cafe|café|coffee|tea|كافيه|قهوة|شاي/, 'mug-hot'], [/juice|عصير/, 'lemon'], [/seafood|fish|مأكولات بحرية|سمك/, 'fish-fins'],
    [/kids?|child|children|club for|أطفال|اطفال|نادي أطفال/, 'children'], [/baby|crib|nanny|رضيع|بيبي|مهد/, 'baby-carriage'], [/playground|ملعب أطفال|ألعاب أطفال/, 'puzzle-piece'],
    [/family|عائل/, 'people-roof'], [/shuttle|airport|transfer|مطار|توصيل|انتقالات/, 'van-shuttle'], [/taxi|تاكسي/, 'taxi'], [/bus|اتوبيس|أتوبيس/, 'bus'], [/car rental|rent a car|تأجير سيارات/, 'car'],
    [/bike|bicycle|cycl|دراج|عجل/, 'bicycle'], [/diving|dive|scuba|snorkel|غوص|غطس|سنوركل/, 'fish'], [/water ?sport|boat|sail|yacht|kayak|رياضات مائية|قارب|مراكب|يخت|كاياك/, 'sailboat'],
    [/cruise|ship|رحلات بحرية|سفينة/, 'ship'], [/marina|dock|port|مرسى|مارينا/, 'anchor'], [/jet.?ski|جيت سكي|banana|بنانا|parasail|باراسيل/, 'water'],
    [/tennis|squash|تنس|اسكواش/, 'table-tennis-paddle-ball'], [/golf|جولف/, 'golf-ball-tee'], [/football|soccer|كرة قدم/, 'futbol'], [/volley|كرة طائرة/, 'volleyball'], [/basket|كرة سلة/, 'basketball'],
    [/ski|تزلج/, 'person-skiing'], [/hik|trek|desert|safari|سفاري|هايكنج|جبل/, 'person-hiking'], [/camp|bedouin|خيمة|بدوي|تخييم/, 'campground'], [/horse|camel|خيل|جمل|جمال/, 'horse'],
    [/reception|24|استقبال/, 'clock'], [/check.?in|check.?out|late|تسجيل/, 'calendar-check'], [/laundry|iron|dry clean|مغسلة|كي|غسيل/, 'shirt'], [/cleaning|housekeep|تنظيف|نظافة/, 'broom'], [/hygien|sanit|تعقيم/, 'hands-bubbles'],
    [/safe|vault|خزنة|خزينة/, 'vault'], [/security|cctv|حراسة|أمن|امن|مراقبة/, 'shield-halved'], [/key ?card|keycard|key|مفتاح/, 'key'],
    [/fire|smoke detector|extinguisher|حريق|طفاية/, 'fire-extinguisher'], [/first aid|medical|doctor|clinic|nurse|طبيب|عيادة|طبي|إسعاف/, 'kit-medical'], [/pharmacy|صيدلية/, 'pills'],
    [/music|live|entertain|animation|show|disco|night ?club|موسيق|ترفيه|عروض|أنيميشن|ديسكو|نايت/, 'guitar'], [/karaoke|كاريوكي/, 'microphone'], [/theat|مسرح/, 'masks-theater'], [/cinema|movie|سينما|فيلم/, 'film'],
    [/game|arcade|playstation|ألعاب|جيمز/, 'gamepad'], [/billiard|pool table|بلياردو|snooker/, 'dice'], [/chess|شطرنج/, 'chess'], [/library|book|مكتبة|كتب/, 'book-open'], [/casino|كازينو/, 'dice'],
    [/business|office|work ?space|مكتب|مركز أعمال/, 'briefcase'], [/meeting|conference|اجتماع|مؤتمر|قاعة/, 'users-rectangle'], [/print|طباع/, 'print'], [/computer|pc|كمبيوتر/, 'computer'], [/fax|فاكس/, 'fax'],
    [/wedding|event|party|banquet|حفل|فرح|مناسب|زفاف/, 'champagne-glasses'], [/garden|حديقة|حدائق|landscap/, 'seedling'], [/park|nature|green|طبيع|منتزه/, 'tree'],
    [/terrace|balcon|روف|rooftop|بلكون|شرفة|تراس|سطح/, 'umbrella'], [/view|panoram|إطلال|اطلال|اطلالة|إطلالة/, 'mountain-sun'], [/sun ?bed|solarium|sun|شمس|تشميس/, 'sun'],
    [/shop|store|mall|boutique|gift|متجر|محل|تسوق|هدايا/, 'bag-shopping'], [/supermarket|market|سوبر ماركت|ماركت/, 'cart-shopping'], [/exchange|currency|atm|صرف|صراف|عملات/, 'money-bill-transfer'],
    [/pet|dog|حيوان|كلب/, 'paw'], [/disab|accessib|wheelchair|ذوي|كرسي متحرك|احتياجات/, 'wheelchair'], [/elevator|lift|مصعد|أسانسير/, 'elevator'], [/stairs|سلم/, 'stairs'],
    [/no smoking|non.?smoking|ممنوع التدخين|غير مدخن/, 'smoking-ban'], [/smok|تدخين|شيشة|hookah/, 'smoking'],
    [/shower|دش/, 'shower'], [/bath|حمام/, 'bath'], [/toilet|restroom|مرحاض|دورة مياه/, 'toilet'], [/toiletr|soap|shampoo|amenities kit|صابون|شامبو|أدوات استحمام/, 'pump-soap'], [/hair ?dry|مجفف|سشوار/, 'wind'],
    [/hair|salon|barber|beauty|coiffeur|كوافير|حلاق|تجميل|صالون/, 'scissors'], [/nail|manicure|مانيكير|أظافر/, 'hand-sparkles'],
    [/tv|television|satellite|تلفزيون|تلفاز|شاشة|ستالايت/, 'tv'], [/radio|راديو/, 'radio'], [/phone|telephone|call|هاتف|تليفون/, 'phone'], [/camera|photo|تصوير/, 'camera'], [/video|فيديو/, 'video'],
    [/charg|plug|socket|electric|شاحن|كهرباء|مقبس/, 'charging-station'], [/fuel|gas station|بنزين|وقود/, 'gas-pump'], [/luggage|baggage|storage|أمتعة|شنط|حقائب/, 'suitcase'],
    [/bed|sleep|bedroom|king|twin|سرير|غرفة نوم|غرف/, 'bed'], [/wake|alarm|منبه|إيقاظ/, 'bell-slash'], [/pillow|blanket|وسادة|مخدة|بطانية/, 'bed'],
    [/language|multilingual|translat|لغات|ترجمة/, 'language'], [/tour|excursion|guide|sightsee|جولة|رحلات|مرشد|سياحي/, 'binoculars'], [/history|museum|temple|monument|متحف|أثري|معبد/, 'landmark'],
    [/mosque|مسجد|جامع/, 'mosque'], [/church|كنيسة/, 'church'], [/school|class|course|lesson|تعليم|دروس|دورة/, 'graduation-cap'], [/wheat|gluten|gluten.?free|خالي من الجلوتين/, 'wheat-awn'],
    [/halal|حلال/, 'hand-holding-heart'], [/vegan|vegetarian|organic|نباتي|عضوي|صحية/, 'carrot'], [/free cancel|cancel|إلغاء/, 'calendar-check'], [/discount|offer|deal|special|خصم|عرض خاص/, 'tags'],
    [/vip|luxury|premium|exclusive|فاخر|مميز|حصري/, 'crown'], [/romantic|honeymoon|couple|رومانس|شهر العسل|أزواج/, 'heart'], [/welcome|gift|هدية|ترحيب/, 'gift'], [/night|evening|ليل/, 'moon'],
    [/bell|جرس|خدمة/, 'bell-concierge']
  ];
  for (const [re, ic] of map) if (re.test(n)) return 'fa-' + ic;
  return 'fa-hand-holding-heart';   // unknown custom service: hospitality glyph (never a bare check mark)
}
function selectRoomOnDetail(hotelId, roomIndex) {
  const h = CATALOG.hotels.find(x => x.id === hotelId); const r = h?.rooms?.[roomIndex]; if (!r) return;
  // Updates BOTH the mobile fixed bar and the desktop sticky sidebar card,
  // since a room pick needs to stay in sync wherever the price/button show.
  document.querySelectorAll('#hotelDetailPage .detail-sidebar-price').forEach(el => { el.innerHTML = `${utils.formatPrice(r.price)}<span class="text-xs"> / ${t('nightLabel')}</span>`; });
  document.querySelectorAll('#hotelDetailPage .detail-book-btn').forEach(btn => btn.setAttribute('onclick', `startBooking('${hotelId}', ${roomIndex})`));
  document.querySelectorAll('#hotelRoomsList .room-option-card').forEach((card, i) => card.classList.toggle('room-selected', i === roomIndex));
}

function startBooking(hotelId, roomIndex) {
  if (!authToken) { auth.require(() => startBooking(hotelId, roomIndex), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
  if (!allChildAgesSelected()) { toast(t('errSelectChildAgesBooking'), 'error'); openGuestsModal(); return; }
  const h = CATALOG.hotels.find(x => x.id === hotelId);
  const r = h?.rooms?.[roomIndex];
  if (!h || !r) return;
  state.currentHotel = h;
  state.currentRoom = r;
  state.currentRoomIndex = roomIndex; // lets the server recompute the price for exactly this room
  state.bookingDraft = {
    name: currentUser?.displayName || currentUser?.name || '',
    email: currentUser?.email || '',
    phone: (currentUser?.countryCode || '') + (currentUser?.phone || ''),
    requests: '',
    payment: 'card',
    checkin: search.stay().ci,
    checkout: search.stay().co,
  };
  renderBookingStep(2);
}

function renderBookingStep(step) {
  state.bookingStep = step;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  ['bookingFlowPage','hotelDetailPage'].forEach(id => { const el = document.getElementById(id); if (el) el.remove(); });
  const h = state.currentHotel, r = state.currentRoom;
  const nights = Math.max(1, Math.round((new Date(state.bookingDraft.checkout) - new Date(state.bookingDraft.checkin)) / 86400000));
  const pricing = computeRoomPricing(r, state.guests, state.guests.rooms, nights);
  const q0 = bkQuote('hotel', pricing.roomTotal, planOf('hotel'));
  const taxes = q0.tax + q0.fee, total = q0.total;
  const page = document.createElement('div'); page.id = 'bookingFlowPage'; page.className = 'page bk-flow';
  const summary = bkSummary({
    img: h.image, title: h.name, sub: r.type, total,
    rows: [
      [t('checkinLabel'), utils.formatDate(state.bookingDraft.checkin)],
      [t('checkoutLabel'), utils.formatDate(state.bookingDraft.checkout)],
      [t('nightsLabel'), String(nights)],
      [t('guestsLabel'), `${state.guests.adults} ${t('adults')}${state.guests.children ? `, ${state.guests.children} ${t('children')}` : ''}`],
      [`${r.type} × ${state.guests.rooms} ${t('roomsCountSuffix')}`, utils.formatPrice(pricing.baseRoomTotal)],
    ],
    extra: (pricing.childrenBreakdown.length ? `
      <div class="booking-summary-row" style="flex-direction:column; align-items:flex-start; gap:4px;">
        <span style="font-size:11px;">${t('children')} (${pricing.freeChildrenCount} ${t('freeLabel')})</span>
        ${pricing.childrenBreakdown.map(c => `<div class="flex justify-between w-full text-[11px]"><span>${t('ageLabel')} ${c.age}</span><span>${c.fee > 0 ? utils.formatPrice(c.fee) + ' / ' + t('nightLabel') : t('freeLabel')}</span></div>`).join('')}
      </div>` : '') + `<div class="booking-summary-row"><span>${t('taxesFeesLabel')}</span><span data-bk-tax>${utils.formatPrice(taxes)}</span></div>`,
  });
  let main = '';
  if (step === 2) {
    main = `
      ${bkGuestCard()}
      <form id="bkForm" onsubmit="submitGuestDetails(event)">
        ${bkCard('fa-calendar-days', t('stayDatesHeader'), `
          <div class="bk-grid-2">
            ${bkDateField('bkCheckin', t('checkinLabel'), state.bookingDraft.checkin, 'fa-right-to-bracket')}
            ${bkDateField('bkCheckout', t('checkoutLabel'), state.bookingDraft.checkout, 'fa-right-from-bracket')}
          </div>`)}
        ${bkCard('fa-user-group', t('guestsLabel'), `
          <button type="button" class="bk-edit-row" onclick="openGuestsModal()">
            <span>${state.guests.adults} ${t('adults')}${state.guests.children ? `, ${state.guests.children} ${t('children')}` : ''}, ${state.guests.rooms} ${t('roomsCountSuffix')}</span><em>${t('editBtn')}<i class="fa-solid fa-pen" aria-hidden="true"></i></em>
          </button>`)}
        ${bkCard('fa-comment-dots', t('phSpecialRequests'), `<textarea id="bkRequests" rows="3" placeholder="${t('phSpecialRequests')}" class="bk-input bk-textarea">${esc(state.bookingDraft.requests || '')}</textarea>`)}
      </form>
      <div class="bk-bar">
        <div class="bk-bar-total"><small>${t('totalLabel')}</small><b>${utils.formatPrice(total)}</b></div>
        <button type="submit" form="bkForm" class="btn-violet bk-cta">${t('continueBtn')}<i class="fa-solid fa-arrow-right rtl-flip" aria-hidden="true"></i></button>
      </div>`;
  } else if (step === 3) {
    main = `
      ${bkCard('fa-coins', t('choosePaymentOptionLabel'), paymentPlanSelector(pricing.roomTotal, 'hotel'))}
      ${bkCard('fa-credit-card', t('paymentMethodHeader'), paymentMethodsBlock(state.bookingDraft.payment, 'setHotelPaymentMethod'))}
      <div class="bk-bar">
        <button onclick="payAndConfirmHotelBooking(${pricing.roomTotal}, ${taxes}, ${total}, ${nights})" id="hotelPayBtn" class="btn-violet bk-cta bk-cta-wide"><i class="fa-solid fa-lock" aria-hidden="true"></i>${payBtnLabel('hotel', pricing.roomTotal)}</button>
      </div>`;
  }
  page.innerHTML = bkShell({
    step, main, side: summary,
    backAction: step === 2 ? 'closeBookingFlow()' : 'renderBookingStep(2)',
    title: step === 2 ? t('bookingDetailsHeader') : t('paymentStepLabel'),
  });
  document.getElementById('mainApp').appendChild(page);
  page.classList.add('active'); if (!window.__bkKeep) window.scrollTo(0,0);
}

function setHotelPaymentMethod(m) { state.bookingDraft.payment = m; renderBookingStep(3); }
function closeBookingFlow() { const p = document.getElementById('bookingFlowPage'); if (p) p.remove(); showHotelPage(state.currentHotel.id); }
function submitGuestDetails(e) { e.preventDefault(); state.bookingDraft.checkin = document.getElementById('bkCheckin').dataset.value; state.bookingDraft.checkout = document.getElementById('bkCheckout').dataset.value; state.bookingDraft.requests = document.getElementById('bkRequests').value; renderBookingStep(3); }
// Looks up the per-night fee for one child's age against the room's own
// childPricingTiers (e.g. [{minAge:0,maxAge:2,fee:0}, {minAge:3,maxAge:6,fee:150}, ...]).
// Rooms that don't define tiers yet fall back to the old flat extraChildFee,
// so existing hotels.json entries keep working without migration.
function computeChildFee(room, age) {
  const tiers = room.childPricingTiers;
  if (Array.isArray(tiers) && tiers.length) {
    const tier = tiers.find(t => age >= t.minAge && age <= t.maxAge);
    if (tier) return tier.fee || 0;
  }
  return room.extraChildFee || 0;
}

function computeRoomPricing(room, guests, roomsCount, nights) {
  const baseOcc = room.baseOccupancy || 2;
  const extraAdultFee = room.extraAdultFee || 0;
  const adultsPerRoom = Math.ceil(guests.adults / roomsCount);
  const extraAdults = Math.max(0, adultsPerRoom - baseOcc);

  // Children are priced individually by age rather than as a flat
  // "extra child" count. "freeChildrenPerRoom" slots are given to the
  // children with the lowest fee first (most favorable to the guest —
  // e.g. an infant tier at 0 EGP is always free before an older child's
  // fee is ever charged).
  const ages = (guests.childAges || []).filter(a => a !== null && a !== undefined && !isNaN(a));
  const perChildFees = ages.map(age => computeChildFee(room, age)).sort((a, b) => a - b);
  const freeSlots = Math.max(0, (room.freeChildrenPerRoom ?? 2) * roomsCount);
  const payableChildFees = perChildFees.slice(freeSlots);
  const childFeeTotalPerNight = payableChildFees.reduce((sum, f) => sum + f, 0);

  const roomAndAdultsPerNight = (room.price + (extraAdults * extraAdultFee)) * roomsCount;
  const roomAndAdultsTotal = roomAndAdultsPerNight * nights;
  const childrenTotal = childFeeTotalPerNight * nights;

  return {
    roomTotal: roomAndAdultsTotal + childrenTotal,
    extraFeesTotal: (extraAdults * extraAdultFee * roomsCount * nights) + childrenTotal,
    baseRoomTotal: room.price * roomsCount * nights,
    childrenBreakdown: ages.map(age => ({ age, fee: computeChildFee(room, age) })),
    freeChildrenCount: Math.min(ages.length, freeSlots),
  };
}

async function payAndConfirmHotelBooking(roomTotal, taxes, total, nights) {
  await loadBkPricing(); total = bkQuote('hotel', roomTotal, planOf('hotel')).total;
  if (!authToken) { auth.require(() => payAndConfirmHotelBooking(roomTotal, taxes, total, nights), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
  if (!navigator.onLine && await queueBookingDraft('hotel')) return;
  const btn = document.getElementById('hotelPayBtn'); btn.disabled = true; btn.innerHTML = 'Processing…';
  const orderId = utils.generateId();
  try {
    const bookingData = {
      id: orderId,
      type: 'hotel',
      hotelId: state.currentHotel.id,
      hotelName: state.currentHotel.name,
      image: getImageUrl(state.currentHotel.image),
      location: state.currentHotel.location,
      rating: state.currentHotel.rating,
      name: state.bookingDraft.name,
      email: state.bookingDraft.email,
      phone: state.bookingDraft.phone,
      requests: state.bookingDraft.requests,
      checkin: state.bookingDraft.checkin,
      checkout: state.bookingDraft.checkout,
      guests: state.guests.adults + state.guests.children,
      adults: state.guests.adults,
      children: state.guests.children,
      childAges: state.guests.childAges || [],
      infants: state.guests.infants || 0,
      rooms: state.guests.rooms,
      roomType: state.currentRoom.type,
      roomIndex: state.currentRoomIndex,
      nights,
      payment: state.bookingDraft.payment,
      total,
      paymentPlan: planOf('hotel'),
      currency: 'EGP',
      priceFormatted: utils.formatPrice(total),
      status: 'pending_payment',
      reviewed: false,
      createdAt: new Date().toISOString(),
    };

    await apiFetch('/api/user/bookings', { method: 'POST', body: JSON.stringify({ booking: bookingData }) });

    // Direct API charge — customer never leaves this page. Card fields are
    // collected by our own form (see paymentMethodsBlock) and 3D Secure, if
    // triggered, opens as an in-page modal rather than a redirect.
    // Charges exactly what the chosen plan owes now — bookings-worker computes
    // and stores the same deposit/full split server-side and rejects any other amount.
    const success = await processKashierPayment(orderId, amountDueNow('hotel', roomTotal), 'EGP', btn);
    if (!success) { btn.disabled = false; btn.innerHTML = payBtnLabel('hotel', roomTotal); return; }
    bookingData.status = 'completed';
    state.bookings.unshift(bookingData);
    bookings.render();
    renderBookingConfirmation(bookingData);
    btn.disabled = false; btn.innerHTML = t('payNowBtn');
  } catch (e) {
    toast('Payment error: ' + e.message, 'error');
    btn.disabled = false; btn.innerHTML = t('payNowBtn');
  }
}

// ==================== EXCURSION DETAILS & BOOKING ====================
// ==================== SHARED DETAIL HERO ====================
// One hero for every detail page: swipeable gallery, back (inline-start) + share (inline-end) buttons, photo counter and dots.
// Positions use logical CSS (.dh-back / .dh-share in style.css) — NOT Tailwind utilities: tailwind.css is a precompiled subset, so a class like `end-4`
// that no page used before simply does not exist (that is what stacked the share button on top of the back button).
function detailHero({ images, icon = 'fa-image', back, badge = '', cls = '', share = true, extra = '', favId = '' }) {
  if (favId && !extra) extra = favBtn(favId, 'dh-btn dh-extra ds-detail-back');
  const imgs = (images || []).filter(Boolean);
  const list = imgs.length ? imgs : [''];
  window.__lightboxImages = imgs;
  const slides = list.map((img, i) => `<div class="dh-slide ${img ? '' : 'dh-fail'}" ${img ? `onclick="openLightbox(${i})"` : ''}>${img ? `<img alt="" src="${getImageUrl(img)}" referrerpolicy="no-referrer" ${i ? 'loading="lazy"' : ''} onerror="dhFail(this)">` : ''}<img class="dh-ph" src="${WATERMARK_IMG}" alt="" aria-hidden="true"></div>`).join('');
  return `
    <div class="dh ${cls}">${window.DS_SITE === 'app' ? '<div class="ds-waves ds-waves--hero" aria-hidden="true"><i></i><i></i><i></i></div>' : ''}
      <div class="dh-track" onscroll="dhScroll(this)">${slides}</div>
      <div class="dh-shade"></div>
      <button type="button" class="dh-btn dh-back ds-detail-back" data-back onclick="${back}" aria-label="Back"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>
      ${share ? `<button type="button" class="dh-btn dh-share ds-detail-back" onclick="dhShare()" aria-label="${t('rdShare', 'Share')}"><i class="fa-solid fa-share-nodes" aria-hidden="true"></i></button>` : ''}
      ${extra}
      ${badge}
      ${list.length > 1 ? `<span class="dh-count"><bdi dir="ltr">1 / ${list.length}</bdi></span><div class="dh-dots${list.length > 7 ? ' many' : ''}">${list.map((_, i) => `<span class="gallery-dot ${i ? '' : 'active'}"></span>`).join('')}</div>` : ''}
    </div>`;
}
function dhFail(img) { const s = img.parentNode; if (s) s.classList.add('dh-fail'); img.remove(); }
function dhScroll(el) {
  const hero = el.closest('.dh'); if (!hero) return;
  const idx = Math.round(Math.abs(el.scrollLeft) / (el.clientWidth || 1));            // scrollLeft is negative in RTL
  hero.querySelectorAll('.gallery-dot').forEach((d, i) => d.classList.toggle('active', i === idx));
  const c = hero.querySelector('.dh-count bdi'); if (c) c.textContent = `${idx + 1} / ${el.children.length}`;
}
async function dhShare() {
  const url = location.href, title = document.title;
  try { if (navigator.share) { await navigator.share({ title, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast(t('rdCopied', 'Link copied'), 'success'); } catch (e) { toast(url); }
}
window.dhShare = dhShare; window.rdShare = dhShare;

// "Open now / Closed" from a free-text hours string such as "12:00 PM – 12:00 AM" (Cairo time). Returns null when it cannot tell.
function openState(hours) {
  const s = String(hours || '');
  if (/24\s*(h|hr|hrs|hours|\/\s*7)|24\/7|round the clock/i.test(s)) return { open: true, all: true };
  const m = s.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM|am|pm)?\s*(?:–|—|-|to)\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM|am|pm)?/);
  if (!m) return null;
  const mins = (h, mi, ap) => { h = +h; mi = +(mi || 0); if (ap) { ap = ap.toLowerCase(); if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; } return h * 60 + mi; };
  const a = mins(m[1], m[2], m[3] || m[6]), b = mins(m[4], m[5], m[6] || m[3]);
  let now; try { const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()); now = (+p.find(x => x.type === 'hour').value % 24) * 60 + +p.find(x => x.type === 'minute').value; } catch (e) { return null; }
  const open = a === b ? true : a < b ? (now >= a && now < b) : (now >= a || now < b);          // a > b: the range crosses midnight
  return { open };
}

// ==================== EXCURSION (TRIP) DETAILS ====================
// Hero -> title + facts strip -> trust pills -> sticky tabs (Overview / Included / Itinerary / Reviews) -> fixed booking bar.
// Excursions and packages share one detail page + booking flow. A package is flagged `__pkg` (data.js) and is booked as type 'package'.
const findExcursionOrPackage = (id) => CATALOG.excursions.find(i => i.id === id) || (CATALOG.packages || []).find(i => i.id === id);
const pkgByPackage = (x) => !!x && x.priceMode === 'package';                                  // one price for the whole package
const pkgPeople = (x) => Math.max(1, Math.min(50, Number(x && x.groupSize) || 2));              // head count covered by a per-package price
const exSubtotal = (x, n) => pkgByPackage(x) ? Number(x.price) : Number(x.price) * n;
function showExcursionPage(excursionId, opts = {}) {
  const x = findExcursionOrPackage(excursionId);
  if (!x) return toast(t('errExcursionNotFound'), 'error');
  state.currentExcursion = x;
  const old = document.getElementById('excursionDetailPage'); if (old) old.remove();
  const page = document.createElement('div'); page.id = 'excursionDetailPage'; page.className = 'page';
  const E = (v) => esc(String(v == null ? '' : v));
  const imgs = (x.images && x.images.length ? x.images : [x.image]).filter(Boolean);
  const meet = x.meetingPoint || t('defaultMeetingPoint');
  const mapHref = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(meet);
  const inc = x.includes || [], exc = x.excludes || [], bring = x.whatToBring || [], steps = x.itinerary || [];
  const priceBlock = pkgByPackage(x)
    ? `<p class="ex-from">${t('pkgPriceFor', 'Price for')} ${pkgPeople(x)} ${t('peopleLabel')}</p><p class="ex-price">${utils.formatPrice(x.price)}<span>/${t('pkgPerPackage', 'package')}</span></p>`
    : `<p class="ex-from">${t('fromLabel')}</p><p class="ex-price">${utils.formatPrice(x.price)}<span>/${t('perPersonLabel')}</span></p>`;
  const bookingCard = `
    <div class="detail-price-row"><div>${priceBlock}</div>${ratingChip(x)}</div>
    <button onclick="startExcursionBooking('${x.id}')" class="btn-gold w-full py-3.5 rounded-2xl font-bold text-ink-900">${t('bookNowBtn')}</button>
    <p class="detail-sidebar-note"><i class="fa-regular fa-clock"></i> ${E(x.duration)} · <i class="fa-solid fa-location-dot"></i> ${E(meet)}</p>`;
  const tabs = [
    ['ex-overview', t('excSectionOverview', 'Overview')],
    (inc.length || exc.length || bring.length) ? ['ex-included', t('excSectionIncluded', 'Included')] : null,
    steps.length ? ['ex-itinerary', t('excSectionItinerary', 'Schedule')] : null,
    ['ex-reviews', t('sectionReviewsEyebrow', 'Reviews')]
  ].filter(Boolean);

  page.innerHTML = `
    <div class="min-h-screen rd ex" style="background:var(--bg-card)">
      ${detailHero({ favId: x.id, images: imgs, icon: 'fa-water', back: 'closeExcursionPage()', cls: 'detail-gallery', badge: x.packageType ? `<span class="dh-badge"><i class="fa-solid fa-gift" aria-hidden="true"></i> ${E(pkgLabel(x.packageType))} · ${E(t('pkgPackage', 'Package'))}</span>` : (x.category ? `<span class="dh-badge">${E(excursionsUi.categoryLabel(x.category))}</span>` : '') })}
      ${renderPhotoGrid(imgs.length ? imgs : [PLACEHOLDER_IMG])}
      <div class="detail-layout">
        <div class="detail-main has-mbar relative -mt-6 rounded-t-[28px] p-5 rd-main ex-main" style="background:var(--bg-card)">
          <header class="rd-head">
            <h1 class="rd-title">${E(x.title)}</h1>
            ${hasRating(x) ? `<div class="rd-rating">${utils.renderStars(x.rating)}<b>${ratingNum(x)}</b>${reviewsN(x) ? `<span>(${reviewsN(x)} ${t('reviewsCountSuffix')})</span>` : ''}</div>` : ''}
          </header>
          <div class="ex-facts">
            <div class="ex-fact"><i class="fa-regular fa-clock" aria-hidden="true"></i><small>${t('exDuration', 'Duration')}</small><b>${E(x.duration || '—')}</b></div>
            <div class="ex-fact"><i class="fa-solid fa-calendar-check" aria-hidden="true"></i><small>${t('scheduleLabel')}</small><b>${t('dailyLabel')}</b></div>
            <a class="ex-fact ex-fact-wide ex-map" href="${E(mapHref)}" target="_blank" rel="noopener"><i class="fa-solid fa-location-dot" aria-hidden="true"></i><small>${t('meetingPointLabel')}</small><b>${E(meet)}</b><em class="ex-go"><i class="fa-solid fa-location-arrow" aria-hidden="true"></i><span>${t('branchDirections', 'Directions')}</span></em></a>
          </div>
          <div class="ex-trust">
            <span><i class="fa-solid fa-rotate-left"></i>${t('freeCancellationBadge')}</span>
            <span><i class="fa-solid fa-bolt"></i>${t('instantConfirmationBadge')}</span>
            <span><i class="fa-solid fa-shield-heart"></i>${t('secureBookingBadge')}</span>
          </div>
          <nav class="rd-tabs" id="rdTabs" aria-label="Sections">${tabs.map((tb, i) => `<button type="button" class="rd-tab ${i === 0 ? 'on' : ''}" data-t="${tb[0]}" onclick="rdGo('${tb[0]}')">${tb[1]}</button>`).join('')}</nav>

          <section class="rd-sec" id="ex-overview"><h3 class="rd-h">${t('overviewHeader')}</h3><p class="rd-about">${E(x.fullDescription || x.description)}</p></section>

          ${(inc.length || exc.length || bring.length) ? `<section class="rd-sec" id="ex-included"><h3 class="rd-h">${window.DS_GUIDE ? t('excWhatsIncluded') : t('pricesInclusionsLabel')}</h3>
            <div class="ex-inc">
              ${inc.length ? `<div class="ex-inc-card ex-in"><p><i class="fa-solid fa-circle-check"></i>${t('excSectionIncluded')}</p><ul>${inc.map(i => `<li>${E(i)}</li>`).join('')}</ul></div>` : ''}
              ${exc.length ? `<div class="ex-inc-card ex-out"><p><i class="fa-solid fa-circle-xmark"></i>${t('notIncludedLabel')}</p><ul>${exc.map(i => `<li>${E(i)}</li>`).join('')}</ul></div>` : ''}
            </div>
            ${bring.length ? `<h4 class="ex-sub">${t('whatToBringHeader')}</h4><div class="ex-bring">${bring.map(i => `<span><i class="fa-solid fa-suitcase-rolling"></i>${E(i)}</span>`).join('')}</div>` : ''}
          </section>` : ''}

          ${steps.length ? `<section class="rd-sec" id="ex-itinerary"><h3 class="rd-h">${t('tripItineraryHeader')}<em>${steps.length}</em></h3>
            <ol class="ex-steps">${steps.map((s, i) => `
              <li class="ex-step">
                <span class="ex-step-time">${E(s.time || '')}</span>
                <span class="ex-step-dot">${i + 1}</span>
                <div class="ex-step-card"><p class="ex-step-title">${E(s.title || '')}</p>${s.description ? `<p class="ex-step-desc">${E(s.description)}</p>` : ''}</div>
              </li>`).join('')}</ol>
          </section>` : ''}

          <section class="rd-sec" id="ex-reviews">
            <h3 class="rd-h">${t('realStoriesTravelersHeader')}</h3>
            <div class="rating-summary-block">
              <div class="rating-summary-score">
                <p class="rating-summary-number" id="excursionRatingSummary">–</p>
                <div class="text-gold-500 text-sm" id="excursionRatingStars"></div>
                <p class="rating-summary-count" id="excursionRatingCount"></p>
              </div>
              <div class="rating-bar-chart" id="excursionRatingBars"></div>
            </div>
            <button onclick="reviews.openModal('excursion','${x.id}')" class="ex-review-btn">${t('writeReviewBtn')}</button>
            <div class="space-y-3" id="excursionReviewsList"></div>
          </section>
        </div>
        <aside class="detail-sidebar"><div class="detail-sidebar-card">${bookingCard}</div></aside>
      </div>
      <div class="fixed bottom-0 left-0 right-0 max-w-md mx-auto backdrop-blur-xl border-t p-4 flex items-center justify-between z-10 detail-mobile-bar" style="background:var(--bg-card); border-color:var(--border-card)">
        <div>${priceBlock}</div>
        <button onclick="startExcursionBooking('${x.id}')" class="btn-gold px-7 py-3 rounded-2xl font-bold text-ink-900">${t('bookNowBtn')}</button>
      </div>
    </div>`;
  document.getElementById('mainApp').appendChild(page);
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  page.classList.add('active');
  window.scrollTo(0, 0);
  routeToDetail('excursions', x.id, x.title, opts);
  loadReviews('excursion', x.id, 'excursionReviewsList', 'excursionRatingSummary', 'excursionRatingBars');
  I18N.set(I18N.get());
  rdSpy(page);
}

function closeExcursionPage() { const p = document.getElementById('excursionDetailPage'); if (p) p.remove(); nav.go(state.currentExcursion && state.currentExcursion.__pkg ? 'packages' : 'excursions'); }
function onGalleryScroll(el, dotsId) { const idx = Math.round(el.scrollLeft / el.clientWidth); document.querySelectorAll(`#${dotsId} .gallery-dot`).forEach((d, i) => d.classList.toggle('active', i === idx)); }
// Back-compat alias — existing excursion markup calls this by name directly.
function onExcursionGalleryScroll(el) { onGalleryScroll(el, 'excursionGalleryDots'); }
function startExcursionBooking(id) {
  if (!authToken) { auth.require(() => startExcursionBooking(id), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
  const x = findExcursionOrPackage(id);
  if (!x) return;
  state.currentExcursion = x;
  state.bookingDraft = { name: currentUser?.displayName || currentUser?.name || '', email: currentUser?.email || '', phone: (currentUser?.countryCode || '') + (currentUser?.phone || ''), participants: pkgByPackage(x) ? pkgPeople(x) : Math.min(15, state.tripPax || 2), payment: 'card', date: search.selectedCheckIn || utils.addDays(utils.todayIso(), 1) };
  renderExcursionBookingStep(2);
}

function renderExcursionBookingStep(step) {
  state.bookingStep = step;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const existing = document.getElementById('excursionBookingFlowPage'); if (existing) existing.remove();
  const x = state.currentExcursion; const subtotal = exSubtotal(x, state.bookingDraft.participants); const q0 = bkQuote('excursion', subtotal, planOf('excursion')); const taxes = q0.tax + q0.fee; const total = q0.total;
  const page = document.createElement('div'); page.id = 'excursionBookingFlowPage'; page.className = 'page bk-flow';
  const summary = bkSummary({
    img: x.image, title: x.title, sub: `${x.packageType ? pkgLabel(x.packageType) + ' · ' + t('pkgPackage', 'Package') : excursionsUi.categoryLabel(x.category)} · ${x.duration}`, total,
    rows: [
      [t('dateLabel'), utils.formatDate(state.bookingDraft.date)],
      [pkgByPackage(x) ? `${x.title} (${state.bookingDraft.participants} ${t('peopleLabel')})` : `${x.title} × ${state.bookingDraft.participants}`, utils.formatPrice(subtotal)],
      [t('taxesFeesLabel'), `<span data-bk-tax>${utils.formatPrice(taxes)}</span>`],
    ],
  });
  let main = '';
  if (step === 2) {
    main = `
      ${bkGuestCard()}
      <form id="bkForm" onsubmit="submitExcursionDetails(event)">
        ${bkCard('fa-compass', t('tripDetailsHeader'), `
          ${bkDateField('ekDate', t('dateLabel'), state.bookingDraft.date)}
          ${pkgByPackage(x) ? `<p class="text-sm" style="color:var(--text-secondary)"><i class="fa-solid fa-users" aria-hidden="true"></i> ${t('pkgForPeople', 'for {n} people').replace('{n}', state.bookingDraft.participants)} — ${t('pkgFixedPrice', 'one price for the whole package')}</p>` : bkCounter('fa-users', t('participantsLabel'), 'ekParticipantsLabel', `${state.bookingDraft.participants} ${t('peopleLabel')}`, 'adjustParticipants(-1)', 'adjustParticipants(1)')}`)}
      </form>
      <div class="bk-bar">
        <div class="bk-bar-total"><small>${t('totalLabel')}</small><b id="ekBarTotal">${utils.formatPrice(total)}</b></div>
        <button type="submit" form="bkForm" class="btn-violet bk-cta">${t('continueBtn')}<i class="fa-solid fa-arrow-right rtl-flip" aria-hidden="true"></i></button>
      </div>`;
  } else if (step === 3) {
    main = `
      ${bkCard('fa-coins', t('choosePaymentOptionLabel'), paymentPlanSelector(subtotal, 'excursion'))}
      ${bkCard('fa-credit-card', t('paymentMethodHeader'), paymentMethodsBlock(state.bookingDraft.payment, 'setExcursionPaymentMethod'))}
      <div class="bk-bar">
        <button onclick="payAndConfirmExcursionBooking(${subtotal}, ${taxes}, ${total})" id="excursionPayBtn" class="btn-violet bk-cta bk-cta-wide"><i class="fa-solid fa-lock" aria-hidden="true"></i>${payBtnLabel('excursion', subtotal)}</button>
      </div>`;
  }
  page.innerHTML = bkShell({
    step, main, side: summary,
    backAction: step === 2 ? 'closeExcursionBookingFlow()' : 'renderExcursionBookingStep(2)',
    title: step === 2 ? t('bookingDetailsHeader') : t('paymentStepLabel'),
  });
  document.getElementById('mainApp').appendChild(page); page.classList.add('active'); if (!window.__bkKeep) window.scrollTo(0,0);
}

function setExcursionPaymentMethod(m) { state.bookingDraft.payment = m; renderExcursionBookingStep(3); }
function closeExcursionBookingFlow() { const p = document.getElementById('excursionBookingFlowPage'); if (p) p.remove(); showExcursionPage(state.currentExcursion.id); }
function adjustParticipants(delta) { const v = state.bookingDraft.participants + delta; if (v >= 1 && v <= 15) { state.bookingDraft.participants = v; bkRefresh(); } }
function submitExcursionDetails(e) { e.preventDefault(); state.bookingDraft.date = document.getElementById('ekDate').dataset.value; renderExcursionBookingStep(3); }

async function payAndConfirmExcursionBooking(subtotal, taxes, total) {
  await loadBkPricing(); total = bkQuote('excursion', subtotal, planOf('excursion')).total;
  if (!authToken) { auth.require(() => payAndConfirmExcursionBooking(subtotal, taxes, total), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
  if (!navigator.onLine && await queueBookingDraft('excursion')) return;
  const btn = document.getElementById('excursionPayBtn'); btn.disabled = true; btn.innerHTML = 'Processing…';
  const orderId = utils.generateId();
  try {
    const bookingData = {
      id: orderId,
      type: state.currentExcursion.__pkg ? 'package' : 'excursion',
      [state.currentExcursion.__pkg ? 'packageId' : 'excursionId']: state.currentExcursion.id,
      title: state.currentExcursion.title,
      image: getImageUrl(state.currentExcursion.image),
      category: state.currentExcursion.category,
      name: state.bookingDraft.name,
      email: state.bookingDraft.email,
      phone: state.bookingDraft.phone,
      date: state.bookingDraft.date,
      participants: state.bookingDraft.participants,
      payment: state.bookingDraft.payment,
      total,
      paymentPlan: planOf('excursion'),
      currency: 'EGP',
      priceFormatted: utils.formatPrice(total),
      status: 'pending_payment',
      reviewed: false,
      createdAt: new Date().toISOString(),
    };

    await apiFetch('/api/user/bookings', { method: 'POST', body: JSON.stringify({ booking: bookingData }) });

    // Direct API charge — customer never leaves this page. Card fields are
    // collected by our own form (see paymentMethodsBlock) and 3D Secure, if
    // triggered, opens as an in-page modal rather than a redirect.
    // Charges exactly what the chosen plan owes now — bookings-worker computes
    // and stores the same deposit/full split server-side and rejects any other amount.
    const success = await processKashierPayment(orderId, amountDueNow('excursion', subtotal), 'EGP', btn);
    if (!success) { btn.disabled = false; btn.innerHTML = payBtnLabel('excursion', subtotal); return; }
    bookingData.status = 'completed';
    state.bookings.unshift(bookingData);
    bookings.render();
    renderBookingConfirmation(bookingData);
    btn.disabled = false; btn.innerHTML = t('payNowBtn');
  } catch (e) {
    toast('Payment error: ' + e.message, 'error');
    btn.disabled = false; btn.innerHTML = t('payNowBtn');
  }
}

// ==================== TRANSFER BOOKING ====================
function startTransferBooking(id) {
  if (!authToken) { auth.require(() => startTransferBooking(id), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
  const v = CATALOG.transfers.find(i => i.id === id);
  if (!v) return toast(t('errTransferNotFound'), 'error');
  state.currentTransfer = v;
  state.bookingDraft = {
    name: currentUser?.displayName || currentUser?.name || '',
    email: currentUser?.email || '',
    phone: (currentUser?.countryCode || '') + (currentUser?.phone || ''),
    direction: 'Airport to Hotel',
    flightNo: '',
    address: '',
    passengers: Math.min(v.capacity || 2, state.tripPax || 2),
    time: '14:00',
    payment: 'card',
    date: search.selectedCheckIn || utils.addDays(utils.todayIso(), 1),
  };
  renderTransferBookingStep(2);
}

function renderTransferBookingStep(step) {
  state.bookingStep = step;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const existing = document.getElementById('transferBookingFlowPage'); if (existing) existing.remove();
  const v = state.currentTransfer;
  const subtotal = v.price;
  const q0 = bkQuote('transfer', subtotal, planOf('transfer'));
  const taxes = q0.tax + q0.fee, total = q0.total;
  const page = document.createElement('div');
  page.id = 'transferBookingFlowPage';
  page.className = 'page bk-flow';
  const summary = bkSummary({
    img: v.image, title: `${v.vehicleType} ${t('transferSuffix')}`, sub: `${t('upToPassengersPrefix')} ${v.capacity} ${t('passengersLower')}`, total,
    rows: [
      [t('dateLabel'), utils.formatDate(state.bookingDraft.date)],
      [t('timeLabel'), state.bookingDraft.time],
      [t('passengersLabel'), `${state.bookingDraft.passengers} ${t('peopleLabel')}`],
      [`${v.vehicleType} ${t('transferSuffix')}`, utils.formatPrice(subtotal)],
      [t('taxesFeesLabel'), `<span data-bk-tax>${utils.formatPrice(taxes)}</span>`],
    ],
  });
  let main = '';
  if (step === 2) {
    main = `
      ${bkGuestCard()}
      <form id="bkForm" onsubmit="submitTransferDetails(event)">
        ${bkCard('fa-route', t('transferDetailsHeader'), `
          <div class="bk-seg" role="group">
            <button type="button" onclick="setTransferDirection('Airport to Hotel')" id="dirBtnArrival" class="bk-seg-btn"><i class="fa-solid fa-plane-arrival" aria-hidden="true"></i>${t('airportPickupBtn')}</button>
            <button type="button" onclick="setTransferDirection('Hotel to Airport')" id="dirBtnDeparture" class="bk-seg-btn"><i class="fa-solid fa-plane-departure" aria-hidden="true"></i>${t('airportDropoffBtn')}</button>
          </div>
          <div class="bk-field">
            <label for="tkFlightNo">${t('phFlightNumber')}</label>
            <input type="text" id="tkFlightNo" value="${esc(state.bookingDraft.flightNo)}" placeholder="${t('phFlightNumber')}" class="bk-input" dir="ltr">
          </div>
          <div class="bk-field" id="hotelField">
            <label for="tkAddress">${t('hotelNameAddressLabel')}</label>
            <input type="text" id="tkAddress" required value="${esc(state.bookingDraft.address)}" placeholder="${t('hotelNameAddressLabel')}" class="bk-input">
          </div>
          <div class="bk-grid-2">
            ${bkDateField('tkDate', t('dateLabel'), state.bookingDraft.date)}
            <div class="date-field bk-date">
              <i class="fa-regular fa-clock bk-date-ico" aria-hidden="true"></i>
              <span class="bk-date-text"><label for="tkTime">${t('timeLabel')}</label><input type="time" id="tkTime" value="${state.bookingDraft.time}" class="bk-time" onchange="bkRefresh()"></span>
            </div>
          </div>
          ${bkCounter('fa-users', t('passengersLabel'), 'tkPassengersLabel', `${state.bookingDraft.passengers} ${t('peopleLabel')}`, 'adjustTransferPassengers(-1)', 'adjustTransferPassengers(1)')}`)}
      </form>
      <div class="bk-bar">
        <div class="bk-bar-total"><small>${t('totalLabel')}</small><b>${utils.formatPrice(total)}</b></div>
        <button type="submit" form="bkForm" class="btn-violet bk-cta">${t('continueBtn')}<i class="fa-solid fa-arrow-right rtl-flip" aria-hidden="true"></i></button>
      </div>`;
  } else if (step === 3) {
    main = `
      ${bkCard('fa-coins', t('choosePaymentOptionLabel'), paymentPlanSelector(subtotal, 'transfer'))}
      ${bkCard('fa-credit-card', t('paymentMethodHeader'), paymentMethodsBlock(state.bookingDraft.payment, 'setTransferPaymentMethod'))}
      <div class="bk-bar">
        <button onclick="payAndConfirmTransferBooking(${subtotal}, ${taxes}, ${total})" id="transferPayBtn" class="btn-violet bk-cta bk-cta-wide"><i class="fa-solid fa-lock" aria-hidden="true"></i>${payBtnLabel('transfer', subtotal)}</button>
      </div>`;
  }
  page.innerHTML = bkShell({
    step, main, side: summary,
    backAction: step === 2 ? 'closeTransferBookingFlow()' : 'renderTransferBookingStep(2)',
    title: step === 2 ? t('transferDetailsHeader') : t('paymentStepLabel'),
  });
  document.getElementById('mainApp').appendChild(page);
  page.classList.add('active'); if (!window.__bkKeep) window.scrollTo(0,0);
  if (step === 2) setTransferDirection(state.bookingDraft.direction);
}

function setTransferDirection(dir) {
  state.bookingDraft.direction = dir;
  const a = document.getElementById('dirBtnArrival'), d = document.getElementById('dirBtnDeparture');
  if (!a || !d) return;
  a.classList.toggle('is-active', dir === 'Airport to Hotel');
  d.classList.toggle('is-active', dir === 'Hotel to Airport');
  a.setAttribute('aria-pressed', String(dir === 'Airport to Hotel'));
  d.setAttribute('aria-pressed', String(dir === 'Hotel to Airport'));
}

function setTransferPaymentMethod(m) { state.bookingDraft.payment = m; renderTransferBookingStep(3); }
function closeTransferBookingFlow() { const p = document.getElementById('transferBookingFlowPage'); if (p) p.remove(); nav.go('transfers'); }
function adjustTransferPassengers(delta) { const v = state.currentTransfer, n = state.bookingDraft.passengers + delta; if (n >= 1 && n <= v.capacity) { state.bookingDraft.passengers = n; bkRefresh(); } else if (n > v.capacity) toast(t('errPassengersMax').replace('{n}', v.capacity), 'error'); }
function submitTransferDetails(e) { e.preventDefault(); state.bookingDraft.flightNo = document.getElementById('tkFlightNo').value; state.bookingDraft.address = document.getElementById('tkAddress').value; state.bookingDraft.date = document.getElementById('tkDate').dataset.value; state.bookingDraft.time = document.getElementById('tkTime').value; renderTransferBookingStep(3); }

async function payAndConfirmTransferBooking(subtotal, taxes, total) {
  await loadBkPricing(); total = bkQuote('transfer', subtotal, planOf('transfer')).total;
  if (!authToken) { auth.require(() => payAndConfirmTransferBooking(subtotal, taxes, total), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
  if (!navigator.onLine && await queueBookingDraft('transfer')) return;
  const btn = document.getElementById('transferPayBtn'); btn.disabled = true; btn.innerHTML = 'Processing…';
  const orderId = utils.generateId();
  try {
    const bookingData = {
      id: orderId,
      type: 'transfer',
      transferId: state.currentTransfer.id,
      vehicleType: state.currentTransfer.vehicleType,
      image: getImageUrl(state.currentTransfer.image),
      direction: state.bookingDraft.direction,
      name: state.bookingDraft.name,
      email: state.bookingDraft.email,
      phone: state.bookingDraft.phone,
      flightNo: state.bookingDraft.flightNo,
      address: state.bookingDraft.address,
      date: state.bookingDraft.date,
      time: state.bookingDraft.time,
      passengers: state.bookingDraft.passengers,
      payment: state.bookingDraft.payment,
      total,
      paymentPlan: planOf('transfer'),
      currency: 'EGP',
      priceFormatted: utils.formatPrice(total),
      status: 'pending_payment',
      reviewed: false,
      createdAt: new Date().toISOString(),
    };

    await apiFetch('/api/user/bookings', { method: 'POST', body: JSON.stringify({ booking: bookingData }) });

    // Direct API charge — customer never leaves this page. Card fields are
    // collected by our own form (see paymentMethodsBlock) and 3D Secure, if
    // triggered, opens as an in-page modal rather than a redirect.
    // Charges exactly what the chosen plan owes now — bookings-worker computes
    // and stores the same deposit/full split server-side and rejects any other amount.
    const success = await processKashierPayment(orderId, amountDueNow('transfer', subtotal), 'EGP', btn);
    if (!success) { btn.disabled = false; btn.innerHTML = payBtnLabel('transfer', subtotal); return; }
    bookingData.status = 'completed';
    state.bookings.unshift(bookingData);
    bookings.render();
    renderBookingConfirmation(bookingData);
    btn.disabled = false; btn.innerHTML = t('payNowBtn');
  } catch (e) {
    toast('Payment error: ' + e.message, 'error');
    btn.disabled = false; btn.innerHTML = t('payNowBtn');
  }
}

// ==================== RESTAURANT DETAILS ====================
// Layout: gallery hero -> title card (name, cuisine, price, rating) -> quick actions (call / directions / share)
//         -> sticky section tabs (About / Menu / Branches / Info) -> menu grouped by category with jump chips.
// On desktop the photo mosaic replaces the hero and the Info card moves to the sticky sidebar.
function showRestaurantPage(id, opts = {}) {
  const r = CATALOG.restaurants.find(x => x.id === id);
  if (!r) return;
  if (!opts.relang) dsTrack(r.id, new URLSearchParams(location.search).get('src') === 'qr' ? 'scan' : 'view');
  const old = document.getElementById('restaurantDetailPage'); if (old) old.remove();
  const page = document.createElement('div');
  page.id = 'restaurantDetailPage';
  page.className = 'page';

  const E = (v) => esc(String(v == null ? '' : v));
  const L = (v) => (v && typeof v === 'object') ? (v[I18N.get()] || v.en || v.ar || '') : (v || '');
  const imgs = (r.images && r.images.length ? r.images : [r.image]).filter(Boolean);
  const gallery = imgs.length ? imgs : [PLACEHOLDER_IMG];
  const isCafe = r.category === 'cafe' || r.venueType === 'cafe';
  const pl = Math.min(4, Math.max(1, Number(r.priceLevel) || 2));
  const priceHtml = `<span class="rd-price" aria-label="${'$'.repeat(pl)}"><b>${'$'.repeat(pl)}</b>${'$'.repeat(4 - pl)}</span>`;
  const phone = r.phone ? String(r.phone).trim() : '';
  const tel = phone.replace(/[^\d+]/g, '');
  const coords = r.coordinates && r.coordinates.lat && r.coordinates.lng ? r.coordinates : null;
  const mapUrl = r.google_maps_url || (coords ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}` : '');
  const address = r.address_full || r.location || '';
  const desc = r.fullDescription || r.description || '';
  const menu = (r.menu || []).filter(sec => sec && (sec.items || []).length);
  const branches = r.branches || [];
  const itemsCount = menu.reduce((n, sec) => n + sec.items.length, 0);

  const action = (href, icon, label, main, extra = '') => `<a class="rd-act ${main ? 'rd-act-main' : ''}" ${extra} href="${href}" aria-label="${label}" title="${label}"><i class="fa-solid ${icon}" aria-hidden="true"></i><span class="rd-sr">${label}</span></a>`;
  const btn = (fn, icon, label) => `<button type="button" class="rd-act" onclick="${fn}" aria-label="${label}" title="${label}"><i class="fa-solid ${icon}" aria-hidden="true"></i><span class="rd-sr">${label}</span></button>`;
  const actions = [
    phone ? action(`tel:${E(tel)}`, 'fa-phone', t('branchCall', 'Call'), true, `onclick="dsTrack('${E(r.id)}','call')"`) : '',
    mapUrl ? action(E(mapUrl), 'fa-location-arrow', t('branchDirections', 'Directions'), !phone, `target="_blank" rel="noopener" onclick="dsTrack('${E(r.id)}','directions')"`) : '',
    menu.length ? btn("rdGo('rd-menu')", 'fa-utensils', t('theMenu', 'The Menu')) : '',
    btn('dhShare()', 'fa-share-nodes', t('rdShare', 'Share'))
  ].join('');
  const os = openState(r.openHours);
  const openChip = os ? `<span class="rd-open ${os.open ? 'on' : 'off'}"><i></i>${os.open ? t('rdOpenNow', 'Open now') : t('rdClosedNow', 'Closed now')}</span>` : '';

  const infoRow = (icon, label, valueHtml, href, extra = '') => {
    const inner = `<span class="rd-ico" aria-hidden="true"><i class="fa-solid ${icon}"></i></span><div class="rd-row-txt"><small>${label}</small><p>${valueHtml}</p></div>`;
    return href ? `<a class="rd-row rd-row-link" href="${href}" ${extra}>${inner}</a>` : `<div class="rd-row">${inner}</div>`;
  };
  const infoRows = [
    r.openHours ? infoRow('fa-clock', t('rdHours', 'Opening hours'), E(r.openHours)) : '',
    address ? infoRow('fa-location-dot', t('rdAddress', 'Address'), E(address), mapUrl ? E(mapUrl) : '', 'target="_blank" rel="noopener"') : '',
    phone ? infoRow('fa-phone', t('phPhoneNumber', 'Phone number'), `<span dir="ltr" style="unicode-bidi:plaintext">${E(phone)}</span>`, `tel:${E(tel)}`) : ''
  ].join('');

  const tabs = [
    ['ex-overview', t('excSectionOverview', 'Overview')],
    (inc.length || exc.length || bring.length) ? ['ex-included', t('excSectionIncluded', 'Included')] : null,
    steps.length ? ['ex-itinerary', t('excSectionItinerary', 'Schedule')] : null,
    ['ex-reviews', t('sectionReviewsEyebrow', 'Reviews')]
  ].filter(Boolean);

  page.innerHTML = `
    <div class="min-h-screen rd ex" style="background:var(--bg-card)">
      ${detailHero({ favId: x.id, images: imgs, icon: 'fa-water', back: 'closeExcursionPage()', cls: 'detail-gallery', badge: x.packageType ? `<span class="dh-badge"><i class="fa-solid fa-gift" aria-hidden="true"></i> ${E(pkgLabel(x.packageType))} · ${E(t('pkgPackage', 'Package'))}</span>` : (x.category ? `<span class="dh-badge">${E(excursionsUi.categoryLabel(x.category))}</span>` : '') })}
      ${renderPhotoGrid(imgs.length ? imgs : [PLACEHOLDER_IMG])}
      <div class="detail-layout">
        <div class="detail-main has-mbar relative -mt-6 rounded-t-[28px] p-5 rd-main ex-main" style="background:var(--bg-card)">
          <header class="rd-head">
            <h1 class="rd-title">${E(x.title)}</h1>
            ${hasRating(x) ? `<div class="rd-rating">${utils.renderStars(x.rating)}<b>${ratingNum(x)}</b>${reviewsN(x) ? `<span>(${reviewsN(x)} ${t('reviewsCountSuffix')})</span>` : ''}</div>` : ''}
          </header>
          <div class="ex-facts">
            <div class="ex-fact"><i class="fa-regular fa-clock" aria-hidden="true"></i><small>${t('exDuration', 'Duration')}</small><b>${E(x.duration || '—')}</b></div>
            <div class="ex-fact"><i class="fa-solid fa-calendar-check" aria-hidden="true"></i><small>${t('scheduleLabel')}</small><b>${t('dailyLabel')}</b></div>
            <a class="ex-fact ex-fact-wide ex-map" href="${E(mapHref)}" target="_blank" rel="noopener"><i class="fa-solid fa-location-dot" aria-hidden="true"></i><small>${t('meetingPointLabel')}</small><b>${E(meet)}</b><em class="ex-go"><i class="fa-solid fa-location-arrow" aria-hidden="true"></i><span>${t('branchDirections', 'Directions')}</span></em></a>
          </div>
          <div class="ex-trust">
            <span><i class="fa-solid fa-rotate-left"></i>${t('freeCancellationBadge')}</span>
            <span><i class="fa-solid fa-bolt"></i>${t('instantConfirmationBadge')}</span>
            <span><i class="fa-solid fa-shield-heart"></i>${t('secureBookingBadge')}</span>
          </div>
          <nav class="rd-tabs" id="rdTabs" aria-label="Sections">${tabs.map((tb, i) => `<button type="button" class="rd-tab ${i === 0 ? 'on' : ''}" data-t="${tb[0]}" onclick="rdGo('${tb[0]}')">${tb[1]}</button>`).join('')}</nav>

          <section class="rd-sec" id="ex-overview"><h3 class="rd-h">${t('overviewHeader')}</h3><p class="rd-about">${E(x.fullDescription || x.description)}</p></section>

          ${(inc.length || exc.length || bring.length) ? `<section class="rd-sec" id="ex-included"><h3 class="rd-h">${window.DS_GUIDE ? t('excWhatsIncluded') : t('pricesInclusionsLabel')}</h3>
            <div class="ex-inc">
              ${inc.length ? `<div class="ex-inc-card ex-in"><p><i class="fa-solid fa-circle-check"></i>${t('excSectionIncluded')}</p><ul>${inc.map(i => `<li>${E(i)}</li>`).join('')}</ul></div>` : ''}
              ${exc.length ? `<div class="ex-inc-card ex-out"><p><i class="fa-solid fa-circle-xmark"></i>${t('notIncludedLabel')}</p><ul>${exc.map(i => `<li>${E(i)}</li>`).join('')}</ul></div>` : ''}
            </div>
            ${bring.length ? `<h4 class="ex-sub">${t('whatToBringHeader')}</h4><div class="ex-bring">${bring.map(i => `<span><i class="fa-solid fa-suitcase-rolling"></i>${E(i)}</span>`).join('')}</div>` : ''}
          </section>` : ''}

          ${steps.length ? `<section class="rd-sec" id="ex-itinerary"><h3 class="rd-h">${t('tripItineraryHeader')}<em>${steps.length}</em></h3>
            <ol class="ex-steps">${steps.map((s, i) => `
              <li class="ex-step">
                <span class="ex-step-time">${E(s.time || '')}</span>
                <span class="ex-step-dot">${i + 1}</span>
                <div class="ex-step-card"><p class="ex-step-title">${E(s.title || '')}</p>${s.description ? `<p class="ex-step-desc">${E(s.description)}</p>` : ''}</div>
              </li>`).join('')}</ol>
          </section>` : ''}

          <section class="rd-sec" id="ex-reviews">
            <h3 class="rd-h">${t('realStoriesTravelersHeader')}</h3>
            <div class="rating-summary-block">
              <div class="rating-summary-score">
                <p class="rating-summary-number" id="excursionRatingSummary">–</p>
                <div class="text-gold-500 text-sm" id="excursionRatingStars"></div>
                <p class="rating-summary-count" id="excursionRatingCount"></p>
              </div>
              <div class="rating-bar-chart" id="excursionRatingBars"></div>
            </div>
            <button onclick="reviews.openModal('excursion','${x.id}')" class="ex-review-btn">${t('writeReviewBtn')}</button>
            <div class="space-y-3" id="excursionReviewsList"></div>
          </section>
        </div>
        <aside class="detail-sidebar"><div class="detail-sidebar-card">${bookingCard}</div></aside>
      </div>
      <div class="fixed bottom-0 left-0 right-0 max-w-md mx-auto backdrop-blur-xl border-t p-4 flex items-center justify-between z-10 detail-mobile-bar" style="background:var(--bg-card); border-color:var(--border-card)">
        <div>${priceBlock}</div>
        <button onclick="startExcursionBooking('${x.id}')" class="btn-gold px-7 py-3 rounded-2xl font-bold text-ink-900">${t('bookNowBtn')}</button>
      </div>
    </div>`;
  document.getElementById('mainApp').appendChild(page);
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  page.classList.add('active');
  window.scrollTo(0, 0);
  routeToDetail('excursions', x.id, x.title, opts);
  loadReviews('excursion', x.id, 'excursionReviewsList', 'excursionRatingSummary', 'excursionRatingBars');
  I18N.set(I18N.get());
  rdSpy(page);
}

function closeExcursionPage() { const p = document.getElementById('excursionDetailPage'); if (p) p.remove(); nav.go(state.currentExcursion && state.currentExcursion.__pkg ? 'packages' : 'excursions'); }
function onGalleryScroll(el, dotsId) { const idx = Math.round(el.scrollLeft / el.clientWidth); document.querySelectorAll(`#${dotsId} .gallery-dot`).forEach((d, i) => d.classList.toggle('active', i === idx)); }
// Back-compat alias — existing excursion markup calls this by name directly.
function onExcursionGalleryScroll(el) { onGalleryScroll(el, 'excursionGalleryDots'); }
function startExcursionBooking(id) {
  if (!authToken) { auth.require(() => startExcursionBooking(id), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
  const x = findExcursionOrPackage(id);
  if (!x) return;
  state.currentExcursion = x;
  state.bookingDraft = { name: currentUser?.displayName || currentUser?.name || '', email: currentUser?.email || '', phone: (currentUser?.countryCode || '') + (currentUser?.phone || ''), participants: pkgByPackage(x) ? pkgPeople(x) : Math.min(15, state.tripPax || 2), payment: 'card', date: search.selectedCheckIn || utils.addDays(utils.todayIso(), 1) };
  renderExcursionBookingStep(2);
}

function renderExcursionBookingStep(step) {
  state.bookingStep = step;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const existing = document.getElementById('excursionBookingFlowPage'); if (existing) existing.remove();
  const x = state.currentExcursion; const subtotal = exSubtotal(x, state.bookingDraft.participants); const q0 = bkQuote('excursion', subtotal, planOf('excursion')); const taxes = q0.tax + q0.fee; const total = q0.total;
  const page = document.createElement('div'); page.id = 'excursionBookingFlowPage'; page.className = 'page bk-flow';
  const summary = bkSummary({
    img: x.image, title: x.title, sub: `${x.packageType ? pkgLabel(x.packageType) + ' · ' + t('pkgPackage', 'Package') : excursionsUi.categoryLabel(x.category)} · ${x.duration}`, total,
    rows: [
      [t('dateLabel'), utils.formatDate(state.bookingDraft.date)],
      [pkgByPackage(x) ? `${x.title} (${state.bookingDraft.participants} ${t('peopleLabel')})` : `${x.title} × ${state.bookingDraft.participants}`, utils.formatPrice(subtotal)],
      [t('taxesFeesLabel'), `<span data-bk-tax>${utils.formatPrice(taxes)}</span>`],
    ],
  });
  let main = '';
  if (step === 2) {
    main = `
      ${bkGuestCard()}
      <form id="bkForm" onsubmit="submitExcursionDetails(event)">
        ${bkCard('fa-compass', t('tripDetailsHeader'), `
          ${bkDateField('ekDate', t('dateLabel'), state.bookingDraft.date)}
          ${pkgByPackage(x) ? `<p class="text-sm" style="color:var(--text-secondary)"><i class="fa-solid fa-users" aria-hidden="true"></i> ${t('pkgForPeople', 'for {n} people').replace('{n}', state.bookingDraft.participants)} — ${t('pkgFixedPrice', 'one price for the whole package')}</p>` : bkCounter('fa-users', t('participantsLabel'), 'ekParticipantsLabel', `${state.bookingDraft.participants} ${t('peopleLabel')}`, 'adjustParticipants(-1)', 'adjustParticipants(1)')}`)}
      </form>
      <div class="bk-bar">
        <div class="bk-bar-total"><small>${t('totalLabel')}</small><b id="ekBarTotal">${utils.formatPrice(total)}</b></div>
        <button type="submit" form="bkForm" class="btn-violet bk-cta">${t('continueBtn')}<i class="fa-solid fa-arrow-right rtl-flip" aria-hidden="true"></i></button>
      </div>`;
  } else if (step === 3) {
    main = `
      ${bkCard('fa-coins', t('choosePaymentOptionLabel'), paymentPlanSelector(subtotal, 'excursion'))}
      ${bkCard('fa-credit-card', t('paymentMethodHeader'), paymentMethodsBlock(state.bookingDraft.payment, 'setExcursionPaymentMethod'))}
      <div class="bk-bar">
        <button onclick="payAndConfirmExcursionBooking(${subtotal}, ${taxes}, ${total})" id="excursionPayBtn" class="btn-violet bk-cta bk-cta-wide"><i class="fa-solid fa-lock" aria-hidden="true"></i>${payBtnLabel('excursion', subtotal)}</button>
      </div>`;
  }
  page.innerHTML = bkShell({
    step, main, side: summary,
    backAction: step === 2 ? 'closeExcursionBookingFlow()' : 'renderExcursionBookingStep(2)',
    title: step === 2 ? t('bookingDetailsHeader') : t('paymentStepLabel'),
  });
  document.getElementById('mainApp').appendChild(page); page.classList.add('active'); if (!window.__bkKeep) window.scrollTo(0,0);
}

function setExcursionPaymentMethod(m) { state.bookingDraft.payment = m; renderExcursionBookingStep(3); }
function closeExcursionBookingFlow() { const p = document.getElementById('excursionBookingFlowPage'); if (p) p.remove(); showExcursionPage(state.currentExcursion.id); }
function adjustParticipants(delta) { const v = state.bookingDraft.participants + delta; if (v >= 1 && v <= 15) { state.bookingDraft.participants = v; bkRefresh(); } }
function submitExcursionDetails(e) { e.preventDefault(); state.bookingDraft.date = document.getElementById('ekDate').dataset.value; renderExcursionBookingStep(3); }

async function payAndConfirmExcursionBooking(subtotal, taxes, total) {
  await loadBkPricing(); total = bkQuote('excursion', subtotal, planOf('excursion')).total;
  if (!authToken) { auth.require(() => payAndConfirmExcursionBooking(subtotal, taxes, total), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
  if (!navigator.onLine && await queueBookingDraft('excursion')) return;
  const btn = document.getElementById('excursionPayBtn'); btn.disabled = true; btn.innerHTML = 'Processing…';
  const orderId = utils.generateId();
  try {
    const bookingData = {
      id: orderId,
      type: state.currentExcursion.__pkg ? 'package' : 'excursion',
      [state.currentExcursion.__pkg ? 'packageId' : 'excursionId']: state.currentExcursion.id,
      title: state.currentExcursion.title,
      image: getImageUrl(state.currentExcursion.image),
      category: state.currentExcursion.category,
      name: state.bookingDraft.name,
      email: state.bookingDraft.email,
      phone: state.bookingDraft.phone,
      date: state.bookingDraft.date,
      participants: state.bookingDraft.participants,
      payment: state.bookingDraft.payment,
      total,
      paymentPlan: planOf('excursion'),
      currency: 'EGP',
      priceFormatted: utils.formatPrice(total),
      status: 'pending_payment',
      reviewed: false,
      createdAt: new Date().toISOString(),
    };

    await apiFetch('/api/user/bookings', { method: 'POST', body: JSON.stringify({ booking: bookingData }) });

    // Direct API charge — customer never leaves this page. Card fields are
    // collected by our own form (see paymentMethodsBlock) and 3D Secure, if
    // triggered, opens as an in-page modal rather than a redirect.
    // Charges exactly what the chosen plan owes now — bookings-worker computes
    // and stores the same deposit/full split server-side and rejects any other amount.
    const success = await processKashierPayment(orderId, amountDueNow('excursion', subtotal), 'EGP', btn);
    if (!success) { btn.disabled = false; btn.innerHTML = payBtnLabel('excursion', subtotal); return; }
    bookingData.status = 'completed';
    state.bookings.unshift(bookingData);
    bookings.render();
    renderBookingConfirmation(bookingData);
    btn.disabled = false; btn.innerHTML = t('payNowBtn');
  } catch (e) {
    toast('Payment error: ' + e.message, 'error');
    btn.disabled = false; btn.innerHTML = t('payNowBtn');
  }
}

// ==================== TRANSFER BOOKING ====================
function startTransferBooking(id) {
  if (!authToken) { auth.require(() => startTransferBooking(id), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
  const v = CATALOG.transfers.find(i => i.id === id);
  if (!v) return toast(t('errTransferNotFound'), 'error');
  state.currentTransfer = v;
  state.bookingDraft = {
    name: currentUser?.displayName || currentUser?.name || '',
    email: currentUser?.email || '',
    phone: (currentUser?.countryCode || '') + (currentUser?.phone || ''),
    direction: 'Airport to Hotel',
    flightNo: '',
    address: '',
    passengers: Math.min(v.capacity || 2, state.tripPax || 2),
    time: '14:00',
    payment: 'card',
    date: search.selectedCheckIn || utils.addDays(utils.todayIso(), 1),
  };
  renderTransferBookingStep(2);
}

function renderTransferBookingStep(step) {
  state.bookingStep = step;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const existing = document.getElementById('transferBookingFlowPage'); if (existing) existing.remove();
  const v = state.currentTransfer;
  const subtotal = v.price;
  const q0 = bkQuote('transfer', subtotal, planOf('transfer'));
  const taxes = q0.tax + q0.fee, total = q0.total;
  const page = document.createElement('div');
  page.id = 'transferBookingFlowPage';
  page.className = 'page bk-flow';
  const summary = bkSummary({
    img: v.image, title: `${v.vehicleType} ${t('transferSuffix')}`, sub: `${t('upToPassengersPrefix')} ${v.capacity} ${t('passengersLower')}`, total,
    rows: [
      [t('dateLabel'), utils.formatDate(state.bookingDraft.date)],
      [t('timeLabel'), state.bookingDraft.time],
      [t('passengersLabel'), `${state.bookingDraft.passengers} ${t('peopleLabel')}`],
      [`${v.vehicleType} ${t('transferSuffix')}`, utils.formatPrice(subtotal)],
      [t('taxesFeesLabel'), `<span data-bk-tax>${utils.formatPrice(taxes)}</span>`],
    ],
  });
  let main = '';
  if (step === 2) {
    main = `
      ${bkGuestCard()}
      <form id="bkForm" onsubmit="submitTransferDetails(event)">
        ${bkCard('fa-route', t('transferDetailsHeader'), `
          <div class="bk-seg" role="group">
            <button type="button" onclick="setTransferDirection('Airport to Hotel')" id="dirBtnArrival" class="bk-seg-btn"><i class="fa-solid fa-plane-arrival" aria-hidden="true"></i>${t('airportPickupBtn')}</button>
            <button type="button" onclick="setTransferDirection('Hotel to Airport')" id="dirBtnDeparture" class="bk-seg-btn"><i class="fa-solid fa-plane-departure" aria-hidden="true"></i>${t('airportDropoffBtn')}</button>
          </div>
          <div class="bk-field">
            <label for="tkFlightNo">${t('phFlightNumber')}</label>
            <input type="text" id="tkFlightNo" value="${esc(state.bookingDraft.flightNo)}" placeholder="${t('phFlightNumber')}" class="bk-input" dir="ltr">
          </div>
          <div class="bk-field" id="hotelField">
            <label for="tkAddress">${t('hotelNameAddressLabel')}</label>
            <input type="text" id="tkAddress" required value="${esc(state.bookingDraft.address)}" placeholder="${t('hotelNameAddressLabel')}" class="bk-input">
          </div>
          <div class="bk-grid-2">
            ${bkDateField('tkDate', t('dateLabel'), state.bookingDraft.date)}
            <div class="date-field bk-date">
              <i class="fa-regular fa-clock bk-date-ico" aria-hidden="true"></i>
              <span class="bk-date-text"><label for="tkTime">${t('timeLabel')}</label><input type="time" id="tkTime" value="${state.bookingDraft.time}" class="bk-time" onchange="bkRefresh()"></span>
            </div>
          </div>
          ${bkCounter('fa-users', t('passengersLabel'), 'tkPassengersLabel', `${state.bookingDraft.passengers} ${t('peopleLabel')}`, 'adjustTransferPassengers(-1)', 'adjustTransferPassengers(1)')}`)}
      </form>
      <div class="bk-bar">
        <div class="bk-bar-total"><small>${t('totalLabel')}</small><b>${utils.formatPrice(total)}</b></div>
        <button type="submit" form="bkForm" class="btn-violet bk-cta">${t('continueBtn')}<i class="fa-solid fa-arrow-right rtl-flip" aria-hidden="true"></i></button>
      </div>`;
  } else if (step === 3) {
    main = `
      ${bkCard('fa-coins', t('choosePaymentOptionLabel'), paymentPlanSelector(subtotal, 'transfer'))}
      ${bkCard('fa-credit-card', t('paymentMethodHeader'), paymentMethodsBlock(state.bookingDraft.payment, 'setTransferPaymentMethod'))}
      <div class="bk-bar">
        <button onclick="payAndConfirmTransferBooking(${subtotal}, ${taxes}, ${total})" id="transferPayBtn" class="btn-violet bk-cta bk-cta-wide"><i class="fa-solid fa-lock" aria-hidden="true"></i>${payBtnLabel('transfer', subtotal)}</button>
      </div>`;
  }
  page.innerHTML = bkShell({
    step, main, side: summary,
    backAction: step === 2 ? 'closeTransferBookingFlow()' : 'renderTransferBookingStep(2)',
    title: step === 2 ? t('transferDetailsHeader') : t('paymentStepLabel'),
  });
  document.getElementById('mainApp').appendChild(page);
  page.classList.add('active'); if (!window.__bkKeep) window.scrollTo(0,0);
  if (step === 2) setTransferDirection(state.bookingDraft.direction);
}

function setTransferDirection(dir) {
  state.bookingDraft.direction = dir;
  const a = document.getElementById('dirBtnArrival'), d = document.getElementById('dirBtnDeparture');
  if (!a || !d) return;
  a.classList.toggle('is-active', dir === 'Airport to Hotel');
  d.classList.toggle('is-active', dir === 'Hotel to Airport');
  a.setAttribute('aria-pressed', String(dir === 'Airport to Hotel'));
  d.setAttribute('aria-pressed', String(dir === 'Hotel to Airport'));
}

function setTransferPaymentMethod(m) { state.bookingDraft.payment = m; renderTransferBookingStep(3); }
function closeTransferBookingFlow() { const p = document.getElementById('transferBookingFlowPage'); if (p) p.remove(); nav.go('transfers'); }
function adjustTransferPassengers(delta) { const v = state.currentTransfer, n = state.bookingDraft.passengers + delta; if (n >= 1 && n <= v.capacity) { state.bookingDraft.passengers = n; bkRefresh(); } else if (n > v.capacity) toast(t('errPassengersMax').replace('{n}', v.capacity), 'error'); }
function submitTransferDetails(e) { e.preventDefault(); state.bookingDraft.flightNo = document.getElementById('tkFlightNo').value; state.bookingDraft.address = document.getElementById('tkAddress').value; state.bookingDraft.date = document.getElementById('tkDate').dataset.value; state.bookingDraft.time = document.getElementById('tkTime').value; renderTransferBookingStep(3); }

async function payAndConfirmTransferBooking(subtotal, taxes, total) {
  await loadBkPricing(); total = bkQuote('transfer', subtotal, planOf('transfer')).total;
  if (!authToken) { auth.require(() => payAndConfirmTransferBooking(subtotal, taxes, total), t('authNeedLoginBook', 'Log in or create an account to complete your booking')); return; }
  if (!navigator.onLine && await queueBookingDraft('transfer')) return;
  const btn = document.getElementById('transferPayBtn'); btn.disabled = true; btn.innerHTML = 'Processing…';
  const orderId = utils.generateId();
  try {
    const bookingData = {
      id: orderId,
      type: 'transfer',
      transferId: state.currentTransfer.id,
      vehicleType: state.currentTransfer.vehicleType,
      image: getImageUrl(state.currentTransfer.image),
      direction: state.bookingDraft.direction,
      name: state.bookingDraft.name,
      email: state.bookingDraft.email,
      phone: state.bookingDraft.phone,
      flightNo: state.bookingDraft.flightNo,
      address: state.bookingDraft.address,
      date: state.bookingDraft.date,
      time: state.bookingDraft.time,
      passengers: state.bookingDraft.passengers,
      payment: state.bookingDraft.payment,
      total,
      paymentPlan: planOf('transfer'),
      currency: 'EGP',
      priceFormatted: utils.formatPrice(total),
      status: 'pending_payment',
      reviewed: false,
      createdAt: new Date().toISOString(),
    };

    await apiFetch('/api/user/bookings', { method: 'POST', body: JSON.stringify({ booking: bookingData }) });

    // Direct API charge — customer never leaves this page. Card fields are
    // collected by our own form (see paymentMethodsBlock) and 3D Secure, if
    // triggered, opens as an in-page modal rather than a redirect.
    // Charges exactly what the chosen plan owes now — bookings-worker computes
    // and stores the same deposit/full split server-side and rejects any other amount.
    const success = await processKashierPayment(orderId, amountDueNow('transfer', subtotal), 'EGP', btn);
    if (!success) { btn.disabled = false; btn.innerHTML = payBtnLabel('transfer', subtotal); return; }
    bookingData.status = 'completed';
    state.bookings.unshift(bookingData);
    bookings.render();
    renderBookingConfirmation(bookingData);
    btn.disabled = false; btn.innerHTML = t('payNowBtn');
  } catch (e) {
    toast('Payment error: ' + e.message, 'error');
    btn.disabled = false; btn.innerHTML = t('payNowBtn');
  }
}

// ==================== RESTAURANT DETAILS ====================
// Layout: gallery hero -> title card (name, cuisine, price, rating) -> quick actions (call / directions / share)
//         -> sticky section tabs (About / Menu / Branches / Info) -> menu grouped by category with jump chips.
// On desktop the photo mosaic replaces the hero and the Info card moves to the sticky sidebar.
// Restaurant / café page: banner, rounded-square logo, quick actions, info cards, photo strip, About | Address | The Menu panels
const RX_ICONS = ['utensils', 'fish', 'star', 'bowl-food', 'bell-concierge', 'drumstick-bite', 'martini-glass-citrus', 'cake-candles', 'pizza-slice', 'burger', 'bread-slice', 'leaf', 'ice-cream', 'mug-hot', 'wine-glass', 'bottle-water', 'whiskey-glass'];
// static (not animated) waves over the top and bottom of the banner; colours come from CSS variables so they follow the theme
const RX_WAVES = '<div class="rx-wt" aria-hidden="true"><svg class="l3" viewBox="0 0 720 30" preserveAspectRatio="none"><path class="w3" d="M0 16 Q90 4 180 16 T360 16 T540 16 T720 16 V0H0Z"/></svg><svg class="l2" viewBox="0 0 720 30" preserveAspectRatio="none"><path class="w2" d="M0 13 Q90 25 180 13 T360 13 T540 13 T720 13 V0H0Z"/></svg><svg class="l4" viewBox="0 0 720 30" preserveAspectRatio="none"><path class="w4" d="M0 11 Q90 -1 180 11 T360 11 T540 11 T720 11 V0H0Z"/></svg><svg class="l1" viewBox="0 0 720 30" preserveAspectRatio="none"><path class="w1" d="M0 8 Q90 20 180 8 T360 8 T540 8 T720 8 V0H0Z"/></svg></div><div class="rx-wb" aria-hidden="true"><svg viewBox="0 0 360 84" preserveAspectRatio="none"><defs><linearGradient id="rxgA" x1="0" x2="1" y1="0" y2="0"><stop offset="0" style="stop-color:var(--rxpA);stop-opacity:.95"/><stop offset=".07" style="stop-color:var(--rxpA);stop-opacity:.5"/><stop offset=".3" style="stop-color:var(--rxpA);stop-opacity:.3"/><stop offset=".62" style="stop-color:var(--rxpA);stop-opacity:.6"/><stop offset="1" style="stop-color:var(--rxpA);stop-opacity:1"/></linearGradient><linearGradient id="rxgB" x1="0" x2="1" y1="0" y2="0"><stop offset="0" style="stop-color:var(--rxpB);stop-opacity:.95"/><stop offset=".07" style="stop-color:var(--rxpB);stop-opacity:.5"/><stop offset=".3" style="stop-color:var(--rxpB);stop-opacity:.3"/><stop offset=".62" style="stop-color:var(--rxpB);stop-opacity:.6"/><stop offset="1" style="stop-color:var(--rxpB);stop-opacity:1"/></linearGradient><linearGradient id="rxgC" x1="0" x2="1" y1="0" y2="0"><stop offset="0" style="stop-color:var(--rxpC);stop-opacity:.95"/><stop offset=".07" style="stop-color:var(--rxpC);stop-opacity:.5"/><stop offset=".3" style="stop-color:var(--rxpC);stop-opacity:.3"/><stop offset=".62" style="stop-color:var(--rxpC);stop-opacity:.6"/><stop offset="1" style="stop-color:var(--rxpC);stop-opacity:1"/></linearGradient></defs><path style="fill:url(#rxgA)" d="M0 19.0C8.3 19.2 33.7 20.0 50.0 20.5C66.3 21.0 83.0 20.6 98.0 22.0C113.0 23.4 125.2 27.0 140.0 29.0C154.8 31.0 172.0 33.1 187.0 34.0C202.0 34.9 216.2 34.3 230.0 34.5C243.8 34.7 260.5 33.6 270.0 35.0C279.5 36.4 278.7 40.2 287.0 43.0C295.3 45.8 311.7 50.7 320.0 52.0C328.3 53.3 330.3 53.0 337.0 51.0C343.7 49.0 356.2 41.8 360.0 40.0V84H0Z"/><path style="fill:url(#rxgB)" d="M0 22.1C8.3 22.0 33.7 21.8 50.0 21.9C66.3 22.0 83.0 21.4 98.0 22.7C113.0 24.0 125.2 27.7 140.0 29.7C154.8 31.7 172.0 33.7 187.0 34.7C202.0 35.7 216.2 35.2 230.0 35.5C243.8 35.9 260.5 35.1 270.0 36.7C279.5 38.3 278.7 42.0 287.0 45.4C295.3 48.8 311.7 55.0 320.0 57.1C328.3 59.2 330.3 58.8 337.0 57.8C343.7 56.8 356.2 52.3 360.0 51.2V84H0Z"/><path style="fill:url(#rxgC)" d="M0 25.0C8.3 24.7 33.7 23.5 50.0 23.2C66.3 22.9 83.0 22.1 98.0 23.3C113.0 24.5 125.2 28.3 140.0 30.3C154.8 32.3 172.0 34.3 187.0 35.3C202.0 36.4 216.2 36.0 230.0 36.5C243.8 37.0 260.5 36.5 270.0 38.4C279.5 40.2 278.7 43.7 287.0 47.7C295.3 51.6 311.7 59.3 320.0 62.0C328.3 64.8 330.3 64.4 337.0 64.4C343.7 64.4 356.2 62.5 360.0 62.1V84H0Z"/><path class="w1" d="M0 28.0C8.3 27.4 33.7 25.2 50.0 24.5C66.3 23.8 83.0 22.9 98.0 24.0C113.0 25.1 125.2 29.0 140.0 31.0C154.8 33.0 172.0 34.9 187.0 36.0C202.0 37.1 216.2 36.8 230.0 37.5C243.8 38.2 260.5 37.9 270.0 40.0C279.5 42.1 278.7 45.5 287.0 50.0C295.3 54.5 311.7 63.5 320.0 67.0C328.3 70.5 330.3 70.0 337.0 71.0C343.7 72.0 356.2 72.7 360.0 73.0V84H0Z"/></svg></div>';
function rxIcon(sec) {
  if (sec && sec.icon && RX_ICONS.includes(sec.icon)) return sec.icon;
  const n = String((sec && sec.category) || '').toLowerCase();
  const map = [[/sea|fish|سمك|بحر|مأكولات/, 'fish'], [/starter|appet|مقبل/, 'star'], [/soup|شورب/, 'bowl-food'], [/main|رئيس/, 'bell-concierge'], [/pizza|بيتزا/, 'pizza-slice'], [/burger|برجر/, 'burger'], [/salad|سلط|veg/, 'leaf'], [/drink|beverage|juice|مشروب|عصير|cocktail|soft/, 'martini-glass-citrus'], [/coffee|tea|قهو|شاي|hot/, 'mug-hot'],
    [/dessert|sweet|cake|حلو|حلويات/, 'cake-candles'], [/ice|آيس|ايس/, 'ice-cream'], [/grill|meat|chicken|مشوي|لحم|دجاج|فراخ/, 'drumstick-bite'], [/breakfast|bread|فطار|عيش|مخبوز/, 'bread-slice'], [/pasta|rice|باستا|أرز/, 'bowl-food']];
  for (const [re, ic] of map) if (re.test(n)) return ic;
  return 'utensils';
}
function rxFeatIcon(f) {
  const cat = window.DS_AMEN && DS_AMEN.icon(f); if (cat) return cat.replace(/^fa-/, '');
  const n = String(f || '').toLowerCase();
  if (/wi-?fi|واي/.test(n)) return 'wifi';
  if (/air|cond|a\/c|تكييف/.test(n)) return 'snowflake';
  if (/sea|fish|بحر|سمك/.test(n)) return 'utensils';
  if (/view|إطلال|اطلال/.test(n)) return 'umbrella-beach';
  if (/music|موسيق/.test(n)) return 'music';
  return 'circle-check';
}
function rxFavKey(rid, it) { return rid + '|' + String((it.name && typeof it.name === 'object') ? (it.name.en || it.name.ar) : it.name); }
function rxFavHas(rid, it) { try { return (JSON.parse(localStorage.getItem('ds_menu_fav') || '[]')).includes(rxFavKey(rid, it)); } catch (e) { return false; } }
const RX_HEART = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500s-8-4.900-8-10.700A4.800 4.800 0 0 1 12 6.700a4.800 4.800 0 0 1 8 3.100c0 5.800-8 10.700-8 10.700z" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
function rxFav(btn, rid, ci, ii) {
  const r = CATALOG.restaurants.find(x => x.id === rid); const it = r && r.menu.filter(s => (s.items || []).length)[ci].items[ii]; if (!it) return;
  let l = []; try { l = JSON.parse(localStorage.getItem('ds_menu_fav') || '[]'); } catch (e) {}
  const k = rxFavKey(rid, it), on = !l.includes(k);
  l = on ? l.concat(k) : l.filter(x => x !== k);
  try { localStorage.setItem('ds_menu_fav', JSON.stringify(l)); } catch (e) {}
  document.querySelectorAll(`.rx-item[data-c="${ci}"][data-i="${ii}"] .rx-heart`).forEach(b => { b.classList.toggle('on', on); b.innerHTML = RX_HEART(on); });
}
function showRestaurantPage(id, opts = {}) {
  const r = CATALOG.restaurants.find(x => x.id === id);
  if (!r) return;
  dsTrack(r.id, new URLSearchParams(location.search).get('src') === 'qr' ? 'scan' : 'view');
  const old = document.getElementById('restaurantDetailPage'); if (old) old.remove();
  const page = document.createElement('div');
  page.id = 'restaurantDetailPage';
  page.className = 'page';
  page.dataset.rid = r.id; page.dataset.lang = I18N.get();

  const E = (v) => esc(String(v == null ? '' : v));
  const L = (v) => (v && typeof v === 'object') ? (v[I18N.get()] || v.en || v.ar || '') : (v || '');
  const imgs = (r.images && r.images.length ? r.images : [r.image]).filter(Boolean);
  const banner = r.banner || imgs[0] || '';
  const isCafe = r.category === 'cafe' || r.venueType === 'cafe';
  const phone = r.phone ? String(r.phone).trim() : '';
  const tel = phone.replace(/[^\d+]/g, '');
  const coords = r.coordinates && r.coordinates.lat && r.coordinates.lng ? r.coordinates : null;
  const mapUrl = r.google_maps_url || (coords ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}` : '');
  const address = r.address_full || r.location || '';
  const desc = r.fullDescription || r.description || '';
  const menu = (r.menu || []).filter(sec => sec && (sec.items || []).length);
  const branches = r.branches || [];
  const feats = (Array.isArray(r.features) ? r.features : []).filter(Boolean);
  const nRev = reviewsN(r);
  let hours = String(r.openHours || '').trim(), hoursSub = '';
  const dm = hours.match(/^(.*?)[\s,·-]*\b(daily|every day|يوميًا|يوميا|كل يوم)\s*$/i);
  if (dm && dm[1]) { hours = dm[1].trim(); hoursSub = t('rxDaily', 'Daily'); }
  const pl = Math.min(4, Math.max(1, Number(r.priceLevel) || 0));

  const act = (cls, icon, label, attrs) => `<${attrs.href ? 'a' : 'button type="button"'} class="rx-act ${cls}" ${attrs.href ? `href="${E(attrs.href)}"` : ''} ${attrs.target ? 'target="_blank" rel="noopener"' : ''} onclick="${attrs.on || ''}"><i class="fa-solid fa-${icon}" aria-hidden="true"></i><span>${label}</span></${attrs.href ? 'a' : 'button'}>`;

  const infoRows = `
    ${address ? `<div class="rd-row"><i class="fa-solid fa-location-dot" aria-hidden="true"></i><div><small>${t('rdAddress', 'Address')}</small><p>${E(address)}</p></div></div>` : ''}
    ${phone ? `<div class="rd-row"><i class="fa-solid fa-phone" aria-hidden="true"></i><div><small>${t('phPhoneNumber', 'Phone number')}</small><p dir="ltr" style="text-align:start"><a href="tel:${E(tel)}">${E(phone)}</a></p></div></div>` : ''}`;
  const branchesHtml = branches.length ? `
      <div class="space-y-3">${branches.map(b => {
        const map = b.google_maps_url || (b.lat && b.lng ? `https://www.google.com/maps?q=${b.lat},${b.lng}` : '');
        return `<div id="branch-${E(b.id)}" class="rd-branch">
          <div class="rd-branch-top"><div><p class="rd-branch-name">${E(L(b.name))}</p>${L(b.area) ? `<p class="rd-branch-area">${E(L(b.area))}</p>` : ''}</div>
            <div class="rd-branch-btns">${b.phone ? `<a href="tel:${E(String(b.phone).replace(/[^\d+]/g, ''))}" aria-label="${t('branchCall', 'Call')}"><i class="fa-solid fa-phone"></i></a>` : ''}${map ? `<a href="${E(map)}" target="_blank" rel="noopener" aria-label="${t('branchDirections', 'Directions')}"><i class="fa-solid fa-location-arrow"></i></a>` : ''}</div></div>
          ${L(b.address) ? `<p class="rd-branch-line"><i class="fa-solid fa-location-dot"></i>${E(L(b.address))}</p>` : ''}${L(b.openHours) ? `<p class="rd-branch-line"><i class="fa-regular fa-clock"></i>${E(L(b.openHours))}</p>` : ''}
        </div>`; }).join('')}</div>` : '';

  const menuHtml = menu.length ? `
      <div class="rx-menu-head"><span class="rx-ln"></span><h3 class="rx-menu-title"><i class="fa-solid fa-bell-concierge" aria-hidden="true"></i>${t('rxOurMenu', 'Our Menu')}</h3><span class="rx-ln r"></span></div>
      <div class="rx-cats" role="tablist">
        ${menu.map((sec, i) => `<button type="button" class="rx-cat ${i ? '' : 'on'}" data-c="${i}" onclick="rxCat(${i})"><i class="fa-solid fa-${rxIcon(sec)}" aria-hidden="true"></i><b>${E(sec.category)}</b></button>`).join('')}
      </div>
      <div class="rx-searchrow">
        <label class="rx-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" id="rxQ" autocomplete="off" placeholder="${t('rxSearchMenu', 'Search in menu…')}" oninput="rxFilter()"></label>
        <button type="button" class="rx-sortb" onclick="rxSortSheet()" aria-label="${t('rxSort', 'Sort')}"><i class="fa-solid fa-sliders" aria-hidden="true"></i></button>
      </div>
      <div class="rx-items" id="rxItems">
        ${menu.map((sec, i) => sec.items.map((it, j) => `
          <div class="rx-item" data-c="${i}" data-i="${j}" data-p="${Number(it.price) || 0}" data-s="${E((String(it.name || '') + ' ' + String(it.description || '')).toLowerCase())}">
            <div class="rx-item-img ${it.image ? '' : 'noimg'}">${it.image ? `<img alt="" loading="lazy" referrerpolicy="no-referrer" src="${getImageUrl(it.image)}" onerror="this.onerror=null;this.parentNode.classList.add('noimg');this.remove()">` : ''}<i class="fa-solid fa-${rxIcon(sec)}" aria-hidden="true"></i></div>
            <div class="rx-item-main">
              <div class="rx-item-top"><p class="rx-item-name">${E(it.name)}</p><button type="button" class="rx-heart ${rxFavHas(r.id, it) ? 'on' : ''}" onclick="rxFav(this,'${E(r.id)}',${i},${j})" aria-label="Favorite">${RX_HEART(rxFavHas(r.id, it))}</button></div>
              ${it.description ? `<p class="rx-item-desc">${E(it.description)}</p>` : ''}
              ${Number(it.price) > 0 ? `<span class="rx-item-price">${utils.formatPriceAlways(it.price)}</span>` : `<span class="rx-item-price ask"><i class="fa-solid fa-circle-info" aria-hidden="true"></i>${t('rxAskPrice', 'Ask restaurant for price')}</span>`}
            </div>
          </div>`).join('')).join('')}
        <p class="rx-nores" id="rxNoRes" hidden>${t('rxNoResults', 'No dishes found.')}</p>
      </div>` : `<div class="rd-empty"><i class="fa-solid fa-utensils" aria-hidden="true"></i><p>${t('rdMenuSoon', 'The menu will be available soon.')}</p></div>`;

  const tabs = [['reviews', t('rxReviews', 'Reviews')], ['address', t('rdAddress', 'Address')], ['menu', t('theMenu', 'The Menu')]];
  const first = menu.length ? 'menu' : 'reviews';
  const shown = imgs.slice(0, 3);

  page.innerHTML = `
    <div class="min-h-screen pb-28 restaurant-lux rd rx">
      ${detailHero({ favId: r.id, images: banner ? [banner] : [], icon: isCafe ? 'fa-mug-hot' : 'fa-utensils', back: 'closeRestaurantPage()', cls: 'detail-gallery rx-hero' }).replace('<div class="dh-track"', RX_WAVES + '<div class="dh-track"')}
      <div class="rx-sheet">
        <div class="rx-head">
          <div class="rx-logo">${r.logo ? `<img alt="" referrerpolicy="no-referrer" src="${getImageUrl(r.logo)}" onerror="this.onerror=null;this.remove()">` : `<i class="fa-solid ${isCafe ? 'fa-mug-hot' : 'fa-utensils'}" aria-hidden="true"></i>`}</div>
          <div class="rx-id">
            <h1 class="rx-title">${E(r.name)}</h1>
            ${hasRating(r) ? `<div class="rx-rate"><span class="rx-stars">${utils.renderStars(r.rating)}</span><b>${ratingNum(r)}</b>${nRev ? `<span class="rx-cnt">(${nRev})</span>` : ''}</div>` : ''}
            ${r.location ? `<p class="rx-loc"><i class="fa-solid fa-location-dot" aria-hidden="true"></i>${E(r.location)}</p>` : ''}
          </div>
        </div>
        <div class="rx-acts">
          ${act('on', 'utensils', t('rxMenu', 'Menu'), { on: `rxTab('menu');document.getElementById('rxTabs').scrollIntoView({behavior:'smooth',block:'start'})` })}
          ${phone ? act('', 'phone', t('branchCall', 'Call'), { href: 'tel:' + tel, on: `dsTrack('${E(r.id)}','call')` }) : act('dis', 'phone', t('branchCall', 'Call'), { on: '' })}
          ${mapUrl ? act('', 'location-arrow', t('branchDirections', 'Directions'), { href: mapUrl, target: 1, on: `dsTrack('${E(r.id)}','directions')` }) : act('dis', 'location-arrow', t('branchDirections', 'Directions'), { on: '' })}
          ${act('', 'share-nodes', t('rdShare', 'Share'), { on: 'dhShare()' })}
        </div>
        ${hours || r.cuisine ? `<div class="rx-cards">
          ${hours ? `<div class="rx-card"><span class="rx-ci"><i class="fa-regular fa-clock" aria-hidden="true"></i></span><div><small>${t('rdHours', 'Opening hours')}</small><b>${E(hours)}</b>${hoursSub ? `<em>${E(hoursSub)}</em>` : ''}</div></div>` : ''}
          ${r.cuisine ? `<div class="rx-card"><i class="fa-solid fa-bell-concierge" aria-hidden="true"></i><div><small>${t('rxCuisine', 'Cuisine')}</small><b>${E(r.cuisine)}</b></div></div>` : ''}
        </div>` : ''}
        ${desc ? `<h2 class="rx-h">${t('aboutPlace', 'About')}</h2><p class="rx-about" id="rxAbout">${E(desc)}</p><button type="button" class="rx-aboutmore" id="rxAboutMore" hidden onclick="rxAboutToggle()" data-more="${E(t('showMore', 'Show more'))}" data-less="${E(t('rxLess', 'Show less'))}">${t('showMore', 'Show more')}</button>` : ''}
        <div class="rx-strip" id="rxStrip">${rxMosaic('rx_' + r.id, imgs, null, true)}</div>
        <nav class="rx-tabs" id="rxTabs" role="tablist">${tabs.map(tb => `<button type="button" role="tab" class="rx-tab ${tb[0] === first ? 'on' : ''}" data-t="${tb[0]}" onclick="rxTab('${tb[0]}')">${tb[1]}</button>`).join('')}</nav>
        <section class="rx-panel ${first === 'menu' ? 'on' : ''}" data-p="menu">${menuHtml}</section>
        <section class="rx-panel ${first === 'reviews' ? 'on' : ''}" data-p="reviews">
          <div class="rx-more-sec" id="rxGuest" hidden><h2 class="rx-h">${t('rxGuestPhotos', 'Photos from guests')}</h2><div id="rxGal" class="rx-gal"></div></div>
          <div id="rxRevList" class="rx-revs"><div class="rx-load"><i class="fa-solid fa-spinner fa-spin"></i></div></div>
          ${window.DS_GUIDE ? `<button type="button" class="rx-write" onclick="rxWriteReview('${E(r.id)}')"><i class="fa-solid fa-pen" aria-hidden="true"></i>${t('rxWriteReview', 'Write a review')}</button>` : ''}
        </section>
        <section class="rx-panel ${first === 'address' ? 'on' : ''}" data-p="address">
          ${feats.length ? `<div class="rx-chips">${feats.map(f => `<span class="rx-chip"><i class="fa-solid fa-${rxFeatIcon(f)}" aria-hidden="true"></i>${E(f)}</span>`).join('')}</div>` : ''}
          ${infoRows.trim() ? `<div class="rd-card">${infoRows}</div>` : ''}
          ${mapUrl ? `<a class="rx-maplink" href="${E(mapUrl)}" target="_blank" rel="noopener"><i class="fa-solid fa-location-arrow" aria-hidden="true"></i>${t('rxGetDirections', 'Get Directions')}</a>` : ''}
          ${branches.length ? `<div id="restBranches" style="margin-top:20px"><h3 class="rd-h">${t('branchesHeader', 'Our branches')}</h3>${branchesHtml}</div>` : ''}
        </section>
      </div>
    </div>`;
  document.getElementById('mainApp').appendChild(page);
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  page.classList.add('active');
  window.scrollTo(0, 0);
  routeToDetail('restaurants', r.id, r.name, opts);
  I18N.set(I18N.get());
  window.__reviewPhotoSets = window.__reviewPhotoSets || {};
  window.__reviewPhotoSets['rx_' + r.id] = imgs.slice();
  window.__rxSort = 0;
  rxCat(0);
  requestAnimationFrame(() => { const a = document.getElementById('rxAbout'), b = document.getElementById('rxAboutMore'); if (a && b && a.scrollHeight > a.clientHeight + 2) b.hidden = false; });
  rxLoadReviews(r, imgs);
  const wanted = new URLSearchParams(location.search).get('branch');   // QR codes of a branch open the page scrolled to that branch
  if (wanted) { rxTab('address'); setTimeout(() => { const el = document.getElementById('branch-' + wanted); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.style.boxShadow = '0 0 0 2px #ff6b35'; } }, 400); }
}
function rxTab(name) {
  const page = document.getElementById('restaurantDetailPage'); if (!page) return;
  page.querySelectorAll('.rx-tab').forEach(b => b.classList.toggle('on', b.dataset.t === name));
  page.querySelectorAll('.rx-panel').forEach(p => p.classList.toggle('on', p.dataset.p === name));
}
function rxCat(c) {
  const page = document.getElementById('restaurantDetailPage'); if (!page) return;
  page.dataset.rxc = c;
  page.querySelectorAll('.rx-cat').forEach(b => b.classList.toggle('on', +b.dataset.c === c));
  const q = page.querySelector('#rxQ'); if (q) q.value = '';
  rxFilter();
}
// shows the chosen category (or, while searching, every dish that matches), in the chosen order
function rxFilter() {
  const page = document.getElementById('restaurantDetailPage'); if (!page) return;
  const box = page.querySelector('#rxItems'); if (!box) return;
  const c = +(page.dataset.rxc || 0), q = ((page.querySelector('#rxQ') || {}).value || '').trim().toLowerCase();
  const items = [...box.querySelectorAll('.rx-item')];
  let n = 0;
  items.forEach(el => { const ok = q ? el.dataset.s.includes(q) : +el.dataset.c === c; el.hidden = !ok; if (ok) n++; });
  const mode = window.__rxSort || 0;
  if (mode) { const shown = items.filter(el => !el.hidden).sort((a, b) => mode === 1 ? a.dataset.p - b.dataset.p : b.dataset.p - a.dataset.p); const anchor = box.querySelector('#rxNoRes'); shown.forEach(el => box.insertBefore(el, anchor)); }
  const nr = box.querySelector('#rxNoRes'); if (nr) nr.hidden = n > 0;
}
function rxSortSheet() {
  if (document.getElementById('dsPick')) return;
  const cur = window.__rxSort || 0, opts = [[0, t('rxSortDefault', 'Menu order')], [1, t('rxSortLow', 'Price: low to high')], [2, t('rxSortHigh', 'Price: high to low')]];
  const bg = document.createElement('div'); bg.id = 'dsPickBg'; bg.className = 'ds-pick-bg';
  const sh = document.createElement('div'); sh.id = 'dsPick'; sh.className = 'ds-pick'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
  sh.innerHTML = `<div class="ds-pick-grab"></div><h3 class="ds-pick-t">${t('rxSort', 'Sort')}</h3><div class="ds-pick-l">${opts.map(o => `<button type="button" class="ds-pick-o ${o[0] === cur ? 'on' : ''}" data-v="${o[0]}"><span>${esc(o[1])}</span><i class="fa-solid fa-check" aria-hidden="true"></i></button>`).join('')}</div>`;
  document.body.append(bg, sh);
  const close = () => { bg.classList.remove('on'); sh.classList.remove('on'); setTimeout(() => { bg.remove(); sh.remove(); }, 260); };
  bg.onclick = close;
  sh.onclick = e => { const b = e.target.closest('.ds-pick-o'); if (!b) return; window.__rxSort = +b.dataset.v; close(); rxFilter(); };
  requestAnimationFrame(() => { bg.classList.add('on'); sh.classList.add('on'); });
}
function rxWriteReview(id) { reviews.openModal('restaurant', id); }
// one big tile + two smaller ones stacked beside it; the last tile carries "+N" for the photos that don't fit
function rxMosaic(key, urls, by, row) {
  const n = urls.length; if (!n) return '';
  const e = (v) => esc(String(v == null ? '' : v));
  const show = urls.slice(0, 3), more = n - show.length;
  return `<div class="rx-mos n${show.length}${row ? ' row' : ''}">${show.map((u, i) => `<button type="button" class="rx-sp" onclick="openLightboxSet('${key}', ${i})"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="${getImageUrl(u)}" onerror="this.onerror=null;this.parentNode.remove()">${by && by[i] ? `<span class="rx-by"><i class="fa-regular fa-user" aria-hidden="true"></i><span>${e(by[i])}</span></span>` : ''}${i === show.length - 1 && more > 0 ? `<span class="rx-more"><i class="fa-regular fa-image" aria-hidden="true"></i><b>+${more}</b></span>` : ''}</button>`).join('')}</div>`;
}
// reviews of this place + every photo guests attached to their reviews, each credited to the guest who posted it
async function rxLoadReviews(r, ownImgs) {
  const box = document.getElementById('rxRevList'); if (!box) return;
  let list = [];
  try { list = (await apiFetch(`/api/reviews?type=restaurant&id=${r.id}`, {}, true)).reviews || []; } catch (e) { console.warn('restaurant reviews', e); }
  try { list = list.concat(await defaultReviewsFor('restaurant', r.id)); } catch (e) {}
  if (!document.getElementById('rxRevList')) return;
  const E = (v) => esc(String(v == null ? '' : v));
  window.__reviewPhotoSets = window.__reviewPhotoSets || {};
  box.innerHTML = list.length ? list.map((rv, ri) => {
    const photos = rv.images && rv.images.length ? rv.images : (rv.image ? [rv.image] : []);
    const key = `rxrv_${r.id}_${ri}`; window.__reviewPhotoSets[key] = photos;
    const initial = (rv.name || 'G').trim().charAt(0).toUpperCase();
    const dateStr = rv.createdAt ? new Date(rv.createdAt).toLocaleDateString() : '';
    return `<div class="rx-rv">
      <div class="rx-rv-head"><div class="rx-rv-av">${rv.photoURL ? `<img src="${E(rv.photoURL)}" alt="">` : initial}</div><div><p class="rx-rv-name">${E(rv.name || t('guest'))}${reviewFlag(rv.nationality)}</p><small>${dateStr}</small></div><span class="rx-rv-stars">${utils.renderStars(rv.rating)}</span></div>
      ${reviewTextHtml(key, reviewTextPair(rv.comment, rv.nationality, I18N.get()), 'review-card-comment')}
      ${photos.length ? `<div class="rx-rv-ph">${photos.slice(0, 4).map((u, i) => `<button type="button" onclick="openLightboxSet('${key}', ${i})"><img alt="" loading="lazy" src="${E(u)}"></button>`).join('')}</div>` : ''}
      ${rv.reply && rv.reply.text ? `<div class="review-reply"><div class="review-reply-head"><i class="fa-solid fa-reply"></i> ${E(rv.reply.byName || 'Host')}</div><p>${E(rv.reply.text)}</p></div>` : ''}
    </div>`;
  }).join('') : `<div class="rd-empty"><i class="fa-regular fa-comments" aria-hidden="true"></i><p>${t('noReviewsYet')}</p></div>`;
  // owner photos first, then the guests' review photos (credited by name); the photo strip's "+N" and its lightbox include them all
  const guests = [];
  list.forEach(rv => { const ph = rv.images && rv.images.length ? rv.images : (rv.image ? [rv.image] : []); ph.forEach(u => guests.push({ u, by: rv.name || t('guest') })); });
  if (guests.length) {
    const all = ownImgs.concat(guests.map(g => g.u));
    window.__reviewPhotoSets['rx_' + r.id] = all;
    const gal = document.getElementById('rxGal'), sec = document.getElementById('rxGuest');
    if (gal && sec) { window.__reviewPhotoSets['rxg_' + r.id] = guests.map(g => g.u); gal.innerHTML = rxMosaic('rxg_' + r.id, guests.map(g => g.u), guests.map(g => g.by)); sec.hidden = false; }
    const strip = document.getElementById('rxStrip');
    if (strip) strip.innerHTML = rxMosaic('rx_' + r.id, all, null, true);
  }
  // rating under the name: from the place's own rating, or worked out from the guests' reviews when it has none yet
  const idBox = document.querySelector('#restaurantDetailPage .rx-id');
  if (idBox && !idBox.querySelector('.rx-rate') && list.length) {
    const rated = list.filter(x => Number(x.rating) > 0);
    if (rated.length) {
      const avg = rated.reduce((a2, x) => a2 + Number(x.rating), 0) / rated.length;
      const row = document.createElement('div'); row.className = 'rx-rate';
      row.innerHTML = `<span class="rx-stars">${utils.renderStars(avg)}</span><b>${avg.toFixed(1)}</b><span class="rx-cnt">(${rated.length})</span>`;
      const title = idBox.querySelector('.rx-title'); title.insertAdjacentElement('afterend', row);
    }
  }
}
function rxAboutToggle() { const a = document.getElementById('rxAbout'), b = document.getElementById('rxAboutMore'); if (!a || !b) return; const open = a.classList.toggle('open'); b.textContent = open ? b.dataset.less : b.dataset.more; }
// language switched while the page is open: rebuild it in the new language, keeping the tab, category, search and scroll position
function rxRerender() {
  const page = document.getElementById('restaurantDetailPage');
  if (!page || !page.dataset.rid || page.dataset.lang === I18N.get()) return;
  const tab = (page.querySelector('.rx-tab.on') || {}).dataset; const c = +page.dataset.rxc || 0;
  const q = (page.querySelector('#rxQ') || {}).value || ''; const y = window.scrollY;
  const more = !!(page.querySelector('#rxAbout') || {}).classList && page.querySelector('#rxAbout').classList.contains('open');
  showRestaurantPage(page.dataset.rid, { relang: true });
  if (tab && tab.t) rxTab(tab.t);
  rxCat(c); const qi = document.getElementById('rxQ'); if (qi && q) { qi.value = q; rxFilter(); }
  if (more) { const a = document.getElementById('rxAbout'); if (a) { a.classList.add('open'); const b = document.getElementById('rxAboutMore'); if (b) { b.hidden = false; b.textContent = b.dataset.less; } } }
  window.scrollTo(0, y);
}
window.rxRerender = rxRerender; window.rxAboutToggle = rxAboutToggle; window.rxTab = rxTab; window.rxCat = rxCat; window.rxFilter = rxFilter; window.rxSortSheet = rxSortSheet; window.rxWriteReview = rxWriteReview; window.rxFav = rxFav;

// highlight the tab of the section being read
function rdSpy(page) {
  if (!('IntersectionObserver' in window)) return;
  const tabs = [...page.querySelectorAll('.rd-tab')]; if (!tabs.length) return;
  const io = new IntersectionObserver((es) => {
    es.forEach(e => { if (e.isIntersecting) { const id = e.target.id; tabs.forEach(b => b.classList.toggle('on', b.dataset.t === id)); } });
  }, { rootMargin: '-35% 0px -55% 0px' });
  tabs.forEach(b => { const el = page.querySelector('#' + b.dataset.t); if (el) io.observe(el); });
}
function rdGo(id, pad) {
  const el = document.getElementById(id); if (!el) return;
  const bar = document.getElementById('rdTabs'); const off = (bar ? bar.offsetHeight : 0) + (pad ? 56 : 12);
  // the tabs stick below the fixed header band, so jump that far short of the section (reads the real `top` of the sticky bar: phone, app or desktop)
  const stick = bar ? (parseFloat(getComputedStyle(bar).top) || 0) : 0;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - off - stick, behavior: 'smooth' });
}
window.rdGo = rdGo;
function closeRestaurantPage() { const p = document.getElementById('restaurantDetailPage'); if (p) p.remove(); nav.go('restaurants'); }

// ==================== DESTINATION DETAILS ====================
function showDestinationPage(id, opts = {}) {
  const d = CATALOG.destinations.find(x => x.id === id);
  if (!d) return;
  const old = document.getElementById('destinationDetailPage'); if (old) old.remove();
  const page = document.createElement('div');
  page.id = 'destinationDetailPage';
  page.className = 'page';
  const E = (v) => esc(String(v == null ? '' : v));
  const imgs = (d.images && d.images.length ? d.images : [d.image]).filter(Boolean);
  const coords = d.coordinates && d.coordinates.lat && d.coordinates.lng ? d.coordinates : null;
  const mapUrl = d.google_maps_url || (coords ? `https://www.google.com/maps?q=${coords.lat},${coords.lng}` : '');
  const phone = d.phone ? String(d.phone).trim() : '', tel = phone.replace(/[^\d+]/g, '');
  const text = d.fullDescription || d.description || '';
  const long = text.length > 380;
  const act = (href, icon, label, main, extra = '') => `<a class="rd-act ${main ? 'rd-act-main' : ''}" href="${href}" ${extra} aria-label="${label}" title="${label}"><i class="fa-solid ${icon}" aria-hidden="true"></i><span class="rd-sr">${label}</span></a>`;
  const actions = [
    mapUrl ? act(E(mapUrl), 'fa-location-arrow', t('branchDirections', 'Directions'), true, 'target="_blank" rel="noopener"') : '',
    phone ? act(`tel:${E(tel)}`, 'fa-phone', t('branchCall', 'Call'), !mapUrl) : '',
    `<button type="button" class="rd-act" onclick="dhShare()" aria-label="${t('rdShare', 'Share')}" title="${t('rdShare', 'Share')}"><i class="fa-solid fa-share-nodes" aria-hidden="true"></i><span class="rd-sr">${t('rdShare', 'Share')}</span></button>`
  ].join('');
  const others = CATALOG.destinations.filter(x => x.id !== d.id);

  page.innerHTML = `
    <div class="min-h-screen pb-28 rd dp" style="background:var(--bg-card)">
      ${detailHero({ images: imgs, icon: 'fa-mountain-sun', back: 'closeDestinationPage()', badge: `<span class="dh-badge"><i class="fa-solid fa-compass"></i>${t('exploreEyebrow', 'Explore')}</span>` })}
      <div class="dp-sheet">
        <header class="rd-head">
          <h1 class="rd-title">${E(d.name)}</h1>
          ${d.tagline ? `<p class="dp-tagline">${E(d.tagline)}</p>` : ''}
          <div class="dp-meta">
            ${d.location ? `<span class="dp-pill dp-pill-soft"><i class="fa-solid fa-location-dot"></i>${E(d.location)}</span>` : ''}
          </div>
        </header>
        <div class="rd-actions">${actions}</div>
        ${text ? `<section class="rd-sec dp-sec"><h3 class="rd-h">${t('aboutPlace')}</h3>
          <p class="rd-about dp-about ${long ? 'is-clamped' : ''}" id="dpAbout">${E(text)}</p>
          ${long ? `<button type="button" class="dp-more-btn" onclick="dpToggle(this)" data-more="${t('rdReadMore', 'Read more')}" data-less="${t('rdReadLess', 'Show less')}">${t('rdReadMore', 'Read more')}</button>` : ''}
        </section>` : ''}
        ${mapUrl ? `<a class="dp-map" href="${E(mapUrl)}" target="_blank" rel="noopener">
          <span class="dp-map-pin"><i class="fa-solid fa-location-dot"></i></span>
          <span class="dp-map-txt"><b>${E(d.location || d.name)}</b><small>${t('exOpenMap', 'Open in Maps')}</small></span>
          <i class="fa-solid fa-arrow-up-right-from-square dp-map-go"></i></a>` : ''}
        ${others.length ? `<section class="rd-sec dp-sec"><h3 class="rd-h">${t('popularDestinations')}</h3>
          <div class="dp-rail">${others.map(o => `<button type="button" class="dp-card" onclick="showDestinationPage('${o.id}')">
            <img alt="" loading="lazy" referrerpolicy="no-referrer" src="${getImageUrl(o.image || (o.images || [])[0] || PLACEHOLDER_IMG)}" onerror="this.onerror=null;this.style.visibility='hidden'">
            <span>${E(o.name)}</span></button>`).join('')}</div></section>` : ''}
      </div>
    </div>`;
  document.getElementById('mainApp').appendChild(page);
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  page.classList.add('active');
  window.scrollTo(0, 0);
  routeToDetail('destinations', d.id, d.name, opts);
  I18N.set(I18N.get());
}
function dpToggle(btn) { const p = document.getElementById('dpAbout'); const c = p.classList.toggle('is-clamped'); btn.textContent = c ? btn.dataset.more : btn.dataset.less; }
function closeDestinationPage() { const p = document.getElementById('destinationDetailPage'); if (p) p.remove(); nav.go('home'); }
function onDestGalleryScroll(el) { dhScroll(el); }

// ==================== ARTICLE DETAILS ====================
// A journal post is written by the super admin as HTML (so they control the styling). Anything that could run code is removed here, in the browser,
// before it is shown: scripts/styles/forms/objects, every on*="" handler, javascript: links, unknown iframes.
const __SAFE_TAGS = new Set('A ABBR ARTICLE ASIDE B BLOCKQUOTE BR CAPTION CENTER CITE CODE COL COLGROUP DD DETAILS DIV DL DT EM FIGCAPTION FIGURE FONT H1 H2 H3 H4 H5 H6 HR I IFRAME IMG LI MARK OL P PRE Q S SECTION SMALL SOURCE SPAN STRONG SUB SUMMARY SUP TABLE TBODY TD TFOOT TH THEAD TIME TR U UL VIDEO'.split(' '));
const __DROP_TAGS = new Set('SCRIPT STYLE OBJECT EMBED LINK META BASE FORM INPUT BUTTON TEXTAREA SELECT OPTION NOSCRIPT TEMPLATE SVG MATH FRAME FRAMESET APPLET AUDIO TITLE HEAD'.split(' '));
const __SAFE_ATTRS = new Set('class style alt title width height colspan rowspan dir lang loading controls poster allowfullscreen frameborder align valign datetime start type'.split(' '));
const __IFRAME_OK = /^https:\/\/(www\.youtube\.com\/embed\/|www\.youtube-nocookie\.com\/embed\/|player\.vimeo\.com\/video\/|www\.google\.com\/maps\/embed)/i;
function sanitizeHtml(html) {
  const doc = new DOMParser().parseFromString('<body>' + String(html == null ? '' : html), 'text/html');
  const okUrl = (v, img) => { v = String(v || '').trim(); return /^(https?:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(v) || (img && /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(v)); };
  const walk = (node) => {
    for (const el of [...node.children]) {
      const tag = el.tagName;
      if (__DROP_TAGS.has(tag)) { el.remove(); continue; }
      if (!__SAFE_TAGS.has(tag)) { walk(el); el.replaceWith(...el.childNodes); continue; }   // unknown tag: keep its text, lose the tag
      for (const at of [...el.attributes]) {
        const n = at.name.toLowerCase(), v = at.value;
        if (n === 'style') { if (/expression\s*\(|javascript:|@import|behavior\s*:|-moz-binding|url\s*\(\s*['"]?\s*(?!https?:|data:image\/|\/)/i.test(v)) el.removeAttribute(at.name); continue; }
        if (n === 'href' && tag === 'A') { if (!okUrl(v)) el.removeAttribute(at.name); continue; }
        if (n === 'src' && (tag === 'IMG' || tag === 'SOURCE' || tag === 'VIDEO')) { if (!okUrl(v, true)) el.removeAttribute(at.name); continue; }
        if (n === 'src' && tag === 'IFRAME') { if (!__IFRAME_OK.test(v)) { el.remove(); break; } continue; }
        if (n === 'poster') { if (!okUrl(v)) el.removeAttribute(at.name); continue; }
        if (!__SAFE_ATTRS.has(n)) el.removeAttribute(at.name);
      }
      if (!el.isConnected) continue;
      if (tag === 'IFRAME' && !__IFRAME_OK.test(el.getAttribute('src') || '')) { el.remove(); continue; }   // no src (e.g. srcdoc only) = not one of the allowed embeds
      if (tag === 'A') { el.setAttribute('rel', 'noopener noreferrer nofollow'); if (el.getAttribute('href') && !el.getAttribute('href').startsWith('#')) el.setAttribute('target', '_blank'); }
      if (tag === 'IFRAME') { el.setAttribute('loading', 'lazy'); el.setAttribute('referrerpolicy', 'no-referrer'); el.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation allow-popups'); }
      if (tag === 'IMG') { el.setAttribute('referrerpolicy', 'no-referrer'); if (!el.hasAttribute('loading')) el.setAttribute('loading', 'lazy'); }
      walk(el);
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}
window.sanitizeHtml = sanitizeHtml;

// older posts were plain text with line breaks: show those as paragraphs; anything with tags is treated as HTML
function articleBodyHtml(c) {
  c = String(c == null ? '' : c);
  if (/<[a-z][\s\S]*>/i.test(c)) return c;
  return c.split(/\n+/).filter(x => x.trim()).map(x => '<p>' + x.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</p>').join('');
}
function onArticleGalleryScroll(el) { const idx = Math.round(el.scrollLeft / el.clientWidth); document.querySelectorAll('#articleGalleryDots .gallery-dot').forEach((d, i) => d.classList.toggle('active', i === idx)); }
function showArticlePage(id, opts = {}) {
  const a = CATALOG.articles.find(x => x.id === id);
  if (!a) return;
  const old = document.getElementById('articleDetailPage'); if (old) old.remove();
  const imgs = (a.images && a.images.length ? a.images : [a.image]).filter(Boolean);
  const more = CATALOG.articles.filter(x => x.id !== a.id).slice(0, 3);
  const page = document.createElement('div');
  page.id = 'articleDetailPage';
  page.className = 'page';
  const meta = [a.readTimeMinutes ? `<span><i class="fa-regular fa-clock"></i> ${a.readTimeMinutes} min</span>` : '', a.author ? `<span><i class="fa-regular fa-user"></i> ${a.author}</span>` : ''].filter(Boolean).join(' · ');
  const grid = imgs.length > 1 ? renderPhotoGrid(imgs) : (window.__lightboxImages = imgs, '');
  page.innerHTML = `
    <div class="min-h-screen pb-28" style="background:var(--bg-card)">
      ${detailHero({ images: imgs, icon: 'fa-newspaper', back: 'closeArticlePage()', cls: 'detail-gallery' })}
      ${grid}
      <div class="detail-layout">
        <div class="detail-main relative -mt-6 rounded-t-[28px] p-5 space-y-6 art-main" style="background:var(--bg-card)">
          <div>
            <p class="text-violet-400 text-[10px] tracking-widest mb-1 font-semibold">— ${t('journalEyebrow')}</p>
            <h1 class="font-display text-2xl font-bold mb-2 leading-tight">${a.title}</h1>
            ${meta ? `<p class="text-xs" style="color:var(--text-secondary)">${meta}</p>` : ''}
          </div>
          <div class="article-body">${sanitizeHtml(articleBodyHtml(a.content))}</div>
        </div>
        <aside class="detail-sidebar">
          <div class="detail-sidebar-card">
            ${meta ? `<div class="detail-sidebar-info-row" style="display:block">${meta}</div>` : ''}
            ${more.length ? `<p class="text-[10px] tracking-widest mb-2 font-semibold text-violet-400">${t('journalEyebrow')}</p>${more.map(m => `<div onclick="showArticlePage('${m.id}')" class="cursor-pointer flex gap-3 items-center mb-3"><img alt="" src="${getImageUrl(m.image)}" class="w-16 h-16 rounded-xl object-cover flex-shrink-0" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'"><p class="text-sm font-bold leading-snug line-clamp-2">${m.title}</p></div>`).join('')}` : ''}
          </div>
        </aside>
      </div>
    </div>`;
  document.getElementById('mainApp').appendChild(page);
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  page.classList.add('active');
  window.scrollTo(0,0);
  routeToDetail('articles', a.id, a.title, opts);
}
function closeArticlePage() { const p = document.getElementById('articleDetailPage'); if (p) p.remove(); nav.go('home'); }

// ==================== BOOKING DETAILS & CANCEL ====================
function showBookingDetails(bookingId) {
  const b = state.bookings.find(x => x.id === bookingId);
  if (!b) return toast(t('errBookingNotFound'), 'error');
  const isUpcoming = new Date(b.checkin || b.date) >= new Date();
  const page = document.createElement('div'); page.id = 'bookingDetailsPage'; page.className = 'page';
  page.innerHTML = `
    <div class="min-h-screen pb-28" style="background:var(--bg-body)">
      <div class="dark-scene px-5 pt-6 pb-8 relative overflow-hidden">
        <div class="stars-container"></div>
        <div class="relative z-10">
          <div class="flex items-center justify-between mb-5">
            <button onclick="closeBookingDetails()" class="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center text-white"><i class="fa-solid fa-arrow-right"></i></button>
            <h1 class="text-lg font-bold font-display text-white">${t('bookingDetailsHeader')}</h1>
            <div class="w-10"></div>
          </div>
          <div class="text-center">
            <span class="inline-block px-3 py-1 rounded-full text-[10px] font-bold tracking-wider ${isUpcoming ? 'bg-green-500/20 text-green-400 border border-green-400/30' : 'bg-white/10 text-white/50 border border-white/20'}">${isUpcoming ? 'UPCOMING' : 'COMPLETED'}</span>
          </div>
        </div>
      </div>
      <div class="relative -mt-4 rounded-t-[28px] p-5" style="background:var(--bg-card)">
        ${bookingDetailBody(b)}
        ${b.type !== 'transfer' ? (b.reviewed ? `<div class="text-center text-xs py-2 mb-2"><i class="fa-solid fa-circle-check text-green-500"></i> ${t('alreadyReviewedMsg')}</div>` : (!isUpcoming ? `<button onclick="reviews.openModal('${b.type}','${b.hotelId || b.excursionId}', '${b.id}')" class="w-full py-3.5 rounded-2xl font-bold border border-violet-400/40 text-violet-500 mb-2"><i class="fa-solid fa-pen"></i> ${t('writeReviewBtn')}</button>` : '')) : ''}
        ${b.status === 'completed' ? `<button onclick="downloadVoucher('${b.id}', this)" class="btn-outline-violet w-full py-4 rounded-2xl font-bold mt-2"><i class="fa-solid fa-file-pdf"></i> ${voucherLabels().dl}</button><button onclick="resendVoucher('${b.id}')" class="w-full py-3 text-xs font-bold opacity-70">${voucherLabels().em}</button>` : ''}
        ${isUpcoming ? `<button onclick="cancelBooking('${b.id}')" class="w-full py-4 rounded-2xl font-bold text-red-500 border border-red-400/30 mt-2">${t('cancelBookingBtn')}</button>` : ''}
      </div>
    </div>`;
  document.getElementById('mainApp').appendChild(page);
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  page.classList.add('active');
  window.scrollTo(0,0);
}

// Raw direction/type values are stored in English in the booking record
// (backend/admin consistency); this maps them to a display string only,
// at render time, so the stored value itself never changes.
function directionLabel(dir) { return dir === 'Airport to Hotel' ? t('directionAirportToHotel') : t('directionHotelToAirport'); }

function bookingDetailBody(b) {
  const paymentLabel = b.payment === 'instapay' ? t('paymentInstapayWallet') : t('paymentCreditDebitCard');
  const paymentRow = `<div class="flex justify-between"><span>${t('paymentLabel')}</span><span>${paymentLabel}</span></div>`;
  if (b.type === 'excursion' || b.type === 'package') return `<div class="card rounded-2xl p-3 flex gap-3 mb-4"><img alt="" src="${b.image}" class="w-16 h-16 rounded-xl object-cover" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'"><div><h3 class="font-display font-bold text-sm">${b.title}</h3><p class="text-[11px]">${b.category}</p></div></div><div class="space-y-3 text-sm mb-4"><div class="flex justify-between"><span>${t('dateLabel')}</span><span>${utils.formatDate(b.date)}</span></div><div class="flex justify-between"><span>${t('participantsLabel')}</span><span>${b.participants}</span></div>${paymentRow}</div><div class="border-t pt-3 flex justify-between mb-4"><span class="font-bold">${t('totalLabel')}</span><span class="font-bold text-violet-500">${b.priceFormatted}</span></div><div class="field-box rounded-xl p-3 flex items-center justify-between mb-2"><span>${t('bookingIdLabel2')}</span><span class="font-bold">${b.id}</span></div>`;
  if (b.type === 'transfer') return `<div class="card rounded-2xl p-3 flex gap-3 mb-4"><div class="w-16 h-16 rounded-xl bg-violet-50 flex items-center justify-center"><i class="fa-solid fa-shuttle-van text-violet-600 text-xl"></i></div><div><h3 class="font-display font-bold text-sm">${b.vehicleType} ${t('transferSuffix')}</h3><p class="text-[11px]">${directionLabel(b.direction)}</p></div></div><div class="space-y-3 text-sm mb-4"><div class="flex justify-between"><span>${t('dateLabel')}</span><span>${utils.formatDate(b.date)}</span></div><div class="flex justify-between"><span>${t('timeLabel')}</span><span>${b.time}</span></div><div class="flex justify-between"><span>${t('flightNoLabel')}</span><span>${b.flightNo || '—'}</span></div><div class="flex justify-between"><span>${t('pickupDropoffLabel')}</span><span class="text-right max-w-[60%]">${b.address}</span></div><div class="flex justify-between"><span>${t('passengersLabel')}</span><span>${b.passengers}</span></div>${paymentRow}</div><div class="border-t pt-3 flex justify-between mb-4"><span class="font-bold">${t('totalLabel')}</span><span class="font-bold text-violet-500">${b.priceFormatted}</span></div><div class="field-box rounded-xl p-3 flex items-center justify-between mb-2"><span>${t('bookingIdLabel2')}</span><span class="font-bold">${b.id}</span></div>`;
  return `<div class="card rounded-2xl p-3 flex gap-3 mb-4"><img alt="" src="${b.image}" class="w-16 h-16 rounded-xl object-cover" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'"><div><h3 class="font-display font-bold text-sm">${b.hotelName}</h3><div class="flex items-center gap-1 mb-1">${utils.renderStars(b.rating)}</div><p class="text-[10px]">${b.location}</p></div></div><div class="space-y-3 text-sm mb-4"><div class="flex justify-between"><span>${t('checkinLabel')}</span><span>${utils.formatDate(b.checkin)}</span></div><div class="flex justify-between"><span>${t('checkoutLabel')}</span><span>${utils.formatDate(b.checkout)}</span></div><div class="flex justify-between"><span>${t('guests')}</span><span>${b.guests} ${t('guestsCountSuffix')}, ${b.rooms} ${t('roomsCountSuffix')}</span></div><div class="flex justify-between"><span>${t('roomTypeLabel')}</span><span>${b.roomType}</span></div>${b.requests ? `<div class="flex justify-between"><span>${t('requestsLabel')}</span><span class="text-right max-w-[60%]">${b.requests}</span></div>` : ''}${paymentRow}</div><div class="border-t pt-3 flex justify-between mb-4"><span class="font-bold">${t('totalLabel')}</span><span class="font-bold text-violet-500">${b.priceFormatted}</span></div><div class="field-box rounded-xl p-3 flex items-center justify-between mb-2"><span>${t('bookingIdLabel2')}</span><span class="font-bold">${b.id}</span></div>`;
}
function closeBookingDetails() { const p = document.getElementById('bookingDetailsPage'); if (p) p.remove(); nav.go('bookings'); }
async function cancelBooking(bookingId) { const ok = await confirmDialog({ title: t('cancelBookingTitle'), body: t('cancelBookingBody'), confirmLabel: t('cancelBookingConfirm'), cancelLabel: t('cancelBookingKeep'), danger: true }); if (!ok) return; try { await apiFetch(`/api/hotels/booking/${bookingId}`, { method: 'DELETE' }); toast(t('bookingCancelledMsg'), 'info'); bookings.load(true); closeBookingDetails(); } catch (e) { console.error(e); toast(t('cancellationFailedMsg'), 'error'); } }

// ==================== VOUCHER (PDF) ====================
// The confirmation e-mail + PDF voucher are sent by the notifications worker as soon as the payment is confirmed.
function voucherLabels() {
  return (typeof I18N !== 'undefined' && I18N.get && I18N.get() === 'ar')
    ? { dl: 'تحميل الفاوتشر (PDF)', em: 'ابعتلي الفاوتشر على الإيميل تاني', ok: 'اتبعت على إيميلك ✔', sent: 'بعتنالك تأكيد الحجز والفاوتشر على الإيميل' }
    : { dl: 'Download voucher (PDF)', em: 'Email me the voucher again', ok: 'Voucher sent to your e-mail ✔', sent: 'A confirmation e-mail with your voucher is on its way' };
}
async function downloadVoucher(id, btn) {
  try { if (btn) btn.disabled = true; const r = await apiFetch('/api/notify/voucher-link', { method: 'POST', body: JSON.stringify({ orderId: id }) }); window.open(r.pdf, '_blank'); }
  catch (e) { toast(e.message, 'error'); } finally { if (btn) btn.disabled = false; }
}
async function resendVoucher(id) {
  try { await apiFetch('/api/notify/resend', { method: 'POST', body: JSON.stringify({ orderId: id }) }); toast(voucherLabels().ok, 'success'); }
  catch (e) { toast(e.message, 'error'); }
}
window.downloadVoucher = downloadVoucher; window.resendVoucher = resendVoucher;

// ==================== EXPOSE GLOBALLY ====================
window.showDestinationPage = showDestinationPage;
window.showRestaurantPage = showRestaurantPage;
window.showArticlePage = showArticlePage;
window.onArticleGalleryScroll = onArticleGalleryScroll;
window.showHotelPage = showHotelPage;
window.showExcursionPage = showExcursionPage;
window.showBookingDetails = showBookingDetails;
window.closeDestinationPage = closeDestinationPage;
window.closeRestaurantPage = closeRestaurantPage;
window.closeArticlePage = closeArticlePage;
window.closeHotelPage = closeHotelPage;
window.closeExcursionPage = closeExcursionPage;
window.startTransferBooking = startTransferBooking;
window.startExcursionBooking = startExcursionBooking;
window.startBooking = startBooking;


// ---- offline: card payment needs the network, so an unfinished booking is kept as a draft and offered again when we're back online
async function queueBookingDraft(kind) {
  if (!window.DS_OUTBOX) return false;
  let payload, title;
  if (kind === 'hotel') { payload = { kind, id: state.currentHotel.id, roomIndex: state.currentRoomIndex, draft: state.bookingDraft, guests: state.guests }; title = state.currentHotel.name; }
  else if (kind === 'excursion') { payload = { kind, id: state.currentExcursion.id, draft: state.bookingDraft }; title = state.currentExcursion.title; }
  else { payload = { kind, id: state.currentTransfer.id, draft: state.bookingDraft }; title = state.currentTransfer.vehicleType || ''; }
  const ok = await DS_OUTBOX.add('draft', JSON.parse(JSON.stringify(payload)), { title });
  if (ok) toast(t('pwaDraftSaved'), 'info');
  return ok;
}
function resumeBookingDraft(p) {
  if (!p || !p.id) return false;
  if (p.kind === 'hotel') { startBooking(p.id, p.roomIndex); if (state.currentHotel) { Object.assign(state.bookingDraft, p.draft); if (p.guests) state.guests = p.guests; renderBookingStep(2); } else return false; }
  else if (p.kind === 'excursion') { startExcursionBooking(p.id); if (state.currentExcursion) { Object.assign(state.bookingDraft, p.draft); renderExcursionBookingStep(2); } else return false; }
  else if (p.kind === 'transfer') { startTransferBooking(p.id); if (state.currentTransfer) { Object.assign(state.bookingDraft, p.draft); if (typeof renderTransferBookingStep === 'function') renderTransferBookingStep(2); } else return false; }
  return true;
}


// Back from Kashier's hosted payment page (deposit + saved card): ?ds_pay=<order id>. Confirm with our own backend (the webhook is the source of truth).
async function resumeSessionPayment() {
  const q = new URLSearchParams(location.search), id = q.get('ds_pay');
  if (!id) return;
  q.delete('ds_pay'); try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (e) {}
  if (!(auth.isLoggedIn && auth.isLoggedIn())) return;
  toast(t('payConfirming', 'Confirming your payment…'), 'info');
  for (let i = 0; i < 8; i++) {
    try {
      const st = await apiFetch('/api/kashier/charge-status', { method: 'POST', body: JSON.stringify({ orderId: id }) });
      if (st.status === 'completed' || st.status === 'captured') { toast(t('payConfirmed', 'Payment confirmed — your booking is ready'), 'success'); try { nav.go('bookings'); } catch (e) {} return; }
      if (st.status === 'failed') { toast(t('payFailedBack', 'The payment was not completed'), 'error'); return; }
    } catch (e) {}
    await new Promise(r => setTimeout(r, 2500));
  }
  toast(t('payStillPending', 'We are still confirming your payment — check My Bookings in a moment'), 'info');
}
