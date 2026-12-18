// ==================== SUPABASE BACKEND ====================
// Everything the pages used to ask the old workers for (accounts, profile, catalog,
// bookings, favorites, reviews, notifications, forms) now goes straight to Supabase.
// Security does NOT live here: the anon key below is public by design, and every rule is
// enforced by Row Level Security + RPCs in supabase/migrations/.
//
// It plugs in under the existing apiFetch('/api/...') calls, so the pages did not change.
// Payment endpoints (/api/kashier/*, /api/notify/*) still go to the payments worker —
// that worker holds the gateway secret and must be called with the Supabase token.
// ---- seller referral: ?ref=CODE on any page is remembered for 30 days and sent with the booking (the server validates it) ----
const DS_REF_KEY = 'ds_ref', DS_REF_DAYS = 30;
try {
  const r = new URLSearchParams(location.search).get('ref');
  if (r && /^[A-Za-z0-9]{4,12}$/.test(r)) localStorage.setItem(DS_REF_KEY, JSON.stringify({ c: r.toUpperCase(), t: Date.now() }));
} catch (e) { /* storage blocked: referral just isn't remembered */ }
// ---- marketing: ?utm_campaign=…&utm_source=…&utm_medium=… is remembered for 30 days and saved with the booking (data.utm = {c, s, m}) ----
const DS_UTM_KEY = 'ds_utm';
try {
  const q = new URLSearchParams(location.search), ok = (v) => (v || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 60);
  const c = ok(q.get('utm_campaign'));
  if (c) localStorage.setItem(DS_UTM_KEY, JSON.stringify({ c, s: ok(q.get('utm_source')), m: ok(q.get('utm_medium')), t: Date.now() }));
} catch (e) { /* storage blocked: attribution just isn't remembered */ }
function dsUtm() {
  try { const v = JSON.parse(localStorage.getItem(DS_UTM_KEY) || 'null'); return v && v.c && Date.now() - v.t < DS_REF_DAYS * 864e5 ? { c: v.c, s: v.s || '', m: v.m || '' } : null; } catch (e) { return null; }
}
function dsRefCode() {
  try { const v = JSON.parse(localStorage.getItem(DS_REF_KEY) || 'null'); return v && v.c && Date.now() - v.t < DS_REF_DAYS * 864e5 ? v.c : ''; } catch (e) { return ''; }
}
(function () {
  const cfg = window.DS_SUPABASE;
  if (!cfg || !cfg.url || !cfg.anonKey || !window.supabase) { window.SB = null; return; }

  const sb = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'ds_sb_session',
      // www + app share one login: ds-bridge.js keeps the session in cookies scoped to .discover-sharm.com
      ...(window.DS_SESSION_STORAGE ? { storage: window.DS_SESSION_STORAGE } : {}) },
  });

  // ---- photos: loaded from static hosting; if one is not there (yet), the content Worker serves it (and copies it over for next time) ----
  if (cfg.mediaBase && cfg.contentBase) {
    const pre = cfg.mediaBase + '/img/';
    document.addEventListener('error', (e) => {
      const el = e.target;
      if (!el || el.tagName !== 'IMG' || el.dataset.dsFb) return;
      const src = el.currentSrc || el.src || '';
      if (src.indexOf(pre) === 0) { el.dataset.dsFb = '1'; el.src = cfg.contentBase + '/img/' + src.slice(pre.length); }
    }, true);
  }

  // Static JSON on the media domain (catalog/, settings/) is cached by Cloudflare's CDN. Each folder has a tiny version.json ({ v: <content hash> }, rechecked every
  // few seconds); the file is then asked for as ...json?v=<hash>. A changed file = a new hash = a new URL, so no cache ever has to be purged. If the pointer is
  // missing (older deployment) the plain URL is used, exactly as before.
  async function mediaUrl(file) {
    const plain = `${cfg.mediaBase}/${file}`;
    try {
      const r = await fetch(`${cfg.mediaBase}/${file.split('/')[0]}/version.json?t=${Math.floor(Date.now() / 10000)}`, { cache: 'no-cache' });   // ?t= = a new URL every 10 s, so a long edge-cache rule can never freeze the pointer
      if (r.ok) { const j = await r.json(); if (j && /^[a-f0-9]{8,64}$/.test(String(j.v))) return `${plain}?v=${j.v}`; }
    } catch (e) { /* no pointer */ }
    return plain;
  }

  // ---- site settings (sections on/off, languages, announcement, maintenance, contact): public row, cached for instant next load ----
  (() => {
  const KEY = 'ds_site_settings', FRESH_MS = cfg.mediaBase ? 10 * 1000 : 2 * 60 * 1000;   // static copy (R2/CDN, no Worker, no database) is rechecked after 10 s; the Worker/database path after 2 min
  let cached = null; try { cached = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  // a copy younger than FRESH_MS is used as-is: browsing many pages makes ONE settings request
  const load = async () => {
    let res;
    if (cfg.mediaBase) {   // static copy published by the settings Worker on every save (no Worker call, no database)
      try { const r = await fetch(await mediaUrl('settings/settings.json')); if (r.ok) { const j = await r.json(); res = { value: j.value || {}, langs: j.langs || [], src: 'media' }; } } catch (e) { console.warn('[DS] settings: static copy unreachable (CORS / CSP?), using the Worker', e && e.message); }
    }
    if (res) { /* static copy answered */ }
    else if (cfg.settingsBase) {   // settings live in settings.json in the private GitHub data repo; the settings Worker serves them
      const r = await fetch(`${cfg.settingsBase}/settings`);
      if (!r.ok) throw new Error('settings ' + r.status);
      const j = await r.json(); res = { value: j.value || {}, langs: j.langs || [], src: 'worker' };
    } else {
      const [s, l] = await Promise.all([
        sb.from('site_settings').select('value').eq('id', 1).maybeSingle(),
        sb.from('ui_languages').select('code, name, native_name, dir, strings, sort_order').eq('enabled', true).order('sort_order'),
      ]);
      if (s.error && l.error) throw s.error;
      res = { value: (s.data && s.data.value) || {}, langs: l.data || [], src: 'database' };
    }
    res.t = Date.now(); console.info('[DS] settings loaded from', res.src);
    try { localStorage.setItem(KEY, JSON.stringify(res)); } catch {}   // (extra-language strings are ~20 KB each)
    return res;
  };
  // for the live refresher (frontend.js): hits the network only when the stored copy is older than FRESH_MS (so it can never spam); null = nothing new
  window.DS_REFRESH_SETTINGS = () => { try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && c.t && Date.now() - c.t < FRESH_MS) return Promise.resolve(null); } catch {} return load().catch(() => null); };
  if (cached && cached.t && Date.now() - cached.t < FRESH_MS) { window.DS_SETTINGS_READY = Promise.resolve(cached); return; }
  const fresh = load().catch(() => cached);
  // never hold the page for more than 2.5 s: use the cached copy if the network is slow
  window.DS_SETTINGS_READY = Promise.race([fresh, new Promise(r => setTimeout(() => r(cached), 2500))]);
})();

  // ---- session <-> the existing authToken/currentUser globals --------------------
  const TIERS_FALLBACK = 0;
  const toUser = (session, profile) => {
    const u = session.user, m = u.user_metadata || {};
    return {
      uid: u.id,
      email: u.email,
      displayName: (profile && profile.display_name) || m.name || m.full_name || (u.email || '').split('@')[0],
      photoURL: (profile && profile.avatar_url) || m.avatar_url || m.picture || null,
      phone: (profile && profile.phone) || m.phone || '',
      countryCode: (profile && profile.country_code) || m.countryCode || '',
      role: (profile && profile.role) || 'user',
      geniusLevel: (profile && profile.loyalty_tier) || TIERS_FALLBACK,
    };
  };

  const fail = (message, extra) => Object.assign(new Error(message), extra || {});
  const explain = (error) => {
    if (!error) return null;
    const msg = error.message || 'Request failed';
    if (error.details === 'price_changed' || msg === 'price_changed')
      return fail('السعر اتغيّر — حدّث الصفحة وحاول تاني (Price changed, please refresh)', { total: Number(error.hint), status: 409 });
    if (error.details === 'deposit_not_allowed') return fail('الحجز لليوم التالي أو لموعد أقرب لازم يتدفع بالكامل (Bookings for tomorrow or sooner must be paid in full)', { status: 409 });
    if (error.details === 'rate_limited') return fail('Too many requests — please wait a few minutes.', { status: 429 });
    if (error.code === '28000') return fail('Authentication failed', { status: 401 });
    if (error.code === '42501') return fail('Not allowed', { status: 403 });
    if (error.code === 'P0002') return fail('Not found', { status: 404 });
    if (error.code === '23505') return fail(msg, { status: 409 });
    return fail(msg, { status: error.status });
  };
  const run = async (promise) => {
    const { data, error } = await promise;
    if (error) throw explain(error);
    return data;
  };

  // ---- email links (confirm e-mail / reset password / change e-mail) ---------------
  // Supabase sends the visitor back here with tokens in the URL. We read them ourselves (detectSessionInUrl is off),
  // turn them into a session, strip them from the address bar, and report what happened so the page can show a proper
  // screen ("e-mail confirmed" / "choose a new password" / "link expired") instead of silently dropping the visitor on the site.
  const authLink = (async () => {
    const h = new URLSearchParams(location.hash.replace(/^#/, '')), q = new URLSearchParams(location.search);
    const g = (k) => h.get(k) || q.get(k);
    const flow = g('auth'), type = g('type');
    const hasToken = h.get('access_token') || q.get('code') || q.get('token_hash');
    const errMsg = g('error_description') || g('error');
    if (!hasToken && !errMsg) return null;
    const kindOf = () => (type === 'recovery' || flow === 'recovery') ? 'recovery' : (type === 'email_change' ? 'email_change' : 'confirmed');
    const clean = () => { ['access_token', 'refresh_token', 'expires_in', 'expires_at', 'token_type', 'type', 'error', 'error_code', 'error_description'].forEach(k => { h.delete(k); q.delete(k); }); q.delete('code'); q.delete('token_hash'); q.delete('auth');
      try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q.toString() : '') + (h.toString() ? '#' + h.toString() : '')); } catch (e) {} };
    try {
      if (errMsg) { const r = { kind: 'error', flow: kindOf(), message: String(errMsg).replace(/\+/g, ' '), code: g('error_code') || '' }; clean(); return r; }
      let error = null;
      if (h.get('access_token') && h.get('refresh_token')) ({ error } = await sb.auth.setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token') }));
      else if (q.get('code')) ({ error } = await sb.auth.exchangeCodeForSession(q.get('code')));
      else if (q.get('token_hash') && type) ({ error } = await sb.auth.verifyOtp({ token_hash: q.get('token_hash'), type }));
      const kind = kindOf(); clean();
      return error ? { kind: 'error', flow: kind, message: error.message, code: error.code || '' } : { kind };
    } catch (e) { clean(); return { kind: 'error', flow: kindOf(), message: (e && e.message) || 'Link failed', code: '' }; }
  })();

  // ---- ready: refresh an old session before the app boots ------------------------
  const ready = (async () => {
    try {
      await authLink;
      const { data } = await sb.auth.getSession();
      if (data.session) {
        authToken = data.session.access_token; localStorage.setItem('ds_auth_token', authToken);
        // signed in on the other site (or as someone else here): rebuild the profile this site shows
        if (!currentUser || currentUser.uid !== data.session.user.id) {
          try { currentUser = await sessionUser(data.session); localStorage.setItem('ds_current_user', JSON.stringify(currentUser)); } catch (e) { /* offline: the next call retries */ }
        }
      }
      else if (authToken) { authToken = null; localStorage.removeItem('ds_auth_token'); localStorage.removeItem('ds_current_user'); }
    } catch (e) { console.warn('session restore failed', e); }
  })();

  sb.auth.onAuthStateChange((event, session) => {
    if (session) { authToken = session.access_token; localStorage.setItem('ds_auth_token', authToken); }
    else if (event === 'SIGNED_OUT') { authToken = null; localStorage.removeItem('ds_auth_token'); }
  });

  const sessionUser = async (session) => {
    const { data: profile } = await sb.from('profiles')
      .select('display_name, avatar_url, phone, country_code, role, loyalty_tier, account_type').eq('id', session.user.id).maybeSingle();
    // guest accounts only: partner, seller, staff and admin accounts live in their own consoles
    if (profile && profile.account_type && profile.account_type !== 'guest') { try { await sb.auth.signOut(); } catch (e) { /* ignore */ } throw fail('This email belongs to a different account type. Please sign in with a guest account.', { status: 403 }); }
    return toUser(session, profile);
  };

  // ---- catalog ---------------------------------------------------------------------
  const PROPERTY_FILES = { 'hotels.json': 'hotel', 'excursions.json': 'excursion', 'packages.json': 'package', 'transfers.json': 'transfer', 'restaurants.json': 'restaurant', 'nightlife.json': 'nightlife', 'photographers.json': 'photographer' };
  // the built-in testimonials live in the database (site_content, kind 'testimonial') so the super admin controls them; the static file is only the safety net
  async function defaultReviewsDb() {
    const rows = await run(sb.from('site_content').select('id, data').eq('kind', 'testimonial').eq('published', true).order('sort_order').limit(500));
    return rows.map(r => ({ ...(r.data || {}), id: r.id }));
  }
  const CONTENT_FILES = { 'destinations.json': 'destination', 'articles.json': 'article', 'promoSlides.json': 'promo_slide', 'reviews.json': 'testimonial' };

  // Items live as JSON files in the private GitHub data repo; the content Worker serves the published ones (cfg.contentBase).
  // Without cfg.contentBase the pages keep reading the database copy (old behaviour).
  async function contentCatalog(name) {
    const r = await fetch(`${cfg.contentBase}/catalog/${name}.json`);
    if (!r.ok) throw fail('Catalog unavailable', { status: r.status });
    return await r.json();   // { updatedAt, items: [...] }
  }

  // The WHOLE public catalog in one request (all catalogs + live ratings + restaurant branches + home testimonials), answered from the
  // content Worker's edge cache. Replaces 6 Worker calls + 6 database queries that used to run on every page view.
  async function readBundle() {
    if (cfg.mediaBase) {   // static hosting: published the moment staff save; the browser rechecks it every few seconds (tiny 304 when unchanged)
      try { const sr = await fetch(await mediaUrl('catalog/bundle.json')); if (sr.ok) return await sr.json(); } catch (e) { /* not published yet / unreachable: ask the Worker */ }
    }
    const r = await fetch(`${cfg.contentBase}/catalog/bundle.json`);
    if (!r.ok) throw fail('Catalog unavailable', { status: r.status });
    return await r.json();   // { hotels, excursions, transfers, restaurants, destinations|null, articles|null, reviews|null }
  }

  // reviews of one item, edge-cached by the content Worker and kept 3 minutes in this tab (comparing items = no repeat requests)
  async function readReviews(id) {
    const key = 'ds_rv_' + id;
    try { const c = JSON.parse(sessionStorage.getItem(key) || 'null'); if (c && Date.now() - c.t < 3 * 60 * 1000) return c.d; } catch {}
    let rows;
    if (cfg.contentBase) {
      const r = await fetch(`${cfg.contentBase}/reviews/${encodeURIComponent(id)}.json`);
      if (!r.ok) throw fail('Reviews unavailable', { status: r.status });
      rows = (await r.json()).reviews || [];
    } else {
      rows = await run(sb.from('reviews').select('id, name, nationality, rating, comment, photo_url, images, owner_reply, created_at')
        .eq('property_id', id).eq('status', 'published').order('created_at', { ascending: false }).limit(50));
    }
    let list = rows.map(r => ({ id: r.id, name: r.name, nationality: r.nationality || '', rating: r.rating, comment: r.comment, photoURL: r.photo_url, images: r.images, reply: r.owner_reply, createdAt: r.created_at }));
    if (window.DS_GUIDE) {   // guide-only mode: general reviews (no booking needed) for this item come first
      try {
        const g = await run(sb.from('guide_reviews').select('id, name, nationality, rating, comment, photo_url, images, created_at')
          .eq('item_id', id).eq('status', 'published').order('created_at', { ascending: false }).limit(50));
        list = g.map(r => ({ id: r.id, name: r.name, nationality: r.nationality || '', rating: r.rating, comment: r.comment, photoURL: r.photo_url, images: r.images, reply: null, createdAt: r.created_at })).concat(list);
      } catch (e) { console.warn('guide reviews', e && e.message); }
    }
    const d = { reviews: list };
    try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch {}
    return d;
  }

  async function readCatalog(file) {
    if (PROPERTY_FILES[file]) {
      const isRest = PROPERTY_FILES[file] === 'restaurant';
      let rows;
      if (cfg.contentBase) {
        // the item content comes from GitHub (via the Worker); ratings are live numbers from customer reviews in the database
        const [cat, meta] = await Promise.all([
          contentCatalog(file.replace('.json', '')),
          run(sb.from('properties').select('id, rating_avg, rating_count').eq('kind', PROPERTY_FILES[file]).eq('status', 'published')).catch(() => []),
        ]);
        const m = new Map(meta.map(x => [x.id, x]));
        rows = (cat.items || []).map(item => ({ id: item.id, data: { ...item }, rating_avg: (m.get(item.id) || {}).rating_avg || 0, rating_count: (m.get(item.id) || {}).rating_count || 0 }));
      } else {
        rows = await run(sb.from('properties').select('id, data, rating_avg, rating_count')
          .eq('kind', PROPERTY_FILES[file]).eq('status', 'published').order('sort_order').order('created_at'));
      }
      let branches = {};   // restaurants: only branches the super admin approved are public (RLS enforces it too)
      if (isRest && rows.length) {
        try {
          (await run(sb.from('restaurant_branches').select('id, property_id, data').eq('status', 'approved').order('sort_order').order('created_at')))
            .forEach(b => { (branches[b.property_id] = branches[b.property_id] || []).push({ ...b.data, id: b.id }); });
        } catch (e) { /* branches table not migrated yet: no branches shown */ }
      }
      return rows.map(r => {
        const item = r.data;
        if (r.rating_count > 0) { item.rating = Number(r.rating_avg); item.reviews = r.rating_count; }   // live numbers beat the seeded ones
        if (isRest) item.branches = branches[r.id] || [];
        return item;
      });
    }
    if (file === 'reviews.json') {   // home page testimonials = REAL customer reviews (4★+ with a written comment) first, followed by the default reviews from the static file
      try {
        const rows = await run(sb.from('reviews').select('id, name, nationality, photo_url, images, rating, comment, created_at, properties!inner(id, name, kind, status)')
          .eq('status', 'published').eq('properties.status', 'published').gte('rating', 4).not('comment', 'is', null)
          .order('created_at', { ascending: false }).limit(40));
        const real = rows.filter(r => String(r.comment || '').trim().length >= 25).slice(0, 20)
          .map(r => ({ id: r.id, name: (r.name || '').trim() || 'Guest', nationality: r.nationality || '', avatar: r.photo_url || '', rating: r.rating, images: (Array.isArray(r.images) ? r.images : []).filter(u => /^https:\/\//.test(u)).slice(0, 4), text: String(r.comment).trim(), itemName: r.properties.name || '', section: r.properties.kind, itemId: r.properties.id || '' }));
        if (real.length) {   // real reviews first, the default ones after them (they are never hidden)
          let defaults = []; try { defaults = await defaultReviewsDb(); } catch {} if (!defaults.length) { try { const r = await fetch(`/data/reviews.json${window.DS_DATA_V ? '?v=' + window.DS_DATA_V : ''}`); if (r.ok) defaults = await r.json(); } catch {} }
          return real.concat(defaults);
        }
      } catch (e) { /* fall through to the static file */ }
    }
    if ((file === 'articles.json' || file === 'destinations.json') && cfg.contentBase) {   // journal posts + destinations: GitHub-backed; until they are exported, the bundled static file keeps the section alive
      try {
        const j = await contentCatalog(file === 'articles.json' ? 'journal' : 'destinations');
        if (!(j.fallback && !(j.items || []).length)) return j.items || [];
      } catch (e) { /* fall through to the static file */ }
    }
    if (file === 'reviews.json') { try { const d = await defaultReviewsDb(); if (d.length) return d; } catch (e) { /* static file below */ } }
    if (CONTENT_FILES[file]) {   // editorial content is static JSON (data/*.json), not a table
      const r = await fetch(`/data/${file}${window.DS_DATA_V ? '?v=' + window.DS_DATA_V : ''}`);
      if (!r.ok) throw fail('Unknown catalog file', { status: 404 });
      return await r.json();
    }
    throw fail('Unknown catalog file', { status: 404 });
  }

  // ---- the router: legacy endpoint -> Supabase ---------------------------------------
  async function handle(endpoint, options = {}) {
    const url = new URL(endpoint, 'http://x');
    const path = url.pathname;
    const method = (options.method || 'GET').toUpperCase();
    const body = options.body ? JSON.parse(options.body) : {};

    // --- public reads: no account involved
    if (path === '/api/catalog' && cfg.contentBase) return await readBundle();
    if (path === '/api/reviews' && method === 'GET') return await readReviews(url.searchParams.get('id'));
    if (path === '/api/default-reviews' && method === 'GET') { try { const d = await defaultReviewsDb(); if (d.length) return { reviews: d }; } catch (e) { /* fall back to the file */ } return { reviews: null }; }
    if (path === '/api/bookable' && method === 'GET') { try { return { map: (await run(sb.rpc('public_bookable'))) || {} }; } catch (e) { return { map: {} }; } }   // items whose owner has the booking system activated
    if (path === '/api/guide-reviews-home' && method === 'GET') {   // guide mode: newest published general reviews for the home page
      const g = await run(sb.from('guide_reviews').select('id, name, nationality, photo_url, images, rating, comment, item_kind, item_id, item_name, created_at')
        .eq('status', 'published').gte('rating', 4).order('created_at', { ascending: false }).limit(20));
      return { reviews: g.filter(r => String(r.comment || '').trim().length >= 25).map(r => ({ id: r.id, name: (r.name || '').trim() || 'Guest', nationality: r.nationality || '', avatar: r.photo_url || '', rating: r.rating, images: (Array.isArray(r.images) ? r.images : []).filter(u => /^https:\/\//.test(u)).slice(0, 4), text: String(r.comment).trim(), itemName: r.item_name || 'Discover Sharm', section: r.item_kind, itemId: r.item_id || '' })) };
    }

    const { data: { session } } = await sb.auth.getSession();
    const need = () => { if (!session) throw fail('Authentication failed', { status: 401 }); return session; };

    // --- catalog
    if (path === '/api/file') return { content: await readCatalog(url.searchParams.get('file')) };

    // --- accounts
    if (path === '/api/google-config') return { clientId: cfg.googleClientId || '' };
    if (path === '/api/auth/signin') {
      const { data, error } = await sb.auth.signInWithPassword({ email: body.email, password: body.password });
      if (error) throw fail(/invalid login/i.test(error.message) ? 'Wrong email or password' : error.message, { status: 401 });
      return { idToken: data.session.access_token, user: await sessionUser(data.session) };
    }
    if (path === '/api/auth/signup') {
      const { data, error } = await sb.auth.signUp({
        email: body.email, password: body.password,
        options: { emailRedirectTo: location.origin + '/?auth=confirm', data: { name: body.name, phone: body.phone || '', countryCode: body.countryCode || '' } },
      });
      if (error) throw fail(error.message, { status: 400 });
      if (!data.session) throw fail('Check your inbox: we sent you a link to confirm your email, then log in.', { status: 202, confirm: true });
      return { idToken: data.session.access_token, user: await sessionUser(data.session) };
    }
    if (path === '/api/auth/reset') {
      const { error } = await sb.auth.resetPasswordForEmail(body.email, { redirectTo: location.origin + '/?auth=recovery' });
      if (error) throw fail(error.message, { status: 400 });
      return { success: true };
    }
    if (path === '/api/auth/google') {
      const { data, error } = await sb.auth.signInWithIdToken({ provider: 'google', token: body.idToken });
      if (error) throw fail(error.message, { status: 401 });
      return { idToken: data.session.access_token, user: await sessionUser(data.session) };
    }

    // --- profile
    if (path === '/api/profile' && method === 'GET') {
      need();
      const p = await run(sb.from('profiles').select('*').eq('id', session.user.id).single());
      return { profile: {
        uid: p.id, email: p.email, displayName: p.display_name, phone: p.phone, countryCode: p.country_code, photoURL: p.avatar_url,
        role: p.role, loyaltyTier: p.loyalty_tier, stats: { completedBookings: p.completed_bookings, totalSpent: Number(p.total_spent) },
      } };
    }
    if (path === '/api/profile' && method === 'POST') {
      need();
      const patch = {}, src = body.profile || {};
      if ('displayName' in src) patch.display_name = String(src.displayName || '').slice(0, 120);
      if ('phone' in src) patch.phone = String(src.phone || '').slice(0, 30);
      if ('countryCode' in src) patch.country_code = String(src.countryCode || '').slice(0, 8);
      if (src.photoURL) {
        if (/^data:image\//.test(src.photoURL)) {            // avatars live in Storage, not in the table row
          // decode the data: URL by hand — fetch('data:…') is blocked by the page's CSP (connect-src), which made every upload fail with "Failed to fetch"
          const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(src.photoURL);
          if (!m) throw fail('Unsupported image', { status: 400 });
          const bin = atob(m[2]), bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const blob = new Blob([bytes], { type: m[1].toLowerCase() });
          const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
          const key = `${session.user.id}/avatar.${ext}`;
          await run(sb.storage.from('avatars').upload(key, blob, { upsert: true, contentType: blob.type, cacheControl: '3600' }));
          patch.avatar_url = `${sb.storage.from('avatars').getPublicUrl(key).data.publicUrl}?v=${Date.now()}`;
        } else if (/^https:\/\//.test(src.photoURL)) patch.avatar_url = src.photoURL;
      }
      if (Object.keys(patch).length) await run(sb.from('profiles').update(patch).eq('id', session.user.id));
      return { success: true, photoURL: patch.avatar_url };
    }

    // --- bookings
    if (path === '/api/user/bookings' && method === 'GET') {
      need();
      return { success: true, bookings: await run(sb.rpc('list_my_bookings', { p_limit: 200 })) };
    }
    if (path === '/api/user/bookings' && method === 'POST') {
      need();
      { const ref = dsRefCode(), utm = dsUtm(); return await run(sb.rpc('create_booking', { p: { ...body.booking, ...(ref ? { ref } : {}), ...(utm ? { utm } : {}) } })); }
    }
    if (path.startsWith('/api/hotels/booking/')) {
      need();
      const id = decodeURIComponent(path.split('/').pop());
      if (method === 'DELETE') return await run(sb.rpc('cancel_booking', { p_id: id, p_reason: body.reason || null }));
      const rows = await run(sb.rpc('list_my_bookings', { p_limit: 500 }));
      const b = rows.find(x => x.id === id);
      if (!b) throw fail('Booking not found', { status: 404 });
      return { success: true, booking: b };
    }

    if (path === '/api/user/guide-review-count' && method === 'GET') {
      need();
      const r = await sb.from('guide_reviews').select('id', { count: 'exact', head: true }).eq('user_id', session.user.id);
      return { count: r.count || 0 };
    }
    // --- favorites
    if (path === '/api/user/favorites' && method === 'GET') {
      need();
      const rows = await run(sb.from('favorites').select('property_id').eq('user_id', session.user.id));
      return { favorites: rows.map(r => r.property_id) };
    }
    if (path === '/api/user/favorites' && method === 'POST') {
      need();
      return { success: true, favorite: await run(sb.rpc('toggle_favorite', { p_property: body.itemId })) };
    }

    // --- reviews
    if (path === '/api/reviews' && method === 'POST') { need(); const out = await run(sb.rpc('submit_review', { p: body })); try { sessionStorage.removeItem('ds_rv_' + body.id); } catch {} return out; }

    // --- notifications
    if (path === '/api/notifications') {
      need();
      const rows = await run(sb.from('notifications').select('id, icon, title, msg, read_at, created_at').order('created_at', { ascending: false }).limit(50));
      return { notifications: rows.map(n => ({ id: n.id, icon: n.icon, title: n.title, msg: n.msg, read: !!n.read_at, createdAt: n.created_at })) };
    }

    if (path === '/api/notifications/read' && method === 'POST') {
      need();   // marks the user's own unread notifications as read (RLS + column grant allow read_at only); ids optional = all
      let q = sb.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
      if (Array.isArray(body.ids) && body.ids.length) q = q.in('id', body.ids);
      await run(q); return { success: true };
    }

    // --- public forms (guests allowed)
    if (path === '/api/push/subscribe' && method === 'POST') { need(); await run(sb.rpc('save_push_subscription', { p: body })); return { success: true }; }
    if (path === '/api/push/unsubscribe' && method === 'POST') { need(); await run(sb.rpc('delete_push_subscription', { p_endpoint: body.endpoint })); return { success: true }; }
    if (path === '/api/pricing') return await run(sb.rpc('public_pricing'));
    if (path === '/api/nightlife/availability') return await run(sb.rpc('nightlife_availability', { p_venue: url.searchParams.get('id') || '' }));   // tickets already taken per event (no personal data)
    if (path === '/api/contact') { await run(sb.rpc('submit_contact', { p_name: body.name, p_email: body.email, p_message: body.message })); return { success: true }; }
    if (path === '/api/seller-application') {
      need();
      if (method === 'POST') { const r = await run(sb.rpc('submit_seller_application', { p: body })); return { success: true, application: r }; }
      return { application: await run(sb.rpc('my_seller_application')) };
    }
    if (path === '/api/track' && method === 'POST') { try { await sb.rpc('track_restaurant', { p_id: String(body.id || ''), p_event: String(body.event || '') }); } catch (e) {} return { success: true }; }
    if (path === '/api/partner-application') { await run(sb.rpc('submit_partner_application', { p: body })); return { success: true }; }

    // --- payments + e-mail: the worker keeps the gateway secret; it receives the Supabase token
    if (path.startsWith('/api/kashier/') || path.startsWith('/api/notify/')) {
      const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
      if (session) headers.Authorization = `Bearer ${session.access_token}`;
      const res = await fetch(`${cfg.paymentsBase || ''}${endpoint}`, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) throw fail(data.error || 'Authentication failed', { status: 401 });
      if (!res.ok) throw fail(data.error || 'Request failed', { status: res.status });
      return data;
    }

    throw fail(`Unsupported endpoint ${path}`, { status: 404 });
  }

  window.SB = { client: sb, ready, authLink, handle, signOut: () => sb.auth.signOut(),
    updatePassword: async (password) => { const { error } = await sb.auth.updateUser({ password }); if (error) throw error; },
    resendConfirmation: async (email) => { const { error } = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin + '/?auth=signup' } }); if (error) throw error; } };
})();
