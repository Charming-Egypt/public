/* Discover Sharm — staff permissions + the marketing workspace (console for marketing staff). Loaded by every console; used by
 * the super admin ("الموظفين" page) and by the marketing site (DS.marketingPanel). The database re-checks every permission (has_perm). */
(function () {
const { esc, money, toast, modal, form, collect, api } = DS;
const $ = (s, r = document) => r.querySelector(s);

// ---------- permissions + ready-made roles ----------
DS.PERMS = [
  // [key, label, hint, group]
  ['bookings.view', 'عرض الحجوزات', 'عرض جميع الحجوزات وبيانات العملاء', 'الحجوزات'],
  ['bookings.manage', 'إدارة الحجوزات', 'تغيير حالة الحجز وإضافة الملاحظات', 'الحجوزات'],
  ['support.messages', 'رسائل العملاء', 'قراءة رسائل التواصل والرد عليها', 'خدمة العملاء'],
  ['customers.view', 'عرض العملاء', 'عرض قائمة العملاء وبياناتهم وعدد حجوزاتهم', 'العملاء'],
  ['sellers.view', 'متابعة السيلرز', 'عرض مؤشرات المخاطر وبلاغات العملاء وطلبات الانضمام', 'السيلرز'],
  ['sellers.manage', 'إدارة السيلرز', 'قبول الطلبات أو رفضها وإدارة التوثيق والعربون والحدود', 'السيلرز'],
  ['catalog.manage', 'إدارة محتوى الكتالوج', 'إضافة وتعديل ونشر الفنادق والرحلات والمطاعم والباقات والمدونة', 'المحتوى'],
  ['finance.view', 'الماليات (عرض فقط)', 'عرض الإيرادات والعمولات وطلبات الصرف للاطلاع فقط', 'المحاسبة'],
  ['marketing.view', 'عرض لوحة التسويق', 'عرض الحملات والمنشورات والتقويم', 'التسويق'],
  ['marketing.campaigns', 'إدارة الحملات', 'إنشاء الحملات وتعديلها وحذفها', 'التسويق'],
  ['marketing.posts', 'كتابة المنشورات', 'إنشاء المنشورات وجدولتها وإرسالها للمراجعة', 'التسويق'],
  ['marketing.approve', 'الموافقة والنشر', 'الموافقة على المنشورات أو رفضها وتأكيد نشرها', 'التسويق'],
  ['marketing.budget', 'الميزانية والإنفاق', 'عرض الميزانيات وتسجيل الإنفاق الإعلاني', 'التسويق'],
  ['marketing.links', 'روابط التتبع', 'إنشاء روابط تتبع الحملات (UTM)', 'التسويق'],
  ['marketing.results', 'نتائج الحجوزات والإيرادات', 'عرض الحجوزات والإيرادات الناتجة عن كل حملة', 'التسويق'],
];
const MK = DS.PERMS.filter(x => x[3] === 'التسويق').map(x => x[0]);
DS.PRESETS = {
  operations_manager: ['مدير عمليات', ['bookings.view', 'bookings.manage', 'support.messages', 'customers.view', 'sellers.view', 'finance.view', 'marketing.view']],
  sellers_manager: ['مدير السيلرز', ['sellers.view', 'sellers.manage', 'customers.view', 'bookings.view']],
  content_editor: ['محرر محتوى', ['catalog.manage']],
  reservations_agent: ['موظف حجوزات', ['bookings.view', 'bookings.manage']],
  customer_support: ['خدمة عملاء', ['bookings.view', 'support.messages']],
  accountant: ['محاسب', ['bookings.view', 'finance.view']],
  marketing_manager: ['مدير تسويق', MK],
  content_creator: ['صانع محتوى', ['marketing.view', 'marketing.posts', 'marketing.links']],
  ads_specialist: ['متخصص إعلانات', ['marketing.view', 'marketing.campaigns', 'marketing.budget', 'marketing.links', 'marketing.results']],
  reviewer: ['مراجع محتوى', ['marketing.view', 'marketing.approve']],
  analyst: ['محلل نتائج', ['marketing.view', 'marketing.results']],
  custom: ['صلاحيات مخصصة', []],
};
const PL = Object.fromEntries(DS.PERMS.map(x => [x[0], x[1]]));
const PLATFORMS = { facebook: 'فيسبوك', instagram: 'إنستجرام', tiktok: 'تيك توك', youtube: 'يوتيوب', x: 'X (تويتر)', whatsapp: 'واتساب', google: 'جوجل', other: 'أخرى' };
const PSTAT = { draft: ['مسودة', 'gray'], review: ['بانتظار الموافقة', 'amber'], approved: ['موافق عليه', 'blue'], published: ['منشور', 'green'], rejected: ['مرفوض', 'red'] };
const CSTAT = { draft: ['مسودة', 'gray'], active: ['نشطة', 'green'], paused: ['موقوفة', 'amber'], ended: ['منتهية', 'gray'] };
const sel = (o) => Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]);
const fdate = (d) => d ? new Date(d).toLocaleString('ar-EG', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'بدون موعد';
const fday = (d) => new Date(d).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
const toLocalInput = (iso) => { if (!iso) return ''; const d = new Date(iso), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
const pctw = (a, b) => b > 0 ? Math.min(100, Math.round(a / b * 100)) : 0;

// ---------- super admin: staff page ----------
DS.staffView = () => ({ label: 'الموظفين', icon: 'shield', render: async (m) => {
  const { staff } = await api('/staff');
  m.innerHTML = DS.hero('الموظفين وصلاحياتهم', 'إدارة حسابات الفريق وتحديد صلاحيات كل موظف', `<button class="btn" id="stadd">${DS.ic('plus')} موظف جديد</button>`)
    + (staff.length ? `<div class="icards">${staff.map(s => `<article class="icard stf ${s.active ? '' : 'off'}"><div class="icbody">
        <h3>${esc(s.name || s.email)}</h3><p class="icsub">${esc(s.email || '')}${s.phone ? ' · ' + esc(s.phone) : ''}</p>
        <div class="stbadges"><span class="badge b-blue">${esc((DS.PRESETS[s.role_key] || DS.PRESETS.custom)[0])}</span><span class="badge b-${s.pending ? 'amber' : s.active ? 'green' : 'gray'}">${s.pending ? 'بانتظار التفعيل' : s.active ? 'مفعّل' : 'موقوف'}</span></div>
        <div class="chips">${(s.permissions || []).map(x => `<span class="chip">${esc(PL[x] || x)}</span>`).join('') || '<span class="muted">بدون صلاحيات</span>'}</div>
        ${s.note ? `<p class="muted" style="margin:10px 0 0">${esc(s.note)}</p>` : ''}</div>
      <div class="icact">${s.pending ? `<button class="btn ghost" data-x="${esc(s.email)}">إلغاء الدعوة</button>` : `<button class="btn" data-e="${esc(s.uid)}">تعديل</button><button class="btn ghost" data-t="${esc(s.uid)}">${s.active ? 'إيقاف' : 'تفعيل'}</button><button class="btn ghost" data-r="${esc(s.uid)}">إعادة تعيين كلمة المرور</button><button class="btn ghost" data-d="${esc(s.uid)}">حذف</button>`}</div></article>`).join('')}</div>`
      : '<div class="card muted">لم تتم إضافة موظفين بعد. اضغط «موظف جديد» للبدء.</div>');
  const edit = (s) => {
    const isNew = !s, cur = s || { role_key: 'marketing_manager', permissions: DS.PRESETS.marketing_manager[1], active: true };
    const IDF = [{ k: 'name', l: 'الاسم' }, { k: 'email', l: 'الإيميل' }, { k: 'pw', l: 'كلمة المرور المبدئية (8 أحرف على الأقل)', t: 'pass' }, { k: 'phone', l: 'الموبايل' }];
    const SF = [{ k: 'note', l: 'ملاحظة داخلية (اختياري)' }];
    const box = document.createElement('div');
    const f1 = isNew ? form(IDF, {}) : null, f2 = form(SF, { note: cur.note || '' });
    let roleKey = cur.role_key || 'custom';
    const roles = document.createElement('div'); roles.className = 'permlist';
    roles.innerHTML = '<label class="plh">الدور</label><div class="chips rolechips">' + Object.entries(DS.PRESETS).map(([k, v]) => `<button type="button" class="chip ${k === roleKey ? 'on' : ''}" data-role="${k}">${v[0]}</button>`).join('') + '</div>';
    const perms = document.createElement('div'); perms.className = 'permlist';
    perms.innerHTML = '<label class="plh">الصلاحيات</label>' + DS.PERMS.map(([k, l, h, g], n, arr) => (n === 0 || arr[n - 1][3] !== g ? `<h4 class="permgrp">${g}</h4>` : '') + `<label class="permrow"><input type="checkbox" value="${k}" ${(cur.permissions || []).includes(k) ? 'checked' : ''}><span><b>${l}</b><small>${h}</small></span></label>`).join('')
      + `<label class="permrow"><input type="checkbox" id="stact" ${cur.active !== false ? 'checked' : ''}><span><b>الحساب مفعّل</b><small>عند الإيقاف لا يستطيع الموظف تسجيل الدخول</small></span></label>`;
    if (f1) box.appendChild(f1); box.appendChild(roles); box.appendChild(perms); box.appendChild(f2);
    const setRole = (k) => { roleKey = k; roles.querySelectorAll('[data-role]').forEach((b) => b.classList.toggle('on', b.dataset.role === k)); };
    roles.onclick = (e) => { const b = e.target.closest('[data-role]'); if (!b) return; setRole(b.dataset.role); if (b.dataset.role !== 'custom') { const p = DS.PRESETS[b.dataset.role][1]; perms.querySelectorAll('input[value]').forEach((i) => { i.checked = p.includes(i.value); }); } };
    perms.onchange = (e) => { if (e.target.value) setRole('custom'); };
    modal({ title: isNew ? 'موظف جديد' : 'تعديل: ' + (s.name || s.email), body: box, actions: [{ t: 'حفظ', fn: async () => {
      const v2 = collect(f2, SF), permissions = [...perms.querySelectorAll('input[value]:checked')].map(i => i.value), active = $('#stact', perms).checked;
      let rkey = roleKey; if (rkey !== 'custom') { const p = DS.PRESETS[rkey][1]; if (p.length !== permissions.length || !p.every(x => permissions.includes(x))) rkey = 'custom'; }
      if (isNew) { const v1 = collect(f1, IDF); if (!v1.email || !v1.pw) throw new Error('أدخل البريد الإلكتروني وكلمة المرور'); await api('/staff', { method: 'POST', body: { ...v1, password: v1.pw, roleKey: rkey, permissions, active, note: v2.note } }); }
      else await api('/staff/' + encodeURIComponent(s.uid), { method: 'PUT', body: { roleKey: rkey, permissions, active, note: v2.note } });
      toast('تم الحفظ'); DS.reload();
    } }] });
  };
  $('#stadd', m).onclick = () => edit(null);
  m.onclick = async (e) => {
    const b = e.target.closest('[data-e],[data-t],[data-r],[data-d],[data-x]'); if (!b) return;
    if (b.dataset.x) { try { await api('/staff/invite/' + encodeURIComponent(b.dataset.x), { method: 'DELETE' }); DS.reload(); } catch (er) { toast(er.message, true); } return; }
    const uid = b.dataset.e || b.dataset.t || b.dataset.r || b.dataset.d, s = staff.find(x => x.uid === uid);
    try {
      if (b.dataset.e) edit(s);
      else if (b.dataset.t) { await api('/staff/' + encodeURIComponent(uid), { method: 'PUT', body: { roleKey: s.role_key, permissions: s.permissions, active: !s.active, note: s.note } }); DS.reload(); }
      else if (b.dataset.r) { if (confirm('إرسال رابط إعادة تعيين كلمة المرور إلى ' + s.email + '؟')) { await api('/staff/' + encodeURIComponent(uid) + '/reset-password', { method: 'POST' }); toast('تم إرسال البريد'); } }
      else if (b.dataset.d && confirm('إزالة ' + (s.name || s.email) + ' من الموظفين؟ سيبقى الحساب بدون صلاحيات.')) { await api('/staff/' + encodeURIComponent(uid), { method: 'DELETE' }); DS.reload(); }
    } catch (er) { toast(er.message, true); }
  };
} });

// ---------- the marketing console ----------
DS.staffPanel = () => DS.start({ key: 'staff', title: 'بوابة الموظفين', roleLabel: 'موظف', api: '/api/staff', noSide: true, views: (me) => {
  const can = (p) => (me.permissions || []).includes(p), views = [];
  const camps = async () => (await api('/campaigns')).campaigns;
  const campOpts = (cs, blank) => [['', blank || '— بدون حملة —'], ...cs.map(c => [c.id, c.name])];

  // ===== home (every employee) =====
  views.push({ label: 'الرئيسية', icon: 'home', render: async (m) => {
    const mods = [['catalog.manage', 'المحتوى', 'الفنادق والرحلات والمطاعم والمدونة'], ['customers.view', 'العملاء', 'قائمة العملاء وحجوزاتهم'], ['sellers.view', 'السيلرز', 'المخاطر والبلاغات وطلبات الانضمام'], ['bookings.view', 'الحجوزات', 'متابعة الحجوزات وتحديث حالتها'], ['support.messages', 'رسائل العملاء', 'قراءة رسائل التواصل والرد عليها'], ['finance.view', 'الماليات', 'الإيرادات والعمولات وطلبات الصرف'], ['marketing.view', 'التسويق', 'الحملات والمنشورات والنتائج']].filter((x) => can(x[0]));
    m.innerHTML = DS.hero('أهلاً ' + esc(me.name || ''), 'الأقسام المتاحة وفق صلاحيات حسابك', '') + `<div class="icards">${mods.map((x) => `<article class="icard"><div class="icbody"><h3>${x[1]}</h3><p class="muted" style="margin:0">${x[2]}</p></div></article>`).join('')}</div>`;
  } });

  // ===== bookings =====
  if (can('bookings.view') || can('bookings.manage')) views.push({ label: 'الحجوزات', icon: 'cal', render: async (m) => DS.bookingsView({ admin: true, roles: [] })(m) });

  // ===== catalog / customers / sellers (shared with the super admin console) =====
  const AM = DS.adminModules({ staff: true });
  if (can('catalog.manage')) views.push(AM.content);
  if (can('customers.view')) views.push(AM.customers);
  if (can('sellers.view') || can('sellers.manage')) views.push(AM.sellers, AM.sellerApps);

  // ===== customer messages =====
  if (can('support.messages')) views.push({ label: 'رسائل العملاء', icon: 'mail', render: async (m) => {
    const list = (await api('/messages')).messages, ST = { new: ['جديدة', 'blue'], read: ['مقروءة', 'gray'], replied: ['تم الرد', 'green'] };
    m.innerHTML = DS.hero('رسائل العملاء', 'رسائل نموذج التواصل في الموقع', '') + (list.length ? `<div class="icards">${list.map((x) => `<article class="icard"><div class="icbody"><h3>${esc(x.name)}</h3><p class="icsub">${esc(x.email)} · ${new Date(x.createdAt).toLocaleString('ar-EG')}</p><div>${DS.badge(ST, x.status)}</div><p class="pcap" style="-webkit-line-clamp:6">${esc(x.message)}</p></div><div class="icact"><button class="btn" data-r="${x.id}">الرد عبر البريد</button><button class="btn ghost" data-k="${x.id}">تعيين كمقروءة</button></div></article>`).join('')}</div>` : '<div class="card muted">لا توجد رسائل.</div>');
    m.onclick = async (e) => { const b = e.target.closest('[data-r],[data-k]'); if (!b) return; const id = b.dataset.r || b.dataset.k, x = list.find((y) => y.id === id);
      try { await api('/messages/' + id, { method: 'PUT', body: { status: b.dataset.r ? 'replied' : 'read' } }); if (b.dataset.r) location.href = 'mailto:' + x.email; else DS.reload(); } catch (er) { toast(er.message, true); } };
  } });

  // ===== finance (read-only) =====
  if (can('finance.view')) views.push({ label: 'الماليات', icon: 'wallet', render: async (m) => {
    const f = await api('/finance'), PS = { requested: ['مطلوب', 'amber'], paid: ['اتصرف', 'green'], rejected: ['مرفوض', 'red'], cancelled: ['ملغي', 'gray'] };
    m.innerHTML = DS.hero('الماليات', 'للاطلاع فقط', '')
      + `<div class="stats">${DS.stat(money(f.gross), 'إجمالي الحجوزات المكتملة (جنيه)', { icon: 'coins', tone: 'gold' })}${DS.stat(money(f.commission), 'العمولات (جنيه)', { icon: 'pct' })}${DS.stat(money(f.owners_net), 'صافي الأونرز (جنيه)', { icon: 'wallet' })}${DS.stat(money(f.payouts_open), 'طلبات صرف مفتوحة (جنيه)', { icon: 'alert', tone: 'purple' })}${DS.stat(f.needs_refund, 'حجوزات محتاجة استرداد', { icon: 'alert' })}</div>`
      + '<h2 class="pt">حسب الشهر</h2><div class="card">' + (f.by_month.length ? DS.hbars(f.by_month.map((x) => ({ l: x.m + ' — ' + x.bookings + ' حجز', v: Math.round(x.gross), c: 'var(--gold)' }))) : '<span class="muted">لا توجد بيانات بعد.</span>') + '</div>'
      + '<h2 class="pt">طلبات الصرف</h2>' + (f.payouts.length ? `<div class="icards">${f.payouts.map((p) => `<article class="icard"><div class="icbody"><h3>${money(p.amount)} جنيه</h3><p class="icsub">${new Date(p.requested_at).toLocaleDateString('ar-EG')}${p.method ? ' · ' + esc(p.method) : ''}</p><div>${DS.badge(PS, p.status)}</div></div></article>`).join('')}</div>` : '<div class="card muted">لا توجد طلبات صرف.</div>');
  } });

  // ===== marketing =====
  if (can('marketing.view')) views.push({ label: 'ملخص التسويق', icon: 'layers', render: async (m) => {
    const [cs, ps] = await Promise.all([camps(), api('/posts').then(r => r.posts)]), now = Date.now(), week = now + 7 * 864e5;
    const upcoming = ps.filter(p => p.scheduled_at && p.status !== 'published' && p.status !== 'rejected' && new Date(p.scheduled_at) >= now - 864e5).slice(0, 6);
    const spent = cs.reduce((a, c) => a + (c.spent || 0), 0), rev = cs.reduce((a, c) => a + (c.revenue || 0), 0);
    m.innerHTML = DS.hero('لوحة التسويق', 'ملخص الحملات والمنشورات', '')
      + `<div class="stats">${DS.stat(cs.filter(c => c.status === 'active').length, 'حملات نشطة', { icon: 'trend', tone: 'gold' })}
        ${DS.stat(ps.filter(p => p.scheduled_at && new Date(p.scheduled_at) >= now && new Date(p.scheduled_at) <= week && p.status !== 'rejected').length, 'منشورات هذا الأسبوع', { icon: 'cal' })}
        ${DS.stat(ps.filter(p => p.status === 'review').length, 'بانتظار الموافقة', { icon: 'alert', tone: 'purple' })}
        ${can('marketing.budget') ? DS.stat(money(spent), 'إجمالي الإنفاق (جنيه)', { icon: 'coins' }) : ''}
        ${can('marketing.results') ? DS.stat(money(rev), 'إيراد من الحملات (جنيه)', { icon: 'wallet', tone: 'gold' }) : ''}</div>`
      + `<h2 class="pt">المنشورات الجاية</h2>` + (upcoming.length ? `<div class="agenda">${upcoming.map(p => `<div class="ag"><b>${esc(p.title)}</b><span>${esc(PLATFORMS[p.platform])} · ${fdate(p.scheduled_at)}</span>${DS.badge(PSTAT, p.status)}</div>`).join('')}</div>` : '<div class="card muted">لا توجد منشورات مجدولة.</div>');
  } });

  // ===== campaigns =====
  if (can('marketing.view')) views.push({ label: 'الحملات', icon: 'trend', render: async (m) => {
    const cs = await camps(), CF = [
      { k: 'name', l: 'اسم الحملة' }, { k: 'objective', l: 'هدف الحملة', t: 'textarea' },
      { k: 'status', l: 'الحالة', t: 'select', opts: sel(CSTAT) },
      { k: 'start_date', l: 'تاريخ البداية', t: 'date' }, { k: 'end_date', l: 'تاريخ النهاية', t: 'date' },
      ...(can('marketing.budget') ? [{ k: 'budget', l: 'الميزانية (جنيه)', t: 'num' }] : []),
      { k: 'utm_campaign', l: 'رمز الحملة في الروابط (أحرف إنجليزية صغيرة بدون مسافات)', h: 'يُنشأ تلقائياً من الاسم عند تركه فارغاً' },
      { k: 'platforms', l: 'المنصات (افصل بفاصلة: facebook, instagram…)' }, { k: 'notes', l: 'ملاحظات', t: 'textarea' }];
    m.innerHTML = DS.hero('الحملات', 'تتبّع الحملات والحجوزات الناتجة عنها', can('marketing.campaigns') ? `<button class="btn" id="cadd">${DS.ic('plus')} حملة جديدة</button>` : '')
      + (cs.length ? `<div class="icards">${cs.map(c => `<article class="icard"><div class="icbody"><h3>${esc(c.name)}</h3>
        <p class="icsub">${DS.badge(CSTAT, c.status)} ${c.start_date ? esc(c.start_date) + ' → ' + esc(c.end_date || '…') : ''}</p>
        ${c.objective ? `<p class="muted" style="margin:0 0 12px">${esc(c.objective)}</p>` : ''}
        <div class="icmeta mkm"><span><i>منشورات</i><b>${c.posts}</b></span>${c.budget != null ? `<span><i>الإنفاق / الميزانية</i><b>${money(c.spent)} / ${money(c.budget)}</b></span>` : ''}${c.revenue != null ? `<span><i>حجوزات · إيراد</i><b>${c.bookings} · ${money(c.revenue)}</b></span>` : ''}</div>
        ${c.budget != null && c.budget > 0 ? `<div class="pbar mkb"><i style="width:${pctw(c.spent, c.budget)}%"></i></div>` : ''}
        <p class="muted" dir="ltr" style="margin:12px 0 0;text-align:start">utm_campaign=${esc(c.utm_campaign)}</p></div>
        ${can('marketing.campaigns') ? `<div class="icact"><button class="btn" data-e="${c.id}">تعديل</button><button class="btn ghost" data-d="${c.id}">حذف</button></div>` : ''}</article>`).join('')}</div>` : '<div class="card muted">لا توجد حملات بعد.</div>');
    const edit = (c) => { const f = form(CF, c ? { ...c, platforms: (c.platforms || []).join(', ') } : { status: 'draft' });
      modal({ title: c ? 'تعديل الحملة' : 'حملة جديدة', body: f, actions: [{ t: 'حفظ', fn: async () => {
        const v = collect(f, CF); if (!v.name) throw new Error('أدخل اسم الحملة');
        v.utm_campaign = slug(v.utm_campaign || v.name) || ('c' + Date.now().toString(36)); v.platforms = String(v.platforms || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
        if (c) await api('/campaigns/' + c.id, { method: 'PUT', body: v }); else await api('/campaigns', { method: 'POST', body: v });
        toast('تم الحفظ'); DS.reload(); } }] }); };
    const add = $('#cadd', m); if (add) add.onclick = () => edit(null);
    m.onclick = async (e) => { const b = e.target.closest('[data-e],[data-d]'); if (!b) return; const c = cs.find((x) => x.id === (b.dataset.e || b.dataset.d));
      if (b.dataset.e) edit(c); else if (confirm('حذف الحملة "' + c.name + '"؟ ستبقى منشوراتها بدون حملة.')) { try { await api('/campaigns/' + c.id, { method: 'DELETE' }); DS.reload(); } catch (er) { toast(er.message, true); } } };
  } });

  // ===== posts =====
  if (can('marketing.view')) views.push({ label: 'المنشورات', icon: 'list', render: async (m) => {
    const [ps, cs] = await Promise.all([api('/posts').then((r) => r.posts), camps()]); let flt = 'all';
    const PF = [{ k: 'title', l: 'عنوان المنشور (داخلي)' }, { k: 'platform', l: 'المنصة', t: 'select', opts: sel(PLATFORMS) }, { k: 'campaign_id', l: 'الحملة', t: 'select', opts: campOpts(cs) },
      { k: 'caption', l: 'نص المنشور', t: 'textarea' }, { k: 'media_url', l: 'صورة', t: 'img' }, { k: 'link_url', l: 'رابط الوجهة (من صفحة الروابط)' }, { k: 'scheduled_at', l: 'موعد النشر', t: 'dt' }];
    const draw = () => {
      const rows = ps.filter((p) => flt === 'all' || p.status === flt), groups = {};
      rows.forEach((p) => { const k = p.scheduled_at ? fday(p.scheduled_at) : 'بدون موعد'; (groups[k] = groups[k] || []).push(p); });
      $('#plist', m).innerHTML = rows.length ? Object.entries(groups).map(([day, arr]) => `<h3 class="dayh">${day}</h3><div class="icards">${arr.map((p) => `<article class="icard"><div class="icbody">
        <h3>${esc(p.title)}</h3><p class="icsub">${esc(PLATFORMS[p.platform] || p.platform)}${p.scheduled_at ? ' · ' + fdate(p.scheduled_at) : ''}${p.mk_campaigns ? ' · ' + esc(p.mk_campaigns.name) : ''}</p>
        <div>${DS.badge(PSTAT, p.status)}</div>${p.caption ? `<p class="muted pcap">${esc(p.caption)}</p>` : ''}${p.reject_reason ? `<p class="rej">سبب الرفض: ${esc(p.reject_reason)}</p>` : ''}</div>
        <div class="icact">${can('marketing.posts') ? `<button class="btn ghost" data-e="${p.id}">تعديل</button>` : ''}
          ${can('marketing.posts') && (p.status === 'draft' || p.status === 'rejected') ? `<button class="btn" data-s="${p.id}" data-v="review">إرسال للموافقة</button>` : ''}
          ${can('marketing.approve') && p.status === 'review' ? `<button class="btn" data-s="${p.id}" data-v="approved">موافقة</button><button class="btn ghost" data-s="${p.id}" data-v="rejected">رفض</button>` : ''}
          ${can('marketing.approve') && p.status === 'approved' ? `<button class="btn" data-s="${p.id}" data-v="published">تم النشر</button>` : ''}
          ${can('marketing.posts') ? `<button class="btn ghost" data-d="${p.id}">حذف</button>` : ''}</div></article>`).join('')}</div>`).join('') : '<div class="card muted">لا توجد منشورات.</div>';
    };
    m.innerHTML = DS.hero('المنشورات', 'جدولة المحتوى ومراجعته عبر جميع المنصات', can('marketing.posts') ? `<button class="btn" id="padd">${DS.ic('plus')} منشور جديد</button>` : '')
      + `<div class="chips">${[['all', 'الكل'], ...sel(PSTAT)].map(([k, l]) => `<button class="chip ${k === 'all' ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div><div id="plist"></div>`;
    draw();
    const edit = (p) => { const f = form(PF, p ? { ...p, campaign_id: p.campaign_id || '', scheduled_at: toLocalInput(p.scheduled_at) } : { platform: 'instagram', campaign_id: '' });
      modal({ title: p ? 'تعديل المنشور' : 'منشور جديد', body: f, actions: [{ t: 'حفظ', fn: async () => {
        const v = collect(f, PF); if (!v.title) throw new Error('أدخل عنوان المنشور'); v.scheduled_at = v.scheduled_at ? new Date(v.scheduled_at).toISOString() : null;
        if (p) await api('/posts/' + p.id, { method: 'PUT', body: v }); else await api('/posts', { method: 'POST', body: v });
        toast('تم الحفظ'); DS.reload(); } }] }); };
    const add = $('#padd', m); if (add) add.onclick = () => edit(null);
    m.onclick = async (e) => {
      const fb = e.target.closest('[data-f]'); if (fb) { flt = fb.dataset.f; m.querySelectorAll('[data-f]').forEach((x) => x.classList.toggle('on', x === fb)); draw(); return; }
      const b = e.target.closest('[data-e],[data-s],[data-d]'); if (!b) return; const id = b.dataset.e || b.dataset.s || b.dataset.d, p = ps.find((x) => x.id === id);
      try {
        if (b.dataset.e) edit(p);
        else if (b.dataset.d) { if (confirm('حذف هذا المنشور؟')) { await api('/posts/' + id, { method: 'DELETE' }); DS.reload(); } }
        else if (b.dataset.v === 'rejected') { const why = prompt('سبب الرفض (اختياري)') ; if (why === null) return; await api('/posts/' + id, { method: 'PUT', body: { status: 'rejected', reject_reason: why } }); DS.reload(); }
        else if (b.dataset.v === 'published') { const url = prompt('رابط المنشور بعد النشر (اختياري)') ; if (url === null) return; await api('/posts/' + id, { method: 'PUT', body: { status: 'published', post_url: url } }); DS.reload(); }
        else { await api('/posts/' + id, { method: 'PUT', body: { status: b.dataset.v, reject_reason: null } }); DS.reload(); }
      } catch (er) { toast(er.message, true); }
    };
  } });

  // ===== budget =====
  if (can('marketing.budget')) views.push({ label: 'الميزانية', icon: 'coins', render: async (m) => {
    const [sp, cs] = await Promise.all([api('/spend').then((r) => r.spend), camps()]);
    const SF = [{ k: 'campaign_id', l: 'الحملة', t: 'select', opts: campOpts(cs, '— اختر الحملة —') }, { k: 'spend_date', l: 'التاريخ', t: 'date' }, { k: 'platform', l: 'المنصة', t: 'select', opts: sel(PLATFORMS) }, { k: 'amount', l: 'المبلغ المصروف (جنيه)', t: 'num' }, { k: 'impressions', l: 'مرات الظهور (اختياري)', t: 'num' }, { k: 'clicks', l: 'النقرات (اختياري)', t: 'num' }, { k: 'notes', l: 'ملاحظة' }];
    const tot = sp.reduce((a, x) => a + Number(x.amount), 0);
    m.innerHTML = DS.hero('الميزانية والإنفاق', 'تسجيل مصروفات الإعلانات ومتابعة كل حملة', `<button class="btn" id="sadd">${DS.ic('plus')} تسجيل إنفاق</button>`)
      + `<div class="stats">${DS.stat(money(tot), 'إجمالي الإنفاق (جنيه)', { icon: 'coins', tone: 'gold' })}${DS.stat(money(sp.reduce((a, x) => a + (x.clicks || 0), 0)), 'نقرات', { icon: 'trend' })}${DS.stat(money(sp.reduce((a, x) => a + (x.impressions || 0), 0)), 'ظهور', { icon: 'star' })}</div>`
      + `<h2 class="pt">الحملات</h2>` + (cs.length ? `<div class="icards">${cs.map((c) => `<article class="icard"><div class="icbody"><h3>${esc(c.name)}</h3><div class="icmeta mkm"><span><i>الميزانية</i><b>${money(c.budget)}</b></span><span><i>المصروف</i><b>${money(c.spent)}</b></span><span><i>المتبقي</i><b>${money((c.budget || 0) - (c.spent || 0))}</b></span></div><div class="pbar mkb"><i style="width:${pctw(c.spent, c.budget)}%"></i></div></div></article>`).join('')}</div>` : '<div class="card muted">أنشئ حملة أولاً.</div>')
      + `<h2 class="pt">سجل الإنفاق</h2>` + (sp.length ? `<div class="icards">${sp.map((x) => `<article class="icard"><div class="icbody"><h3>${money(x.amount)} جنيه</h3><p class="icsub">${esc(x.mk_campaigns ? x.mk_campaigns.name : '')} · ${esc(PLATFORMS[x.platform] || x.platform)} · ${esc(x.spend_date)}</p>${x.notes ? `<p class="muted">${esc(x.notes)}</p>` : ''}</div><div class="icact"><button class="btn ghost" data-d="${x.id}">حذف</button></div></article>`).join('')}</div>` : '<div class="card muted">لا يوجد إنفاق مسجّل.</div>');
    $('#sadd', m).onclick = () => { const f = form(SF, { spend_date: new Date().toISOString().slice(0, 10), platform: 'facebook', campaign_id: '' });
      modal({ title: 'تسجيل إنفاق', body: f, actions: [{ t: 'حفظ', fn: async () => { const v = collect(f, SF); if (!v.campaign_id || !(v.amount >= 0) || v.amount === undefined) throw new Error('اختر الحملة وأدخل المبلغ'); await api('/spend', { method: 'POST', body: v }); toast('تم التسجيل'); DS.reload(); } }] }); };
    m.onclick = async (e) => { const b = e.target.closest('[data-d]'); if (b && confirm('حذف هذا السجل؟')) { try { await api('/spend/' + b.dataset.d, { method: 'DELETE' }); DS.reload(); } catch (er) { toast(er.message, true); } } };
  } });

  // ===== tracking links =====
  if (can('marketing.links')) views.push({ label: 'الروابط', icon: 'code', render: async (m) => {
    const cs = await camps(), www = ((window.DS_SITES || {}).www || location.origin).replace(/\/$/, '').replace(/^(?!https?:)/, 'https://');
    const PAGES = [['/', 'الصفحة الرئيسية'], ['/excursions/', 'الرحلات'], ['/hotels/', 'الفنادق'], ['/restaurants/', 'المطاعم'], ['/nightlife/', 'الحياة الليلية'], ['/photographers/', 'المصورون'], ['/packages/', 'الباكدجات'], ['/transfers/', 'الترانسفير']];
    const LF = [{ k: 'campaign', l: 'الحملة', t: 'select', opts: cs.map((c) => [c.utm_campaign, c.name]) }, { k: 'source', l: 'المصدر (المنصة)', t: 'select', opts: sel(PLATFORMS) }, { k: 'medium', l: 'نوع الإعلان', t: 'select', opts: [['social', 'منشور عادي'], ['paid', 'إعلان مدفوع'], ['story', 'ستوري'], ['bio', 'لينك البايو'], ['influencer', 'مؤثر']] }, { k: 'page', l: 'الصفحة المستهدفة', t: 'select', opts: PAGES }, { k: 'custom', l: 'أو رابط صفحة محددة (اختياري)' }];
    m.innerHTML = DS.hero('روابط التتبع', 'تُنسب الحجوزات القادمة من الرابط إلى الحملة المحددة', '') + (cs.length ? `<div id="lf"></div><div class="card" id="lout" style="margin-top:14px"><span class="ct">الرابط</span><p id="lurl" dir="ltr" style="word-break:break-all;text-align:start;margin:10px 0 16px"></p><button class="btn" id="lcopy">نسخ الرابط</button></div>` : '<div class="card muted">أنشئ حملة أولاً لإنشاء الروابط.</div>');
    if (!cs.length) return;
    const f = form(LF, {}); $('#lf', m).appendChild(f);
    const build = () => { const v = collect(f, LF); let u; try { u = new URL(v.custom ? (v.custom.startsWith('http') ? v.custom : www + (v.custom.startsWith('/') ? '' : '/') + v.custom) : www + v.page); } catch { u = new URL(www + '/'); }
      u.searchParams.set('utm_campaign', v.campaign); u.searchParams.set('utm_source', v.source); u.searchParams.set('utm_medium', v.medium); return u.toString(); };
    const upd = () => { $('#lurl', m).textContent = build(); }; f.addEventListener('input', upd); f.addEventListener('change', upd); upd();
    $('#lcopy', m).onclick = async () => { try { await navigator.clipboard.writeText(build()); toast('تم النسخ'); } catch { toast('تعذّر النسخ، انسخ الرابط يدوياً', true); } };
  } });

  // ===== results =====
  if (can('marketing.results')) views.push({ label: 'النتائج', icon: 'pct', render: async (m) => {
    const r = await api('/results'), cs = await camps(), nm = Object.fromEntries(cs.map((c) => [c.utm_campaign, c.name]));
    m.innerHTML = DS.hero('نتائج الحملات', 'الحجوزات المكتملة القادمة من روابط التتبع', '')
      + `<div class="stats">${DS.stat(r.total.bookings, 'حجوزات من الحملات', { icon: 'cal', tone: 'gold' })}${DS.stat(money(r.total.revenue), 'إيراد (جنيه)', { icon: 'wallet' })}</div>`
      + `<h2 class="pt">حسب الحملة</h2><div class="card">${r.by_campaign.length ? DS.hbars(r.by_campaign.map((x) => ({ l: (nm[x.campaign] || x.campaign) + ' — ' + x.bookings + ' حجز', v: Math.round(x.revenue), c: 'var(--gold)' }))) : '<span class="muted">لا توجد حجوزات متتبَّعة بعد.</span>'}</div>`
      + `<h2 class="pt">حسب المنصة</h2><div class="card">${r.by_source.length ? DS.hbars(r.by_source.map((x) => ({ l: (PLATFORMS[x.source] || x.source) + ' — ' + x.bookings + ' حجز', v: Math.round(x.revenue), c: 'var(--blue)' }))) : '<span class="muted">لا توجد بيانات بعد.</span>'}</div>`;
  } });
  return views;
} });
})();
