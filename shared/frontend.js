// ==================== FRONTEND UI & NAVIGATION ====================
window.DS_CONFIG = window.DS_CONFIG || {
  SHOW_HOTELS: false,
  SHOW_EXCURSIONS: true,
  SHOW_TRANSFERS: true,
  SHOW_RESTAURANTS: false,
  SHOW_DESTINATIONS: true,
};

// Section switches: the build gives the defaults (site.config.json "show"); the admin's "إعدادات الموقع" overrides them live.
// The last settings are cached in localStorage so the very first paint already matches; fresh ones are applied in DOMContentLoaded.
let SITE_SET = {};
try { SITE_SET = (JSON.parse(localStorage.getItem('ds_site_settings') || 'null') || {}).value || {}; } catch {}
const secFlag = (k, def) => (SITE_SET.sections && SITE_SET.sections[k] !== undefined ? !!SITE_SET.sections[k] : def);
// Hotels are OFF unless the admin has explicitly switched them on (site settings) — the build config / missing setting never enables them.
const hotelsOn = () => !!(SITE_SET.sections && SITE_SET.sections.hotels === true);
// "Guide only" mode (admin → site settings → mode): everything stays listed, but prices and the whole booking system disappear (see html[data-mode="guide"] in style.css).
const guideOn = () => SITE_SET.mode === 'guide' || SITE_SET.mode === 'hybrid';   // 'hybrid' = guide + the items the super admin / approved owners switched booking on for
const hybridOn = () => SITE_SET.mode === 'hybrid';
// Per-owner booking: the site is a guide, but an item whose owner got the booking system approved (documents reviewed by the super admin) can be booked.
// DS_BOOKABLE = { <item id>: <kind> } — cached, refreshed from the database on every load.
window.DS_BOOKABLE = (() => { try { return JSON.parse(localStorage.getItem('ds_bookable') || '{}') || {}; } catch { return {}; } })();
const dsBkAny = () => hybridOn() && Object.keys(window.DS_BOOKABLE).length > 0;
const dsBkKind = (k) => hybridOn() && Object.values(window.DS_BOOKABLE).includes(k);
const dsBookable = (id) => !!(hybridOn() && id && window.DS_BOOKABLE[id]);
function dsFullMode() { window.DS_GUIDE = false; document.documentElement.dataset.mode = 'full'; }   // a bookable item's page / the booking pages show prices + the booking flow
let __bkPromise = null;
function loadBookable() {
  return __bkPromise || (__bkPromise = (async () => {
    try {
      const r = await apiFetch('/api/bookable'); window.DS_BOOKABLE = (r && r.map) || {};
      try { localStorage.setItem('ds_bookable', JSON.stringify(window.DS_BOOKABLE)); } catch {}
    } catch (e) { /* keep the cached list */ }
    document.documentElement.toggleAttribute('data-bk-any', dsBkAny());
  })());
}
document.documentElement.toggleAttribute('data-bk-any', dsBkAny());
window.DS_GUIDE = guideOn();
document.documentElement.dataset.mode = window.DS_GUIDE ? 'guide' : 'full';
let SHOW_HOTELS = hotelsOn();
let SHOW_EXCURSIONS = secFlag('excursions', window.DS_CONFIG.SHOW_EXCURSIONS);
let SHOW_TRANSFERS = (!guideOn() || dsBkKind('transfer')) && secFlag('transfers', window.DS_CONFIG.SHOW_TRANSFERS);   // transfers are a pure booking service: never in guide mode
let SHOW_RESTAURANTS = secFlag('restaurants', window.DS_CONFIG.SHOW_RESTAURANTS);
let SHOW_PACKAGES = secFlag('packages', window.DS_CONFIG.SHOW_PACKAGES !== false);   // packages are excursions with a packageType (see packagesUi)
let SHOW_NIGHTLIFE = secFlag('nightlife', window.DS_CONFIG.SHOW_NIGHTLIFE !== false);
let SHOW_PHOTOGRAPHERS = secFlag('photographers', window.DS_CONFIG.SHOW_PHOTOGRAPHERS !== false);
// First paint: hide every link / tab / tile of a switched-off section with plain CSS, so nothing flashes before the scripts and settings load.
function dsOffCss() {
  const off = { excursions: !SHOW_EXCURSIONS, transfers: !SHOW_TRANSFERS, packages: !SHOW_PACKAGES, nightlife: !SHOW_NIGHTLIFE, photographers: !SHOW_PHOTOGRAPHERS, restaurants: !SHOW_RESTAURANTS };
  const r = [];
  for (const [k, o] of Object.entries(off)) if (o) r.push(`[onclick*="nav.go('${k}')"]:not([data-slot-home]),[data-page="${k}"]:not([data-slot-home]),a[href="/${k}/"]:not([data-slot-home]){display:none!important}`);
  if (off.excursions) r.push('#searchTabExcursions,#excursionSearchForm{display:none!important}');
  if (off.transfers) r.push('#searchTabTransfers,#transferSearchForm{display:none!important}');
  if (off.excursions && off.transfers) r.push('#searchCard{display:none!important}');
  let el = document.getElementById('dsOffCss'); if (!el) { el = document.createElement('style'); el.id = 'dsOffCss'; document.head.appendChild(el); }
  el.textContent = r.join('\n');
}
dsOffCss();
let SHOW_DESTINATIONS = secFlag('destinations', window.DS_CONFIG.SHOW_DESTINATIONS);
let SHOW_JOURNAL = secFlag('journal', window.DS_CONFIG.SHOW_JOURNAL !== false);

// ==================== MULTI-PAGE ROUTING ====================
// Every screen is a real HTML file with its own URL (see tools/build.mjs):
//   /excursions/            list page          (static HTML)
//   /excursions/view/?id=x  detail page        (shell + catalog lookup)
// Navigating = a normal page load / link click. No pushState, no 404 trick.

const BASE_PATH = '';

const ROUTES = {
  home: '/',
  excursions: '/excursions/',
  packages: '/packages/',
  transfers: '/transfers/',
  restaurants: '/restaurants/',
  nightlife: '/nightlife/',
  photographers: '/photographers/',
  hotels: '/hotels/',
  bookings: '/bookings/',
  reviews: '/reviews/',
  profile: '/profile/',
  settings: '/settings/',
  notifications: '/notifications/',
  favorites: '/favorites/',
  about: '/about/',
  journal: '/journal/',
  contact: '/contact/',
  cancellationPolicy: '/cancellation-policy/',
  refundPolicy: '/refund-policy/',
  terms: '/terms/',
  privacy: '/privacy/',
  partner: '/partner/',
  affiliate: '/affiliate/',
  exchange: '/exchange/'
};

const PAGE_TITLES = {
  home: 'Discover Sharm — Luxury Travel',
  excursions: 'Excursions in Sharm El-Sheikh — Discover Sharm',
  packages: 'Travel Packages — Discover Sharm',
  transfers: 'Transfers — Discover Sharm',
  restaurants: 'Restaurants — Discover Sharm',
  nightlife: 'Nightlife & Discos — Discover Sharm',
  photographers: 'Photographers — Discover Sharm',
  hotels: 'Hotels — Discover Sharm',
  bookings: 'My Bookings — Discover Sharm',
  reviews: 'Guest Reviews — Discover Sharm',
  profile: 'My Profile — Discover Sharm',
  settings: 'Settings — Discover Sharm',
  notifications: 'Notifications — Discover Sharm',
  favorites: 'Favorites — Discover Sharm',
  about: 'About Us — Discover Sharm',
  journal: 'Travel Journal — Discover Sharm',
  contact: 'Contact Us — Discover Sharm',
  cancellationPolicy: 'Cancellation Policy — Discover Sharm',
  refundPolicy: 'Refund Policy — Discover Sharm',
  terms: 'Terms of Service — Discover Sharm',
  privacy: 'Privacy Policy — Discover Sharm',
  partner: 'Become a Partner — Discover Sharm',
  affiliate: 'Affiliate Programme — Discover Sharm',
  exchange: 'Currency Exchange — Discover Sharm'
};

// Detail ("single item") pages. `open` renders the item into #mainApp;
// `list` is the page to fall back to when the id is missing or unknown.
const DETAIL_ROUTES = {
  excursions:   { path: '/excursions/view/',   list: 'excursions',  open: (id, o) => __renderers.showExcursionPage(id, o),   enabled: () => SHOW_EXCURSIONS },
  restaurants:  { path: '/restaurants/view/',  list: 'restaurants', open: (id, o) => __renderers.showRestaurantPage(id, o),   enabled: () => SHOW_RESTAURANTS },
  transfers:    { path: '/transfers/view/',    list: 'transfers',   open: (id, o) => __renderers.showTransferPage(id, o),     enabled: () => SHOW_TRANSFERS },
  destinations: { path: '/destinations/view/', list: 'home',        open: (id, o) => __renderers.showDestinationPage(id, o), enabled: () => SHOW_DESTINATIONS },
  articles:     { path: '/journal/view/',      list: 'journal',     open: (id, o) => __renderers.showArticlePage(id, o) },
  nightlife:    { path: '/nightlife/view/',    list: 'nightlife',    open: (id, o) => __renderers.showNightlifePage(id, o),    enabled: () => SHOW_NIGHTLIFE },
  photographers: { path: '/photographers/view/', list: 'photographers', open: (id, o) => __renderers.showPhotographerPage(id, o), enabled: () => SHOW_PHOTOGRAPHERS },
  hotels:       { path: '/hotels/view/',       list: 'hotels',      open: (id, o) => __renderers.showHotelPage(id, o),        enabled: () => SHOW_HOTELS }
};

// The original render functions (router.js swaps the public names for
// navigating wrappers; the detail shell calls these directly).
const __renderers = {};

function pathForPage(page) { return BASE_PATH + (ROUTES[page] || '/'); }
function pathForDetail(section, id) {
  const def = DETAIL_ROUTES[section];
  return `${BASE_PATH}${def ? def.path : '/'}?id=${encodeURIComponent(id)}`;
}

// Detail screens only need their tab title set now (the URL is already right).
function routeToDetail(section, id, title) {
  document.title = title ? `${title} — Discover Sharm` : PAGE_TITLES.home;
}

let __catalogLoadPromise = null;
function ensureCatalogLoaded() { return __catalogLoadPromise || Promise.resolve(); }

// Renders the item named by ?id= on a /<section>/view/ page.
async function openDetailFromRoute(section, id) {
  const def = DETAIL_ROUTES[section];
  const leave = () => location.replace(def ? pathForPage(def.list) : '/');
  if (window.DS_GUIDE) { await loadBookable(); SHOW_TRANSFERS = (!guideOn() || dsBkKind('transfer')) && secFlag('transfers', window.DS_CONFIG.SHOW_TRANSFERS); }
  if (!def || (def.enabled && !def.enabled()) || !id) return leave();
  try {
    await ensureCatalogLoaded();
    if (window.DS_GUIDE && dsBookable(id)) dsFullMode();   // this owner has the booking system: show price + booking on his page
    def.open(id, { render: true });
    document.getElementById('detailSkeleton')?.remove();   // the real page is in: drop the placeholder
    if (!document.querySelector('#mainApp .page.active')) setTimeout(leave, 1200); // unknown id: toast, then back to the list
  } catch (e) {
    console.error('openDetailFromRoute failed:', e);
    toast(t('errCouldNotLoadPage'), 'error');
    setTimeout(leave, 1200);
  }
}

// Toggles the transparent-over-hero -> solid "scrolled" state for both the
// mobile floating pill (.sticky-home-header) and the desktop bar
// (#desktopNav). This used to be dead code — the CSS for both states
// existed, but nothing ever called it, so neither header ever appeared.
function updateStickyHeaderState() {
  const homePage = document.getElementById('homePage');
  const isHome = !!(homePage && homePage.classList.contains('active'));
  const scrolled = !isHome || window.scrollY > 40;
  const stickyMobile = document.getElementById('stickyHomeHeader');
  const navDesktop = document.getElementById('desktopNav');
  if (stickyMobile) stickyMobile.classList.toggle('visible', isHome && scrolled);
  if (navDesktop) navDesktop.classList.toggle('scrolled', scrolled);
}
window.addEventListener('scroll', updateStickyHeaderState, { passive: true });

let __entered = false;
// pages that only make sense with an account: a guest is asked to log in / sign up first (everything else is open to browse, like Booking.com)
const ACCOUNT_PAGES = ['bookings', 'profile', 'notifications', 'favorites'];
const BOOKING_PAGES = ['bookings', 'notifications', 'checkout', 'affiliate', 'cancellationPolicy'];   // do not exist in guide mode
function enterApp() {
  if (!window.__authKeepOpen) { document.getElementById('authPage')?.classList.add('hidden'); document.body.style.overflow = ''; }   // (a link from an e-mail keeps its own screen open until "Continue")
  document.documentElement.removeAttribute('data-gate');
  document.getElementById('mainApp')?.classList.remove('hidden');
  if (__entered) {   // signed in from the overlay: don't boot twice — load the account data, unlock the reviews page, then carry on with what the visitor was doing
    if (auth.isLoggedIn()) {
      updateDrawerUser((currentUser && (currentUser.displayName || currentUser.email)) || '', (currentUser && currentUser.email) || '', currentUser && currentUser.photoURL);
      favorites.load();
      bookings.load(); notifications.load(); loadUserProfile();
    }
    updateStickyHeaderState(); if (typeof reviewsPg !== 'undefined') reviewsPg.rerender();
    auth.runPending();
    return;
  }
  __entered = true;

  __catalogLoadPromise = loadCatalogFromWorker();
  ui.setDefaultDates();

  if (currentUser) {
    updateDrawerUser(currentUser.displayName || currentUser.email, currentUser.email, currentUser.photoURL);
  } else {
    updateDrawerUser(t('guest'), '', localStorage.getItem('ds_avatar'));
  }

  if (auth.isLoggedIn()) favorites.load();
  if (auth.isLoggedIn()) {
    bookings.load();
    notifications.load();
    loadUserProfile();
  } else {
    bookings.render();
    notifications.render();
  }

  // Each HTML file knows which screen it is (<body data-route / data-detail>).
  const route = document.body.dataset.route || 'home';
  if (window.DS_GUIDE && BOOKING_PAGES.includes(route)) {
    if (dsBkAny()) dsFullMode();
    else { loadBookable().then(() => { if (dsBkAny()) location.reload(); else location.replace(pathForPage('home')); }); return; }
  }   // (checkout / bookings exist only while some owner has booking)   // guide-only mode: no bookings / notifications pages
  if (route === 'hotels' && !SHOW_HOTELS && !document.body.dataset.detail) { location.replace(pathForPage('home')); return; }   // hotels switched off: no dead page
  const detail = document.body.dataset.detail;
  if (!detail && ACCOUNT_PAGES.includes(route) && !auth.isLoggedIn()) {   // e.g. /bookings/ opened by a guest
    auth._onClose = () => location.replace(pathForPage('home'));
    auth.require(() => nav.activate(route, { initial: true }), t('authNeedLoginAccount', 'Log in or create an account to continue'));
    updateStickyHeaderState(); return;
  }
  if (detail) {
    openDetailFromRoute(detail, new URLSearchParams(location.search).get('id'));
  } else {
    nav.activate(route, { initial: true });
  }
  updateStickyHeaderState();
}

const nav = {
  // Programmatic navigation (cards, buttons built in JS). Static menu items are
  // plain <a href> links and never reach this.
  go(page, opts = {}) {
    if (page === 'hotels' && !SHOW_HOTELS) return;
    if (page === 'excursions' && !SHOW_EXCURSIONS) return;
    if (page === 'packages' && !SHOW_PACKAGES) return;
    if (page === 'transfers' && !SHOW_TRANSFERS) return;
    if (page === 'restaurants' && !SHOW_RESTAURANTS) return;
    if (page === 'nightlife' && !SHOW_NIGHTLIFE) return;
    if (page === 'photographers' && !SHOW_PHOTOGRAPHERS) return;
    if (page === 'destinations' && !SHOW_DESTINATIONS) return;
    if (page === 'journal' && !SHOW_JOURNAL) return;
    if (!ROUTES[page]) return;
    if (window.DS_GUIDE && BOOKING_PAGES.includes(page)) return;
    if (ACCOUNT_PAGES.includes(page) && !auth.isLoggedIn()) { auth.require(() => nav.go(page, opts)); return; }

    const here = document.body.dataset.route;
    if (here === page && !document.body.dataset.detail) { this.activate(page, opts); return; }
    if (typeof persistUiState === 'function') persistUiState();
    location.assign(pathForPage(page));
  },

  // Shows the static page of this HTML file and runs its renderers. Also used
  // to return from an in-page overlay (e.g. booking details) to the page itself.
  activate(page, opts = {}) {
    const target = document.getElementById(page + 'Page');
    if (!target) { if (!opts.initial) location.assign(pathForPage(page)); return; }

    document.querySelectorAll('#mainApp .page').forEach(p => { if (p !== target) p.remove(); });
    target.classList.add('active');
    window.scrollTo(0, 0);
    updateStickyHeaderState();
    document.body.classList.toggle('account-section', ['bookings', 'profile', 'settings', 'notifications'].includes(page));
    document.title = PAGE_TITLES[page] || PAGE_TITLES.home;

    document.querySelectorAll('[data-page]').forEach(el => {
      el.classList.toggle('active', el.dataset.page === page);
    });

    if (page === 'hotels' && SHOW_HOTELS) hotels.render();
    if (page === 'journal') renderJournalPage();
    if (page === 'partner') renderPartnerDocSlots();
    if (page === 'affiliate') renderAffiliatePage();
    if (page === 'exchange') renderExchangePage();
    if (page === 'excursions' && SHOW_EXCURSIONS) excursionsUi.render();
    if (page === 'packages' && SHOW_PACKAGES) packagesUi.render();
    if (page === 'transfers' && SHOW_TRANSFERS) transfersUi.render();
    if (page === 'restaurants' && SHOW_RESTAURANTS) restaurantsUi.renderFull();
    if (page === 'nightlife' && SHOW_NIGHTLIFE && window.nightlifeUi) nightlifeUi.render();
    if (page === 'photographers' && SHOW_PHOTOGRAPHERS && window.photographersUi) photographersUi.render();
    if (page === 'bookings') bookings.render();
    if (page === 'reviews') reviewsPg.init();
    if (page === 'notifications') notifications.render();
    if (page === 'profile') updateProfileStats();

    applyDesktopLayout();
  },

  // Back = the browser's own history when we came from this site, else home.
  goBack() {
    let internal = false;
    try { internal = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch {}
    if (internal && history.length > 1) history.back(); else location.assign(pathForPage('home'));
  },

  // The log-in / sign-up screen as an overlay on top of the page the visitor is on (the site itself stays open for guests).
  showAuth(mode = 'login', opts = {}) {
    try { sidebar.close(); } catch {}
    document.getElementById('authPage').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    switchAuthMode(mode);
    let r = document.getElementById('authReason');
    if (!r) { r = document.createElement('p'); r.id = 'authReason'; r.className = 'auth-reason'; document.getElementById('authHead').after(r); }
    r.textContent = opts.reason || ''; r.hidden = !opts.reason;
    initGoogleSignInButton();
  }
};

// Side menu, "Reveal" style: the menu sits on a flat background and opening it shrinks the whole page (#revealCard) into a rounded card at the side.
// All the motion is CSS. This only (1) freezes the page as a viewport-sized layer, keeping the scroll position, then (2) toggles html.drawer-open.
const sidebar = {
  _t: 0, _y: 0, _href: '',
  _drawer() { return document.getElementById('sideDrawer'); },
  isOpen() { const d = this._drawer(); return !!(d && d.classList.contains('open')); },
  open() {
    const d = this._drawer(); if (!d || this.isOpen()) return;
    const root = document.documentElement;
    clearTimeout(this._t);
    this._y = window.pageYOffset || 0; this._href = location.href;
    root.style.setProperty('--reveal-scroll', this._y + 'px');
    root.classList.add('drawer-lock');
    root.classList.add('drawer-anim');
    d.classList.add('open'); d.removeAttribute('aria-hidden');
    document.getElementById('sideDrawerOverlay').classList.add('open');
    // two frames: the browser must paint the frozen, un-shrunk page first so there is something to animate from
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('drawer-open')));
    document.addEventListener('keydown', this._esc);
  },
  close() {
    const d = this._drawer(); if (!d) return;
    const root = document.documentElement;
    if (!root.classList.contains('drawer-lock')) return;
    d.classList.remove('open'); d.setAttribute('aria-hidden', 'true');
    document.getElementById('sideDrawerOverlay').classList.remove('open');
    root.classList.remove('drawer-open');
    document.removeEventListener('keydown', this._esc);
    clearTimeout(this._t);
    // once the card is back to full size, unfreeze the page and put the scroll position back (unless the visitor navigated meanwhile)
    this._t = setTimeout(() => {
      root.classList.remove('drawer-anim', 'drawer-lock');
      root.style.removeProperty('--reveal-scroll');
      if (location.href === this._href) window.scrollTo(0, this._y);
    }, 580);
  },
  _esc(e) { if (e.key === 'Escape') sidebar.close(); }
};

// ==================== USER PROFILE ====================
async function loadUserProfile() {
  if (!authToken || !currentUser) return;
  try {
    const data = await apiFetch('/api/profile', {}, true);
    if (data.profile) {
      if (currentUser) {
        currentUser = { ...currentUser, ...data.profile, uid: currentUser.uid };
      } else {
        currentUser = { ...data.profile, uid: data.profile.uid };
      }
      state.userTier = data.profile.loyaltyTier || 0;
      state.userStats = data.profile.stats || { completedBookings: 0, totalSpent: 0 };
      localStorage.setItem('ds_current_user', JSON.stringify(currentUser));
      updateDrawerUser(currentUser.displayName || currentUser.email, currentUser.email, currentUser.photoURL);
    }
  } catch (e) {
    console.warn(t('errFailedLoadProfile'), e);
    if (currentUser) {
      updateDrawerUser(currentUser.displayName || currentUser.email, currentUser.email, currentUser.photoURL);
    }
  }
}

function updateProfileStats() {
  const sb = document.getElementById('statBookings');
  if (sb) sb.textContent = state.userStats.completedBookings || state.bookings.length;
  const sf = document.getElementById('statFavorites');
  if (sf) sf.textContent = state.favorites.length;
  const sr = document.getElementById('statReviews');
  if (sr) {
    sr.textContent = state.bookings.filter(b => b.reviewed).length;
    if (window.DS_GUIDE && auth.isLoggedIn()) apiFetch('/api/user/guide-review-count', {}, true).then(d => { if (d && typeof d.count === 'number') sr.textContent = d.count; }).catch(() => {});   // guide mode: reviews written without a booking
  }

  const level = (currentUser && currentUser.geniusLevel) || 0;
  const badge = document.getElementById('profileTierBadge');
  if (badge) {
    if (level > 0) {
      const badges = {1:'🥉', 2:'🥈', 3:'🥇'};
      badge.classList.remove('hidden');
      const textEl = document.getElementById('profileTierText');
      if (textEl) textEl.textContent = `Sharmawy Level ${level}`;
    } else {
      badge.classList.add('hidden');
    }
  }

  const benefitsCard = document.getElementById('sharmawyBenefitsCard');
  if (benefitsCard) {
    if (level > 0) {
      benefitsCard.classList.remove('hidden');
      benefitsCard.innerHTML = getSharmawyBenefitsHtml(level);
    } else {
      benefitsCard.classList.add('hidden');
    }
  }
}

function getSharmawyBenefitsHtml(level) {
  const benefits = {
    1: ['10% discount on selected excursions', 'Free late check-out (subject to availability)'],
    2: [t('perkDiscount15'), t('perkFreeUpgrade')],
    3: [t('perkDiscount20'), t('perkFreeUpgradeShort'), t('perkPrioritySupport'), t('perkWelcomeDrink')]
  };
  const list = benefits[level] || [];
  return `
    <div class="flex items-center gap-2 mb-3">
      <i class="fa-solid fa-crown text-gold-400"></i>
      <span class="font-bold text-sm">Sharmawy Level ${level} Benefits</span>
    </div>
    <ul class="space-y-2 text-xs" style="color:var(--text-secondary)">
      ${list.map(item => `<li><i class="fa-solid fa-check text-green-500"></i> ${item}</li>`).join('')}
    </ul>
  `;
}

// ==================== GUESTS MODAL ====================
// Child age tiers shown in the picker. Kept in sync with a room's own
// childPricingTiers when one is open (showHotelPage sets state.currentRoom),
// otherwise falls back to this generic 0-17 range for the search-page picker
// where no specific room/price is known yet.
const DEFAULT_CHILD_AGE_MAX = 11; // matches the site's existing "Children = age 2-12" convention (Infants under 2 are a separate free counter)

function renderChildAgeInputs() {
  const containers = ['childAgesList', 'searchChildAgesList'].map(id => document.getElementById(id)).filter(Boolean);
  if (!containers.length) return;
  const count = state.guests.children;
  const ages = state.guests.childAges || (state.guests.childAges = []);
  // keep the ages array the same length as the children count: preserve
  // ages already chosen, add empty slots for new children, drop extras
  // when the count goes down.
  while (ages.length < count) ages.push(null);
  while (ages.length > count) ages.pop();

  const html = count === 0 ? '' : ages.map((age, i) => `
    <div class="flex items-center justify-between" style="padding-inline-start:8px;">
      <label for="childAge_${i}" class="text-xs" style="color:var(--text-secondary)" data-i18n="childAgeLabel">Child ${i + 1} age</label>
      <select data-sheet="" id="childAge_${i}" class="field-box px-3 py-2 text-sm" style="min-width:110px" onchange="setChildAge(${i}, this.value)">
        <option value="" ${age === null ? 'selected' : ''}>${t('selectAge')}</option>
        ${Array.from({ length: DEFAULT_CHILD_AGE_MAX + 1 }, (_, y) => `<option value="${y}" ${age === y ? 'selected' : ''}>${y}</option>`).join('')}
      </select>
    </div>
  `).join('');
  containers.forEach(c => c.innerHTML = html);
}
function setChildAge(index, value) {
  state.guests.childAges[index] = value === '' ? null : parseInt(value, 10);
  search.updateGuestDisplay();
}
// True once every child in the party has an age selected — callers block
// proceeding (Apply / next booking step) until this passes, since pricing
// can't be computed for a child with no age.
function allChildAgesSelected() {
  return (state.guests.childAges || []).length === state.guests.children
    && (state.guests.childAges || []).every(a => a !== null && a !== undefined && !isNaN(a));
}
function openGuestsModal() {
  document.getElementById('guestsModal').classList.remove('hidden');
  document.getElementById('adultsCount').textContent = state.guests.adults;
  document.getElementById('childrenCount').textContent = state.guests.children;
  document.getElementById('infantsCount').textContent = state.guests.infants;
  document.getElementById('roomsCount').textContent = state.guests.rooms;
  renderChildAgeInputs();
}
function closeGuestsModal() { document.getElementById('guestsModal').classList.add('hidden'); }
function adjustGuestCount(type, delta) {
  const limits = { adults: { min: 1, max: 10 }, children: { min: 0, max: 6 }, infants: { min: 0, max: 4 }, rooms: { min: 1, max: 5 } };
  const newValue = state.guests[type] + delta;
  if (type === 'rooms' && delta < 0) {
    const maxOcc = (state.currentRoom && state.currentRoom.guests) || 2;
    const required = Math.ceil((state.guests.adults + state.guests.children) / maxOcc);
    if (newValue < required) { toast(t('errReduceGuestsFirst'), 'error'); return; }
  }
  if (newValue >= limits[type].min && newValue <= limits[type].max) state.guests[type] = newValue;
  if (type === 'adults' || type === 'children') {
    const maxOcc = (state.currentRoom && state.currentRoom.guests) || 2;
    const required = Math.ceil((state.guests.adults + state.guests.children) / maxOcc);
    if (required > state.guests.rooms && required <= limits.rooms.max) {
      state.guests.rooms = required;
      toast(t('roomCountIncreasedMsg'), 'info');
    }
  }
  document.getElementById('adultsCount').textContent = state.guests.adults;
  document.getElementById('childrenCount').textContent = state.guests.children;
  document.getElementById('infantsCount').textContent = state.guests.infants;
  document.getElementById('roomsCount').textContent = state.guests.rooms;
  if (type === 'children') renderChildAgeInputs();
  search.updateGuestDisplay();
}
function applyGuests() {
  if (!allChildAgesSelected()) { toast(t('errSelectChildAges'), 'error'); return; }
  closeGuestsModal();
  search.updateGuestDisplay();
  bkRefresh();
  toast(t('guestsUpdatedMsg'), 'info');
}

// ==================== DATEPICKER (موحد) ====================
function setDateFieldValue(fieldId, iso) {
  const field = document.getElementById(fieldId);
  if (!field) return;
  field.dataset.value = iso;
  const valueEl = field.querySelector('.date-field-value');
  if (valueEl) valueEl.textContent = utils.formatDate(iso);
}
function onDateFieldChange(fieldId, iso) {
  if (fieldId === 'checkinDate') {
    const co = document.getElementById('checkoutDate');
    if (co && (!co.dataset.value || co.dataset.value <= iso)) setDateFieldValue('checkoutDate', utils.addDays(iso, 1));
  }
  if (fieldId === 'bkCheckin') {
    state.bookingDraft.checkin = iso;
    const coField = document.getElementById('bkCheckout');
    if (coField && (!coField.dataset.value || coField.dataset.value <= iso)) { const newCo = utils.addDays(iso, 1); setDateFieldValue('bkCheckout', newCo); state.bookingDraft.checkout = newCo; }
  }
  if (fieldId === 'bkCheckout') state.bookingDraft.checkout = iso;
  if (fieldId === 'ekDate') state.bookingDraft.date = iso;
  if (fieldId === 'tkDate') state.bookingDraft.date = iso;
  if (/^(bkCheckin|bkCheckout|ekDate|tkDate)$/.test(fieldId)) bkRefresh();   // summary + totals follow the new date
}

// A field id belongs to a check-in/check-out pair here means: tapping
// EITHER one opens a single connected calendar that stays open across both
// picks, highlights the whole range, and shows a live night count —
// instead of the old flow of two separate single-date pickers that closed
// after every tap.
const DATE_PAIRS = {
  searchCheckIn: { checkin: 'searchCheckIn', checkout: 'searchCheckOut' },
  searchCheckOut: { checkin: 'searchCheckIn', checkout: 'searchCheckOut' },
  bkCheckin: { checkin: 'bkCheckin', checkout: 'bkCheckout' },
  bkCheckout: { checkin: 'bkCheckin', checkout: 'bkCheckout' },
};

const datepicker = {
  target: null,
  viewDate: new Date(),
  minIso: null,
  unavailable: [],
  pair: null,        // {checkin, checkout} field ids, or null for a single-date field
  stage: null,        // 'checkin' | 'checkout' — which end of the range we're picking
  rangeStart: null,
  rangeEnd: null,

  fieldValue(fieldId) {
    if (fieldId === 'searchCheckIn' || fieldId === 'excursionDate') return search.selectedCheckIn;
    if (fieldId === 'searchCheckOut') return search.selectedCheckOut;
    const field = document.getElementById(fieldId);
    return field ? field.dataset.value : '';
  },

  open(fieldId, opts = {}) {
    this.target = fieldId;
    this.minIso = utils.addDays(utils.todayIso(), 1);
    this.unavailable = opts.unavailableIso || [];
    this.pair = DATE_PAIRS[fieldId] || null;

    if (this.pair) {
      this.rangeStart = this.fieldValue(this.pair.checkin) || null;
      this.rangeEnd = this.fieldValue(this.pair.checkout) || null;
      // Tapping the check-out field directly still means "I want to change
      // the check-out date", not restart the whole range.
      this.stage = (fieldId === this.pair.checkout && this.rangeStart) ? 'checkout' : 'checkin';
    } else {
      this.rangeStart = this.fieldValue(fieldId) || null;
      this.rangeEnd = null;
      this.stage = 'checkin';
    }

    const anchor = this.stage === 'checkout' && this.rangeStart ? this.rangeStart : (this.rangeStart || this.minIso);
    this.viewDate = new Date(anchor + 'T00:00:00');
    this.render();
    document.getElementById('datepickerModal').classList.remove('hidden');
  },
  close() { document.getElementById('datepickerModal').classList.add('hidden'); },
  changeMonth(delta) { this.viewDate.setMonth(this.viewDate.getMonth() + delta); this.render(); },

  // Quick presets for the check-in/check-out flow — only shown before a
  // check-in date is picked. Each jumps straight to a finished range.
  applyPreset(nights) {
    const start = this.minIso;
    const end = utils.addDays(start, nights);
    this.commitRange(start, end);
  },

  render() {
    const lang = I18N.get();
    const monthNamesEn = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const monthNamesAr = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
    const weekdaysEn = ['Su','Mo','Tu','We','Th','Fr','Sa'];
    const weekdaysAr = ['ح','ن','ث','ر','خ','ج','س'];
    const y = this.viewDate.getFullYear(), m = this.viewDate.getMonth();
    document.getElementById('dpMonthLabel').textContent = (lang === 'ar' ? monthNamesAr[m] : monthNamesEn[m]) + ' ' + y;
    document.getElementById('dpWeekdays').innerHTML = (lang === 'ar' ? weekdaysAr : weekdaysEn).map(w => `<span class="text-[10px] font-semibold" style="color:var(--text-secondary)">${w}</span>`).join('');

    // Status line: tells the user which end of the range they're picking,
    // and shows the night count live once both ends are set.
    const statusEl = document.getElementById('dpStatus');
    if (statusEl) {
      if (!this.pair) {
        statusEl.textContent = '';
      } else if (this.rangeStart && this.rangeEnd) {
        const nights = Math.round((new Date(this.rangeEnd) - new Date(this.rangeStart)) / 86400000);
        statusEl.textContent = (lang === 'ar' ? `${nights} ليلة — ` : `${nights} night${nights !== 1 ? 's' : ''} — `) +
          utils.formatDate(this.rangeStart) + ' → ' + utils.formatDate(this.rangeEnd);
      } else if (this.stage === 'checkout') {
        statusEl.textContent = t('selectCheckoutDate');
      } else {
        statusEl.textContent = t('selectCheckinDate');
      }
    }
    const presetsEl = document.getElementById('dpPresets');
    if (presetsEl) presetsEl.style.display = (this.pair && this.stage === 'checkin' && !this.rangeEnd) ? 'flex' : 'none';

    const first = new Date(y, m, 1);
    const startDay = first.getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const today = new Date(); today.setHours(0,0,0,0);
    const effectiveMin = (this.stage === 'checkout' && this.rangeStart) ? utils.addDays(this.rangeStart, 1) : this.minIso;

    let html = '';
    for (let i = 0; i < startDay; i++) html += '<div></div>';
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dateObj = new Date(y, m, d);
      const isBeforeMin = iso < effectiveMin;
      const isToday = dateObj.getTime() === today.getTime();
      const isUnavailable = this.unavailable.includes(iso);
      const isDisabled = isBeforeMin || isUnavailable || isToday;

      let cls = 'dp-day';
      if (this.pair) {
        const isStart = iso === this.rangeStart;
        const isEnd = iso === this.rangeEnd;
        const inRange = this.rangeStart && this.rangeEnd && iso > this.rangeStart && iso < this.rangeEnd;
        if (isStart || isEnd) cls += ' dp-day-endpoint';
        else if (inRange) cls += ' dp-day-inrange';
      } else if (iso === this.rangeStart) {
        cls += ' dp-day-endpoint';
      }
      if (isDisabled) cls += ' dp-day-disabled';

      html += `<button type="button" ${isDisabled ? 'disabled' : ''} onclick="datepicker.select('${iso}')" class="${cls}">${d}</button>`;
    }
    document.getElementById('dpGrid').innerHTML = html;
  },

  commitRange(startIso, endIso) {
    this.rangeStart = startIso; this.rangeEnd = endIso;
    if (this.pair.checkin === 'searchCheckIn') {
      search.selectedCheckIn = startIso; search.selectedCheckOut = endIso;
      search.updateDateDisplays();
    } else {
      setDateFieldValue(this.pair.checkin, startIso);
      setDateFieldValue(this.pair.checkout, endIso);
      state.bookingDraft.checkin = startIso;
      state.bookingDraft.checkout = endIso;
      bkRefresh();
    }
    this.render();
    setTimeout(() => this.close(), 350); // brief pause so the user sees the confirmed range/night count before it closes
  },

  select(iso) {
    if (this.target === 'excursionDate') {
      search.selectedCheckIn = iso;
      search.selectedCheckOut = null;
      search.updateDateDisplays();
      this.rangeStart = iso;
      this.render();                   // show the orange highlight before closing
      setTimeout(() => this.close(), 300);
      return;
    }
    if (!this.pair) {
      // Any other single-date field (excursion/transfer booking dates —
      // ekDate, tkDate). Same as above: highlight first, then close, so
      // the picked date visibly turns orange like check-in/check-out do.
      setDateFieldValue(this.target, iso);
      if (typeof onDateFieldChange === 'function') onDateFieldChange(this.target, iso);
      this.rangeStart = iso;
      this.render();
      setTimeout(() => this.close(), 300);
      return;
    }

    // Range flow: first tap sets check-in and switches straight to picking
    // check-out in the same open modal; second tap commits the range.
    if (this.stage === 'checkin' || !this.rangeStart) {
      this.rangeStart = iso;
      this.rangeEnd = null;
      this.stage = 'checkout';
      this.render();
      return;
    }
    // Tapping a date before (or equal to) the check-in again just restarts.
    if (iso <= this.rangeStart) {
      this.rangeStart = iso;
      this.rangeEnd = null;
      this.render();
      return;
    }
    this.commitRange(this.rangeStart, iso);
  }
};

// ==================== SEARCH ====================
const search = {
  activeTab: 'hotels',
  selectedCheckIn: null,
  selectedCheckOut: null,
  selectedCategory: 'all',

  // Tabs follow the enabled sections: hotels / excursions / transfers.
  _tabs() {
    return {
      hotels:     { btn: 'searchTabHotels',     form: 'hotelSearchForm',     on: SHOW_HOTELS },
      excursions: { btn: 'searchTabExcursions', form: 'excursionSearchForm', on: SHOW_EXCURSIONS },
      transfers:  { btn: 'searchTabTransfers',  form: 'transferSearchForm',  on: SHOW_TRANSFERS },
    };
  },
  switchTab(tab) {
    const card = document.getElementById('searchCard');
    if (!card) return;                                   // only the home page has the card
    const defs = this._tabs();
    const enabled = Object.keys(defs).filter(k => defs[k].on);
    if (!enabled.length) { card.style.display = 'none'; return; }
    card.style.display = '';
    if (!enabled.includes(tab)) tab = enabled[0];
    const changed = this.activeTab !== tab;
    this.activeTab = tab;

    const tabsContainer = document.getElementById('searchTabsContainer');
    if (tabsContainer) tabsContainer.style.display = enabled.length > 1 ? 'flex' : 'none';
    for (const [k, d] of Object.entries(defs)) {
      const btn = document.getElementById(d.btn), form = document.getElementById(d.form);
      if (btn) { btn.style.display = d.on ? '' : 'none'; btn.classList.toggle('active', k === tab); btn.setAttribute('aria-selected', k === tab ? 'true' : 'false'); }
      if (form) form.style.display = (d.on && k === tab) ? 'block' : 'none';
    }
    this.closeCategoryDropdown();
    this.refreshLabels();
    if (changed || !heroBgInterval) startHeroBackgroundRotation(tab === 'transfers' ? 'excursions' : tab);   // the hero headline stays translated; only the photos follow the tab
  },
  // Re-paint every dynamic label (called after language / data changes).
  refreshLabels() {
    this.updateDateDisplays();
    this.updateGuestDisplay();
    this.setCategory(this.selectedCategory || 'all');
  },

  openGuestDropdown() {
    const dropdown = document.getElementById('searchGuestDropdown');
    if (!dropdown) return;
    dropdown.style.display = 'flex';
  },
  closeGuestDropdown() {
    const dropdown = document.getElementById('searchGuestDropdown');
    if (dropdown) dropdown.style.display = 'none';
    if (!allChildAgesSelected()) { toast(t('errSelectChildAges'), 'error'); return; }
    this.updateGuestDisplay();
  },
  openCategoryDropdown() {
    const dropdown = document.getElementById('searchCategoryDropdown');
    if (!dropdown) return;
    if (dropdown.parentNode !== document.body) document.body.appendChild(dropdown);   // a popup must escape the hero's stacking context
    dropdown.style.display = 'flex'; document.body.classList.add('ds-sheet-open');
    dropdown.querySelector('.ds-category-btn.active')?.focus({ preventScroll: true });
  },
  closeCategoryDropdown() {
    const dropdown = document.getElementById('searchCategoryDropdown');
    if (dropdown) dropdown.style.display = 'none';
    document.body.classList.remove('ds-sheet-open');
  },
  setCategory(category) {
    this.selectedCategory = category;
    const displayEl = document.getElementById('excursionCategoryDisplay');
    if (displayEl) {
      const labels = {
        'all': t('allCategories'),
        'Diving': t('divingSnorkeling'),
        'Desert Safari': t('desertSafari'),
        'City Tour': t('cityTour')
      };
      displayEl.textContent = labels[category] || category;
    }
    document.querySelectorAll('.ds-category-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.category === category);
    });
  },
  updateDateDisplays() {
    const toDate = (d) => {
      if (!d) return null;
      if (d instanceof Date) return d;
      if (typeof d === 'string' && d.includes('-')) return new Date(d + 'T00:00:00');
      return new Date(d);
    };
    const ci = toDate(this.selectedCheckIn);
    const co = toDate(this.selectedCheckOut);
    const fmt = (d) => {
      if (!d) return '';
      try { return d.toLocaleDateString(I18N.get() || 'en', { day: 'numeric', month: 'short' }); }
      catch (e) { return `${d.getDate()}/${d.getMonth() + 1}`; }
    };
    const checkinDisplay = document.getElementById('checkinDisplay');
    const checkoutDisplay = document.getElementById('checkoutDisplay');
    const excursionDateDisplay = document.getElementById('excursionDateDisplay');
    if (checkinDisplay) checkinDisplay.textContent = ci ? fmt(ci) : t('selectDatePlaceholder');
    if (checkoutDisplay) checkoutDisplay.textContent = co ? fmt(co) : t('selectDatePlaceholder');
    if (excursionDateDisplay) excursionDateDisplay.textContent = ci ? fmt(ci) : t('selectDatePlaceholder');
    const trd = document.getElementById('transferDateDisplay'); if (trd) trd.textContent = ci ? fmt(ci) : t('selectDatePlaceholder');
    this.updatePaxDisplays();
    try { lf.ctxChanged(); } catch (e) {}
  },
  // The stay / trip the person searched for (dates normalised: check-out is always after check-in)
  stay() {
    const ci = this.selectedCheckIn || utils.addDays(utils.todayIso(), 1);
    let co = this.selectedCheckOut; if (!co || co <= ci) co = utils.addDays(ci, 1);
    return { ci, co, nights: Math.max(1, Math.round((new Date(co) - new Date(ci)) / 86400000)) };
  },
  adjustPax(d) {
    const v = (state.tripPax || 2) + d;
    if (v < 1 || v > 15) return;
    state.tripPax = v; this.updatePaxDisplays(); try { lf.ctxChanged(); } catch (e) {}
  },
  updatePaxDisplays() { ['excPaxDisplay', 'trPaxDisplay'].forEach(id => { const e = document.getElementById(id); if (e) e.textContent = state.tripPax || 2; }); },
  adjustGuest(type, delta) {
    const limits = { adults: { min:1, max:10 }, children: { min:0, max:6 }, rooms: { min:1, max:5 } };
    const newVal = (state.guests[type] || 0) + delta;
    if (newVal >= limits[type].min && newVal <= limits[type].max) {
      state.guests[type] = newVal;
    }
    document.getElementById('searchAdultCount').textContent = state.guests.adults;
    document.getElementById('searchChildCount').textContent = state.guests.children;
    document.getElementById('searchRoomCount').textContent = state.guests.rooms;
    if (type === 'children') renderChildAgeInputs();
    this.updateGuestDisplay();
  },
  updateGuestDisplay() {
    const childPart = state.guests.children > 0
      ? `${state.guests.children} ${t('children')} (${(state.guests.childAges || []).map(a => a === null || a === undefined ? '?' : a).join(', ')})`
      : `0 ${t('children')}`;
    const text = `${state.guests.adults} ${t('adults')}, ${childPart}, ${state.guests.rooms} ${t('roomsCountSuffix')}`;
    const el = document.getElementById('guestsDisplay');
    if (el) el.textContent = text;
    try { lf.ctxChanged(); } catch (e) {}
  },
  performSearch() {
    if (this.activeTab === 'hotels') {
      if (!this.selectedCheckIn || !this.selectedCheckOut) {
        toast(t('errSelectDatesFirst'), 'error');
        return;
      }
      nav.go('hotels');
    } else if (this.activeTab === 'transfers') {
      const q = (document.getElementById('homeTransferQuery')?.value || '').trim();
      state.transferSearchQuery = q.toLowerCase();
      nav.go('transfers');
    } else {
      this.applyExcursionSearch();
    }
  },
  applyExcursionSearch() {
    state.currentExcursionFilter = this.selectedCategory;
    nav.go('excursions');
  },
  handle(q) { state.searchQuery = q.toLowerCase(); },
  filterCategory(cat) {
    state.currentFilter = cat;
    if (typeof hotels !== 'undefined') hotels.render();
  },
  filterExcursionCategory(cat) {
    state.currentExcursionFilter = cat;
    if (typeof excursionsUi !== 'undefined') excursionsUi.render();
  },
  init() {
    const tomorrow = new Date();
    tomorrow.setHours(0,0,0,0);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfter = new Date(tomorrow);
    dayAfter.setDate(dayAfter.getDate() + 1);

    this.selectedCheckIn = utils.isoLocal(tomorrow);
    this.selectedCheckOut = utils.isoLocal(dayAfter);
    this.selectedCategory = 'all';
    this.activeTab = this.activeTab && this._tabs()[this.activeTab]?.on ? this.activeTab : (SHOW_HOTELS ? 'hotels' : SHOW_EXCURSIONS ? 'excursions' : 'transfers');
    this.switchTab(this.activeTab);
  }
};

// ==================== HERO BACKGROUND ROTATION (Mobile & Desktop) ====================
const HERO_BACKGROUNDS = {
  hotels: {
    desktop: [
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1920&q=90', // فندق فاخر واسع
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1920&q=90', // مسبح بانورامي
      'https://images.unsplash.com/photo-1548625149-fc4a29cf7092?auto=format&fit=crop&w=1920&q=90', // غرفة فاخرة
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1920&q=90'  // إطلالة بحرية
    ],
    mobile: [
      'https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?auto=format&fit=crop&w=800&q=90', // صورة عمودية 1
      'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=800&q=90', // صورة عمودية 2
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=90', // صورة عمودية 3
      'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=800&q=90'  // صورة عمودية 4
    ]
  },
  excursions: {
    desktop: [
    'https://images.unsplash.com/photo-1682687982049-b3d433368cd1?q=80&w=1171&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
    'https://res.klook.com/image/upload/fl_lossy.progressive,q_65/activities/qfewhof69v7wd1y8gas4.webp',
    'https://res.klook.com/image/upload/fl_lossy.progressive,q_65/activities/bz6bnv9riohbxx9u0rag.webp'
    ],
    mobile: [
    'https://images.unsplash.com/photo-1682687982141-0143020ed57a?q=80&w=1287&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D',
    'https://res.klook.com/image/upload/fl_lossy.progressive,q_65/activities/qfewhof69v7wd1y8gas4.webp',
    'https://res.klook.com/image/upload/fl_lossy.progressive,q_65/activities/bz6bnv9riohbxx9u0rag.webp'
    ]
  }
};

let heroBgIndex = 0;
let heroBgInterval = null;
let heroCurrentTab = SHOW_HOTELS ? 'hotels' : 'excursions';
let heroIsMobile = false;

// كشف إذا كانت الشاشة جوال (أقل من 768px)
function detectMobile() {
  return window.innerWidth < 768;
}

// الحصول على قائمة الخلفيات المناسبة حسب نوع الجهاز والتبويب
function getHeroBackgrounds(tab) {
  const data = HERO_BACKGROUNDS[tab] || HERO_BACKGROUNDS.hotels;
  const isMobile = detectMobile();
  if (isMobile && data.mobile && data.mobile.length > 0) {
    return data.mobile;
  }
  return data.desktop;
}

function startHeroBackgroundRotation(tab) {
  heroCurrentTab = tab;
  heroIsMobile = detectMobile();
  stopHeroBackgroundRotation();
  if (!document.getElementById('heroBgImage')) return;   // only the home page has a hero
  
  const backgrounds = getHeroBackgrounds(tab);
  heroBgIndex = 0;
  setHeroImage(backgrounds[0]);
  heroBgInterval = setInterval(() => {
    heroBgIndex = (heroBgIndex + 1) % backgrounds.length;
    setHeroImage(backgrounds[heroBgIndex]);
  }, 5000);
}

function stopHeroBackgroundRotation() {
  if (heroBgInterval) { clearInterval(heroBgInterval); heroBgInterval = null; }
}

function setHeroImage(src) {
  const bgImg = document.getElementById('heroBgImage');
  if (!bgImg) return;
  bgImg.style.opacity = '0';
  setTimeout(() => {
    bgImg.src = src;
    bgImg.style.opacity = '1';
  }, 500);
}

// إعادة تشغيل التدوير عند تغيير حجم الشاشة (إذا تغير نوع الجهاز)
let resizeTimeout;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimeout);
  resizeTimeout = setTimeout(() => {
    const newIsMobile = detectMobile();
    if (newIsMobile !== heroIsMobile) {
      heroIsMobile = newIsMobile;
      startHeroBackgroundRotation(heroCurrentTab);
    }
  }, 400);
});

// إعادة تشغيل عند تغيير الاتجاه (Portrait/Landscape)
window.addEventListener('orientationchange', () => {
  setTimeout(() => {
    const newIsMobile = detectMobile();
    if (newIsMobile !== heroIsMobile) {
      heroIsMobile = newIsMobile;
      startHeroBackgroundRotation(heroCurrentTab);
    }
  }, 300);
});

// ==================== CURRENCY CHANGE ====================
function changeCurrency(c) {
  if (!currencyAvailable) c = 'EGP';
  state.currency = c;
  localStorage.setItem('ds_display_currency', c);
  applyCurrencyAvailability();
  refreshCatalogUI();
  bookings.render();
  favorites.render();
  toast(t('currencyUpdatedMsg'), 'info');
}

// ==================== ROOM PREVIEW ====================
function showRoomPreview(hotelId, roomIndex) {
  if (!SHOW_HOTELS) return;
  const h = CATALOG.hotels.find(x => x.id === hotelId);
  const r = h?.rooms?.[roomIndex];
  if (!r) return;
  document.getElementById('roomPreviewContent').innerHTML = `
    <div class="relative h-52">
      <img alt="" src="${getImageUrl(r.image)}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'" class="w-full h-full object-cover">
      <button onclick="closeRoomPreview()" class="absolute top-3 right-3 w-9 h-9 bg-white rounded-full flex items-center justify-center shadow-lg text-ink-900"><i class="fa-solid fa-xmark"></i></button>
      <div class="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"></div>
      <p class="absolute bottom-3 right-3 left-3 text-white font-display font-bold text-lg">${r.type}</p>
    </div>
    <div class="p-5" style="background:var(--bg-card)">
      <div class="flex items-center gap-3 text-xs mb-3" style="color:var(--text-secondary)">
        <span><i class="fa-solid fa-user-group text-violet-500"></i> ${r.guests || 2} Guests</span>
        <span><i class="fa-solid fa-ruler-combined text-violet-500"></i> ${r.size || '25m²'}</span>
        <span><i class="fa-solid fa-bed text-violet-500"></i> ${r.beds || '1 Queen Bed'}</span>
      </div>
      <p class="text-sm leading-relaxed mb-4" style="color:var(--text-secondary)">${r.description || ''}</p>
      <button onclick="selectRoomOnDetail('${hotelId}', ${roomIndex}, { closeModal: true })" class="btn-gold w-full py-3 rounded-2xl font-bold text-ink-900">${t('selectThisRoomBtn')}</button>
    </div>`;
  document.getElementById('roomPreviewModal').classList.remove('hidden');
}
function closeRoomPreview() { if (!SHOW_HOTELS) return; document.getElementById('roomPreviewModal').classList.add('hidden'); }

// ==================== UI RENDERERS ====================
// Picks the hotel's cheapest room and prices it for whatever the person
// has actually chosen in the search bar (adults/children ages/rooms, and
// check-in/check-out if both are set) using the same computeRoomPricing()
// the real booking flow uses — instead of always showing the hotel's raw
// base rate no matter what was searched.
function estimatedHotelPricePerNight(h) {
  const cheapestRoom = (h.rooms && h.rooms.length)
    ? h.rooms.reduce((min, r) => (r.price < min.price ? r : min), h.rooms[0])
    : { price: h.price };
  const roomsCount = state.guests.rooms || 1;
  const { nights } = search.stay();
  const pricing = computeRoomPricing(cheapestRoom, state.guests, roomsCount, nights);
  const perNight = Math.round(pricing.roomTotal / (roomsCount * nights));
  return { perNight, total: pricing.roomTotal, nights, isEstimate: false };
}
// true when at least one night of the searched stay is blocked for this hotel
function hotelUnavailable(h) {
  const un = h.unavailableDates; if (!Array.isArray(un) || !un.length) return false;
  const { ci, co } = search.stay();
  for (let d = ci; d < co; d = utils.addDays(d, 1)) if (un.includes(d)) return true;
  return false;
}

const ui = {
  renderHotelCard(h) {
    if (!SHOW_HOTELS) return '';
    const img = getImageUrl(h.image);
    const isFav = state.favorites.includes(h.id);
    const { perNight, isEstimate } = estimatedHotelPricePerNight(h);
    return `
      <div onclick="showHotelPage('${h.id}')" class="hotel-card cursor-pointer">
        <div class="hotel-card-img-wrap">
          ${favBtn(h.id, 'lc-fav')}
          <img alt="" src="${img}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'" class="hotel-card-img hover:scale-105 transition-transform duration-500">
          ${h.category ? `<span class="absolute top-2 bg-violet-600/90 text-white text-[9px] font-bold px-2 py-0.5 rounded-md" style="inset-inline-start:.5rem">${hotels.categoryLabel(h.category)}</span>` : ''}
          ${h.rating ? `<div class="absolute bottom-2 right-2 rating-pill px-1.5 py-0.5 rounded-md flex items-center gap-1"><i class="fa-solid fa-star text-gold-400 text-[8px]"></i><span class="text-[9px] font-bold text-gold-400">${h.rating}</span></div>` : ''}
        </div>
        <div class="hotel-card-body">
          <div>
            <div class="flex items-start justify-between mb-1">
              <h3 class="font-display font-bold text-sm md:text-base line-clamp-2">${h.name}</h3>
              ${h.bestseller ? `<div class=" top-2 right-2 badge-bestseller text-[8px] font-black px-2 py-0.5 rounded-md"><i class="fa-solid fa-crown"></i></div>` : ''}
             </div>
            <p class="text-[10px] mb-1.5"><i class="fa-solid fa-location-dot text-violet-500 text-[8px]"></i> ${(h.location || '').split(',')[0]}</p>
          </div>
          <div class="flex items-center justify-between">
            <div class="hotel-card-amenities">${(h.amenities || []).slice(0, 2).map(a => `<span class="px-1.5 py-0.5 rounded" style="background:var(--bg-field)">${a}</span>`).join('')}</div>
            ${window.DS_GUIDE ? '' : `<div class="text-left flex-shrink-0"><p class="text-base md:text-lg font-bold text-violet-500 tabular-nums">${utils.formatPrice(perNight)}</p><p class="text-[8px]">${isEstimate ? t('estimatedPerNight') : '/ ' + t('nightLabel')}</p></div>`}
          </div>
        </div>
      </div>`;
  },
  renderFeaturedHotels() {
    if (!SHOW_HOTELS) return;
    const el = document.getElementById('featuredHotels');
    if (el) {
      el.className = 'space-y-3 lg:space-y-0 lg:grid lg:grid-cols-3 lg:gap-6';
      el.innerHTML = CATALOG.hotels.slice(0, 3).map(h => this.renderHotelCard(h)).join('');
    }
  },
  setDefaultDates() {
    const tomorrow = utils.addDays(utils.todayIso(), 1);
    const dayAfter = utils.addDays(utils.todayIso(), 2);
    const checkin = document.getElementById('checkinDate');
    const checkout = document.getElementById('checkoutDate');
    const excursionDate = document.getElementById('excursionDate');
    const tsDate = document.getElementById('tsDate');

    if (checkin) checkin.dataset.value = tomorrow;
    if (checkout) checkout.dataset.value = dayAfter;
    if (excursionDate) excursionDate.dataset.value = tomorrow;
    if (tsDate) tsDate.dataset.value = tomorrow;

    if (checkin) checkin.querySelector('.date-field-value').textContent = utils.formatDate(tomorrow);
    if (checkout) checkout.querySelector('.date-field-value').textContent = utils.formatDate(dayAfter);
    if (excursionDate) excursionDate.querySelector('.date-field-value').textContent = utils.formatDate(tomorrow);
    if (tsDate) tsDate.querySelector('.date-field-value').textContent = utils.formatDate(tomorrow);
  }
};

// ==================== HOTELS RENDERER ====================
const hotels = {
  // Known slugs already have their own translation key of the same name
  // (budget/luxury/family/resort/beachfront); anything else falls back to
  // catOther instead of printing raw, untranslated data on the card.
  categoryLabel(raw) {
    const known = ['budget', 'luxury', 'family', 'resort', 'beachfront'];
    const slug = (raw || '').toLowerCase();
    return known.includes(slug) ? t(slug) : t('catOther');
  },
  filteredSorted() {
    const q = (state.searchQuery || '').trim().toLowerCase();
    let list = CATALOG.hotels.filter(h => {
      if (state.currentFilter !== 'all' && (h.category || '').toLowerCase() !== state.currentFilter) return false;
      if (q && !(`${h.name} ${h.location || ''}`.toLowerCase().includes(q))) return false;
      if (hotelUnavailable(h)) return false;
      const pn = estimatedHotelPricePerNight(h).perNight;
      if (state.hotelMinPrice != null && pn < state.hotelMinPrice) return false;
      if (state.hotelMaxPrice != null && pn > state.hotelMaxPrice) return false;
      if (state.hotelMinRating && Number(h.rating || 0) < state.hotelMinRating) return false;
      return true;
    });
    const sorted = list.slice();
    const pn = (h) => estimatedHotelPricePerNight(h).perNight;
    if (state.hotelSortBy === 'priceLow') sorted.sort((a, b) => pn(a) - pn(b));
    else if (state.hotelSortBy === 'priceHigh') sorted.sort((a, b) => pn(b) - pn(a));
    else if (state.hotelSortBy === 'rating') sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else sorted.sort((a, b) => (b.reviews || 0) - (a.reviews || 0)); // 'popular' default
    return sorted;
  },
  render() {
    if (!SHOW_HOTELS) return;
    const list = document.getElementById('hotelsList');
    if (!list) return;
    document.querySelectorAll('.hotel-chip').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.cat === state.currentFilter);
    });
    const searchInput = document.getElementById('hotelSearchInput');
    if (searchInput && searchInput.value !== state.searchQuery) searchInput.value = state.searchQuery;
    const sortSelect = document.getElementById('hotelSortSelect');
    if (sortSelect) sortSelect.value = state.hotelSortBy;

    const filtered = this.filteredSorted();
    const countEl = document.getElementById('hotelsCount'); if (countEl) countEl.textContent = filtered.length;
    list.className = 'lc-grid pb-28';
    if (filtered.length === 0) {
      list.innerHTML = `<div class="text-center py-16 col-span-full"><p class="mb-2">${t('noHotelsFoundMsg')}</p><p class="text-xs" style="color:var(--text-secondary)">${t('noResultsFilterHint')}</p></div>`;
      return;
    }
    list.innerHTML = filtered.map(h => this.listCard(h)).join('');
  },
  listCard(h) {
    const { perNight, total, nights } = estimatedHotelPricePerNight(h);
    return lcCard({ click: `showHotelPage('${h.id}')`, img: getImageUrl(h.image), badge: h.category ? this.categoryLabel(h.category) : '', rating: h.rating, reviews: h.reviews,
      title: lf.esc(h.name), loc: lf.esc((h.location || '').split(',')[0]), tags: (h.amenities || []).map(lf.esc),
      from: `${utils.formatPrice(perNight)} / ${t('nightLabel')}`, price: utils.formatPrice(total), per: t(nights === 1 ? 'nightsTotal1' : 'nightsTotal').replace('{n}', nights), cta: t('viewDetailsBtn') });
  },
  onSearchInput(q) {
    state.searchQuery = q.toLowerCase();
    clearTimeout(this._searchDebounceTimer);
    this._searchDebounceTimer = setTimeout(() => this.render(), 250);
  },
  onSortChange(v) { state.hotelSortBy = v; this.render(); },
  onPriceChange(min, max) {
    state.hotelMinPrice = min === '' || min == null ? null : Number(min);
    state.hotelMaxPrice = max === '' || max == null ? null : Number(max);
    this.render();
  },
  onMinRatingChange(v) { state.hotelMinRating = Number(v) || 0; this.render(); },
  clearFilters() {
    state.currentFilter = 'all';
    state.searchQuery = '';
    state.hotelSortBy = 'popular';
    state.hotelMinPrice = null;
    state.hotelMaxPrice = null;
    state.hotelMinRating = 0;
    const priceMin = document.getElementById('hotelMinPriceInput'); if (priceMin) priceMin.value = '';
    const priceMax = document.getElementById('hotelMaxPriceInput'); if (priceMax) priceMax.value = '';
    const ratingSel = document.getElementById('hotelMinRatingSelect'); if (ratingSel) ratingSel.value = '0';
    this.render();
  }
};

// ==================== EXCURSIONS RENDERER (NEW CREATIVE CARD) ====================
const excursionsUi = {
  renderFeatured() {
    if (!SHOW_EXCURSIONS) return;
    const el = document.getElementById('featuredExcursions');
    if (el) {
      el.className = 'results-scroll-snap';
      el.innerHTML = CATALOG.excursions.slice(0, 4).map(x => this.renderSliderCard(x)).join('');
      el.querySelectorAll('.creative-card').forEach(card => {
        card.style.scrollSnapAlign = 'center';
      });
    }
  },
  renderSliderCard(x) {
    const img = getImageUrl(x.image);
    const rating = Number(x.rating || 0).toFixed(1);
    const stars = utils.renderStars(x.rating || 0);
    const price = utils.formatPrice(x.price);
    const duration = x.duration || t('fullDayLabel');
    const category = x.category || 'Activity';
    const reviewCount = x.reviews || 0;

    return `
      <div class="creative-card"${dsBookable(x.id) ? ' data-bk' : ''} onclick="showExcursionPage('${x.id}')">
        <div class="card-image-container">
          <img src="${img}" alt="${esc(x.title)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'">
          <div class="image-overlay-top"></div>
          <div class="image-overlay"></div>
          <div class="duration-badge"><i class="far fa-clock"></i> ${esc(duration)}</div>
          ${favBtn(x.id, 'fav-top')}
          <button class="share-btn-top" data-share="https://www.discover-sharm.com/p/tour.html?trip-id=${x.id}" onclick="event.stopPropagation();"><i class="fas fa-share-alt"></i></button>
          <div class="card-content">
            <h3 class="card-title">${esc(x.title)}</h3>
            <div class="rating-review-badge">
              <div class="stars-small">${stars}</div>
              <span class="rating-number">${rating}</span>
              <span class="review-count">${reviewCount} reviews</span>
            </div>
            <div class="card-action-row">
              <div class="price-block">
                <span class="price-from">${t('fromLabel')}</span>
                <div class="price-value" data-price-egp="${x.price}">${price}</div>
                <span class="price-per-person">/ ${x.priceMode === 'package' ? t('pkgPerPackage', 'package') : t('perPersonLabel')}</span>
              </div>
              <button class="book-btn action-btn" onclick="event.stopPropagation(); showExcursionPage('${x.id}')">
                <i class="fas fa-bolt"></i> ${window.DS_GUIDE && !dsBookable(x.id) ? t('viewDetailsBtn') : t('bookNowBtn')}
              </button>
            </div>
          </div>
        </div>
      </div>`;
  },
  // Excursion category values in the catalog are raw, inconsistently-cased
  // strings ("Boat trip", "Desert Safari", ...) — never translated, and only
  // matched against filter chips by exact string equality (so "Boat Trip" on
  // a chip would silently fail to match "Boat trip" in the data). This maps
  // any raw category text onto one of the canonical slugs the filter chips
  // and the catXxx translation keys already use, so both the chip matching
  // and the on-card label work regardless of exactly how the source data
  // capitalized or phrased it. Unrecognized categories fall back to catOther
  // instead of ever printing raw, untranslated English on the card.
  categorySlug(raw) {
    const s = (raw || '').toLowerCase();
    if (s.includes('div') || s.includes('snork')) return 'diving';
    if (s.includes('desert') || s.includes('safari')) return 'desert';
    if (s.includes('boat') || s.includes('sail') || s.includes('cruise')) return 'boat';
    if (s.includes('city') || s.includes('tour')) return 'city';
    return 'other';
  },
  categoryLabel(raw) {
    const slug = this.categorySlug(raw);
    const key = { diving: 'catDiving', desert: 'catDesert', boat: 'catBoat', city: 'catCity', other: 'catOther' }[slug];
    return t(key);
  },
  // Applies every active filter (category, free-text search, price range,
  // minimum rating) together, then the chosen sort — this is what makes the
  // filters combine instead of only the last one clicked taking effect.
  filteredSorted() {
    const q = (state.excursionSearchQuery || '').trim().toLowerCase();
    let list = CATALOG.excursions.filter(x => {
      if (state.currentExcursionFilter !== 'all' && this.categorySlug(x.category) !== state.currentExcursionFilter) return false;
      if (q && !(`${x.title} ${x.description || ''}`.toLowerCase().includes(q))) return false;
      if (state.excursionMinPrice != null && x.price < state.excursionMinPrice) return false;
      if (state.excursionMaxPrice != null && x.price > state.excursionMaxPrice) return false;
      if (state.excursionMinRating && Number(x.rating || 0) < state.excursionMinRating) return false;
      return true;
    });
    const sorted = list.slice();
    if (state.excursionSortBy === 'priceLow') sorted.sort((a, b) => (a.price || 0) - (b.price || 0));
    else if (state.excursionSortBy === 'priceHigh') sorted.sort((a, b) => (b.price || 0) - (a.price || 0));
    else if (state.excursionSortBy === 'rating') sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else sorted.sort((a, b) => (b.reviews || 0) - (a.reviews || 0)); // 'popular' default
    return sorted;
  },
  render() {
    if (!SHOW_EXCURSIONS) return;
    const list = document.getElementById('excursionsList');
    if (!list) return;
    // Keep the chip row, search box, and sort/price controls in sync with state
    // every render — covers both a fresh page load and a filter changing while
    // the person is already on this page (previously this list never
    // re-rendered on a chip click at all, so filtering silently did nothing).
    document.querySelectorAll('.excursion-chip').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.cat === state.currentExcursionFilter);
    });
    const searchInput = document.getElementById('excursionSearchInput');
    if (searchInput && searchInput.value !== state.excursionSearchQuery) searchInput.value = state.excursionSearchQuery;
    const sortSelect = document.getElementById('excursionSortSelect');
    if (sortSelect) sortSelect.value = state.excursionSortBy;

    const filtered = this.filteredSorted();
    const countEl = document.getElementById('excursionsCount'); if (countEl) countEl.textContent = filtered.length;
    list.className = 'lc-grid pb-28';
    if (filtered.length === 0) {
      list.innerHTML = `<div class="text-center py-16 col-span-full"><p class="mb-2">${t('noExcursionsFoundMsg')}</p><p class="text-xs" style="color:var(--text-secondary)">${t('noResultsFilterHint')}</p></div>`;
      return;
    }
    list.innerHTML = filtered.map(x => this.renderCard(x)).join('');
  },
  onSearchInput(q) {
    state.excursionSearchQuery = q;
    clearTimeout(this._searchDebounceTimer);
    this._searchDebounceTimer = setTimeout(() => this.render(), 250);
  },
  onSortChange(v) { state.excursionSortBy = v; this.render(); },
  onPriceChange(min, max) {
    state.excursionMinPrice = min === '' || min == null ? null : Number(min);
    state.excursionMaxPrice = max === '' || max == null ? null : Number(max);
    this.render();
  },
  onMinRatingChange(v) { state.excursionMinRating = Number(v) || 0; this.render(); },
  clearFilters() {
    state.currentExcursionFilter = 'all';
    state.excursionSearchQuery = '';
    state.excursionSortBy = 'popular';
    state.excursionMinPrice = null;
    state.excursionMaxPrice = null;
    state.excursionMinRating = 0;
    const priceMin = document.getElementById('excursionMinPriceInput'); if (priceMin) priceMin.value = '';
    const priceMax = document.getElementById('excursionMaxPriceInput'); if (priceMax) priceMax.value = '';
    const ratingSel = document.getElementById('excursionMinRatingSelect'); if (ratingSel) ratingSel.value = '0';
    this.render();
  },
  renderCard(x) {
    return lcCard({ click: `showExcursionPage('${x.id}')`, img: getImageUrl(x.image), badge: this.categoryLabel(x.category), rating: x.rating ? Number(x.rating).toFixed(1) : '', reviews: x.reviews,
      title: lf.esc(x.title), loc: lf.esc(x.meetingPoint || t('sharmElSheikhShort')), meta: [['fa-regular fa-clock', lf.esc(x.duration || t('fullDayLabel'))]],
      from: `${utils.formatPrice(x.price)} / ${t('perPersonLabel')}`, price: utils.formatPrice(x.price * (state.tripPax || 2)), per: t((state.tripPax || 2) === 1 ? 'forPeopleN1' : 'forPeopleN').replace('{n}', state.tripPax || 2), cta: window.DS_GUIDE && !dsBookable(x.id) ? t('viewDetailsBtn') : t('bookNowBtn') });
  }
};

// ==================== TRANSFERS RENDERER ====================
const transfersUi = {
  filteredSorted() {
    const q = (state.transferSearchQuery || '').trim().toLowerCase();
    let list = CATALOG.transfers.filter(v => {
      if (q && !(`${v.vehicleType} ${v.description || ''}`.toLowerCase().includes(q))) return false;
      if (state.transferMinPrice != null && v.price < state.transferMinPrice) return false;
      if (state.transferMaxPrice != null && v.price > state.transferMaxPrice) return false;
      if (state.transferMinCapacity && Number(v.capacity || 0) < state.transferMinCapacity) return false;
      if (Number(v.capacity || 0) < (state.tripPax || 2)) return false;   // the vehicle must fit the party
      return true;
    });
    const sorted = list.slice();
    if (state.transferSortBy === 'priceLow') sorted.sort((a, b) => (a.price || 0) - (b.price || 0));
    else if (state.transferSortBy === 'priceHigh') sorted.sort((a, b) => (b.price || 0) - (a.price || 0));
    else if (state.transferSortBy === 'capacity') sorted.sort((a, b) => (b.capacity || 0) - (a.capacity || 0));
    else sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0)); // 'popular' default
    return sorted;
  },
  render() {
    if (!SHOW_TRANSFERS) return;
    const list = document.getElementById('transfersList');
    if (!list) return;
    const searchInput = document.getElementById('transferSearchInput');
    if (searchInput && searchInput.value !== state.transferSearchQuery) searchInput.value = state.transferSearchQuery;
    const sortSelect = document.getElementById('transferSortSelect');
    if (sortSelect) sortSelect.value = state.transferSortBy;

    const filtered = this.filteredSorted();
    const countEl = document.getElementById('transfersCount'); if (countEl) countEl.textContent = filtered.length;
    list.className = 'lc-grid pb-28';
    if (filtered.length === 0) {
      list.innerHTML = `<div class="text-center py-16 col-span-full"><p class="mb-2">${t('noTransfersFoundMsg')}</p><p class="text-xs" style="color:var(--text-secondary)">${t('noResultsFilterHint')}</p></div>`;
      return;
    }
    list.innerHTML = filtered.map(v => this.renderCard(v)).join('');
  },
  onSearchInput(q) {
    state.transferSearchQuery = q;
    clearTimeout(this._searchDebounceTimer);
    this._searchDebounceTimer = setTimeout(() => this.render(), 250);
  },
  onSortChange(v) { state.transferSortBy = v; this.render(); },
  onPriceChange(min, max) {
    state.transferMinPrice = min === '' || min == null ? null : Number(min);
    state.transferMaxPrice = max === '' || max == null ? null : Number(max);
    this.render();
  },
  onMinCapacityChange(v) { state.transferMinCapacity = Number(v) || 0; this.render(); },
  clearFilters() {
    state.transferSearchQuery = '';
    state.transferSortBy = 'popular';
    state.transferMinPrice = null;
    state.transferMaxPrice = null;
    state.transferMinCapacity = 0;
    const priceMin = document.getElementById('transferMinPriceInput'); if (priceMin) priceMin.value = '';
    const priceMax = document.getElementById('transferMaxPriceInput'); if (priceMax) priceMax.value = '';
    const capSel = document.getElementById('transferMinCapacitySelect'); if (capSel) capSel.value = '0';
    this.render();
  },
  renderCard(v) {
    return lcCard({ click: `showTransferPage('${v.id}')`, img: getImageUrl(v.image), rating: v.rating || 4.5,
      title: lf.esc(v.vehicleType), meta: [['fa-solid fa-user-group', `${lf.esc(v.capacity)} ${t('passengersLower')}`], ['fa-regular fa-calendar', utils.formatDate(search.stay().ci)]], tags: (v.features || []).map(lf.esc),
      from: t('oneWayTripLabel'), price: utils.formatPrice(v.price), cta: t('viewDetailsBtn') });
  }
};

// ==================== SHOW TRANSFER PAGE ====================
function showTransferPage(id, opts = {}) {
  const v = CATALOG.transfers.find(t => t.id === id);
  if (!v) return toast(t('errTransferNotFound'), 'error');
  state.currentTransfer = v;
  const old = document.getElementById('transferDetailPage'); if (old) old.remove();
  const page = document.createElement('div'); page.id = 'transferDetailPage'; page.className = 'page';
  const capacityLine = t('upToCapacityLabel').replace('{n}', v.capacity);
  const bookingCard = `
    <div class="detail-price-row">
      <div><p class="text-[9px]">${t('oneWayTripLabel')}</p><p class="text-xl font-bold text-violet-500 tabular-nums">${utils.formatPrice(v.price)}</p></div>
      <div class="detail-sidebar-rating"><i class="fa-solid fa-star text-gold-400"></i> ${Number(v.rating || 4.5).toFixed(1)}${v.reviews ? ` <span>(${v.reviews})</span>` : ''}</div>
    </div>
    <button onclick="startTransferBooking('${v.id}')" class="btn-gold w-full py-3.5 rounded-2xl font-bold text-ink-900">${t('bookNowBtn')}</button>
    <p class="detail-sidebar-note"><i class="fa-solid fa-users"></i> ${capacityLine}</p>`;
  page.innerHTML = `
    <div class="min-h-screen pb-28" style="background:var(--bg-card)">
      ${detailHero({ favId: v.id, images: v.images || [v.image], icon: 'fa-shuttle-van', back: 'closeTransferPage()', cls: 'detail-gallery', badge: `<span class="dh-badge"><i class="fa-solid fa-shuttle-van"></i>${v.vehicleType}</span>` })}
      ${renderPhotoGrid(v.images || [v.image])}
      <div class="detail-layout">
        <div class="detail-main has-mbar relative -mt-6 rounded-t-[28px] p-5 space-y-6 pb-32" style="background:var(--bg-card)">
        <div>
          <h2 class="font-display text-2xl font-bold mb-1 leading-tight">${v.vehicleType} ${t('transferWord')}</h2>
          <div class="flex items-center gap-2 text-sm mb-1">${utils.renderStars(v.rating || 4.5)}<span class="text-xs">${Number(v.rating || 4.5).toFixed(1)}${v.reviews ? ` (${v.reviews})` : ''}</span></div>
          <p class="text-xs"><i class="fa-solid fa-users text-violet-500"></i> ${capacityLine}</p>
        </div>

        <div class="trust-badge-row">
          <div class="trust-badge"><i class="fa-solid fa-star"></i><span>${Number(v.rating || 4.5).toFixed(1)} ${t('ratingLabel')}</span></div>
          ${window.DS_GUIDE ? '' : `<div class="trust-badge"><i class="fa-solid fa-rotate-left"></i><span>${t('freeCancellationBadge')}</span></div>
          <div class="trust-badge"><i class="fa-solid fa-bolt"></i><span>${t('instantConfirmationBadge')}</span></div>
          <div class="trust-badge"><i class="fa-solid fa-shield-heart"></i><span>${t('secureBookingBadge')}</span></div>`}
        </div>

        <div>
          <h3 class="font-display text-lg font-bold mb-2">${t('aboutTransferLabel')}</h3>
          <p class="text-sm leading-relaxed">${v.fullDescription || v.description}</p>
        </div>

        ${(v.features || []).length ? `
        <div>
          <h3 class="font-display text-lg font-bold mb-3">${t('featuresLabel')}</h3>
          <div class="grid grid-cols-2 gap-3">
            ${v.features.map(f => `<div class="field-box rounded-xl p-3 flex items-center gap-2 text-sm"><i class="fa-solid fa-check text-green-500"></i> ${f}</div>`).join('')}
          </div>
        </div>` : ''}

        <div class="card rounded-2xl p-4">
          <h3 class="font-display text-lg font-bold mb-4">${t('realStoriesTravelersHeader')}</h3>
          <div class="rating-summary-block">
            <div class="rating-summary-score">
              <p class="rating-summary-number" id="transferRatingSummary">–</p>
              <div class="text-gold-500 text-sm" id="transferRatingStars"></div>
              <p class="rating-summary-count" id="transferRatingCount"></p>
            </div>
            <div class="rating-bar-chart" id="transferRatingBars"></div>
          </div>
          <button onclick="reviews.openModal('transfer','${v.id}')" class="w-full py-2.5 rounded-xl text-xs font-bold border border-violet-400/40 text-violet-500 mb-3 mt-4">${t('writeReviewBtn')}</button>
          <div class="space-y-3" id="transferReviewsList"></div>
        </div>
        </div>
        <aside class="detail-sidebar">
          <div class="detail-sidebar-card">${bookingCard}</div>
        </aside>
      </div>
      <div class="fixed bottom-0 left-0 right-0 max-w-md mx-auto backdrop-blur-xl border-t p-4 flex items-center justify-between z-10 detail-mobile-bar" style="background:var(--bg-card); border-color:var(--border-card)">
        <div><p class="text-[9px]">${t('oneWayTripLabel')}</p><p class="text-xl font-bold text-violet-500 tabular-nums">${utils.formatPrice(v.price)}</p></div>
        <button onclick="startTransferBooking('${v.id}')" class="btn-gold px-7 py-3 rounded-2xl font-bold text-ink-900">${t('bookNowBtn')}</button>
      </div>
    </div>`;
  document.getElementById('mainApp').appendChild(page);
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  page.classList.add('active');
  window.scrollTo(0,0);
  routeToDetail('transfers', v.id, `${v.vehicleType} ${t('transferWord')}`, opts);
  loadReviews('transfer', v.id, 'transferReviewsList', 'transferRatingSummary', 'transferRatingBars');
}

function closeTransferPage() {
  const p = document.getElementById('transferDetailPage');
  if (p) p.remove();
  nav.go('transfers');
}

// ==================== RESTAURANTS RENDERER ====================
const restaurantsUi = {
  renderRow() {
    if (!SHOW_RESTAURANTS) return;
    const row = document.getElementById('restaurantsRow');
    if (row) row.innerHTML = CATALOG.restaurants.map(r => this.renderCard(r)).join('');
  },
  cuisines() { return [...new Set(CATALOG.restaurants.map(r => r.cuisine).filter(Boolean))].sort(); },
  filteredSorted() {
    const q = (state.restaurantSearchQuery || '').trim().toLowerCase();
    const list = CATALOG.restaurants.filter(r => {
      if (q && !(`${r.name} ${r.cuisine || ''} ${r.location || ''}`.toLowerCase().includes(q))) return false;
      if (state.restaurantType !== 'all' && (r.category === 'cafe' ? 'cafe' : 'restaurant') !== state.restaurantType) return false;
      if (state.restaurantPriceLevel && Number(r.priceLevel || 2) !== state.restaurantPriceLevel) return false;
      if (state.restaurantCuisine !== 'all' && r.cuisine !== state.restaurantCuisine) return false;
      if (state.restaurantMinRating && Number(r.rating || 0) < state.restaurantMinRating) return false;
      return true;
    });
    const by = state.restaurantSortBy;
    if (by === 'rating') list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (by === 'priceLow') list.sort((a, b) => (a.priceLevel || 2) - (b.priceLevel || 2));
    else if (by === 'priceHigh') list.sort((a, b) => (b.priceLevel || 2) - (a.priceLevel || 2));
    else list.sort((a, b) => (b.reviews || 0) - (a.reviews || 0));
    return list;
  },
  renderFull() {
    if (!SHOW_RESTAURANTS) return;
    const list = document.getElementById('restaurantsFullList');
    if (!list) return;
    const filtered = this.filteredSorted();
    const countEl = document.getElementById('restaurantsCount'); if (countEl) countEl.textContent = filtered.length;
    const inp = document.getElementById('restaurantSearchInput');
    if (inp && inp.value.trim().toLowerCase() !== (state.restaurantSearchQuery || '').trim().toLowerCase()) inp.value = state.restaurantSearchQuery;
    list.className = 'lc-grid pb-28';
    list.innerHTML = filtered.length ? filtered.map(r => this.listCard(r)).join('')
      : `<div class="text-center py-16 col-span-full"><p class="mb-2">${t('noRestaurantsFoundMsg')}</p><p class="text-xs" style="color:var(--text-secondary)">${t('noResultsFilterHint')}</p></div>`;
  },
  onSearchInput(q) {
    state.restaurantSearchQuery = q;
    clearTimeout(this._searchDebounceTimer);
    this._searchDebounceTimer = setTimeout(() => this.renderFull(), 250);
  },
  onSortChange(v) { state.restaurantSortBy = v; this.renderFull(); },
  onTypeChange(v) { state.restaurantType = v; this.renderFull(); },
  onPriceLevelChange(v) { state.restaurantPriceLevel = Number(v) || 0; this.renderFull(); },
  onCuisineChange(v) { state.restaurantCuisine = v; this.renderFull(); },
  onMinRatingChange(v) { state.restaurantMinRating = Number(v) || 0; this.renderFull(); },
  clearFilters() {
    Object.assign(state, { restaurantSearchQuery: '', restaurantSortBy: 'popular', restaurantType: 'all', restaurantPriceLevel: 0, restaurantCuisine: 'all', restaurantMinRating: 0 });
    this.renderFull();
  },
  listCard(r) {
    return lcCard({ click: `showRestaurantPage('${r.id}')`, img: getImageUrl(r.image), badge: t(r.category === 'cafe' ? 'cafeCategoryLabel' : 'restaurantCategoryLabel'), rating: r.rating || '', reviews: r.reviews,
      cls: 'lc-full lc-rest', title: lf.esc(r.name), loc: lf.esc(r.location), meta: [['fa-solid fa-utensils', lf.esc(r.cuisine)]],
      from: t('priceLevelLabel'), price: '$'.repeat(r.priceLevel || 2), cta: t('viewDetailsBtn') });
  },
  renderCard(r) {   // home row: the same card as the listing pages (lcCard), at a fixed scroll width; the full name always shows
    return lcCard({ cls: 'lc-full lc-row lc-rest', click: `showRestaurantPage('${r.id}')`, img: getImageUrl(r.image), badge: t(r.category === 'cafe' ? 'cafeCategoryLabel' : 'restaurantCategoryLabel'), rating: r.rating || '', reviews: r.reviews,
      title: lf.esc(r.name), loc: lf.esc(r.location), meta: [['fa-solid fa-utensils', lf.esc(r.cuisine)]],
      from: t('priceLevelLabel'), price: '$'.repeat(r.priceLevel || 2), cta: t('viewDetailsBtn') });
  }
};


// ==================== LISTING PAGES: search + filter sheet + cards ====================
// ==================== PACKAGES ====================
// Packages are their own catalog (packages.json / booking type 'package', own commission + packages_owner role). Item fields: packageType
// (honeymoon | friends | family | adventure), days, price, priceMode ('person' = price x people, 'package' = one price for the whole package), groupSize.
// The detail page and booking flow are shared with excursions (see booking.js: showExcursionPage / startExcursionBooking).
const PKG_TYPES = {
  honeymoon: ['fa-heart', 'Honeymoon'],
  friends: ['fa-people-group', 'Friends'],
  family: ['fa-people-roof', 'Family'],
  adventure: ['fa-mountain-sun', 'Adventure & Diving'],
};
const pkgLabel = (k) => t('pkgType_' + k, (PKG_TYPES[k] || [])[1] || k);

const packagesUi = {
  all() { return CATALOG.packages || []; },
  filtered() {
    const f = state.currentPackageFilter || 'all';
    return this.all().filter(x => f === 'all' || x.packageType === f);
  },
  setFilter(v) { state.currentPackageFilter = v; this.render(); },
  chipsHtml() {
    const present = new Set(this.all().map(x => x.packageType));
    const cur = state.currentPackageFilter || 'all';
    const chip = (v, icon, label) => `<button type="button" class="pkg-chip${cur === v ? ' active' : ''}" onclick="packagesUi.setFilter('${v}')"><i class="fa-solid ${icon}" aria-hidden="true"></i>${lf.esc(label)}</button>`;
    return chip('all', 'fa-layer-group', t('all', 'All')) +
      Object.entries(PKG_TYPES).filter(([k]) => present.has(k) || cur === k).map(([k, [icon]]) => chip(k, icon, pkgLabel(k))).join('');
  },
  renderCard(x) {
    const days = Number(x.days) > 0 ? `${Number(x.days)} ${t('pkgDays', 'days')}` : '';
    return lcCard({
      cls: 'pkg-card', click: `showExcursionPage('${x.id}')`, img: getImageUrl(x.image), badge: `<i class="fa-solid ${(PKG_TYPES[x.packageType] || ['fa-gift'])[0]}" aria-hidden="true"></i> ${lf.esc(pkgLabel(x.packageType))}`,
      rating: x.rating ? Number(x.rating).toFixed(1) : '', reviews: x.reviews, title: lf.esc(x.title), loc: lf.esc(x.meetingPoint || t('sharmElSheikhShort')),
      meta: [['fa-regular fa-clock', lf.esc(x.duration || days)]],
      tags: (x.includes || []).slice(0, 3).map(i => lf.esc(i)),
      ...(x.priceMode === 'package'
        ? { from: `${t('fromLabel')} ${utils.formatPrice(x.price)} / ${t('pkgPerPackage', 'package')}`, price: utils.formatPrice(x.price), per: t('pkgForPeople', 'for {n} people').replace('{n}', Math.max(1, Number(x.groupSize) || 2)) }
        : { from: `${t('fromLabel')} ${utils.formatPrice(x.price)} / ${t('perPersonLabel')}`, price: utils.formatPrice(x.price * (state.tripPax || 2)), per: t((state.tripPax || 2) === 1 ? 'forPeopleN1' : 'forPeopleN').replace('{n}', state.tripPax || 2) }),
      cta: window.DS_GUIDE && !dsBookable(x.id) ? t('viewDetailsBtn') : t('bookNowBtn'),
    });
  },
  render() {
    if (!SHOW_PACKAGES) return;
    const list = document.getElementById('packagesList');
    if (!list) return;
    const chips = document.getElementById('packagesChips'); if (chips) chips.innerHTML = this.chipsHtml();
    const items = this.filtered();
    const countEl = document.getElementById('packagesCount'); if (countEl) countEl.textContent = items.length;
    list.className = 'lc-grid pb-28';
    list.innerHTML = items.length
      ? items.map(x => this.renderCard(x)).join('')
      : `<div class="text-center py-16 col-span-full"><i class="fa-solid fa-gift pkg-empty-ic" aria-hidden="true"></i><p class="mb-2">${t('pkgNone', 'No packages here yet')}</p><p class="text-xs" style="color:var(--text-secondary)">${t('pkgNoneHint', 'New packages are added regularly — check back soon.')}</p></div>`;
  },
  // Home page strip: hidden until at least one package exists.
  renderFeatured() {
    const el = document.getElementById('featuredPackages'); if (!el) return;
    const wrap = document.getElementById('homePackages');
    const items = this.all().slice(0, 6);
    if (wrap) wrap.style.display = items.length ? '' : 'none';
    el.className = 'results-scroll-snap';
    el.innerHTML = items.map(x => excursionsUi.renderSliderCard(x)).join('');
    el.querySelectorAll('.creative-card').forEach(card => { card.style.scrollSnapAlign = 'center'; });
  },
};

// One component drives the four listing pages (hotels / excursions / transfers / restaurants):
//   [ search field ............ ] [ ⚙ Filters (2) ]
//   active-filter chips · "12 results" · Clear all
// The button opens a sheet (bottom sheet on phones, side drawer on desktop) with sort, category, price, rating…
// Every control calls the page's existing handler (hotels.onSortChange, excursionsUi.onPriceChange, …), so the list
// updates live behind the sheet and the footer button always says how many results the current filters give.
const lfRate = () => (typeof currencyAvailable !== 'undefined' && currencyAvailable && state.currency !== 'EGP' && currencyRates && currencyRates[state.currency]) || 1;
const lfCur = () => lfRate() !== 1 ? (CURRENCY_SYMBOLS[state.currency] || state.currency) : t('egpShort');
const lfToEgp = (v) => (v === '' || v == null || isNaN(Number(v))) ? null : Math.max(0, Math.round(Number(v) / lfRate()));
const lfFromEgp = (e) => e == null ? '' : Math.round(e * lfRate());

const lfSort = (opts, get, set) => ({ key: 'sort', kind: 'pills', title: 'sortByLabel', options: opts.map(([v, k]) => ({ v, label: t(k) })), get, set, isFilter: false });
const lfChips = (key, title, items, get, set, def = 'all') => ({ key, kind: 'chips', title, options: items, get, set, def });
const lfRating = (get, set) => ({ key: 'rating', kind: 'chips', title: 'minRatingLabel', def: 0, get, set,
  options: [{ v: 0, label: t('anyRatingLabel') }, { v: 4, label: '4.0+', icon: 'fa-star' }, { v: 4.5, label: '4.5+', icon: 'fa-star' }] });
const lfPrice = (get, set, values) => ({ key: 'price', kind: 'price', title: 'priceRangeLabel', get, set, values });


// A bookable item renders exactly like in the full site (prices, "Book now"…) even while the site is in guide mode: its card is drawn with DS_GUIDE off.
function dsCardAsFull(obj, names) {
  names.forEach(n => { const f = obj[n]; if (typeof f !== 'function') return;
    obj[n] = function (item, ...rest) {
      if (!window.DS_GUIDE || !item || !dsBookable(item.id)) return f.call(this, item, ...rest);
      window.DS_GUIDE = false;
      try { return f.call(this, item, ...rest); } finally { window.DS_GUIDE = true; }
    }; });
}
dsCardAsFull(ui, ['renderHotelCard']); dsCardAsFull(hotels, ['listCard']); dsCardAsFull(excursionsUi, ['renderSliderCard', 'renderCard']); dsCardAsFull(transfersUi, ['renderCard']); dsCardAsFull(restaurantsUi, ['listCard', 'renderCard']); dsCardAsFull(packagesUi, ['renderCard']);
const LF = {
  hotels: {
    page: 'hotelsToolbar', input: 'hotelSearchInput', ph: 'searchHotels', ui: () => hotels,
    q: () => state.searchQuery, setQ: (v) => hotels.onSearchInput(v),
    sections: () => [
      lfSort([['popular', 'sortPopular'], ['priceLow', 'sortPriceLowHigh'], ['priceHigh', 'sortPriceHighLow'], ['rating', 'sortTopRated']], () => state.hotelSortBy, (v) => hotels.onSortChange(v)),
      lfChips('cat', 'categoryLabel', [{ v: 'all', label: t('all') }, ...['budget', 'luxury', 'family', 'resort', 'beachfront'].map(c => ({ v: c, label: t(c), icon: { budget: 'fa-coins', luxury: 'fa-gem', family: 'fa-people-roof', resort: 'fa-umbrella-beach', beachfront: 'fa-water' }[c] }))], () => state.currentFilter, (v) => search.filterCategory(v)),
      lfPrice(() => [state.hotelMinPrice, state.hotelMaxPrice], (a, b) => hotels.onPriceChange(a, b), () => CATALOG.hotels.map(h => h.price)),
      lfRating(() => state.hotelMinRating, (v) => hotels.onMinRatingChange(v)),
    ],
  },
  excursions: {
    page: 'excursionsToolbar', input: 'excursionSearchInput', ph: 'searchExcursions', ui: () => excursionsUi,
    q: () => state.excursionSearchQuery, setQ: (v) => excursionsUi.onSearchInput(v),
    sections: () => [
      lfSort([['popular', 'sortPopular'], ['priceLow', 'sortPriceLowHigh'], ['priceHigh', 'sortPriceHighLow'], ['rating', 'sortTopRated']], () => state.excursionSortBy, (v) => excursionsUi.onSortChange(v)),
      lfChips('cat', 'categoryLabel', [{ v: 'all', label: t('all'), icon: 'fa-layer-group' }, { v: 'diving', label: t('catDiving'), icon: 'fa-person-swimming' }, { v: 'desert', label: t('catDesert'), icon: 'fa-person-hiking' }, { v: 'boat', label: t('catBoat'), icon: 'fa-sailboat' }, { v: 'city', label: t('catCity'), icon: 'fa-city' }], () => state.currentExcursionFilter, (v) => search.filterExcursionCategory(v)),
      lfPrice(() => [state.excursionMinPrice, state.excursionMaxPrice], (a, b) => excursionsUi.onPriceChange(a, b), () => CATALOG.excursions.map(x => x.price)),
      lfRating(() => state.excursionMinRating, (v) => excursionsUi.onMinRatingChange(v)),
    ],
  },
  transfers: {
    page: 'transfersToolbar', input: 'transferSearchInput', ph: 'searchTransfersPlaceholder', ui: () => transfersUi,
    q: () => state.transferSearchQuery, setQ: (v) => transfersUi.onSearchInput(v),
    sections: () => [
      lfSort([['popular', 'sortPopular'], ['priceLow', 'sortPriceLowHigh'], ['priceHigh', 'sortPriceHighLow'], ['capacity', 'sortCapacity']], () => state.transferSortBy, (v) => transfersUi.onSortChange(v)),
      lfPrice(() => [state.transferMinPrice, state.transferMaxPrice], (a, b) => transfersUi.onPriceChange(a, b), () => CATALOG.transfers.map(x => x.price)),
      { key: 'cap', kind: 'chips', title: 'passengersLabel', def: 0, get: () => state.transferMinCapacity, set: (v) => transfersUi.onMinCapacityChange(v),
        options: [{ v: 0, label: t('anyRatingLabel') }, ...[2, 4, 7, 10].map(n => ({ v: n, label: n + '+', icon: 'fa-user-group' }))] },
    ],
  },
  photographers: {
    page: 'photographersToolbar', input: 'photographerSearchInput', ph: 'phgSearchPh', ui: () => window.photographersUi,
    q: () => state.phgSearchQuery, setQ: (v) => photographersUi.onSearchInput(v),
    sections: () => [
      lfSort([['popular', 'sortPopular'], ['rating', 'sortTopRated'], ['priceLow', 'sortPriceLowHigh'], ['priceHigh', 'sortPriceHighLow'], ['experience', 'phgSortExperience']], () => state.phgSortBy, (v) => photographersUi.onSortChange(v)),
      lfPrice(() => [state.phgMinPrice, state.phgMaxPrice], (a, b) => photographersUi.onPriceChange(a, b), () => (CATALOG.photographers || []).map(x => photographersUi.fromPrice(x)).filter(Boolean)),
      lfRating(() => state.phgMinRating, (v) => photographersUi.onMinRatingChange(v)),
    ],
  },
  restaurants: {
    page: 'restaurantsToolbar', input: 'restaurantSearchInput', ph: 'searchRestaurants', ui: () => restaurantsUi,
    q: () => state.restaurantSearchQuery, setQ: (v) => restaurantsUi.onSearchInput(v),
    sections: () => [
      lfSort([['popular', 'sortPopular'], ['rating', 'sortTopRated'], ['priceLow', 'sortPriceLevelLow'], ['priceHigh', 'sortPriceLevelHigh']], () => state.restaurantSortBy, (v) => restaurantsUi.onSortChange(v)),
      lfChips('type', 'typeLabel', [{ v: 'all', label: t('all'), icon: 'fa-layer-group' }, { v: 'restaurant', label: t('restaurantCategoryLabel'), icon: 'fa-utensils' }, { v: 'cafe', label: t('cafeCategoryLabel'), icon: 'fa-mug-hot' }], () => state.restaurantType, (v) => restaurantsUi.onTypeChange(v)),
      lfChips('plevel', 'priceLevelLabel', [{ v: 0, label: t('all') }, ...[1, 2, 3, 4].map(n => ({ v: n, label: '$'.repeat(n) }))], () => state.restaurantPriceLevel, (v) => restaurantsUi.onPriceLevelChange(v), 0),
      lfChips('cuisine', 'cuisineLabel', [{ v: 'all', label: t('all') }, ...restaurantsUi.cuisines().map(c => ({ v: c, label: c }))], () => state.restaurantCuisine, (v) => restaurantsUi.onCuisineChange(v)),
      lfRating(() => state.restaurantMinRating, (v) => restaurantsUi.onMinRatingChange(v)),
    ],
  },
};

// guide-only mode: no price filter, no sorting by price (the filter sheet is rebuilt from sections() every time it opens)
Object.entries(LF).forEach(([kind, c]) => {
  if (kind === 'restaurants') return;   // restaurants have no booking: their price level stays
  const orig = c.sections;
  c.sections = () => {
    const all = orig();
    if (!window.DS_GUIDE) return all;
    return all.filter(sec => sec.kind !== 'price' && sec.key !== 'plevel' && !/price/i.test(sec.key))
      .map(sec => sec.key === 'sort' ? { ...sec, options: sec.options.filter(o => !/^price/.test(o.v)) } : sec);
  };
});

const lf = {
  cur: null,
  esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },

  // the search field + Filters button, built once per page (texts follow the language through data-i18n)
  mountAll() {
    Object.keys(LF).forEach(kind => {
      const c = LF[kind], host = document.getElementById(c.page);
      if (!host || host.dataset.ready) return;
      host.dataset.ready = '1';
      host.innerHTML = `
        <div class="lf-bar">
          <label class="lf-search">
            <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input id="${c.input}" type="search" autocomplete="off" enterkeyhint="search" data-i18n-placeholder="${c.ph}" placeholder="${t(c.ph)}" oninput="lf.onInput('${kind}', this.value)">
          </label>
          <button type="button" class="lf-btn" onclick="lf.open('${kind}')" aria-haspopup="dialog">
            <i class="fa-solid fa-sliders" aria-hidden="true"></i><span data-i18n="filtersBtn">Filters</span><b class="lf-badge" hidden></b>
          </button>
        </div>
        <div class="lf-ctx" data-lf-ctx></div>
        <div class="lf-active" data-lf-active></div>`;
      this.drawCtx(kind);
      this.sync(kind);
    });
  },
  onInput(kind, v) { LF[kind].setQ(v); },

  // "what you searched for" strip: dates / guests (hotels) or date / people (excursions, transfers). Everything priced on the page follows it.
  // HTML of the date / guests (hotels) or date / people (excursions, transfers) controls. Used by the strip under the search box (www) and by the Filters sheet (app).
  ctxHtml(kind) {
    if (kind === 'restaurants' || kind === 'photographers') return '';
    const st = search.stay(), fmt = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString(I18N.get() || 'en', { day: 'numeric', month: 'short' });
    const btn = (icon, text, click, aria) => `<button type="button" class="lf-ctx-btn" onclick="${click}" aria-label="${aria}"><i class="${icon}" aria-hidden="true"></i><span>${text}</span></button>`;
    if (kind === 'hotels') {
      const g = state.guests, kids = g.children > 0 ? `${g.children} ${t('children')}` : '';
      return btn('fa-regular fa-calendar', `${fmt(st.ci)} → ${fmt(st.co)} · ${t(st.nights === 1 ? 'nightsN1' : 'nightsN').replace('{n}', st.nights)}`, "datepicker.open('searchCheckIn')", t('checkinLabel'))
        + btn('fa-solid fa-user-group', `${g.adults} ${t('adults')}${kids ? ', ' + kids : ''}, ${g.rooms} ${t('roomsCountSuffix')}`, 'openGuestsModal()', t('guestsLabel'));
    }
    return btn('fa-regular fa-calendar', fmt(st.ci), "datepicker.open('excursionDate')", t('dateLabel'))
      + `<div class="lf-ctx-pax"><i class="fa-solid fa-user-group" aria-hidden="true"></i><button type="button" onclick="search.adjustPax(-1)" aria-label="−">−</button><b id="ctxPax">${state.tripPax || 2}</b><span>${t('peopleLabel')}</span><button type="button" onclick="search.adjustPax(1)" aria-label="+">+</button></div>`;
  },
  drawCtx(kind) {
    const host = document.getElementById(LF[kind].page), box = host && host.querySelector('[data-lf-ctx]'); if (!box) return;
    box.innerHTML = this.ctxHtml(kind);
  },
  // dates / guests / people changed: redraw the strip and re-price + re-filter every list on the page
  ctxChanged() {
    Object.keys(LF).forEach(kind => {
      if (kind === 'restaurants' || kind === 'photographers' || !document.getElementById(LF[kind].page)) return;
      this.drawCtx(kind);
      if (this.cur === kind) this.drawSheet();   // the Filters sheet carries the same date / people controls
      const o = LF[kind].ui(); if (o && o.render) o.render();
    });
  },

  isActive(sec) {
    if (sec.kind === 'price') { const [a, b] = sec.get(); return a != null || b != null; }
    if (sec.isFilter === false) return false;
    return sec.get() !== sec.def;
  },
  activeChips(kind) {
    const out = [];
    LF[kind].sections().forEach(sec => {
      if (!this.isActive(sec)) return;
      if (sec.kind === 'price') {
        const [a, b] = sec.get(), f = (e) => `${lfFromEgp(e).toLocaleString()}`;
        const label = a != null && b != null ? `${f(a)} – ${f(b)}` : a != null ? `≥ ${f(a)}` : `≤ ${f(b)}`;
        out.push({ key: sec.key, label: `${label} ${lfCur()}` });
      } else {
        const o = sec.options.find(o => o.v === sec.get());
        out.push({ key: sec.key, label: sec.key === 'rating' ? `★ ${o ? o.label : sec.get()}` : sec.key === 'cap' ? `${o ? o.label : sec.get()} ${t('passengersLower')}` : (o ? o.label : String(sec.get())) });
      }
    });
    return out;
  },

  // keeps the badge, the chips row and (if open) the sheet footer in step with the filters
  sync(kind) {
    const c = LF[kind]; if (!c) return;
    const host = document.getElementById(c.page); if (!host) return;
    const chips = this.activeChips(kind), n = chips.length;
    const badge = host.querySelector('.lf-badge'); if (badge) { badge.textContent = n; badge.hidden = !n; }
    host.querySelector('.lf-btn')?.classList.toggle('is-on', n > 0);
    const total = c.ui().filteredSorted().length;
    const row = host.querySelector('[data-lf-active]');
    if (row) {
      const q = (c.q() || '').trim();
      const show = n > 0 || q;
      row.classList.toggle('has', !!show);
      row.innerHTML = show ? `
        <span class="lf-count">${t('resultsCountLabel').replace('{n}', total)}</span>
        ${chips.map(ch => `<button type="button" class="lf-chip" onclick="lf.remove('${kind}','${ch.key}')">${this.esc(ch.label)}<i class="fa-solid fa-xmark" aria-hidden="true"></i></button>`).join('')}
        <button type="button" class="lf-clear-all" onclick="lf.clearAll('${kind}')">${t('clearAll')}</button>` : '';
    }
    if (this.cur === kind) this.refreshSheetFooter();
  },
  remove(kind, key) {
    const sec = LF[kind].sections().find(s => s.key === key); if (!sec) return;
    if (sec.kind === 'price') sec.set(null, null); else sec.set(sec.def);
    if (this.cur === kind) this.drawSheet(); 
  },
  clearAll(kind) {
    const c = LF[kind]; c.ui().clearFilters();
    const inp = document.getElementById(c.input); if (inp) inp.value = '';
    if (this.cur === kind) this.drawSheet();
  },

  // ---- the sheet ----
  open(kind) {
    this.cur = kind;
    let ov = document.getElementById('lfSheet');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'lfSheet'; ov.className = 'lf-overlay'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'lfTitle');
      ov.addEventListener('mousedown', (e) => { if (e.target === ov) lf.close(); });
      ov.addEventListener('click', (e) => lf.onClick(e));
      ov.addEventListener('input', (e) => lf.onInputPrice(e));
      document.body.appendChild(ov);
    }
    this.drawSheet();
    requestAnimationFrame(() => ov.classList.add('open'));
    document.body.classList.add('lf-lock');
    this._prevFocus = document.activeElement;
    setTimeout(() => ov.querySelector('.lf-close')?.focus(), 50);
  },
  close() {
    const ov = document.getElementById('lfSheet'); if (!ov) return;
    ov.classList.remove('open'); document.body.classList.remove('lf-lock');
    const kind = this.cur; this.cur = null;
    setTimeout(() => { if (!ov.classList.contains('open')) ov.remove(); }, 260);
    if (kind) this.sync(kind);
    try { this._prevFocus && this._prevFocus.focus(); } catch (e) {}
  },
  drawSheet() {
    const kind = this.cur, ov = document.getElementById('lfSheet'); if (!kind || !ov) return;
    const secs = LF[kind].sections();
    const ctxIn = this.ctxHtml(kind);
    const body = (ctxIn ? `<section class="lf-sec lf-sec-ctx"><h3 class="lf-sec-title">${t('lfTripDetails')}</h3><div class="lf-ctx">${ctxIn}</div></section>` : '') + secs.map(sec => {
      const title = `<h3 class="lf-sec-title">${t(sec.title)}</h3>`;
      if (sec.kind === 'price') {
        const [a, b] = sec.get(), vals = sec.values().filter(v => v > 0).sort((x, y) => x - y);
        let presets = '';
        if (vals.length >= 4) {
          const nice = (n) => { const step = n >= 2000 ? 500 : n >= 500 ? 100 : 50; return Math.max(step, Math.round(n / step) * step); };
          const q1 = nice(vals[Math.floor(vals.length / 3)]), q2 = nice(vals[Math.floor(vals.length * 2 / 3)]);
          if (q2 > q1) {
            const P = (la, lb, label) => `<button type="button" class="lf-pill ${a === la && b === lb ? 'on' : ''}" data-lf="preset" data-a="${la ?? ''}" data-b="${lb ?? ''}">${label}</button>`;
            const f = (e) => `${lfFromEgp(e).toLocaleString()}`;
            presets = `<div class="lf-presets">${P(null, q1, t('priceUnder').replace('{p}', f(q1)))}${P(q1, q2, `${f(q1)} – ${f(q2)}`)}${P(q2, null, t('priceOver').replace('{p}', f(q2)))}</div>`;
          }
        }
        return `<section class="lf-sec" data-sec="price">${title}
          <div class="lf-price">
            <label><span>${t('minPriceLabel')}</span><div class="lf-money"><input type="number" inputmode="numeric" min="0" data-lf="min" value="${lfFromEgp(a)}" placeholder="0"><em>${this.esc(lfCur())}</em></div></label>
            <i class="lf-dash" aria-hidden="true">–</i>
            <label><span>${t('maxPriceLabel')}</span><div class="lf-money"><input type="number" inputmode="numeric" min="0" data-lf="max" value="${lfFromEgp(b)}" placeholder="∞"><em>${this.esc(lfCur())}</em></div></label>
          </div>${presets}</section>`;
      }
      const cur = sec.get();
      return `<section class="lf-sec">${title}<div class="lf-pills" role="radiogroup">${sec.options.map(o => `
        <button type="button" role="radio" aria-checked="${o.v === cur}" class="lf-pill ${o.v === cur ? 'on' : ''}" data-lf="opt" data-sec="${sec.key}" data-v="${this.esc(o.v)}">${o.icon ? `<i class="fa-solid ${o.icon}" aria-hidden="true"></i>` : ''}${this.esc(o.label)}</button>`).join('')}</div></section>`;
    }).join('');
    ov.innerHTML = `
      <div class="lf-sheet" role="document">
        <div class="lf-grab" aria-hidden="true"></div>
        <header class="lf-head"><h2 id="lfTitle">${t('filtersTitle')}</h2><button type="button" class="lf-close" aria-label="${t('ariaClose')}" onclick="lf.close()"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></header>
        <div class="lf-body">${body}</div>
        <footer class="lf-foot">
          <button type="button" class="lf-reset" onclick="lf.clearAll('${kind}')">${t('clearAll')}</button>
          <button type="button" class="lf-apply" onclick="lf.close()" id="lfApply"></button>
        </footer>
      </div>`;
    this.refreshSheetFooter();
  },
  refreshSheetFooter() {
    const kind = this.cur, b = document.getElementById('lfApply'); if (!kind || !b) return;
    const n = LF[kind].ui().filteredSorted().length;
    b.textContent = n ? t('showResultsBtn').replace('{n}', n) : t('noResultsShort');
    b.classList.toggle('is-empty', !n);
  },
  onClick(e) {
    const el = e.target.closest('[data-lf]'); if (!el || !this.cur) return;
    const kind = this.cur, secs = LF[kind].sections();
    if (el.dataset.lf === 'opt') {
      const sec = secs.find(s => s.key === el.dataset.sec); if (!sec) return;
      const raw = el.dataset.v, opt = sec.options.find(o => String(o.v) === raw);
      sec.set(opt ? opt.v : raw);
      this.drawSheet();
    } else if (el.dataset.lf === 'preset') {
      const sec = secs.find(s => s.kind === 'price');
      const a = el.dataset.a === '' ? null : Number(el.dataset.a), b = el.dataset.b === '' ? null : Number(el.dataset.b);
      const [ca, cb] = sec.get();
      if (ca === a && cb === b) sec.set(null, null); else sec.set(a, b);
      this.drawSheet();
    }
  },
  onInputPrice(e) {
    const el = e.target; if (!el.dataset || !el.dataset.lf || !/^(min|max)$/.test(el.dataset.lf) || !this.cur) return;
    clearTimeout(this._pt);
    this._pt = setTimeout(() => {
      const sec = LF[this.cur].sections().find(s => s.kind === 'price'); if (!sec) return;
      const ov = document.getElementById('lfSheet');
      const a = lfToEgp(ov.querySelector('[data-lf="min"]').value), b = lfToEgp(ov.querySelector('[data-lf="max"]').value);
      sec.set(a, b);
      ov.querySelectorAll('.lf-presets .lf-pill').forEach(p => p.classList.remove('on'));
    }, 220);
  },
};
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lf.cur) lf.close(); });

// refresh the toolbar (badge / chips / count) every time a list re-renders
(function () {
  const pairs = [['hotels', () => hotels], ['excursions', () => excursionsUi], ['transfers', () => transfersUi], ['restaurants', () => restaurantsUi], ['photographers', () => window.photographersUi]];
  const wrapAll = () => pairs.forEach(([kind, get]) => {
    const o = get(); const name = kind === 'restaurants' ? 'renderFull' : 'render';
    if (!o || o['__lf_' + name]) return;
    const orig = o[name].bind(o); o['__lf_' + name] = true;
    o[name] = function () { const r = orig(); try { lf.sync(kind); } catch (e) {} return r; };
  });
  window.DS_wrapListings = wrapAll;
})();

// ---- listing card (all four pages share it) ----
// o: { click, img, badge, rating, title, loc, meta:[[icon,text]], tags:[], from, price, per, cta }
function lcCard(o) {
  const e = lf.esc;
  return `
    <article class="lc${o.cls ? ' ' + o.cls : ''}"${dsBookable((/Page\('([^']+)'\)/.exec(o.click || '') || [])[1]) ? ' data-bk' : ''} onclick="${o.click}" tabindex="0" onkeydown="if(event.key==='Enter'){${o.click}}">
      <div class="lc-media">
        ${favBtn((/Page\('([^']+)'\)/.exec(o.click || '') || [])[1], 'lc-fav')}
        <img alt="" loading="lazy" src="${o.img}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'">
        <span class="lc-shade"></span>
        ${o.badge ? `<span class="lc-badge">${o.badge}</span>` : ''}
        ${o.rating ? `<span class="lc-rating"><i class="fa-solid fa-star" aria-hidden="true"></i>${e(o.rating)}${o.reviews ? `<small>(${e(o.reviews)})</small>` : ''}</span>` : ''}
      </div>
      <div class="lc-body">
        <h3 class="lc-title">${o.title}</h3>
        ${o.loc ? `<p class="lc-loc"><i class="fa-solid fa-location-dot" aria-hidden="true"></i><span>${o.loc}</span></p>` : ''}
        ${o.meta && o.meta.length ? `<ul class="lc-meta">${o.meta.filter(m => m && m[1]).map(m => `<li><i class="${m[0]}" aria-hidden="true"></i>${m[1]}</li>`).join('')}</ul>` : ''}
        ${o.tags && o.tags.length ? `<div class="lc-tags">${o.tags.slice(0, 3).map(x => `<span>${x}</span>`).join('')}</div>` : ''}
        <div class="lc-foot">
          <div class="lc-price"><small>${o.from || ''}</small><b>${o.price}</b>${o.per ? `<em>${o.per}</em>` : ''}</div>
          <span class="lc-cta">${o.cta}<i class="fa-solid fa-arrow-right rtl-flip" aria-hidden="true"></i></span>
        </div>
      </div>
    </article>`;
}


// ==================== DESKTOP HERO CARDS (www only; hidden by CSS on phones/tablets) ====================
function dhRender() {
  const feat = document.getElementById('dhFeat');
  if (!feat) return;
  ['dhFeat', 'dhStats', 'dhStory'].forEach(i => document.getElementById(i)?.classList.remove('sk'));   // desktop hero cards: shimmer placeholder -> real content
  const img = u => getImageUrl(u);
  const d = (CATALOG.destinations || [])[0];
  if (d) {
    feat.onclick = () => showDestinationPage(d.id);
    feat.innerHTML = `<img alt="" src="${img(d.image)}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'">
      <span class="dh-feat-shade"></span>
      <span class="dh-feat-body"><small>${esc(t('dhFeatured'))}</small><b>${esc(d.name)}</b></span>
      <span class="dh-arrow"><i class="fa-solid fa-arrow-right rtl-flip" aria-hidden="true"></i></span>`;
  }
  const stats = document.getElementById('dhStats');
  if (stats) {
    const revs = CATALOG.reviews || [];
    const avg = revs.length ? (revs.reduce((a, r) => a + (Number(r.rating) || 0), 0) / revs.length).toFixed(1) : '4.9';
    const n = (x) => (x && x > 0 ? x : '—');
    const rv = revs[0];
    stats.innerHTML = `<div class="dh-nums">
        <div><b>${n((CATALOG.excursions || []).length)}</b><span>${esc(t('dhStatExc'))}</span></div>
        <div><b>${n((CATALOG.destinations || []).length)}</b><span>${esc(t('dhStatDest'))}</span></div>
        <div><b>${avg}</b><span>${esc(t('dhStatRating'))}</span></div>
      </div>
      ${rv ? `<p class="dh-quote">“${esc(reviewTextPair(((CATALOG_RAW.reviews || [])[0] || {}).text, rv.nationality, I18N.get()).orig.slice(0, 110))}”</p><p class="dh-by">${reviewsHomeUi.avatar(rv, 'dh-by-av')}${esc(rv.name || '')}${reviewsHomeUi.country(rv)}</p>` : ''}`;
  }
  const story = document.getElementById('dhStory');
  const a = (CATALOG.articles || [])[0];
  if (story && a) {
    story.innerHTML = `<img alt="" src="${img(a.image)}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'">
      <span class="dh-feat-shade"></span>
      <span class="dh-play dh-play-lg"><i class="fa-solid fa-play" aria-hidden="true"></i></span>
      <span class="dh-feat-body"><small>${esc(t('dhStories'))}</small><b>${esc(a.title || '')}</b></span>`;
  }
}

// ==================== DESTINATIONS RENDERER ====================
const destinationsUi = {
  render() {
    dhRender();
    if (!SHOW_DESTINATIONS) return;
    const row = document.getElementById('destinationsRow');
    if (!row) return;
    row.innerHTML = CATALOG.destinations.map(d => {
      const imgSrc = getImageUrl(d.image);
      return `
        <div onclick="showDestinationPage('${d.id}')" class="destination-card cursor-pointer rounded-[18px] overflow-hidden shadow-lg">
          <img alt="" src="${imgSrc}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'" class="w-full h-full object-cover absolute inset-0">
          <div class="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/30 to-transparent"></div>
          <div class="absolute bottom-3 right-3 left-3 text-white">
            <p class="font-display font-bold text-base leading-tight">${d.name}</p>
          </div>
        </div>`;
    }).join('');
  }
};

// ==================== REVIEWS RENDERER ====================
const reviewsHomeUi = {
  // avatar: the guest's photo when there is one, otherwise a stable colour per name (same palette as the /reviews/ page)
  AV: [['#fb923c', '#ea580c'], ['#38bdf8', '#0369a1'], ['#34d399', '#047857'], ['#a78bfa', '#6d28d9'], ['#f472b6', '#be185d'], ['#fbbf24', '#b45309'], ['#2dd4bf', '#0f766e'], ['#f87171', '#b91c1c']],
  avatar(rv, cls) {
    const nm = String(rv.name || 'G').trim(), ini = esc([...nm][0] || 'G').toUpperCase();
    let h = 0; for (const ch of nm) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const c = this.AV[h % this.AV.length], photo = rv.avatar || rv.photo_url;
    return `<div class="${cls}"${photo ? '' : ` style="background:linear-gradient(135deg,${c[0]},${c[1]});color:#fff"`}>${photo ? `<img src="${esc(photo)}" alt="" loading="lazy" onerror="this.remove()">` : ini}</div>`;
  },
  country(rv) {
    const cc = String(rv.nationality || rv.country || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(cc)) return '';
    let n = cc;
    try { n = new Intl.DisplayNames([(typeof I18N !== 'undefined' && I18N.get) ? I18N.get() : 'en'], { type: 'region' }).of(cc) || cc; } catch {}
    return `<span class="rv-home-nat"><span aria-hidden="true">${typeof countryFlagEmoji === 'function' ? countryFlagEmoji(cc) : ''}</span>${esc(n)}</span>`;
  },
  guide: null,   // guide mode: general reviews (no booking) are shown first on the home page
  loadGuide() {
    if (!window.DS_GUIDE || this._gl) return; this._gl = true;
    apiFetch('/api/guide-reviews-home').then(d => { this.guide = (d && d.reviews) || []; this.render(); }).catch(() => { this._gl = false; });
  },
  render() {
    const row = document.getElementById('reviewsRow');
    if (!row) return;
    this.loadGuide();
    const lg = (typeof I18N !== 'undefined' && I18N.get) ? I18N.get() : 'en';
    if (!this._dl) { this._dl = true; loadDefaultReviews().then(d => { if (Array.isArray(d) && d.length) { this.db = d; this.render(); } }).catch(() => {}); }
    // real customer reviews have UUID ids; the built-in ones always come from the database (never from a cached catalog or the static file)
    const base = this.db ? (CATALOG_RAW.reviews || []).filter(r => /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(r.id))).concat(this.db) : (CATALOG_RAW.reviews || []);
    const all = (window.DS_GUIDE && this.guide ? this.guide : []).concat(base);
    this.list = all.slice(0, 5).map(rv => ({ ...rv, images: (rv.images && rv.images.length) ? rv.images : (rv.image ? [rv.image] : []) }));
    window.__reviewPhotoSets = window.__reviewPhotoSets || {};
    row.innerHTML = this.list.map((rv, i) => {
      const pair = reviewTextPair(rv.text, rv.nationality || rv.country, lg), more = (pair.orig || '').length > 90;
      window.__reviewPhotoSets['home_' + i] = rv.images;
      return `
      <div class="review-slide-card" onclick="reviewsHomeUi.open(${i})" role="button" tabindex="0" onkeydown="if(event.key==='Enter')reviewsHomeUi.open(${i})">
        <div class="rv-top flex items-center gap-3">
          ${this.avatar(rv, 'review-avatar-badge')}
          <div class="flex-1 min-w-0"><p class="text-sm font-semibold truncate"><bdi>${esc(rv.name || '')}</bdi></p>
            <div class="flex items-center gap-2 min-w-0"><div class="flex">${utils.renderStars(rv.rating)}</div>${this.country(rv)}</div></div>
        </div>
        <div class="rv-mid"><p class="rv-home-txt" dir="auto">${esc(pair.orig)}</p>
        ${more ? `<span class="rv-home-more">${esc(t('rvReadMore', 'Read more'))}</span>` : ''}</div>
        ${rv.images.length ? `<div class="rvp-photos n${Math.min(rv.images.length, 3)}">${rv.images.slice(0, 3).map((src, j) => `<button type="button" onclick="event.stopPropagation();openLightboxSet('home_${i}', ${j})" aria-label="Open photo"><img src="${esc(src)}" alt="" loading="lazy" onerror="this.remove()">${j === 2 && rv.images.length > 3 ? `<span>+${rv.images.length - 3}</span>` : ''}</button>`).join('')}</div>` : ''}
        <p class="text-[10px] font-semibold text-violet-500 truncate">${esc(localizeValue(rv.itemName, lg) || '')}</p>
      </div>`; }).join('');
  },
  // a review opens as a bottom sheet: full text (with Translate), every photo, who wrote it and what it is about
  open(i) {
    const rv = (this.list || [])[i]; if (!rv || document.getElementById('dsPick')) return;
    const lg = (typeof I18N !== 'undefined' && I18N.get) ? I18N.get() : 'en', pair = reviewTextPair(rv.text, rv.nationality || rv.country, lg);
    window.__reviewPhotoSets['home_' + i] = rv.images;
    const bg = document.createElement('div'); bg.id = 'dsPickBg'; bg.className = 'ds-pick-bg';
    const sh = document.createElement('div'); sh.id = 'dsPick'; sh.className = 'ds-pick rvs'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
    const dt = rv.createdAt || rv.date; let when = ''; try { if (dt) when = new Date(dt).toLocaleDateString(lg, { year: 'numeric', month: 'short', day: 'numeric' }); } catch {}
    sh.innerHTML = `<div class="ds-pick-grab"></div><div class="ds-pick-l rvs-body">
      <div class="rvs-head">${this.avatar(rv, 'review-avatar-badge')}<div class="min-w-0"><p class="rvs-nm"><bdi>${esc(rv.name || '')}</bdi></p><div class="flex items-center gap-2 flex-wrap"><div class="flex">${utils.renderStars(rv.rating)}</div>${this.country(rv)}${when ? `<span class="rvs-dt">${esc(when)}</span>` : ''}</div></div></div>
      ${reviewTextHtml('homesheet_' + i, pair, 'rvs-text')}
      ${rv.images.length ? `<div class="rvs-photos">${rv.images.map((src, j) => `<button type="button" onclick="openLightboxSet('home_${i}', ${j})" aria-label="Open photo"><img src="${esc(src)}" alt="" loading="lazy" onerror="this.parentNode.remove()"></button>`).join('')}</div>` : ''}
      ${rv.itemName ? `<div class="rvs-item"><i class="fa-solid fa-location-dot" aria-hidden="true"></i><span>${esc(localizeValue(rv.itemName, lg) || '')}</span></div>` : ''}
    </div>`;
    document.body.append(bg, sh);
    const close = () => { bg.classList.remove('on'); sh.classList.remove('on'); setTimeout(() => { bg.remove(); sh.remove(); }, 260); document.removeEventListener('keydown', key); };
    const key = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key); bg.onclick = close;
    requestAnimationFrame(() => { bg.classList.add('on'); sh.classList.add('on'); });
  }
};

// ==================== ARTICLES RENDERER ====================
const articlesUi = {
  shown: 2,                       // the home page starts with the two latest articles; "Show more" reveals two more each time
  step: 2,
  // newest first (by the article's date when it has one, otherwise the order of the journal list is kept)
  latest() {
    const ts = a => { const v = a.publishedAt || a.date || a.createdAt || a.updatedAt; const n = v ? Date.parse(v) : NaN; return isNaN(n) ? null : n; };
    return CATALOG.articles.map((a, i) => ({ a, i, t: ts(a) })).sort((x, y) => (y.t ?? -Infinity) - (x.t ?? -Infinity) || x.i - y.i).map(x => x.a);
  },
  more() { this.shown += this.step; this.render(); },
  render() {
    const row = document.getElementById('articlesRow');
    if (!row) return;
    // Mobile: compact horizontal list card. Desktop: switches to a proper
    // magazine-style grid (image on top, larger) via the CSS media query
    // on .article-card, with the row itself becoming a real grid at lg.
    row.className = 'space-y-4 lg:space-y-0 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-6';
    const all = this.latest(), list = all.slice(0, this.shown);
    row.innerHTML = list.map(a => `
      <div onclick="showArticlePage('${a.id}')" class="article-card cursor-pointer">
        <img alt="" src="${a.image}" class="article-card-img" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}'">
        <div class="article-card-body">
          <p class="font-display font-bold text-base mb-1 leading-snug line-clamp-2" style="color:var(--text-primary)">${a.title}</p>
          <p class="text-xs mb-2 line-clamp-2" style="color:var(--text-secondary)">${a.excerpt}</p>
          ${a.readTimeMinutes ? `<p class="text-[10px]" style="color:var(--text-secondary)"><i class="fa-regular fa-clock"></i> ${a.readTimeMinutes} min read</p>` : ''}
        </div>
      </div>`).join('');
    const more = document.getElementById('articlesMore');
    if (more) more.classList.toggle('hidden', all.length <= this.shown);
  }
};

// ==================== DESKTOP LAYOUT HELPER ====================
function applyDesktopLayout() {
  const isDesktop = window.DS_SITE !== 'app' && window.innerWidth >= 1024;   // the app site keeps its app layout on tablets too
  document.querySelectorAll('.bottom-nav, .sticky-home-header').forEach(el => {
    el.style.display = isDesktop ? 'none' : '';
  });
  document.querySelectorAll('.section-title').forEach(el => {
    el.className = 'section-title ' + (isDesktop ? 'text-4xl font-bold' : 'text-2xl font-bold');
  });
  if (isDesktop) {
    document.querySelector('.search-card')?.classList.add('max-w-4xl', 'mx-auto', 'p-8');
  } else {
    document.querySelector('.search-card')?.classList.remove('max-w-4xl', 'mx-auto', 'p-8');
  }
}

// ==================== CATEGORY VISIBILITY ====================
function applyCategoryVisibility() {
  const homeSections = {
    hotels: document.getElementById('featuredHotels'),
    excursions: document.getElementById('featuredExcursions'),
    restaurants: document.getElementById('restaurantsRow'),
    destinations: document.getElementById('destinationsRow'),
  };

  if (!SHOW_HOTELS && homeSections.hotels) homeSections.hotels.closest('.mb-8')?.style.setProperty('display', 'none', 'important');
  if (!SHOW_EXCURSIONS && homeSections.excursions) homeSections.excursions.closest('.mb-8')?.style.setProperty('display', 'none', 'important');
  if (!SHOW_RESTAURANTS && homeSections.restaurants) homeSections.restaurants.closest('.mb-8')?.style.setProperty('display', 'none', 'important');
  if (!SHOW_DESTINATIONS && homeSections.destinations) homeSections.destinations.closest('.mb-8')?.style.setProperty('display', 'none', 'important');
  if (!SHOW_TRANSFERS) {
    document.querySelectorAll('.banner-creative').forEach(el => {
      if (el.getAttribute('onclick')?.includes('transfers')) el.closest('.mb-8')?.style.setProperty('display', 'none', 'important');
    });
  }

  if (!SHOW_HOTELS) {   // favourites only exist for hotels
    document.getElementById('statFavoritesCard')?.remove();
    document.getElementById('profileStatsGrid')?.classList.replace('grid-cols-3', 'grid-cols-2');
  }
  document.documentElement.dataset.hotels = SHOW_HOTELS ? 'on' : 'off';   // CSS (.ds-hotels-ui) hides every hotel element in the static HTML until the admin enables hotels
  document.getElementById('drawerHotelsLink')?.classList.toggle('hidden', !SHOW_HOTELS);
  document.getElementById('desktopHotelsLink')?.classList.toggle('hidden', !SHOW_HOTELS);
  document.getElementById('footerHotelsLink')?.classList.toggle('hidden', !SHOW_HOTELS);
  document.getElementById('categoryTileHotels')?.classList.toggle('hidden', !SHOW_HOTELS);
  document.getElementById('categoryTileRestaurants')?.classList.toggle('hidden', !SHOW_RESTAURANTS);
  document.querySelectorAll('.drawer-link').forEach(link => {
    const onclick = link.getAttribute('onclick') || '';
    if (onclick.includes("nav.go('excursions')") && !SHOW_EXCURSIONS) link.style.display = 'none';
    if (onclick.includes("nav.go('packages')") && !SHOW_PACKAGES) link.style.display = 'none';
    if (onclick.includes("nav.go('transfers')") && !SHOW_TRANSFERS) link.style.display = 'none';
    if (onclick.includes("nav.go('restaurants')") && !SHOW_RESTAURANTS) link.style.display = 'none';
    if (onclick.includes("nav.go('nightlife')") && !SHOW_NIGHTLIFE) link.style.display = 'none';
    if (onclick.includes("nav.go('photographers')") && !SHOW_PHOTOGRAPHERS) link.style.display = 'none';
  });

  // Bottom bar is fixed: Reviews, Favorites, Home, Bookings, Notifications — it never lists sections, so nothing to switch here.

  if (!SHOW_HOTELS) document.getElementById('hotelsPage')?.remove();
  if (!SHOW_EXCURSIONS) document.getElementById('excursionsPage')?.remove();
  if (!SHOW_PACKAGES) { document.getElementById('packagesPage')?.remove(); document.getElementById('homePackages')?.remove(); }
  if (!SHOW_TRANSFERS) document.getElementById('transfersPage')?.remove();
  if (!SHOW_RESTAURANTS) document.getElementById('restaurantsPage')?.remove();
  if (!SHOW_NIGHTLIFE) document.getElementById('nightlifePage')?.remove();
  if (!SHOW_PHOTOGRAPHERS) document.getElementById('photographersPage')?.remove();
  if (!SHOW_DESTINATIONS) document.getElementById('destinationsPage')?.remove();
}

// ---- every tile / block / link the super admin can switch on or off (site settings -> "البلاطات والعناصر") ----
// key -> how to find its elements. q = CSS selector, up = hide the closest ancestor matching this instead, fn = custom finder.
// The admin screen (console/settings.js TILES) lists the same keys; workers/tests/tiles.test.mjs checks they stay identical.
const DS_TILES = {
  'hero-weather':        { q: '#wxCard' },
  'hero-cta':            { q: '.dh-cta' },
  'hero-search':         { q: '#searchCard' },
  'hero-card-featured':  { q: '#dhFeat' },
  'hero-card-stats':     { q: '#dhStats' },
  'hero-card-story':     { q: '#dhStory' },
  'home-categories':     { q: '.category-tile-grid', up: '.px-5.mb-8' },
  'home-cat-excursions': { q: '.category-tile[onclick*="excursions"]' },
  'home-cat-transfers':  { q: '.category-tile[onclick*="transfers"]' },
  'home-cat-restaurants':{ q: '.category-tile[onclick*="restaurants"]' },
  'home-cat-hotels':     { q: '.category-tile[onclick*="hotels"]' },
  'home-destinations':   { q: '#destinationsRow', up: '.mb-8' },
  'home-excursions':     { q: '#featuredExcursions', up: '.px-5.mb-8' },
  'home-packages':       { q: '#homePackages' },
  'home-hotels':         { q: '#featuredHotels', up: '.px-5.mb-8' },
  'home-transfer-promo': { q: '#transferPromoBanner', up: '.px-5.mb-8' },
  'home-restaurants':    { q: '#restaurantsRow', up: '.mb-8' },
  'home-photographers':  { q: '#photographersRow', up: '.mb-8' },
  'home-emergency':      { q: '#emergencySection' },
  'home-reviews':        { q: '#reviewsRow', up: '.mb-8' },
  'home-articles':       { q: '#articlesRow', up: '.px-5.mb-8' },
  'menu-bookings':       { q: '[data-page="bookings"], [onclick*="nav.go(\'bookings\')"]' },
  'menu-reviews':        { q: '[data-page="reviews"], [onclick*="nav.go(\'reviews\')"]' },
  'menu-notifications':  { q: '[data-page="notifications"]' },
  'menu-settings':       { q: '[data-page="settings"], [onclick*="nav.go(\'settings\')"]' },
  'menu-theme':          { q: '#themeSwitchDrawer' },
  'menu-language':       { q: '.lang-select', up: 'div' },
  'header-book-cta':     { q: '.dn-cta' },
  'footer-brand':        { q: '.footer-brand-col, .footer-tagline' },
  'footer-social':       { q: '.footer-social' },
  'footer-col-1':        { fn: () => [...document.querySelectorAll('.footer-desktop .footer-col:not(.footer-payment-col)')].slice(0, 1) },
  'footer-col-2':        { fn: () => [...document.querySelectorAll('.footer-desktop .footer-col:not(.footer-payment-col)')].slice(1, 2) },
  'footer-col-3':        { fn: () => [...document.querySelectorAll('.footer-desktop .footer-col:not(.footer-payment-col)')].slice(2, 3) },
  'footer-payment':      { q: '.footer-payment-col, .footer-payment-note' },
  'footer-legal':        { q: '.footer-legal-links' },
};
function applyTiles() {
  const tiles = (SITE_SET && SITE_SET.tiles) || {}, hidden = [];
  let css = document.getElementById('dsTileCss');
  if (!css) { css = document.createElement('style'); css.id = 'dsTileCss'; document.head.appendChild(css); }
  const rules = [];
  for (const [key, d] of Object.entries(DS_TILES)) {
    let els = [];
    try { els = d.fn ? d.fn() : [...document.querySelectorAll(d.q)]; } catch { /* bad selector: skip */ }
    if (d.up) els = els.map(e => e.closest(d.up) || e);
    els.forEach(e => { const have = (e.getAttribute('data-ds-tile') || '').split(' ').filter(Boolean); if (!have.includes(key)) { have.push(key); e.setAttribute('data-ds-tile', have.join(' ')); } });
    rules.push(`html[data-ds-hide~="${key}"] [data-ds-tile~="${key}"]{display:none!important}`);
    if (tiles[key] === false) hidden.push(key);
  }
  css.textContent = rules.join('\n');
  document.documentElement.setAttribute('data-ds-hide', hidden.join(' '));
}

// Hides (and, when switched back on, restores) EVERY link / tile / home block that points at a section the admin switched off —
// drawer, desktop nav, bottom nav, footer, home "view all" rows, journal story card, transfer promo. Safe to call again on every settings change.
function applySectionVisibility() {
  const on = { excursions: SHOW_EXCURSIONS, nightlife: SHOW_NIGHTLIFE, photographers: SHOW_PHOTOGRAPHERS, packages: SHOW_PACKAGES, transfers: SHOW_TRANSFERS, restaurants: SHOW_RESTAURANTS, destinations: SHOW_DESTINATIONS, journal: SHOW_JOURNAL, hotels: SHOW_HOTELS };
  const hide = (el, k, off) => { if (off) { if (el.dataset.dsHid !== k) { el.dataset.dsPrev = el.style.display; el.dataset.dsHid = k; } el.style.display = 'none'; } else if (el.dataset.dsHid === k) { el.style.display = el.dataset.dsPrev || ''; delete el.dataset.dsHid; delete el.dataset.dsPrev; } };
  for (const [k, shown] of Object.entries(on)) {
    if (k === 'hotels') continue;   // hotels have their own switches (ds-hotels-ui / hidden classes)
    document.querySelectorAll(`[onclick*="nav.go('${k}')"], [data-page="${k}"], a[href="/${k}/"]`).forEach(el => {
      if (el.dataset.slotHome && el.getAttribute('data-page') !== k) return;   // bottom-bar slot currently showing another section
      const wrap = el.matches('[data-i18n="viewAll"]') ? el.closest('.px-5.mb-8, .mb-8') : null;   // a "View all" button belongs to a whole home block
      hide(wrap || el, k, !shown);
    });
  }
  // whole home blocks / tiles that belong to a section (selector | ancestor to hide instead)
  const blocks = {
    excursions: ['#featuredExcursions|.px-5.mb-8'], transfers: ['#transferPromoBanner|.px-5.mb-8'], restaurants: ['#restaurantsRow|.mb-8', '#categoryTileRestaurants'], photographers: ['#photographersHome'],
    destinations: ['#destinationsRow|.mb-8', '.dh-btn-ghost[onclick*="destinationsRow"]'], journal: ['#articlesRow|.px-5.mb-8', '#dhStory'], packages: ['#homePackages'],
  };
  for (const [k, list] of Object.entries(blocks)) for (const spec of list) {
    const [q, up] = spec.split('|'); document.querySelectorAll(q).forEach(el => hide((up && el.closest(up)) || el, k, !on[k]));
  }
  const card = document.getElementById('searchCard');   // nothing left to search for -> no search card
  if (card) hide(card, 'search', !(on.excursions || on.transfers || on.hotels));
}

// ==================== INIT ====================
// Single startup sequence (previously duplicated across two files, which
// caused the catalog, bookings and profile to each load twice over the
// network on every page load).
document.addEventListener('DOMContentLoaded', async () => {
  await loadI18nDict();
  if (window.DS_SETTINGS_READY) { const st = await window.DS_SETTINGS_READY; if (st && st.value) applySiteSettings(st.value); }   // live site settings (sections, announcement, maintenance, contact)
  // keep the settings live: re-check when the tab regains focus (throttled inside DS_REFRESH_SETTINGS — no timers, no polling); apply only when something changed
  if (window.DS_REFRESH_SETTINGS) {
    let last = JSON.stringify(SITE_SET), busy = false;
    const tick = async () => { if (busy || document.hidden) return; busy = true; try { const st = await window.DS_REFRESH_SETTINGS(); const j = st && st.value ? JSON.stringify(st.value) : null; if (j && j !== last) {
        const was = JSON.parse(last || '{}'), now = st.value;
        last = j; applySiteSettings(st.value);   // announcement / maintenance / contact apply instantly
        if (JSON.stringify([was.sections, was.languages, was.site, was.mode]) !== JSON.stringify([now.sections, now.languages, now.site, now.mode])) dsUpdatedPill();   // (tiles apply instantly, no refresh needed)   // sections & languages rebuild the pages: offer a refresh instead of yanking the page
      } } finally { busy = false; } };
    document.addEventListener('visibilitychange', tick); window.addEventListener('focus', tick);
  }
  loadBookable().then(() => { if (window.DS_GUIDE) SHOW_TRANSFERS = (!guideOn() || dsBkKind('transfer')) && secFlag('transfers', window.DS_CONFIG.SHOW_TRANSFERS); });
  I18N.init();
  lf.mountAll(); DS_wrapListings();
  applyContactSettings(window.DS_CONFIG.CONTACT);
  THEME.init();
  initCurrency();
  populateCountryCodeSelect();
  populateNationalitySelect();

  if (window.SB) await SB.ready;   // restore / refresh the Supabase session before deciding what to show
  if (window.SB && SB.authLink) { const link = await SB.authLink; if (link) showAuthLinkScreen(link); }   // opened from an e-mail link: confirm / choose new password / expired

  if (auth.isLoggedIn() && !currentUser) {
    try {
      const stored = localStorage.getItem('ds_current_user');
      if (stored) currentUser = JSON.parse(stored);
    } catch {}
  }
  if (!auth.isLoggedIn() && currentUser) {   // a saved profile without a session = stale: forget it (otherwise the menu shows an account you can't log out of)
    currentUser = null;
    try { localStorage.removeItem('ds_current_user'); } catch {}
  }

  search.init();

  applyDesktopLayout();
  applyCategoryVisibility(); applySectionVisibility(); applyTiles();
  window.addEventListener('resize', applyDesktopLayout);

  if (typeof restoreUiState === 'function') restoreUiState();
  try { search.updatePaxDisplays(); lf.ctxChanged(); } catch (e) {}   // listing pages: strip + prices follow the searched dates / people
  search.switchTab(search.activeTab);   // card follows what restoreUiState brought back (dates, category, tab)
  enterApp();   // always: guests browse freely; log in / sign up is asked only when an action needs an account
  WX.init();
  if (typeof resumeSessionPayment === 'function') resumeSessionPayment();
});

document.addEventListener('submit', (e) => {
  if (e.target.closest('#authPage form')) { e.preventDefault(); handleAuthSubmit(e); }
});

// ==================== WEATHER (home hero) ====================
// Open-Meteo: free, no API key, CORS-enabled. Current conditions + today's high/low for Sharm El Sheikh, plus the sea temperature from its marine endpoint
// (optional — the card still shows without it). Last good answer is kept in localStorage (20 min) so the card paints instantly on the next page load.
const WX = {
  KEY: 'ds_weather_v1', FRESH_MS: 20 * 60 * 1000,
  LAT: 27.9158, LON: 34.33, SEA_LAT: 27.85, SEA_LON: 34.37,
  async fetchJson(url) { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); },
  async load() {
    const [w, m] = await Promise.allSettled([
      this.fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${this.LAT}&longitude=${this.LON}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=Africa%2FCairo&forecast_days=1`),
      this.fetchJson(`https://marine-api.open-meteo.com/v1/marine?latitude=${this.SEA_LAT}&longitude=${this.SEA_LON}&current=sea_surface_temperature&timezone=Africa%2FCairo`),
    ]);
    if (w.status !== 'fulfilled' || !w.value.current) throw new Error('weather unavailable');
    const c = w.value.current, d = w.value.daily || {};
    const sea = m.status === 'fulfilled' && m.value && m.value.current ? m.value.current.sea_surface_temperature : null;
    return { temp: c.temperature_2m, feels: c.apparent_temperature, hum: c.relative_humidity_2m, wind: c.wind_speed_10m, code: c.weather_code, day: c.is_day !== 0,
      hi: d.temperature_2m_max && d.temperature_2m_max[0], lo: d.temperature_2m_min && d.temperature_2m_min[0], sea: typeof sea === 'number' ? sea : null };
  },
  // WMO weather code -> [label key, FontAwesome icon (day), icon (night), tint]
  describe(code, day) {
    const pick = (key, d, n, tint) => ({ key, icon: day ? d : (n || d), tint: tint || '' });
    if (code === 0) return pick('wxClear', 'fa-sun', 'fa-moon');
    if (code === 1 || code === 2) return pick('wxPartly', 'fa-cloud-sun', 'fa-cloud-moon');
    if (code === 3) return pick('wxCloudy', 'fa-cloud', 'fa-cloud', 'is-grey');
    if (code === 45 || code === 48) return pick('wxFog', 'fa-smog', 'fa-smog', 'is-grey');
    if (code >= 51 && code <= 67 || code >= 80 && code <= 82) return pick('wxRain', 'fa-cloud-rain', 'fa-cloud-rain', 'is-grey');
    if (code >= 95) return pick('wxStorm', 'fa-cloud-bolt', 'fa-cloud-bolt', 'is-grey');
    return pick('wxCloudy', 'fa-cloud', 'fa-cloud', 'is-grey');
  },
  render(d) {
    const main = document.getElementById('wxMain'), stats = document.getElementById('wxStats'); if (!main || !stats) return;
    this.last = d; this.failed = false;   // kept so a language change can repaint the labels (see rerender)
    const n = (v) => Math.round(v), info = this.describe(d.code, d.day);
    main.innerHTML = `<div class="wx-pill"><span class="wx-icon ${info.tint || (d.day ? '' : 'is-night')}"><i class="fa-solid ${info.icon}" aria-hidden="true"></i></span>
      <span class="wx-temp" dir="ltr">${n(d.temp)}°C</span><span class="wx-sep" aria-hidden="true"></span><span class="wx-cond">${esc(t(info.key, 'Clear sky'))}</span></div>`;
    const cell = (icon, label, value) => `<span><i class="fa-solid ${icon}" aria-hidden="true"></i><span class="wx-sr">${esc(label)}</span><span dir="ltr">${value}</span></span>`;
    stats.innerHTML = [
      cell('fa-temperature-half', t('wxFeels', 'Feels like'), `${n(d.feels)}°`),
      cell('fa-droplet', t('wxHumidity', 'Humidity'), `${n(d.hum)}%`),
      cell('fa-wind', t('wxWind', 'Wind'), `${n(d.wind)} km/h`),
      d.sea != null ? cell('fa-water', t('wxSea', 'Sea'), `${n(d.sea)}°`) : '',
    ].join('');
  },
  // language switched (I18N.set -> refreshCatalogUI): repaint the condition / stat labels from the data we already have — no refetch
  rerender() { if (this.last) this.render(this.last); else if (this.failed) this.fail(); },
  fail() {
    const main = document.getElementById('wxMain'), stats = document.getElementById('wxStats'); if (!main || !stats) return;
    this.failed = true;
    main.innerHTML = `<p class="wx-off">${esc(t('wxUnavailable', 'Weather is unavailable right now'))}</p>`; stats.innerHTML = '';
  },
  async init() {
    if (!document.getElementById('wxCard')) return;
    let saved = null; try { saved = JSON.parse(localStorage.getItem(this.KEY) || 'null'); } catch {}
    if (saved && saved.d) { this.render(saved.d); if (Date.now() - (saved.t || 0) < this.FRESH_MS) return; }
    try {
      const d = await this.load(); this.render(d);
      try { localStorage.setItem(this.KEY, JSON.stringify({ t: Date.now(), d })); } catch {}
    } catch (e) { if (!(saved && saved.d)) this.fail(); }
  },
};

window.DS_renderWeather = () => WX.rerender();

// ==================== SKELETON GUARD ====================
// The list renderers run as soon as a page is activated — usually BEFORE the catalog has arrived. Without this they would paint
// "no results" and then jump to the real cards. Until window.__catalogReady (set in data.js) they do nothing, so the static skeleton
// markup in the HTML pages (class "sk") stays on screen; once the catalog is in, refreshCatalogUI() renders and replaces the skeletons.
(function () {
  const guard = (obj, name) => {
    const orig = obj && obj[name]; if (typeof orig !== 'function') return;
    obj[name] = function () { if (!window.__catalogReady) return; return orig.apply(this, arguments); };
  };
  guard(hotels, 'render'); guard(ui, 'renderFeaturedHotels');
  guard(excursionsUi, 'render'); guard(excursionsUi, 'renderFeatured'); guard(packagesUi, 'render'); guard(packagesUi, 'renderFeatured');
  guard(transfersUi, 'render');
  guard(restaurantsUi, 'renderFull'); guard(restaurantsUi, 'renderRow');
  guard(destinationsUi, 'render'); guard(reviewsHomeUi, 'render'); guard(articlesUi, 'render');
  guard(window, 'renderJournalPage');
})();

// ==================== EXPOSE GLOBALLY ====================
window.showTransferPage = showTransferPage;
window.closeTransferPage = closeTransferPage;
window.showExcursionPage = showExcursionPage;
window.closeExcursionPage = closeExcursionPage;
window.showHotelPage = showHotelPage;
window.closeHotelPage = closeHotelPage;
window.showRestaurantPage = showRestaurantPage;
window.closeRestaurantPage = closeRestaurantPage;
window.showDestinationPage = showDestinationPage;
window.closeDestinationPage = closeDestinationPage;
window.showArticlePage = showArticlePage;
window.closeArticlePage = closeArticlePage;
window.startTransferBooking = startTransferBooking;
window.startExcursionBooking = startExcursionBooking;
window.startBooking = startBooking;


// close the home search category list when tapping elsewhere
document.addEventListener('click', (e) => {
  if (!e.target.closest('#searchCategoryDropdown') && !e.target.closest('[onclick*="openCategoryDropdown"]')) search.closeCategoryDropdown();
});

document.addEventListener('keydown', (e) => { if (e.key === 'Escape') search.closeCategoryDropdown(); });


// ==================== SITE SETTINGS (from the admin console) ====================
function dsUpdatedPill() {
  if (document.getElementById('dsUpdPill')) return;
  const ar = (I18N.get && I18N.get()) === 'ar', b = document.createElement('button');
  b.id = 'dsUpdPill'; b.type = 'button'; b.textContent = ar ? 'الموقع اتحدّث — اضغط للتحديث ↻' : 'Site updated — tap to refresh ↻';
  b.style.cssText = 'position:fixed;z-index:99999;left:50%;bottom:18px;transform:translateX(-50%);background:#ff6a2b;color:#fff;border:0;border-radius:999px;padding:11px 20px;font:600 14px system-ui,sans-serif;box-shadow:0 8px 26px rgba(0,0,0,.35);cursor:pointer';
  b.onclick = () => location.reload(); document.body.appendChild(b);
}
function applySiteSettings(v) {
  SITE_SET = v || {};
  window.DS_GUIDE = guideOn(); document.documentElement.dataset.mode = window.DS_GUIDE ? 'guide' : 'full';
  SHOW_HOTELS = hotelsOn(); SHOW_EXCURSIONS = secFlag('excursions', window.DS_CONFIG.SHOW_EXCURSIONS); SHOW_PACKAGES = secFlag('packages', window.DS_CONFIG.SHOW_PACKAGES !== false);
  SHOW_TRANSFERS = (!guideOn() || dsBkKind('transfer')) && secFlag('transfers', window.DS_CONFIG.SHOW_TRANSFERS); SHOW_RESTAURANTS = secFlag('restaurants', window.DS_CONFIG.SHOW_RESTAURANTS); SHOW_NIGHTLIFE = secFlag('nightlife', window.DS_CONFIG.SHOW_NIGHTLIFE !== false); SHOW_PHOTOGRAPHERS = secFlag('photographers', window.DS_CONFIG.SHOW_PHOTOGRAPHERS !== false);
  SHOW_DESTINATIONS = secFlag('destinations', window.DS_CONFIG.SHOW_DESTINATIONS); SHOW_JOURNAL = secFlag('journal', window.DS_CONFIG.SHOW_JOURNAL !== false);
  applyContactSettings(window.DS_CONFIG.CONTACT);   // phone / e-mail / social links: Cloudflare variables (DS_CONTACT_*, DS_SOCIAL_*)
  dsOffCss(); applySectionVisibility(); applyTiles(); renderSiteBits();
}
const pick = (o) => (o && (o[I18N.get()] || o.en || o.ar || Object.values(o)[0])) || '';

function applyContactSettings(c) {
  if (!c || !Object.values(c).some(Boolean)) return;   // nothing configured: keep the page's built-in links
  const by = (label) => document.querySelectorAll(`.footer-social-btn[aria-label="${label}"]`);
  const set = (label, url) => by(label).forEach(a => { if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.style.display = ''; } else a.style.display = 'none'; });
  set('Instagram', c.instagram); set('Facebook', c.facebook); set('TikTok', c.tiktok); set('YouTube', c.youtube);
  const wa = String(c.whatsapp || '').replace(/\D/g, ''); set('WhatsApp', wa ? 'https://wa.me/' + wa : '');
  document.querySelectorAll('.footer-social').forEach(box => { if (c.youtube && !box.querySelector('[aria-label="YouTube"]')) box.insertAdjacentHTML('beforeend', `<a href="${c.youtube}" target="_blank" rel="noopener" class="footer-social-btn" aria-label="YouTube"><i class="fa-brands fa-youtube" aria-hidden="true"></i></a>`); });
  const setText = (a, icon, text) => { a.removeAttribute('data-i18n'); a.innerHTML = `${icon} `; a.appendChild(document.createTextNode(text)); };
  if (c.email) document.querySelectorAll('a[href^="mailto:"]').forEach(a => { a.href = 'mailto:' + c.email; const i = a.querySelector('i'); if (a.classList.contains('footer-contact-line')) setText(a, i ? i.outerHTML : '', c.email); else { a.removeAttribute('data-i18n'); const val = a.querySelector('.contact-info-value'); if (val) val.textContent = c.email; } });
  if (wa) document.querySelectorAll('a.contact-info-card').forEach(a => { if (a.querySelector('.fa-whatsapp')) { a.href = 'https://wa.me/' + wa; a.target = '_blank'; a.rel = 'noopener'; a.removeAttribute('data-i18n'); } });
  if (c.phone) document.querySelectorAll('.footer-contact-line').forEach(line => { if (line.tagName === 'P' && line.querySelector('.fa-location-dot') && !line.parentNode.querySelector('[data-site-phone]')) line.insertAdjacentHTML('beforebegin', `<a href="tel:${String(c.phone).replace(/[^\d+]/g, '')}" data-site-phone class="footer-contact-line"><i class="fa-solid fa-phone" aria-hidden="true"></i> ${c.phone}</a>`); });
}

// announcement bar + maintenance screen (re-rendered on language change by refreshCatalogUI)
function renderSiteBits() {
  const an = SITE_SET.announcement, host = document.body;
  let bar = document.getElementById('dsAnnounce');
  const txt = an && an.enabled ? pick(an.text) : '';
  if (txt && !sessionStorage.getItem('ds_ann_closed_' + txt.length)) {
    if (!bar) { bar = document.createElement('div'); bar.id = 'dsAnnounce'; host.prepend(bar); }
    bar.className = 'ds-announce ' + (an.tone || 'info');
    const msg = an.link ? `<a href="${an.link}" target="_blank" rel="noopener">${txt}</a>` : `<span>${txt}</span>`;
    bar.innerHTML = `${msg}<button type="button" aria-label="Close" onclick="this.parentNode.remove();try{sessionStorage.setItem('ds_ann_closed_${txt.length}','1')}catch(e){}">&times;</button>`;
  } else if (bar) bar.remove();

  const mt = SITE_SET.maintenance, preview = new URLSearchParams(location.search).get('preview') === '1';
  if (preview) { try { sessionStorage.setItem('ds_preview', '1'); } catch {} }
  const on = mt && mt.enabled && !sessionStorage.getItem('ds_preview');
  let ov = document.getElementById('dsMaintenance');
  if (on) {
    if (!ov) { ov = document.createElement('div'); ov.id = 'dsMaintenance'; host.appendChild(ov); }
    ov.innerHTML = `<div><div class="mt-ic">🛠️</div><h1>${t('maintenanceTitle')}</h1><p>${pick(mt.message) || ''}</p></div>`;
    document.documentElement.style.overflow = 'hidden';
  } else if (ov) { ov.remove(); document.documentElement.style.overflow = ''; }
}
window.DS_renderSiteBits = renderSiteBits;


// ---- bottom-sheet picker for the language <select> (drawer, settings): the native dropdown is never opened ----
(function () {
  const open = sel => {
    if (document.getElementById('dsPick')) return;
    const isLang = sel.classList.contains('lang-select');
    const cur = sel.value, tt = k => (typeof t === 'function' && t(k) !== k && t(k)) || null, esc2 = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const bg = document.createElement('div'); bg.id = 'dsPickBg'; bg.className = 'ds-pick-bg';
    const sh = document.createElement('div'); sh.id = 'dsPick'; sh.className = 'ds-pick'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
    const one = o => '<button type="button" class="ds-pick-o' + (o.value === cur ? ' on' : '') + '" data-v="' + esc2(o.value) + '"><span>' + esc2(o.textContent) + '</span><i class="fa-solid fa-check" aria-hidden="true"></i></button>';
    const kids = [...sel.children], total = sel.options.length;
    const list = kids.map(k => k.tagName === 'OPTGROUP' ? '<div class="ds-pick-g">' + esc2(k.label) + '</div>' + [...k.children].map(one).join('') : one(k)).join('');
    sh.innerHTML = '<div class="ds-pick-grab"></div><h3 class="ds-pick-t">' + esc2(isLang ? (tt('language') || 'Language') : (sel.dataset.sheet || (sel.id && document.querySelector('label[for="' + sel.id + '"]') ? document.querySelector('label[for="' + sel.id + '"]').textContent : '') || '')) + '</h3>' +
      (total > 12 ? '<input type="search" class="ds-pick-q" autocomplete="off" placeholder="' + esc2(tt('search') || 'Search') + '">' : '') + '<div class="ds-pick-l">' + list + '</div>';
    document.body.append(bg, sh);
    const close = () => { bg.classList.remove('on'); sh.classList.remove('on'); setTimeout(() => { bg.remove(); sh.remove(); }, 260); document.removeEventListener('keydown', key); };
    const key = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key); bg.onclick = close;
    const q = sh.querySelector('.ds-pick-q');
    if (q) q.oninput = () => { const v = q.value.trim().toLowerCase(); sh.querySelectorAll('.ds-pick-o').forEach(b => { b.style.display = !v || b.textContent.toLowerCase().includes(v) ? '' : 'none'; }); sh.querySelectorAll('.ds-pick-g').forEach(g => { let n = g.nextElementSibling, any = false; while (n && !n.classList.contains('ds-pick-g')) { if (n.style.display !== 'none') any = true; n = n.nextElementSibling; } g.style.display = any ? '' : 'none'; }); };
    sh.onclick = e => { const b = e.target.closest('.ds-pick-o'); if (!b) return; sel.value = b.dataset.v; close(); if (b.dataset.v !== cur) { if (isLang) I18N.set(b.dataset.v); else sel.dispatchEvent(new Event('change', { bubbles: true })); } };
    requestAnimationFrame(() => { bg.classList.add('on'); sh.classList.add('on'); });
  };
  window.DS_pickSelect = open;
  window.DS_openLangSheet = () => { const sel = document.querySelector('select.lang-select'); if (sel) open(sel); };   // the bottom-bar language button (guide mode)
  const go = e => { const sel = e.target.closest && e.target.closest('select.lang-select, select[data-sheet]'); if (sel) { e.preventDefault(); sel.blur(); open(sel); } };
  document.addEventListener('mousedown', go, true); document.addEventListener('touchstart', go, { capture: true, passive: false });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('select.lang-select, select[data-sheet]')) { e.preventDefault(); open(e.target); } }, true);
})();

// ---- www only: every listing page gets a photo banner (title, subtitle, breadcrumb) like the design ----
(function () {
  if (document.documentElement.getAttribute('data-site') !== 'www') return;
  let q = 0;
  const run = () => {
    q = 0;
    document.querySelectorAll('.page.active .listing-hero').forEach(h => {
      const inner = h.querySelector('.listing-hero-inner'); if (!inner) return;
      const title = inner.querySelector('.listing-title');
      if (!inner.querySelector('.lh-crumb') && title) {
        const home = (typeof t === 'function' && t('navHome') !== 'navHome' && t('navHome')) || 'Home';
        const c = document.createElement('nav'); c.className = 'lh-crumb'; c.setAttribute('aria-label', 'Breadcrumb');
        c.innerHTML = '<a onclick="nav.go(\'home\')"></a><i class="fa-solid fa-chevron-right" aria-hidden="true"></i><span></span>';
        c.firstChild.textContent = home; c.lastChild.textContent = title.textContent; inner.prepend(c);
      } else if (title) { const sp = inner.querySelector('.lh-crumb span'); if (sp && sp.textContent !== title.textContent) sp.textContent = title.textContent; }
      if (!h.style.getPropertyValue('--lh-img')) {
        const pg = h.closest('.page'), id = ((pg && pg.id) || '').toLowerCase();
        const map = [[/excurs|tour/, 'tours'], [/hotel/, 'hotels'], [/restaur/, 'restaurants'], [/night/, 'nightlife'], [/transfer/, 'transfers'], [/package|boat|sea/, 'sea']];
        const hit = map.find(m => m[0].test(id));
        h.style.setProperty('--lh-img', 'url("/img/scenes/' + (hit ? hit[1] : 'coast') + '.jpg")');
        h.style.setProperty('--lh-pos', ({ tours: '28%', nightlife: '30%', coast: '32%', transfers: '58%', sea: '62%', hotels: '58%', restaurants: '50%' })[hit ? hit[1] : 'coast'] || '40%');
      }
    });
  };
  const kick = () => { if (!q) q = setTimeout(run, 250); };
  new MutationObserver(kick).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('load', kick);
})();

// ---- live visitors: anonymous heartbeat (no cookie, no IP stored; the country comes from the CDN header on the server) ----
(function () {
  try {
    const cfg = window.DS_SUPABASE; if (!cfg || !cfg.url || !cfg.anonKey) return;
    if (navigator.doNotTrack === '1' || /^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname)) return;
    const site = document.documentElement.getAttribute('data-site') === 'www' ? 'www' : 'app';
    let sid = ''; try { sid = sessionStorage.getItem('ds_sid') || ''; } catch (e) {}
    if (!sid) { sid = (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); })); try { sessionStorage.setItem('ds_sid', sid); } catch (e) {} }
    const w = Math.min(screen.width || 1024, innerWidth || 1024), device = w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop';
    let ref = ''; try { const h = new URL(document.referrer).hostname; if (h && h !== location.hostname) ref = h; } catch (e) {}
    // country: Cloudflare answers /cdn-cgi/trace on every proxied domain ("loc=EG"); asked once per session. The server also reads its own CDN header and prefers it.
    let cc = ''; try { cc = sessionStorage.getItem('ds_cc') || ''; } catch (e) {}
    const geo = cc ? Promise.resolve() : fetch('/cdn-cgi/trace', { cache: 'no-store' }).then(r => r.text()).then(t => { const m = /^loc=([A-Z]{2})$/m.exec(t); if (m) { cc = m[1]; try { sessionStorage.setItem('ds_cc', cc); } catch (e) {} } }).catch(() => {});
    const ping = () => {
      if (document.hidden) return;
      fetch(cfg.url + '/functions/v1/track-visit', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey },
        body: JSON.stringify({ sid, site, path: location.pathname, lang: (document.documentElement.lang || navigator.language || '').slice(0, 2), device, ref, cc }) }).catch(() => {});
      ref = '';
    };
    geo.then(ping); setInterval(ping, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ping(); });
  } catch (e) { /* analytics must never break the page */ }
})();
