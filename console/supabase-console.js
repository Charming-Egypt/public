// ==================== SUPABASE BACKEND FOR THE CONSOLES ====================
// The owner panels (/owner/*) and the super-admin panel (/admin) keep their screens exactly as they were.
// Only DS.api() changes: instead of calling the old workers it reads/writes Supabase.
//   - reads go through tables with Row Level Security (an owner can only ever SELECT their own rows)
//   - every write that touches money, roles, ownership or publication goes through a database function
//     that re-checks who is calling (see supabase/migrations/)
// Creating a login for a new owner needs the service key, so that one call goes to the
// `admin-create-user` Edge Function (supabase/functions/admin-create-user).
(function () {
  const cfg = window.DS_SUPABASE;
  if (!cfg || !cfg.url || !cfg.anonKey || !window.supabase) return;

  const sb = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'ds_sb_session' },
  });

  window.DS_ACCESS_TOKEN = async () => (await sb.auth.getSession()).data.session?.access_token || '';   // used by DS.translate (console.js)
  // Items (hotels, excursions, transfers, restaurants, journal) are saved as JSON files in the private GitHub data repo by the content Worker
  // (cfg.contentBase). The Worker re-checks who is calling; the browser never sees a GitHub token. Without contentBase: the old database path below.
  const CB = String(cfg.contentBase || '').replace(/\/+$/, '');
  async function content(method, path, body) {
    const tok = (await sb.auth.getSession()).data.session?.access_token;
    if (!tok) throw Object.assign(new Error('انتهت الجلسة. يرجى تسجيل الدخول مجدداً'), { status: 401 });
    let r; try { r = await fetch(CB + path, { method, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }); }
    catch { throw Object.assign(new Error('تعذّر الاتصال بخدمة المحتوى. حاول مرة أخرى'), { status: 503 }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(AR[j.code] || j.error || 'فشل الطلب'), { status: r.status });
    return j;
  }
  // Site settings (+ extra interface languages) live in settings.json in the private GitHub data repo, served by the settings Worker.
  const SB_ = String(cfg.settingsBase || '').replace(/\/+$/, '');
  // which sections the super admin switched on (site settings → sections). Read from the same static copy the website uses (R2/CDN, no database), cached 60 s.
  let secCache = null;
  async function siteSections() {
    if (secCache && Date.now() - secCache.t < 60000) return secCache.v;
    let v = null;
    try {
      if (cfg.mediaBase) {
        const mb = String(cfg.mediaBase).replace(/\/+$/, ''), p = await (await fetch(`${mb}/settings/version.json?t=${Math.floor(Date.now() / 10000)}`, { cache: 'no-cache' })).json();
        v = ((await (await fetch(`${mb}/settings/settings.json?v=${encodeURIComponent(p.v)}`)).json()).value || {}).sections;
      } else if (SB_) v = (((await (await fetch(SB_ + '/settings')).json()) || {}).value || {}).sections;
      else { const r = await run(sb.from('site_settings').select('value').eq('id', 1).maybeSingle()); v = ((r && r.value) || {}).sections; }
    } catch { /* settings unreachable: keep everything visible except hotels */ }
    secCache = { t: Date.now(), v: v || {} }; return secCache.v;
  }
  const KIND_SECTION = { hotel: 'hotels', excursion: 'excursions', package: 'packages', nightlife: 'nightlife', photographer: 'photographers', transfer: 'transfers', restaurant: 'restaurants' };
  const sectionOn = (sec, kind) => { const k = KIND_SECTION[kind]; return k === 'hotels' ? sec.hotels === true : sec[k] !== false; };
  async function settingsApi(method, path, body) {
    const tok = (await sb.auth.getSession()).data.session?.access_token;
    if (!tok) throw Object.assign(new Error('انتهت الجلسة. يرجى تسجيل الدخول مجدداً'), { status: 401 });
    let r; try { r = await fetch(SB_ + path, { method, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }); }
    catch { throw Object.assign(new Error('تعذّر الاتصال بخدمة الإعدادات. حاول مرة أخرى'), { status: 503 }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'فشل الطلب'), { status: r.status });
    return j;
  }
  const KIND_OF_SCOPE = { trips: 'excursion', excursion: 'excursion', packages: 'package', package: 'package', nightlife: 'nightlife', night: 'nightlife', photographers: 'photographer', photographer: 'photographer', hotel: 'hotel', hotels: 'hotel', transfer: 'transfer', transfers: 'transfer', restaurant: 'restaurant', restaurants: 'restaurant' };   // owner pages pass CFG.key = trips | hotels | transfers
  const ROLE_OF_KIND = { hotel: 'hotels_owner', excursion: 'trips_owner', package: 'packages_owner', nightlife: 'nightlife_owner', photographer: 'photographers_owner', transfer: 'transfers_owner', restaurant: 'restaurants_owner' };
  const SITE_KIND = { destination: 'destination', article: 'article', review: 'testimonial', promoSlide: 'promo_slide' };
  const PROPERTY_TYPES = ['hotel', 'excursion', 'package', 'nightlife', 'photographer', 'transfer', 'restaurant'];
  const CATALOG_FILES = { 'hotels.json': 'hotel', 'excursions.json': 'excursion', 'packages.json': 'package', 'nightlife.json': 'nightlife', 'photographers.json': 'photographer', 'transfers.json': 'transfer', 'restaurants.json': 'restaurant',
    'destinations.json': 'destination', 'articles.json': 'article', 'promoSlides.json': 'promo_slide', 'reviews.json': 'testimonial' };

  const AR = {
    limit_reached: 'وصلت للحد الأقصى من العناصر المسموح بيه لحسابك',
    too_early: 'لم يحن موعد الخدمة بعد. يمكن تسجيل التنفيذ بعد الموعد',
    balance_due: 'لم يسدّد العميل المبلغ المتبقي بعد. يمكن تسجيل التنفيذ بعد السداد أونلاين',
    account_locked: 'طلبات الصرف متوقفة 24 ساعة بعد تغيير حساب الاستلام (حماية لحسابك)',
    price_changed: 'السعر اتغيّر',
    deposit_not_allowed: 'الحجوزات لغدٍ أو لتاريخ أقرب تتطلب الدفع الكامل، والعربون غير متاح',
    unavailable: 'هذه التواريخ غير متاحة للحجز',
  };
  const fail = (message, status) => Object.assign(new Error(message), { status });
  const explain = (e) => {
    if (!e) return null;
    if (e.code === '28000' || e.status === 401 || /JWT|not authenticated/i.test(e.message || '')) return fail('انتهت الجلسة. يرجى تسجيل الدخول مجدداً', 401);
    if (e.code === '42501') return fail('حسابك غير مخوّل بتنفيذ هذه العملية', 403);
    if (e.code === 'P0002') return fail('غير موجود', 404);
    if (AR[e.details]) return fail(AR[e.details], 409);
    if (e.code === '23505') return fail('موجود بالفعل', 409);
    return fail(e.message || 'فشل الطلب', e.status || 400);
  };
  const run = async (p) => { const { data, error } = await p; if (error) throw explain(error); return data; };
  const rpc = (name, args) => run(sb.rpc(name, args || {}));

  const absImg = (u) => /^\/img\//.test(u || '') ? String((window.DS_SITES && window.DS_SITES.www) || cfg.mediaBase || cfg.contentBase || '').replace(/\/+$/, '') + u : (u || '');   // the built-in testimonials point to /img/... on the public site (www)
  const nameOf = (v) => (v && typeof v === 'object') ? (v.en || v.ar || Object.values(v)[0] || '') : (v || '');
  const itemName = (b) => nameOf(b.hotelName || b.title || b.vehicleType);
  const iso = (v) => v || null;
  const pct = (f) => (f == null ? null : Math.round(Number(f) * 10000) / 100);
  const roleOf = (p) => p.role === 'super_admin' ? 'super_admin' : p.is_seller ? 'seller' : (ROLE_OF_KIND[(p.owner_kinds || [])[0]] || 'restaurants_owner');
  const withData = (r, extra) => ({ ...r.data, id: r.id, status: r.status, ...(r.rating_count > 0 ? { rating: Number(r.rating_avg) } : {}), ...(extra || {}) });

  // ---------- session ------------------------------------------------------------------------------
  let meCache = { t: 0, uid: null, v: null };       // one profile read per 30 s instead of one per click
  async function me() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { meCache = { t: 0, uid: null, v: null }; throw fail('انتهت الجلسة. يرجى تسجيل الدخول مجدداً', 401); }
    if (meCache.v && meCache.uid === session.user.id && Date.now() - meCache.t < 30000) return meCache.v;
    const p = await run(sb.from('profiles').select('id, display_name, email, role, owner_kinds, max_items, commission_rate, is_active, is_seller, seller_code, account_type').eq('id', session.user.id).single());
    if (!p.is_active) throw fail('الحساب موقوف', 403);
    meCache = { t: Date.now(), uid: session.user.id, v: { ...p, session } };
    return meCache.v;
  }

  // ---------- shared builders ---------------------------------------------------------------------------
  const accountView = (a) => a ? { method: a.method, ...a.details } : null;

  async function settings() {
    const s = await run(sb.from('platform_settings').select('*').eq('id', 1).single());
    return { rates: { hotel: pct(s.commission_hotel), excursion: pct(s.commission_excursion), transfer: pct(s.commission_transfer), package: pct(s.commission_package ?? s.commission_excursion), nightlife: pct(s.commission_nightlife ?? 0.1), photographer: pct(s.commission_photographer ?? 0.1) }, minPayout: Number(s.min_payout), gatewayFee: Math.round(Number(s.gateway_fee_rate || 0) * 10000) / 100, sellerRate: pct(s.seller_commission_rate ?? 0.02), gatewayFixed: Number(s.gateway_fixed_fee || 0), gatewayVat: Math.round(Number(s.gateway_fee_vat || 0) * 10000) / 100, raw: s };
  }

  async function financeFor(uid, kindForRate) {
    const sellerMode = !!(await run(sb.from('profiles').select('is_seller, role').eq('id', uid).single()).then(p => p.is_seller && p.role !== 'owner'));
    const [bal, payouts, adjustments, account, earned, st, prof] = await Promise.all([
      rpc('owner_balance', { p_owner: uid }),
      run(sb.from('payouts').select('id, amount, status, method, account, reference, note, requested_at, paid_at').eq('owner_id', uid).order('requested_at', { ascending: false }).limit(200)),
      run(sb.from('adjustments').select('amount, reason, created_at').eq('owner_id', uid).order('created_at', { ascending: false }).limit(200)),
      run(sb.from('payout_accounts').select('method, details, locked_until').eq('owner_id', uid).maybeSingle()),
      // a seller's "earnings" are his share of the commission on his bookings (owners: their own bookings)
      sellerMode ? rpc('seller_bookings', { p_seller: uid, p_limit: 1000 }) : run(sb.from('bookings').select('id, kind, created_at, service_date, check_in, subtotal, remaining_amount, pricing_model, commission_rate, commission_amount, owner_amount, earned_at, guest_name, hotelName:data->hotelName, title:data->title, vehicleType:data->vehicleType')
        .eq('owner_id', uid).not('earned_at', 'is', null).eq('earning_void', false).order('earned_at', { ascending: false }).limit(1000)),
      settings(),
      run(sb.from('profiles').select('commission_rate').eq('id', uid).single()),
    ]);
    const rate = sellerMode ? (prof.commission_rate != null ? pct(prof.commission_rate) : st.sellerRate) : prof.commission_rate != null ? pct(prof.commission_rate) : (st.rates[kindForRate] ?? 10);
    if (sellerMode) {
      const rows = earned.filter(r => r.earnedAt && !r.void);
      return { seller: true, summary: bal, rate, minPayout: st.minPayout, account: accountView(account), accountLockMs: account && account.locked_until ? Math.max(0, new Date(account.locked_until) - Date.now()) : 0,
        payouts: payouts.map(p => ({ id: p.id, amount: Number(p.amount), status: p.status, method: p.method, account: p.account ? { method: p.method, ...p.account } : null, reference: p.reference, note: p.note, requestedAt: p.requested_at, paidAt: p.paid_at, ownerUid: uid })),
        adjustments: adjustments.map(a => ({ amount: Number(a.amount), reason: a.reason, createdAt: a.created_at })),
        earnings: rows.map(r => ({ id: r.id, item: r.item, customer: r.customer, serviceDate: r.serviceDate, at: r.earnedAt, gross: Number(r.subtotal), rate: Number(r.rate), commission: Number(r.amount), net: Number(r.amount), share: Number(r.amount), onSite: 0 })) };
    }
    return {
      summary: bal, rate, minPayout: st.minPayout,
      account: accountView(account), accountLockMs: account && account.locked_until ? Math.max(0, new Date(account.locked_until) - Date.now()) : 0,
      payouts: payouts.map(p => ({ id: p.id, amount: Number(p.amount), status: p.status, method: p.method, account: p.account ? { method: p.method, ...p.account } : null, reference: p.reference, note: p.note, requestedAt: p.requested_at, paidAt: p.paid_at, ownerUid: uid })),
      adjustments: adjustments.map(a => ({ amount: Number(a.amount), reason: a.reason, createdAt: a.created_at })),
      earnings: earned.map(e => ({ id: e.id, item: itemName(e), customer: e.guest_name || '', serviceDate: e.check_in || e.service_date, at: e.earned_at,
        gross: Number(e.subtotal), commission: Number(e.commission_amount), rate: pct(e.commission_rate), net: Number(e.owner_amount),
        v2: e.pricing_model === 'v2', onSite: Number(e.remaining_amount || 0), share: Number(e.subtotal) - Number(e.commission_amount) })),
    };
  }

  async function listReviews(scope, who) {
    let q = sb.from('reviews').select('id, rating, name, comment, photo_url, images, owner_reply, replied_at, created_at, status, property_id, properties(kind, name, owner_id)')
      .order('created_at', { ascending: false }).limit(500);
    if (scope !== 'admin') q = q.not('properties', 'is', null).eq('properties.owner_id', who.id).eq('properties.kind', KIND_OF_SCOPE[scope]);
    const rows = await run(q);
    let guide = [];
    if (scope === 'admin') {   // guide-mode reviews (no booking): pending ones first, so the admin can approve / hide / delete
      try { guide = (await rpc('admin_list_guide_reviews')).map(r => ({ id: r.id, type: 'guide:' + r.item_kind, itemId: r.item_id || 'platform', itemName: r.item_name || 'Discover Sharm', rating: r.rating, name: r.name, comment: r.comment, photoURL: r.photo_url, images: r.images || [], createdAt: r.created_at, guide: true, status: r.status })); } catch (e) { console.warn('guide reviews', e && e.message); }
    }
    let defaults = [];
    if (scope === 'admin') {   // the built-in testimonials shown on the home page (site_content) — managed here as well
      try { defaults = (await run(sb.from('site_content').select('id, data, published').eq('kind', 'testimonial').order('sort_order').limit(500))).map(r => { const d = r.data || {}; return { id: r.id, type: 'default:' + (d.section || 'other'), itemId: d.itemId || r.id, itemName: nameOf(d.itemName) || 'Discover Sharm', rating: d.rating || 5, name: d.name || '', comment: typeof d.text === 'string' ? d.text : nameOf(d.text), photoURL: absImg(d.avatar), images: (Array.isArray(d.images) && d.images.length ? d.images : (d.image ? [d.image] : [])).map(absImg), createdAt: d.date || '', isDefault: true }; }); } catch (e) { console.warn('default reviews', e && e.message); }
    }
    return guide.concat(defaults).concat(rows.filter(r => scope === 'admin' || r.status === 'published').map(r => ({
      status: r.status, id: r.id, type: (r.properties || {}).kind || 'other', itemId: r.property_id, itemName: (r.properties || {}).name || '—', rating: r.rating, name: r.name, comment: r.comment,
      photoURL: r.photo_url, images: r.images || [], createdAt: r.created_at,
      ...(r.owner_reply ? { reply: { text: r.owner_reply, byName: who.display_name || '', at: r.replied_at } } : {}),
    })));
  }

  const BRANCH_COLS = 'id, property_id, status, data, admin_note, created_at, sort_order';
  const branchOut = (r) => ({ ...r.data, id: r.id, propertyId: r.property_id, status: r.status, adminNote: r.admin_note || '', createdAt: r.created_at, restaurant: nameOf((r.properties && r.properties.data || {}).name) });

  // ---------- the router ----------------------------------------------------------------------------------------
  async function api(CFG, path, o = {}) {
    const url = new URL(path, 'http://x'), seg = url.pathname.split('/').filter(Boolean), method = (o.method || 'GET').toUpperCase();
    let body = o.body || {};
    const scope = CFG.key;                       // 'admin' | 'trips' | 'hotel' | 'transfer'
    const kind = KIND_OF_SCOPE[scope];
    let who = await me();
    const isAdmin = who.role === 'super_admin';
    const [a, b, c, d] = seg;

    if (a === 'langs' && SB_) { const j = await (await fetch(SB_ + '/settings')).json().catch(() => ({})); return { languages: (j.langs || []).map(l => ({ code: l.code, nativeName: l.native_name })) }; }
    if (a === 'langs') { const rows = await run(sb.from('ui_languages').select('code, native_name').eq('enabled', true).order('sort_order')); return { languages: rows.map(r => ({ code: r.code, nativeName: r.native_name })) }; }

    if (a === 'me') {
      if (scope === 'admin') { if (!isAdmin) throw fail('هذا الحساب ليس حساب مدير عام', 403); return { uid: who.id, name: who.display_name, email: who.email, role: 'super_admin' }; }
      if (scope === 'staff') {
        const sm = await rpc('staff_me');
        if (!sm || !(sm.permissions || []).length) throw fail('هذا الحساب غير مسجّل كموظف', 403);
        return { uid: who.id, name: who.display_name, email: who.email, role: 'staff', staffRole: sm.role_key, permissions: sm.permissions, super: !!sm.super, noSide: true };
      }
      if (scope === 'seller') {
        if (who.account_type === 'seller' && !who.is_seller) return { applicant: true, kind: 'seller', uid: who.id, name: who.display_name, email: who.email, role: 'applicant', noSide: true, meta: (await sb.auth.getUser()).data.user?.user_metadata || {} };   // a seller account whose application is not approved yet
        if (!who.is_seller) throw fail('هذا الحساب غير مسجّل كسيلر', 403);
        const st = await settings();
        return { uid: who.id, name: who.display_name, email: who.email, role: 'seller', code: who.seller_code, rate: who.commission_rate != null ? pct(who.commission_rate) : st.sellerRate, sites: window.DS_SITES || {}, noSide: true };
      }
      if (who.role === 'user' && who.account_type === 'partner') {   // approved but never promoted (older approvals): promote now, then re-read the profile
        let fixed = false; try { fixed = !!(await rpc('claim_approved_application')); } catch (e) { console.warn('claim_approved_application', e && e.message); }
        if (fixed) { meCache = { t: 0, uid: null, v: null }; who = await me(); }
      }
      if (who.role === 'user' && who.account_type === 'partner' && ['hotel', 'excursion', 'transfer', 'restaurant', 'nightlife', 'photographer', 'package'].includes(kind)) {
        // anyone can open an owner account: no application any more — the account becomes an owner of this section at once
        // (items still need the super admin's approval; the BOOKING system is a separate request with documents, see 'activation')
        try { await rpc('claim_owner', { p_kind: kind, p_business: null }); } catch (e) { console.warn('claim_owner', e && e.message); }
        meCache = { t: 0, uid: null, v: null }; who = await me();
      }
      if (who.role !== 'owner' || !(who.owner_kinds || []).includes(kind)) throw fail('هذا الحساب غير مسجّل كشريك لهذا النوع', 403);
      const { count } = await sb.from('properties').select('id', { count: 'exact', head: true }).eq('owner_id', who.id).eq('kind', kind).neq('status', 'archived');
      return { uid: who.id, name: who.display_name, email: who.email, role: ROLE_OF_KIND[kind], maxItems: who.max_items ?? (['hotel', 'restaurant', 'nightlife', 'photographer'].includes(kind) ? 1 : null), itemCount: count || 0, hasReviews: true };
    }

    if (a === 'activation' && scope !== 'admin' && scope !== 'seller' && scope !== 'staff') {   // the owner's "activate the booking system" request (documents → super admin)
      if (method === 'POST') return await rpc('submit_booking_activation', { p: body }).then(() => ({ success: true }));
      return { activation: await rpc('my_booking_activation') };
    }
    if (a === 'application' && scope === 'seller') {   // the seller application, filled inside the seller console
      if (method === 'POST') return await rpc('submit_seller_application', { p: body }).then(() => ({ success: true }));
      return { application: await rpc('my_seller_application') };
    }
    if (a === 'application' && scope !== 'admin') {   // the partner application, filled inside the owner console
      if (method === 'POST') return await rpc('submit_owner_application', { p: { ...body, kind } }).then(() => ({ success: true }));
      return { application: await rpc('my_owner_application', { p_kind: kind }) };
    }

    if (a === 'upload' && method === 'POST' && CB) return content('POST', '/upload', { image: body.image, cat: window.DS_UPLOAD_CAT || kind || 'excursion' });
    if (a === 'upload' && method === 'POST') {
      const blob = await (await fetch(body.image)).blob();
      const key = `${who.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
      await run(sb.storage.from('listing-media').upload(key, blob, { contentType: blob.type, cacheControl: '31536000' }));
      return { url: sb.storage.from('listing-media').getPublicUrl(key).data.publicUrl };
    }

    // ===== seller desk: book for a walk-in customer from the dashboard (price + booking are both decided by the database) =====
    if (a === 'desk' && scope === 'seller') {
      if (!who.is_seller) throw fail('غير مسموح', 403);
      if (b === 'catalog') {
        let rows = await run(sb.from('properties').select('id, kind, data').eq('status', 'published').in('kind', ['hotel', 'excursion', 'package', 'transfer']).limit(1000));
        const sec = await siteSections(); rows = rows.filter(r => sectionOn(sec, r.kind));   // a section the admin switched off disappears from the seller desk too
        return { items: rows.map(r => ({ id: r.id, kind: r.kind, name: nameOf(r.data?.hotelName || r.data?.title || r.data?.name || r.data?.vehicleType) || r.id, data: r.data || {} })) };
      }
      if (b === 'status') return { status: await rpc('seller_desk_status') };
      if (b === 'quote' && method === 'POST') return { price: await rpc('seller_quote', { p: body }) };
      if (b === 'book' && method === 'POST') return await rpc('create_booking', { p: body });
    }

    // ===== notifications (owner consoles): the signed-in user's own rows; RLS + column grant allow read_at only =====
    if (a === 'notifications') {
      if (b === 'read' && method === 'POST') {
        let q = sb.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
        if (body && Array.isArray(body.ids) && body.ids.length) q = q.in('id', body.ids);
        await run(q); return { success: true };
      }
      if (b && method === 'DELETE') { await run(sb.from('notifications').delete().eq('id', b)); return { success: true }; }
      const rows = await run(sb.from('notifications').select('id, icon, title, msg, read_at, created_at').order('created_at', { ascending: false }).limit(100));
      return { notifications: rows.map(n => ({ id: n.id, icon: n.icon, title: n.title, msg: n.msg, read: !!n.read_at, createdAt: n.created_at })) };
    }

    // ===== bookings (owner + admin) =====
    if (a === 'bookings' && scope === 'seller') {
      if (!who.is_seller) throw fail('غير مسموح', 403);
      return { bookings: await rpc('seller_bookings', { p_limit: 1000 }) };
    }
    if (a === 'bookings') {
      if (!b && method === 'GET') {
        const bookings = (isAdmin && scope === 'admin') || scope === 'staff'
          ? await rpc('admin_list_bookings', { p_status: url.searchParams.get('status') || null, p_kind: url.searchParams.get('type') || null, p_owner: url.searchParams.get('owner') || null, p_limit: 300 })
          : (await rpc('list_incoming_bookings', { p_limit: 300 })).filter(x => !kind || x.type === kind);
        return { bookings };
      }
      const id = decodeURIComponent(b || '');
      if (c === 'cancel' && method === 'POST' && scope !== 'staff') { await rpc('cancel_booking', { p_id: id, p_reason: body.reason || null }); return { success: true }; }
      if (method === 'PUT') {
        if ((scope === 'admin' || scope === 'staff') && body.status) await rpc('admin_set_booking_status', { p_id: id, p_status: body.status, p_note: body.adminNote ?? null });
        if (scope !== 'staff' && ('ownerStatus' in body || 'ownerNote' in body)) await rpc('owner_update_booking', { p_id: id, p_owner_status: body.ownerStatus ?? null, p_note: body.ownerNote ?? null });
        return { success: true };
      }
      if (method === 'DELETE' && scope !== 'staff') { await rpc('admin_delete_booking', { p_id: id }); return { success: true }; }
    }

    // ===== reviews =====
    if (a === 'reviews') {
      if (!b && method === 'GET') return { reviews: await listReviews(scope, who) };
      // admin: /reviews/<type>/<itemId>/<id>[/reply]   owner: /reviews/<itemId>/<id>[/reply]
      const rid = decodeURIComponent((scope === 'admin' ? seg[3] : seg[2]) || '');
      const tail = scope === 'admin' ? seg[4] : seg[3];
      if (scope === 'admin' && decodeURIComponent(seg[1] || '').startsWith('default:') && !tail && method === 'DELETE') { await run(sb.from('site_content').delete().eq('kind', 'testimonial').eq('id', rid)); return { success: true }; }
      if (scope === 'admin' && decodeURIComponent(seg[1] || '').startsWith('guide:')) {   // guide reviews: approve / hide / delete
        if (tail === 'status' && method === 'PUT') { await rpc('admin_set_guide_review_status', { p_id: rid, p_status: body.status }); return { success: true }; }
        if (!tail && method === 'DELETE') { await rpc('admin_delete_guide_review', { p_id: rid }); return { success: true }; }
      }
      if (tail === 'reply' && method === 'PUT') { await rpc('owner_reply_review', { p_id: rid, p_reply: body.text || '' }); return { reply: { text: body.text, byName: who.display_name || '', at: new Date().toISOString() } }; }
      if (tail === 'reply' && method === 'DELETE') { await rpc('owner_reply_review', { p_id: rid, p_reply: '' }); return { success: true }; }
      if (!tail && method === 'DELETE') { await rpc('admin_set_review_status', { p_id: rid, p_status: 'hidden' }); return { success: true }; }
    }

    // ===== owner finance =====
    if (scope !== 'admin') {
      if (a === 'finance') return await financeFor(who.id, kind);
      if (a === 'payout-account' && method === 'PUT') {
        const details = body.method === 'bank' ? { bank: body.bank } : { instapay: body.instapay };
        const cur = await run(sb.from('payout_accounts').select('owner_id').eq('owner_id', who.id).maybeSingle());
        if (cur) await run(sb.from('payout_accounts').update({ method: body.method, details }).eq('owner_id', who.id));
        else await run(sb.from('payout_accounts').insert({ owner_id: who.id, method: body.method, details }));
        return { success: true };
      }
      if (a === 'payouts' && method === 'POST') { await rpc('request_payout', { p_amount: Number(body.amount) }); return { success: true }; }
      if (a === 'payouts' && method === 'DELETE') { await rpc('cancel_payout', { p_id: decodeURIComponent(b) }); return { success: true }; }

      if (a === 'stats' && kind === 'restaurant') return await rpc('owner_restaurant_stats', { p_days: Number(decodeURIComponent(b || '')) || 30 });

      // ===== restaurant / café branches (owner side; every change goes back to "pending" for the super admin) =====
      if (a === 'branches' && kind === 'restaurant') {
        const clean = (v) => { const x = { ...v }; ['id', 'status', 'propertyId', 'adminNote', 'createdAt', 'restaurant'].forEach(k => delete x[k]); return x; };
        if (!b && method === 'GET') return { branches: (await run(sb.from('restaurant_branches').select(BRANCH_COLS + ', properties(data)').eq('owner_id', who.id).order('created_at', { ascending: true }))).map(branchOut) };
        if (!b && method === 'POST') { const row = await run(sb.from('restaurant_branches').insert({ property_id: body.propertyId, data: clean(body) }).select('id').single()); return { success: true, id: row.id }; }
        const bid = decodeURIComponent(b);
        if (method === 'PUT') { await run(sb.from('restaurant_branches').update({ data: clean(body) }).eq('id', bid)); return { success: true }; }
        if (method === 'DELETE') { await run(sb.from('restaurant_branches').delete().eq('id', bid)); return { success: true }; }
      }
      // ===== owner items =====
      if (a === 'items' && CB) {
        if (!b && method === 'GET') return content('GET', '/items/' + kind);
        if (!b && method === 'POST') return content('POST', '/items/' + kind, body);
        const cid = encodeURIComponent(decodeURIComponent(b));
        if (method === 'PUT') return content('PUT', '/items/' + kind + '/' + cid, body);
        if (method === 'DELETE') return content('DELETE', '/items/' + kind + '/' + cid);
      }
      if (a === 'items') {
        if (!b && method === 'GET') {
          const rows = await run(sb.from('properties').select('id, status, data, rating_avg, rating_count').eq('owner_id', who.id).eq('kind', kind).neq('status', 'archived').order('created_at', { ascending: false }));
          return { items: rows.map(r => withData(r)) };
        }
        const clean = (v) => { const x = { ...v }; delete x.id; delete x.status; delete x.owner; delete x.rating; return x; };
        if (!b && method === 'POST') {
          const row = await run(sb.from('properties').insert({ kind, owner_id: who.id, status: 'pending_review', data: clean(body) }).select('id, status, data').single());
          return { success: true, item: withData(row) };
        }
        const id = decodeURIComponent(b);
        if (method === 'PUT') { await run(sb.from('properties').update({ data: clean(body) }).eq('id', id)); return { success: true }; }
        if (method === 'DELETE') { await rpc('owner_archive_property', { p_id: id }); return { success: true }; }
      }
    }

    // ===== marketing workspace (staff accounts; every call is checked again by the database through has_perm) =====
    if (scope === 'staff') {
      const clean = (o, keys) => Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k] === '' ? null : o[k]]));
      if (a === 'campaigns') {
        if (!b && method === 'GET') return { campaigns: await rpc('mk_campaigns_list') };
        const keys = ['name', 'objective', 'platforms', 'budget', 'start_date', 'end_date', 'status', 'utm_campaign', 'notes'];
        if (!b && method === 'POST') { const r = await run(sb.from('mk_campaigns').insert(clean(body, keys)).select('id').single()); return { success: true, id: r.id }; }
        if (b && method === 'PUT') { await run(sb.from('mk_campaigns').update(clean(body, keys)).eq('id', b)); return { success: true }; }
        if (b && method === 'DELETE') { await run(sb.from('mk_campaigns').delete().eq('id', b)); return { success: true }; }
      }
      if (a === 'posts') {
        const keys = ['campaign_id', 'platform', 'title', 'caption', 'media_url', 'link_url', 'scheduled_at', 'status', 'post_url', 'reject_reason', 'metrics'];
        if (!b && method === 'GET') return { posts: await run(sb.from('mk_posts').select('*, mk_campaigns(name, utm_campaign)').order('scheduled_at', { ascending: true, nullsFirst: false }).limit(1000)) };
        if (!b && method === 'POST') { const r = await run(sb.from('mk_posts').insert(clean(body, keys)).select('id').single()); return { success: true, id: r.id }; }
        if (b && method === 'PUT') { await run(sb.from('mk_posts').update(clean(body, keys)).eq('id', b)); return { success: true }; }
        if (b && method === 'DELETE') { await run(sb.from('mk_posts').delete().eq('id', b)); return { success: true }; }
      }
      if (a === 'spend') {
        const keys = ['campaign_id', 'spend_date', 'platform', 'amount', 'impressions', 'clicks', 'notes'];
        if (!b && method === 'GET') { const cid = url.searchParams.get('campaign'); let q = sb.from('mk_spend').select('*, mk_campaigns(name)').order('spend_date', { ascending: false }).limit(1000); if (cid) q = q.eq('campaign_id', cid); return { spend: await run(q) }; }
        if (!b && method === 'POST') { await run(sb.from('mk_spend').insert(clean(body, keys))); return { success: true }; }
        if (b && method === 'DELETE') { await run(sb.from('mk_spend').delete().eq('id', b)); return { success: true }; }
      }
      if (a === 'messages') {   // support.messages (RLS: contact_staff)
        if (!b && method === 'GET') { const rows = await run(sb.from('contact_messages').select('id, name, email, message, status, created_at').order('created_at', { ascending: false }).limit(300)); return { messages: rows.map(m => ({ id: m.id, name: m.name, email: m.email, message: m.message, status: m.status, createdAt: m.created_at })) }; }
        if (b && method === 'PUT') { await run(sb.from('contact_messages').update({ status: body.status }).eq('id', b)); return { success: true }; }
      }
      if (a === 'finance') return await rpc('staff_finance_summary');
      if (a === 'results') return await rpc('mk_results', { p_from: url.searchParams.get('from') || null, p_to: url.searchParams.get('to') || null });
      // customers / sellers / catalog reuse the admin handlers below — each one needs its own permission (the database re-checks)
      const sp = (await rpc('staff_me')).permissions || [], has = (...ps) => ps.some(x => sp.includes(x));
      const okRoute = a === 'customers' ? has('customers.view')
        : a === 'sellers' ? (method === 'GET' ? has('sellers.view', 'sellers.manage') : has('sellers.manage'))
        : a === 'items' ? has('catalog.manage')
        : a === 'roles' ? (!b && method === 'GET' && has('catalog.manage'))
        : false;
      if (a === 'upload' && method === 'POST') { /* handled by the generic upload above */ }
      else if (!okRoute) throw fail('غير موجود', 404);
      else if (a === 'roles') {   // owner list for the catalog editor's "owner" picker (names only)
        const ps = await run(sb.from('profiles').select('id, display_name, email, role').neq('role', 'user').neq('role', 'super_admin').limit(500));
        return { roles: ps.map(p => ({ uid: p.id, name: p.display_name, email: p.email, role: p.role })) };
      }
    }

    // ===== super admin only (and the staff routes above that reuse these handlers) =====
    if (scope === 'admin' || scope === 'staff') {
      if (scope === 'admin' && !isAdmin) throw fail('غير مسموح', 403);

      if (a === 'stats') return await rpc('console_stats');

      if (a === 'staff') {
        if (!b && method === 'GET') return { staff: await rpc('admin_list_staff') };
        if (b === 'invite' && c && method === 'DELETE') { await rpc('admin_cancel_staff_invite', { p_email: decodeURIComponent(c) }); return { success: true }; }
        if (!b && method === 'POST') {   // staff are invited by e-mail; the account is then created as a staff account (never converted from a guest / partner / seller)
          await rpc('admin_invite_staff', { p_email: body.email, p_role_key: body.roleKey || 'custom', p_permissions: body.permissions || [], p_note: body.note || null });
          const { data: { session } } = await sb.auth.getSession();
          const res = await fetch(`${cfg.url}/functions/v1/admin-create-user`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey, Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({ email: body.email, password: body.password, name: body.name, phone: body.phone, accountType: 'staff' }) });
          const out = await res.json().catch(() => ({}));
          if (!res.ok) { try { await rpc('admin_cancel_staff_invite', { p_email: body.email }); } catch {} throw fail(out.error || 'تعذّر إنشاء الحساب', res.status); }
          return { success: true, uid: out.uid };
        }
        const uid = decodeURIComponent(b || '');
        if (c === 'reset-password' && method === 'POST') {
          const p = await run(sb.from('profiles').select('email').eq('id', uid).single());
          const { error } = await sb.auth.resetPasswordForEmail(p.email, { redirectTo: location.origin + '/' });
          if (error) throw fail(error.message, 400); return { success: true };
        }
        if (method === 'PUT') { await rpc('admin_set_staff', { p_user: uid, p_role_key: body.roleKey || 'custom', p_permissions: body.permissions || [], p_active: body.active !== false, p_note: body.note || null }); return { success: true }; }
        if (method === 'DELETE') { await rpc('admin_remove_staff', { p_user: uid }); return { success: true }; }
      }

      if (a === 'roles') {
        if (!b && method === 'GET') {
          const [profs, accts, props] = await Promise.all([
            run(sb.from('profiles').select('id, display_name, email, phone, role, owner_kinds, is_active, commission_rate, max_items, is_seller, seller_code').or('role.neq.user,is_seller.eq.true').order('created_at', { ascending: false }).limit(500)),
            run(sb.from('payout_accounts').select('owner_id, method')),
            run(sb.from('properties').select('owner_id, kind').not('owner_id', 'is', null).neq('status', 'archived').limit(5000)),
          ]);
          const acc = Object.fromEntries(accts.map(x => [x.owner_id, x.method]));
          const counts = {}; props.forEach(p => { const m = counts[p.owner_id] = counts[p.owner_id] || {}; m[p.kind] = (m[p.kind] || 0) + 1; });
          return { roles: profs.map(p => ({ uid: p.id, name: p.display_name, email: p.email, phone: p.phone, role: roleOf(p), status: p.is_active ? 'active' : 'suspended',
            isOwner: p.role !== 'user' && p.role !== 'super_admin', commissionRate: pct(p.commission_rate), maxItems: p.max_items, sellerCode: p.is_seller ? p.seller_code : undefined, hasPayout: !!acc[p.id], payoutMethod: acc[p.id], itemCounts: counts[p.id] || {} })) };
        }
        if (!b && method === 'POST') {
          let uid = body.uid;
          if (!uid) {
            const { data: { session } } = await sb.auth.getSession();
            const res = await fetch(`${cfg.url}/functions/v1/admin-create-user`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey, Authorization: `Bearer ${session.access_token}` },
              body: JSON.stringify({ email: body.email, password: body.password, name: body.name, phone: body.phone, accountType: body.role === 'seller' ? 'seller' : 'partner' }) });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) throw fail(out.error || 'تعذّر إنشاء الحساب', res.status);
            uid = out.uid;
          }
          await rpc('admin_update_owner', { p_user: uid, p_name: body.name || null, p_phone: body.phone || null, p_role: body.role, p_commission: body.commissionRate === '' || body.commissionRate == null ? null : Number(body.commissionRate), p_set_commission: true, p_max_items: body.maxItems === '' || body.maxItems == null ? null : Number(body.maxItems), p_set_max: 'maxItems' in body });
          return { success: true, uid };
        }
        const uid = decodeURIComponent(b || '');
        if (c === 'reset-password' && method === 'POST') {
          const p = await run(sb.from('profiles').select('email').eq('id', uid).single());
          const { error } = await sb.auth.resetPasswordForEmail(p.email, { redirectTo: location.origin + '/' });
          if (error) throw fail(error.message, 400); return { success: true };
        }
        if (method === 'PUT') {
          if ('status' in body && Object.keys(body).length === 1) { await rpc('admin_set_user_active', { p_user: uid, p_active: body.status !== 'suspended' }); return { success: true }; }
          await rpc('admin_update_owner', { p_user: uid, p_name: body.name ?? null, p_phone: body.phone ?? null, p_role: body.role ?? null,
            p_commission: body.commissionRate === '' || body.commissionRate == null ? null : Number(body.commissionRate), p_set_commission: 'commissionRate' in body, p_max_items: body.maxItems === '' || body.maxItems == null ? null : Number(body.maxItems), p_set_max: 'maxItems' in body });
          return { success: true };
        }
        if (method === 'DELETE') { await rpc('admin_set_user_role', { p_user: uid, p_role: 'user' }); await rpc('admin_remove_seller', { p_user: uid }); return { success: true }; }
      }

      if (a === 'visitors' && method === 'GET') return await rpc('admin_live_visitors');   // live visitors (super admin only; the database enforces it)

      if (a === 'accounts') {   // every account of every type (super admin only; the database enforces it)
        const fn = async (name, extra) => {
          const { data: { session } } = await sb.auth.getSession();
          const res = await fetch(`${cfg.url}/functions/v1/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.anonKey, Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify(extra) });
          const out = await res.json().catch(() => ({})); if (!res.ok) throw fail(out.error || 'تعذّر تنفيذ العملية', res.status); return out;
        };
        if (!b && method === 'GET') {
          const sp = url.searchParams;
          return await rpc('admin_list_accounts', { p_type: sp.get('type') || null, p_q: sp.get('q') || null, p_status: sp.get('status') || null, p_limit: Number(sp.get('limit') || 30), p_offset: Number(sp.get('offset') || 0) });
        }
        if (b === 'overview' && method === 'GET') return await rpc('admin_accounts_overview');
        if (!b && method === 'POST') {   // new partner / seller account with an initial password
          if (!['partner', 'seller'].includes(body.type)) throw fail('نوع الحساب غير مدعوم', 400);
          return await fn('admin-create-user', { email: body.email, password: body.password, name: body.name, phone: body.phone, accountType: body.type });
        }
        const uid = decodeURIComponent(b || '');
        if (c === 'reset-password' && method === 'POST') {
          const p = await run(sb.from('accounts').select('email').eq('id', uid).single());
          const { error } = await sb.auth.resetPasswordForEmail(p.email, { redirectTo: location.origin + '/' });
          if (error) throw fail(error.message, 400); return { success: true };
        }
        if (method === 'GET') return { account: await rpc('admin_get_account', { p_id: uid }) };
        if (method === 'PUT') { await rpc('admin_update_account', { p_id: uid, p: body }); return { success: true }; }
        if (method === 'DELETE') return await fn('admin-delete-user', { uid });
      }

      if (a === 'customers') {
        const off = Number(url.searchParams.get('offset') || 0), lim = Math.min(Number(url.searchParams.get('limit') || 50), 100);
        const { data, error, count } = await sb.from('profiles').select('id, display_name, email, phone, country_code, role, owner_kinds, is_seller, completed_bookings, total_spent', { count: 'exact' }).order('created_at', { ascending: false }).range(off, off + lim - 1);
        if (error) throw explain(error);
        return { total: count || 0, users: data.map(p => ({ uid: p.id, role: p.role === 'user' && !p.is_seller ? undefined : roleOf(p),
          profile: { name: p.display_name, email: p.email, phone: p.phone, fullPhone: p.phone ? `${p.country_code || ''}${p.phone}` : '' }, stats: { completedBookings: p.completed_bookings, totalSpent: Number(p.total_spent) } })) };
      }

      if (a === 'items') {
        const type = b, id = c ? decodeURIComponent(c) : null;
        if (!CB && type === 'journal') throw fail('تُخزَّن التدوينات في GitHub، ويلزم ضبط المتغير DS_CONTENT_BASE أولاً', 400);
        if (CB && (PROPERTY_TYPES.includes(type) || type === 'journal' || type === 'destination')) {
          const cid = id ? encodeURIComponent(id) : '';
          const isProp = PROPERTY_TYPES.includes(type);
          // the booking switch lives in the database (properties.bookable), not in the GitHub item file: split it off, save the item, then flip it
          const bk = isProp && body && typeof body === 'object' ? body.bookable : undefined;
          if (body && typeof body === 'object' && 'bookable' in body) { body = { ...body }; delete body.bookable; }
          const setBk = async (pid) => { if (bk !== undefined && pid && !(body && body.owner)) await rpc('admin_set_property_bookable', { p_id: pid, p_enabled: !!bk }); };
          if (!id) {
            if (method === 'GET') {
              const r = await content('GET', '/items/' + type);
              if (!isProp) return r;
              let map = {}; try { (await run(sb.from('properties').select('id, bookable').eq('kind', type).eq('bookable', true).limit(1000))).forEach(x => { map[x.id] = true; }); } catch { /* column not migrated yet */ }
              const arr = Array.isArray(r) ? r : (r.items || []);
              const out = arr.map(i => (map[i.id] ? { ...i, bookable: true } : i));
              return Array.isArray(r) ? out : { ...r, items: out };
            }
            const r = await content('POST', '/items/' + type, body);
            await setBk(r && (r.id || (r.item && r.item.id)));
            return r;
          }
          if (d === 'publish' || d === 'unpublish') return content('POST', '/items/' + type + '/' + cid + '/' + d, body);
          const r = await content(method, '/items/' + type + '/' + cid, method === 'PUT' ? body : undefined);
          if (method === 'PUT') await setBk(id);
          return r;
        }
        if (PROPERTY_TYPES.includes(type)) {
          if (!id && method === 'GET') {
            const rows = await run(sb.from('properties').select('id, status, owner_id, bookable, data, rating_avg, rating_count').eq('kind', type).order('sort_order').order('created_at').limit(1000));
            return { items: rows.map(r => withData(r, { owner: r.owner_id || undefined, bookable: !!r.bookable })) };
          }
          const split = (v) => { const x = { ...v }; const owner = x.owner, status = x.status; const bookable = x.bookable; delete x.bookable; delete x.owner; delete x.status; delete x.rating; delete x.id; return { data: x, owner, status, bookable }; };
          if (!id && method === 'POST') {
            const { data, owner, status, bookable } = split(body);
            const row = await run(sb.from('properties').insert({ kind: type, owner_id: owner || null, status: status || 'published', data }).select('id, status, owner_id, data').single());
            if (!owner && bookable) await rpc('admin_set_property_bookable', { p_id: row.id, p_enabled: true });
            return { success: true, item: withData(row, { owner: row.owner_id || undefined }) };
          }
          if (method === 'PUT') {
            const { data, owner, status, bookable } = split(body);
            await run(sb.from('properties').update({ data }).eq('id', id));
            await rpc('admin_set_property_meta', { p_id: id, p_owner: owner || null, p_clear_owner: !owner });
            if (!owner && bookable !== undefined) await rpc('admin_set_property_bookable', { p_id: id, p_enabled: !!bookable });
            if (status) await rpc('admin_set_property_status', { p_id: id, p_status: status });
            return { success: true };
          }
          if (method === 'DELETE') { await run(sb.from('properties').delete().eq('id', id)); return { success: true }; }
        } else if (SITE_KIND[type]) {
          const sk = SITE_KIND[type];
          if (!id && method === 'GET') { const rows = await run(sb.from('site_content').select('id, data').eq('kind', sk).order('sort_order').limit(1000)); return { items: rows.map(r => ({ ...r.data, id: r.id })) }; }
          const strip = (v) => { const x = { ...v }; delete x.id; delete x.owner; delete x.status; return x; };
          if (!id && method === 'POST') {
            const nid = `${sk.slice(0, 3)}_${Math.random().toString(36).slice(2, 10)}`;
            await run(sb.from('site_content').insert({ kind: sk, id: nid, data: strip(body) })); return { success: true, item: { ...strip(body), id: nid } };
          }
          if (method === 'PUT') { await run(sb.from('site_content').update({ data: strip(body) }).eq('kind', sk).eq('id', id)); return { success: true }; }
          if (method === 'DELETE') { await run(sb.from('site_content').delete().eq('kind', sk).eq('id', id)); return { success: true }; }
        }
      }

      // ===== sellers: risk signals, controls (verification / deposits / limits / flag) and customer reports =====
      if (a === 'sellers') {
        if (b === 'applications' && method === 'GET') return { applications: await rpc('admin_list_seller_applications', { p_status: url.searchParams.get('status') || null }) };
        if (b === 'applications' && c && method === 'GET') return { application: await rpc('admin_get_seller_application', { p_id: c }) };
        if (b === 'applications' && c && method === 'POST') { await rpc('admin_decide_seller_application', { p_id: c, p_approve: !!body.approve, p_note: body.note || null, p_commission: body.commission === '' || body.commission == null ? null : Number(body.commission) }); return { success: true }; }
        if (b === 'risk') return { sellers: await rpc('admin_seller_risk') };
        if (b === 'reports' && !c) return { reports: await rpc('admin_list_seller_reports', { p_status: url.searchParams.get('status') || 'open' }) };
        if (b === 'reports' && method === 'POST') { await rpc('admin_resolve_seller_report', { p_id: Number(c), p_upheld: !!body.upheld }); return { success: true }; }
        if (b && c === 'controls' && method === 'PUT') {
          await rpc('admin_set_seller_controls', { p_user: b, p_verified: body.verified ?? null, p_deposit_ok: body.depositOk ?? null, p_deposit_max: body.depositMax ?? null, p_daily_limit: body.dailyLimit ?? null, p_flagged: body.flagged ?? null });
          return { success: true };
        }
      }

      if (a === 'finance') {
        if (b === 'settings') {
          if (method === 'GET') { const s = await settings(); return { settings: { rates: s.rates, minPayout: s.minPayout, sellerRate: s.sellerRate, gatewayFee: s.gatewayFee, gatewayFixed: s.gatewayFixed, gatewayVat: s.gatewayVat } }; }
          const r = body.rates || {}; await rpc('admin_update_settings', { p_hotel: Number(r.hotel), p_excursion: Number(r.excursion), p_transfer: Number(r.transfer), p_min_payout: Number(body.minPayout), ...(r.package != null && r.package !== '' ? { p_package: Number(r.package) } : {}), ...(r.nightlife != null && r.nightlife !== '' ? { p_nightlife: Number(r.nightlife) } : {}), ...(r.photographer != null && r.photographer !== '' ? { p_photographer: Number(r.photographer) } : {}) });
          if (body.sellerRate != null && body.sellerRate !== '') await rpc('admin_set_seller_rate', { p_percent: Number(body.sellerRate) });
          if (body.gatewayFee != null && body.gatewayFee !== '') await rpc('admin_set_gateway_fee', { p_percent: Number(body.gatewayFee), p_fixed: Number(body.gatewayFixed ?? 3), p_vat: Number(body.gatewayVat ?? 14) });
          return { success: true };
        }
        if (b === 'payouts' && c) { await rpc('admin_set_payout_status', { p_id: c, p_status: body.status, p_reference: body.reference || null, p_note: body.note || null }); return { success: true }; }
        if (b === 'payouts' && method === 'POST') { await rpc('admin_record_payout', { p_owner: body.ownerUid, p_amount: Number(body.amount), p_method: body.method || null, p_reference: body.reference || null, p_note: body.note || null }); return { success: true }; }
        if (b === 'payouts') {
          let q = sb.from('payouts').select('id, owner_id, amount, status, method, account, reference, note, requested_at, paid_at').order('requested_at', { ascending: false }).limit(300);
          const st = url.searchParams.get('status'); if (st) q = q.eq('status', st);
          return { payouts: (await run(q)).map(p => ({ id: p.id, ownerUid: p.owner_id, amount: Number(p.amount), status: p.status, method: p.method, account: p.account ? { method: p.method, ...p.account } : null, reference: p.reference, note: p.note, requestedAt: p.requested_at, paidAt: p.paid_at })) };
        }
        if (b === 'adjustments' && method === 'POST') { await rpc('admin_add_adjustment', { p_owner: body.ownerUid, p_amount: Number(body.amount), p_reason: body.reason }); return { success: true }; }
        if (b === 'owner' && c) {
          const p = await run(sb.from('profiles').select('owner_kinds').eq('id', c).single());
          return await financeFor(c, (p.owner_kinds || [])[0]);
        }
        if (b === 'report') return await report(url.searchParams);
      }

      if (a === 'booking-activations') {   // owners' requests for the booking system (documents are fetched one request at a time)
        if (!b && method === 'GET') return { requests: await rpc('admin_list_booking_activations') };
        if (b === 'owners' && method === 'GET') return { owners: await rpc('admin_list_owner_booking') };
        if (b === 'owner' && method === 'POST') { await rpc('admin_set_owner_booking', { p_user: c, p_enabled: !!body.enabled }); return { success: true }; }
        if (b && method === 'GET') return { request: await rpc('admin_get_booking_activation', { p_id: b }) };
        if (b && method === 'PUT') { await rpc('admin_decide_booking_activation', { p_id: b, p_status: body.status, p_note: body.adminNote || null }); return { success: true }; }
      }
      if (a === 'applications') {
        if (!b && method === 'GET') return { applications: (await rpc('admin_list_applications')).map(x => ({ ...x, status: x.status === 'pending' ? 'new' : x.status })) };
        if (b && method === 'GET') return { application: await rpc('admin_get_application', { p_id: b }) };
        if (b && method === 'PUT') { await rpc('admin_set_application_status', { p_id: b, p_status: body.status === 'new' ? 'pending' : body.status, p_note: body.adminNote || null }); return { success: true }; }
        if (b && method === 'DELETE') { await run(sb.from('partner_applications').delete().eq('id', b)); return { success: true }; }
      }

      if (a === 'messages') {
        if (!b && method === 'GET') { const rows = await run(sb.from('contact_messages').select('id, name, email, message, status, created_at').order('created_at', { ascending: false }).limit(300)); return { messages: rows.map(m => ({ id: m.id, name: m.name, email: m.email, message: m.message, status: m.status, createdAt: m.created_at })) }; }
        if (b && method === 'PUT') { await run(sb.from('contact_messages').update({ status: body.status }).eq('id', b)); return { success: true }; }
        if (b && method === 'DELETE') { await run(sb.from('contact_messages').delete().eq('id', b)); return { success: true }; }
      }

      // ===== restaurant / café branches: the approval queue =====
      if (a === 'branches') {
        if (!b && method === 'GET') {
          const rows = await run(sb.from('restaurant_branches').select(BRANCH_COLS + ', owner_id, properties(id, data)').order('created_at', { ascending: false }).limit(500));
          const ids = [...new Set(rows.map(r => r.owner_id))], profs = ids.length ? await run(sb.from('profiles').select('id, display_name, email').in('id', ids)) : [];
          const pm = Object.fromEntries(profs.map(p => [p.id, p]));
          return { branches: rows.map(r => ({ ...branchOut(r), ownerUid: r.owner_id, ownerName: (pm[r.owner_id] || {}).display_name || (pm[r.owner_id] || {}).email || '' })) };
        }
        const clean = (v) => { const x = { ...v }; ['id', 'status', 'propertyId', 'adminNote', 'createdAt', 'restaurant', 'ownerUid', 'ownerName'].forEach(k => delete x[k]); return x; };
        if (!b && method === 'POST') { const row = await run(sb.from('restaurant_branches').insert({ property_id: body.propertyId, data: clean(body) }).select('id').single()); await rpc('admin_set_branch_status', { p_id: row.id, p_status: 'approved', p_note: null }); return { success: true, id: row.id }; }
        const bid = decodeURIComponent(b);
        if (method === 'PUT') {
          if (body.status && Object.keys(body).length <= 3) { await rpc('admin_set_branch_status', { p_id: bid, p_status: body.status, p_note: body.note || null }); return { success: true }; }
          await run(sb.from('restaurant_branches').update({ data: clean(body) }).eq('id', bid)); if (body.status) await rpc('admin_set_branch_status', { p_id: bid, p_status: body.status, p_note: null }); return { success: true };
        }
        if (method === 'DELETE') { await run(sb.from('restaurant_branches').delete().eq('id', bid)); return { success: true }; }
      }
      // ===== site settings + extra interface languages =====
      if (SB_ && a === 'settings') return method === 'GET' ? settingsApi('GET', '/admin/settings') : settingsApi('PUT', '/admin/settings', { value: body.value || {} });
      if (SB_ && a === 'languages') return method === 'POST' ? settingsApi('POST', '/admin/languages', body) : settingsApi('DELETE', '/admin/languages/' + encodeURIComponent(decodeURIComponent(b || '')));
      if (a === 'settings') {
        if (method === 'GET') {
          const [row, langs] = await Promise.all([run(sb.from('site_settings').select('value, updated_at').eq('id', 1).single()), run(sb.from('ui_languages').select('code, name, native_name, dir, enabled, sort_order, strings').order('sort_order'))]);
          return { settings: row.value || {}, updatedAt: row.updated_at, languages: langs.map(l => ({ code: l.code, name: l.name, nativeName: l.native_name, dir: l.dir, enabled: l.enabled, order: l.sort_order, keys: Object.keys(l.strings || {}).length })) };
        }
        await rpc('admin_set_site_settings', { p_value: body.value || {} }); return { success: true };
      }
      if (a === 'languages') {
        if (method === 'POST') { await rpc('admin_save_language', { p_code: body.code, p_name: body.name, p_native: body.nativeName, p_dir: body.dir || 'ltr', p_strings: body.strings || {}, p_enabled: body.enabled !== false }); return { success: true }; }
        if (method === 'DELETE') { await rpc('admin_delete_language', { p_code: decodeURIComponent(b || '') }); return { success: true }; }
      }
      if (a === 'maintenance' && b === 'purge-pending') return { removed: await rpc('admin_purge_pending') };
      if (a === 'maintenance' && b === 'reindex') return { bookingsUpdated: await rpc('admin_reindex_booking_owners') };

      // the old "raw files" screen: now a JSON view/import of the catalog tables
      if (a === 'files') return { files: Object.keys(CATALOG_FILES) };
      if (a === 'file') {
        const f = url.searchParams.get('file') || (body && body.file), k = CATALOG_FILES[f];
        if (!k) throw fail('ملف غير معروف', 404);
        if (method === 'GET') {
          const rows = PROPERTY_TYPES.includes(k)
            ? (await run(sb.from('properties').select('id, data').eq('kind', k).order('sort_order').limit(2000))).map(r => ({ ...r.data, id: r.id }))
            : (await run(sb.from('site_content').select('id, data').eq('kind', k).order('sort_order').limit(2000))).map(r => ({ ...r.data, id: r.id }));
          return { content: JSON.stringify(rows), sha: 'db' };
        }
        let arr; try { arr = JSON.parse(body.content); } catch { throw fail('JSON غير صالح', 400); }
        if (!Array.isArray(arr) || arr.some(x => !x || typeof x.id !== 'string')) throw fail('يجب إرسال مصفوفة عناصر لكل عنصر معرّف id', 400);
        for (const it of arr) {
          const { id, ...data } = it;
          if (PROPERTY_TYPES.includes(k)) { const e = await run(sb.from('properties').select('id').eq('id', id).maybeSingle()); if (e) await run(sb.from('properties').update({ data }).eq('id', id)); else await run(sb.from('properties').insert({ id, kind: k, status: 'published', data })); }
          else await run(sb.from('site_content').upsert({ kind: k, id, data }, { onConflict: 'kind,id' }));
        }
        return { success: true, upserted: arr.length };
      }
    }
    throw fail(`Unsupported endpoint ${method} ${path}`, 404);
  }

  // ---------- accounting report ------------------------------------------------------------------------------------------
  async function report(sp) {
    const from = sp.get('from'), to = sp.get('to'), basis = sp.get('basis') || 'booked', type = sp.get('type'), owner = sp.get('owner');
    let q = sb.from('bookings').select('id, kind, owner_id, created_at, service_date, check_in, subtotal, taxes, commission_rate, commission_amount, owner_amount, earned_at, earning_void, guest_name, hotelName:data->hotelName, title:data->title, vehicleType:data->vehicleType')
      .eq('status', 'completed').order('created_at', { ascending: false }).limit(1501);
    const col = basis === 'realized' ? 'earned_at' : 'created_at';
    if (basis === 'realized') q = q.not('earned_at', 'is', null);
    if (from) q = q.gte(col, from);
    if (to) q = q.lt(col, new Date(new Date(to).getTime() + 86400000).toISOString().slice(0, 10));
    if (type) q = q.eq('kind', type);
    if (owner) q = q.eq('owner_id', owner);
    const [raw, st, balances, profs, payouts] = await Promise.all([run(q), settings(), rpc('admin_owner_balances'),
      run(sb.from('profiles').select('id, display_name, email, owner_kinds, commission_rate').eq('role', 'owner').limit(500)),
      run(sb.from('payouts').select('amount, status').in('status', ['paid', 'requested']).limit(5000))]);
    const truncated = raw.length > 1500, list = raw.slice(0, 1500);
    const pm = Object.fromEntries(profs.map(p => [p.id, p])), bal = Object.fromEntries(balances.map(x => [x.uid, x]));
    const expectedRate = (r) => { const p = pm[r.owner_id]; return p && p.commission_rate != null ? Number(p.commission_rate) : Number(st.raw['commission_' + r.kind] ?? st.raw.default_commission_rate); };
    const rows = list.map(r => { const realized = !!r.earned_at && !r.earning_void;
      return { id: r.id, type: r.kind, ownerUid: r.owner_id, item: itemName(r), customer: r.guest_name || '', createdAt: r.created_at, serviceDate: r.check_in || r.service_date, gross: Number(r.subtotal),
        rate: realized ? pct(r.commission_rate) : pct(expectedRate(r)), commission: realized ? Number(r.commission_amount) : null, net: realized ? Number(r.owner_amount) : null, realized }; });
    const sum = (arr, f) => arr.reduce((s, x) => s + (f(x) || 0), 0);
    const t = { gross: sum(list, r => Number(r.subtotal)), taxes: sum(list, r => Number(r.taxes)),
      commissionRealized: sum(rows.filter(r => r.realized), r => r.commission),
      commissionPending: sum(list.filter(r => !(r.earned_at && !r.earning_void)), r => Number(r.subtotal) * expectedRate(r)),
      netRealized: sum(rows.filter(r => r.realized), r => r.net),
      owed: sum(balances, x => Math.max(0, x.available)),
      paidOut: sum(payouts.filter(p => p.status === 'paid'), p => Number(p.amount)), pendingPayouts: sum(payouts.filter(p => p.status === 'requested'), p => Number(p.amount)),
      unowned: sum(rows.filter(r => !r.ownerUid), r => r.gross) };
    const owners = profs.map(p => { const mine = rows.filter(r => r.ownerUid === p.id), b = bal[p.id] || { available: 0, paid: 0 };
      return { uid: p.id, name: p.display_name || p.email, role: roleOf({ role: 'owner', owner_kinds: p.owner_kinds }), bookings: mine.length, gross: sum(mine, r => r.gross),
        commissionRealized: sum(mine.filter(r => r.realized), r => r.commission), commissionPending: sum(mine.filter(r => !r.realized), r => r.gross * expectedRate({ owner_id: p.id, kind: (p.owner_kinds || [])[0] })),
        netRealized: sum(mine.filter(r => r.realized), r => r.net), balance: { available: Number(b.available), paid: Number(b.paid) } }; }).filter(o => o.bookings || o.balance.available || o.balance.paid);
    return { totals: t, owners, rows, truncated };
  }

  // ---------- auth used by console.js -----------------------------------------------------------------------------------
  window.DSX = {
    api,
    async login(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error('الإيميل أو الباسورد غلط');
    },
    async signUp(name, email, password, kind, accountType, extra) {   // partner account created from the owner login page; the chosen type is kept on the account (then the application is filled inside that type's console)
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + '/', data: { name, kind: kind || null, account_type: accountType || 'partner', ...(extra || {}) } } });
      if (error) throw new Error(/registered|exists/i.test(error.message) ? 'هذا البريد مسجّل بالفعل. يرجى تسجيل الدخول' : (/password/i.test(error.message) ? 'كلمة المرور ضعيفة (٨ حروف على الأقل)' : 'تعذّر إنشاء الحساب. حاول مرة أخرى'));
      return { confirm: !data.session };
    },
    // where should this signed-in account land? -> { role, kinds:[…owner types…], kind: the dashboard to open (or null = ask for the type) }
    async whoami() {
      const who = await me(), TYPE = { 'Hotel': 'hotel', 'Trip Supplier': 'excursion', 'Transfer': 'transfer', 'Restaurant': 'restaurant', 'Nightlife': 'nightlife', 'Photographer': 'photographer', 'Package Partner': 'package' };
      if (who.account_type && who.account_type !== 'partner') return { role: who.role, accountType: who.account_type, kinds: [], kind: null, name: who.display_name };
      if (who.role === 'owner') return { role: 'owner', kinds: who.owner_kinds || [], kind: (who.owner_kinds || [])[0] || null, name: who.display_name };
      if (who.role !== 'user') return { role: who.role, kinds: [], kind: null, name: who.display_name };
      let kind = null;
      try { const a = await rpc('my_owner_application'); if (a && a.type) kind = TYPE[a.type] || null; } catch { /* no application yet */ }
      const mk = who.session && who.session.user && who.session.user.user_metadata && who.session.user.user_metadata.kind;
      return { role: 'user', kinds: [], kind: kind || (PROPERTY_TYPES.includes(mk) ? mk : null), name: who.display_name };
    },
    googleClientId: cfg.googleClientId || '',
    async loginGoogle(idToken) {
      const { error } = await sb.auth.signInWithIdToken({ provider: 'google', token: idToken });
      if (error) throw new Error('تعذّر الدخول بجوجل');
    },
    async forgot(email) {   // sends the "set a new password" e-mail (works for accounts created through Google too)
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' });
      if (error) throw new Error('تعذّر إرسال رابط إعادة التعيين. حاول لاحقاً');
    },
    async recovery() {      // the reset link lands on "/#access_token=…&type=recovery": open that session, then ask for the new password
      const h = new URLSearchParams(location.hash.replace(/^#/, ''));
      if (h.get('type') !== 'recovery' || !h.get('access_token')) return false;
      const { error } = await sb.auth.setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token') || '' });
      history.replaceState(null, '', location.pathname + location.search);
      if (error) throw new Error('رابط إعادة الضبط انتهت صلاحيته — اطلب رابط جديد');
      return true;
    },
    async setPassword(pw) {
      const { error } = await sb.auth.updateUser({ password: pw });
      if (error) throw new Error(/same|different/i.test(error.message) ? 'اختر كلمة مرور مختلفة عن السابقة' : 'تعذّر حفظ كلمة المرور (٨ حروف على الأقل)');
    },
    async session() { const { data: { session } } = await sb.auth.getSession(); return !!session; },
    async logout() { meCache = { t: 0, uid: null, v: null }; try { await sb.auth.signOut(); } catch {} },
  };
})();
