/* Discover Sharm — Super Admin console (uses /console/console.js). Talks only to /api/admin/* */
(function () {
const { esc, tr, money, dt, badge, PAY, table, modal, form, collect, api, toast, thumb } = DS;
const ROLE_L = { super_admin: 'سوبر أدمن', trips_owner: 'مكتب رحلات', hotels_owner: 'مالك فنادق', restaurants_owner: 'مالك مطعم / كافيه', transfers_owner: 'ترانسفير', packages_owner: 'مكتب باكدجات', nightlife_owner: 'دسكو / حياة ليلية', photographers_owner: 'مصور', seller: 'سيلر' };
const ROLE_OPTS = Object.entries(ROLE_L).filter(([k]) => k !== 'super_admin');
const STATIC_TYPES = ['article', 'review', 'promoSlide'];   // now plain JSON in the repo (shared/data/*.json), no longer managed here
const TYPES = { hotel: 'الفنادق', excursion: 'الرحلات', package: 'الباكدجات', nightlife: 'الحياة الليلية', photographer: 'المصورون', transfer: 'الترانسفير', destination: 'الوجهات', restaurant: 'المطاعم', article: 'المقالات', review: 'تقييمات الموقع', promoSlide: 'شرائح الصفحة الرئيسية', journal: 'التدوينات' };
const GH_ONLY = ['journal', 'destination'];   // stored only in the GitHub data repo: no owner, just draft / published
const STL_GH = { draft: 'مسودة', published: 'منشور' };
const OWNER_ROLE = { hotel: 'hotels_owner', excursion: 'trips_owner', package: 'packages_owner', nightlife: 'nightlife_owner', photographer: 'photographers_owner', transfer: 'transfers_owner', restaurant: 'restaurants_owner' };
const STL = { draft: 'مسودة', pending_review: 'بانتظار المراجعة', published: 'منشور', archived: 'مؤرشف' };
const PROP_TYPES = ['hotel', 'excursion', 'package', 'nightlife', 'photographer', 'transfer', 'restaurant', 'journal', 'destination'];   // items stored as JSON files in the private GitHub data repo (via the content Worker)
const nameOf = i => tr(i.name || i.title || i.vehicleType || i.itemName) || i.id;
const rname = (roles, id) => { const r = roles.find(x => x.uid === id); return r ? esc(r.name || r.email) : (id ? '<span class="muted">' + esc(id.slice(0, 8)) + '…</span>' : '<span class="muted">—</span>'); };
const roles = async () => (await api('/roles')).roles;

// ---- create / promote account ----
const ACC = [{ k: 'role', l: 'نوع الحساب', t: 'select', opts: ROLE_OPTS }, { k: 'name', l: 'الاسم' }, { k: 'email', l: 'الإيميل', h: 'لحساب جديد' }, { k: 'pw', l: 'كلمة مرور مبدئية (6+ حروف)', t: 'pass', h: 'لحساب جديد' }, { k: 'phone', l: 'التليفون' }, { k: 'commissionRate', l: 'نسبة عمولة خاصة % (فاضي = الافتراضي)', t: 'num' }, { k: 'uid', l: 'أو: uid لحساب موجود', h: 'إذا كان العميل مسجلاً مسبقاً (من تبويب العملاء) اترك البريد وكلمة المرور فارغين' }];
function accountModal(pre) {
  const f = form(ACC, pre || {});
  modal({ title: 'إنشاء / ترقية حساب أونر', body: f, actions: [{ t: 'حفظ', fn: async () => { const v = collect(f, ACC); await api('/roles', { method: 'POST', body: { role: v.role, name: v.name, email: v.email, password: v.pw, phone: v.phone, commissionRate: v.commissionRate, uid: v.uid || undefined } }); toast('تم'); setTimeout(DS.reload, 100); } }] });
}

const M = DS.adminModules({});
// phones show the first four sections in the bottom bar: Home, Content, Bookings, Messages (the rest stay in the side menu / all-sections sheet, in their usual order)
const firstViews = (labels, list) => [...labels.map(l => list.find(v => v.label === l)).filter(Boolean), ...list.filter(v => !labels.includes(v.label))];
const appsTab = async m => {

    const list = (await api('/applications')).applications, R = { Hotel: 'hotels_owner', 'Trip Supplier': 'trips_owner', 'Package Partner': 'packages_owner', Nightlife: 'nightlife_owner', Photographer: 'photographers_owner', Transfer: 'transfers_owner', Restaurant: 'restaurants_owner' };
    const ST = { new: ['جديد', 'blue'], contacted: ['اتواصلنا', 'amber'], approved: ['مقبول', 'green'], rejected: ['مرفوض', 'red'] };
    m.innerHTML = '<h2 class="pt">طلبات الانضمام كشريك</h2>' + table([{ h: 'النشاط', f: a => `<b>${esc(a.businessName)}</b><div class="muted">${esc(a.partnerType)}</div>` }, { h: 'التواصل', f: a => `${esc(a.contactName)}<div class="muted">${esc(a.phone)} · ${esc(a.email)}</div>` }, { h: 'الحالة', f: a => DS.badge(ST, a.status) }, { h: 'التاريخ', f: a => dt(a.createdAt) }], list, { click: true, empty: 'لا توجد طلبات' });
    m.onclick = e => {
      const r = e.target.closest('tr[data-i]'); if (!r) return; const a = list[+r.dataset.i], b = document.createElement('div');
      b.innerHTML = `<div class="kv"><b>النشاط</b><span>${esc(a.businessName)} (${esc(a.partnerType)})</span><b>المسؤول</b><span>${esc(a.contactName)}</span><b>تليفون</b><span dir="ltr">${esc(a.phone)}</span><b>إيميل</b><span>${esc(a.email)}</span><b>رسالة</b><span>${esc(a.message || '—')}</span><b>مستندات</b><span>${(a.documents || []).map((d, i) => `<a href="#" data-doc="${i}">${esc(d.name)}</a>`).join(' · ') || '—'}</span></div>
        <div class="fld"><label>الحالة</label><select id="st">${DS.opts(ST, a.status)}</select></div><div class="fld"><label>ملاحظة داخلية</label><textarea id="nt">${esc(a.adminNote || '')}</textarea></div>`;
      b.onclick = async ev => { const l = ev.target.closest('[data-doc]'); if (!l) return; ev.preventDefault(); try { const full = (await api('/applications/' + a.id)).application, d = full.documents[+l.dataset.doc]; const x = document.createElement('a'); x.href = d.data.startsWith('data:') ? d.data : 'data:application/octet-stream;base64,' + d.data; x.download = d.name; x.click(); } catch (er) { toast(er.message, true); } };
      modal({ title: a.businessName, body: b, actions: [
        { t: 'حفظ', fn: async () => { await api('/applications/' + a.id, { method: 'PUT', body: { status: b.querySelector('#st').value, adminNote: b.querySelector('#nt').value } }); DS.reload(); } },
        { t: 'إنشاء حساب أونر', cls: 'ghost', fn: async (mb, close) => { close(); accountModal({ role: R[a.partnerType], name: a.contactName, email: a.email, phone: a.phone }); return false; } },
        { t: 'مسح', cls: 'red', fn: async () => { if (!confirm('مسح الطلب؟')) return false; await api('/applications/' + a.id, { method: 'DELETE' }); DS.reload(); } }] });
    };
}
const actTab = async m => {

    const list = (await api('/booking-activations')).requests, ST = { pending: ['بانتظار المراجعة', 'amber'], approved: ['مقبول', 'green'], rejected: ['مرفوض', 'red'], revoked: ['موقوف', 'gray'] };
    const KN = { hotel: 'فندق', excursion: 'رحلات', package: 'باكدجات', transfer: 'ترانسفير', restaurant: 'مطعم / كافيه', nightlife: 'حياة ليلية', photographer: 'مصور' };
    const DOCN = { commercialRegistration: 'السجل التجاري', taxCard: 'البطاقة الضريبية', ownerId: 'بطاقة المالك', license: 'الترخيص', vehicleLicense: 'رخص السيارات', signedContract: 'العقد الموقّع' };
    const kinds = a => (a.kinds || []).map(k => KN[k] || k).join('، ');
    const pend = list.filter(x => x.status === 'pending').length;
    m.innerHTML = `<h2 class="pt">طلبات تفعيل نظام الحجز ${pend ? `<span class="badge b-amber">${pend} جديد</span>` : ''}</h2><p class="muted" style="margin:-4px 0 14px">الموقع دليل سياحي، والحجز يُفعَّل لكل أونر على حدة بعد مراجعة مستنداته فقط.</p>` + table([{ h: 'النشاط', f: a => `<b>${esc(a.businessName)}</b><div class="muted">${esc(kinds(a))}</div>` }, { h: 'التواصل', f: a => `${esc(a.contactName)}<div class="muted">${esc(a.phone)} · ${esc(a.email || '')}</div>` }, { h: 'المستندات', f: a => String((a.docs || []).length) }, { h: 'الحالة', f: a => DS.badge(ST, a.status) + (a.enabled ? ' <span class="badge b-green">الحجز مفعّل</span>' : '') }, { h: 'التاريخ', f: a => dt(a.createdAt) }], list, { click: true, empty: 'لا توجد طلبات' });
    m.onclick = e => {
      const r = e.target.closest('tr[data-i]'); if (!r) return; const a = list[+r.dataset.i], b = document.createElement('div');
      const name = n => { const k = String(n).split('_')[0]; return DOCN[k] || k; };
      b.innerHTML = `<div class="kv"><b>النشاط</b><span>${esc(a.businessName)} (${esc(kinds(a))})</span><b>المسؤول</b><span>${esc(a.contactName)}</span><b>تليفون</b><span dir="ltr">${esc(a.phone)}</span><b>إيميل</b><span>${esc(a.email || '—')}</span><b>ملاحظات</b><span>${esc(a.message || '—')}</span><b>مستندات</b><span>${(a.docs || []).map((d, i) => `<a href="#" data-doc="${i}">${esc(name(d))}</a>`).join(' · ') || '—'}</span><b>الحالة</b><span>${DS.badge(ST, a.status)}${a.enabled ? ' · الحجز مفعّل' : ''}</span></div>
        ${a.status === 'pending' ? '<div class="fld"><label>ملاحظة تصل للأونر (إجبارية عند الرفض)</label><textarea id="nt" placeholder="مثال: صورة الترخيص غير واضحة"></textarea></div>' : ''}`;
      b.onclick = async ev => { const l = ev.target.closest('[data-doc]'); if (!l) return; ev.preventDefault(); try { const d = (await api('/booking-activations/' + a.id)).request.documents[+l.dataset.doc]; const x = document.createElement('a'); x.href = d.data.startsWith('data:') ? d.data : 'data:application/octet-stream;base64,' + d.data; x.download = d.name; x.click(); } catch (er) { toast(er.message, true); } };
      const decide = st => async () => { const note = (b.querySelector('#nt') || {}).value || ''; if (st === 'rejected' && !note.trim()) { toast('اكتب سبب الرفض ليصل للأونر', true); return false; } await api('/booking-activations/' + a.id, { method: 'PUT', body: { status: st, adminNote: note } }); DS.reload(); };
      const acts = [];
      if (a.status === 'pending') acts.push({ t: 'موافقة وتفعيل الحجز', fn: decide('approved') }, { t: 'رفض', cls: 'red', fn: decide('rejected') });
      if (a.enabled) acts.push({ t: 'إيقاف الحجز لهذا الأونر', cls: 'red', fn: async () => { if (!confirm('إيقاف الحجز لكل عناصر هذا الأونر؟ الحجوزات القائمة لا تتأثر.')) return false; await api('/booking-activations/owner/' + a.userId, { method: 'POST', body: { enabled: false } }); DS.reload(); } });
      else if (a.status !== 'pending') acts.push({ t: 'تفعيل الحجز يدويًا', cls: 'ghost', fn: async () => { if (!confirm('تفعيل الحجز لهذا الأونر دون مراجعة جديدة؟')) return false; await api('/booking-activations/owner/' + a.userId, { method: 'POST', body: { enabled: true } }); DS.reload(); } });
      modal({ title: a.businessName, body: b, actions: acts });
    };
}
const ownersTab = async m => {
  const list = (await api('/booking-activations/owners')).owners;
  m.innerHTML = '<p class="muted" style="margin:0 0 14px">الموقع دليل سياحي. فعّل الحجز لأي أونر بعينه (حتى لو ما قدّمش مستندات)، والباقي يظهر بدون أسعار وبدون حجز. عناصر Discover Sharm نفسها تتفعّل من محرر كل عنصر.</p>' + table([{ h: 'الأونر', f: a => `<b>${esc(a.businessName)}</b><div class="muted">${esc(a.name || '')} · ${esc(a.email || '')}</div>` }, { h: 'العناصر', f: a => String(a.items) }, { h: 'الحجز', f: a => a.enabled ? '<span class="badge b-green">مفعّل</span>' : '<span class="badge b-gray">دليل فقط</span>' }, { h: '', f: a => `<button class="btn sm${a.enabled ? ' red' : ''}" data-uid="${esc(a.userId)}" data-on="${a.enabled ? 0 : 1}">${a.enabled ? 'إيقاف الحجز' : 'تفعيل الحجز'}</button>` }], list, { empty: 'لا يوجد أونرز بعد' });
  m.onclick = async e => { const b = e.target.closest('[data-uid]'); if (!b) return; const on = b.dataset.on === '1'; if (!confirm(on ? 'تفعيل الحجز لكل عناصر هذا الأونر؟' : 'إيقاف الحجز لكل عناصر هذا الأونر؟ الحجوزات القائمة لا تتأثر.')) return; try { await api('/booking-activations/owner/' + b.dataset.uid, { method: 'POST', body: { enabled: on } }); DS.reload(); } catch (er) { toast(er.message, true); } };
};
DS.start({ key: 'admin', title: 'لوحة السوبر أدمن', roleLabel: 'سوبر أدمن', api: '/api/admin', views: firstViews(['الرئيسية', 'المحتوى', 'الحجوزات', 'الرسائل'], [
  // ================= dashboard =================
  { label: 'الرئيسية', icon: 'home', render: async m => {
    const [s, bk] = await Promise.all([api('/stats'), api('/bookings')]), rs = await roles();
    const owners = Object.entries(s.roleCounts).filter(([k]) => k !== 'super_admin').reduce((a, [, v]) => a + v, 0), rev = Object.values(s.revenue).reduce((a, v) => a + v, 0);
    const TL = { hotel: 'فنادق', excursion: 'رحلات', package: 'باكدجات', transfer: 'ترانسفير' }, TC = { hotel: 'var(--blue)', excursion: 'var(--gold)', package: 'var(--purple, #a78bfa)', transfer: 'var(--green)' };
    const lab = s.series.map(x => x.d.slice(5).replace('-', '/')), todo = s.needsRefund + s.payoutsOpen.count + s.applications;
    m.innerHTML = DS.hero('لوحة التحكم', new Date().toLocaleDateString(window.DS_ALANG === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), `<button class="btn" data-go="المحاسبة">${DS.ic('wallet')} المحاسبة</button><button class="btn ghost" data-go="الحسابات">${DS.ic('plus')} إضافة حساب</button>`) +
      `<div class="stats">${DS.stat(money(rev), 'إجمالي المبيعات المدفوعة (جنيه)', { icon: 'coins', tone: 'gold' })}${DS.stat(s.bookings, 'إجمالي الحجوزات', { icon: 'cal', sub: s.last30 + ' آخر 30 يوم' })}${DS.stat(s.payoutsOpen.count, 'طلبات صرف مفتوحة', { icon: 'wallet', tone: s.payoutsOpen.count ? 'red' : 'green', sub: money(s.payoutsOpen.amount) + ' جنيه' })}${DS.stat(s.needsRefund, 'استرداد مطلوب', { icon: 'alert', tone: s.needsRefund ? 'red' : 'green' })}
      ${DS.stat(owners, 'حسابات الأونرز', { icon: 'shield', tone: 'purple' })}${DS.stat((s.items.hotel ?? 0) + (s.items.excursion ?? 0) + (s.items.package ?? 0) + (s.items.transfer ?? 0), 'عناصر على الموقع', { icon: 'layers', sub: `${s.items.hotel ?? '؟'} فندق · ${s.items.excursion ?? '؟'} رحلة · ${s.items.package ?? '؟'} باكدج · ${s.items.transfer ?? '؟'} ترانسفير` })}${DS.stat(s.applications, 'طلبات شركاء', { icon: 'brief', tone: 'gold' })}${DS.stat(s.messages, 'رسائل تواصل', { icon: 'mail' })}</div>
      <div class="g2"><div class="card"><span class="ct">الإيراد اليومي — آخر 30 يوم (جنيه)</span>${DS.area(lab, s.series.map(x => x.rev), 'var(--gold)', 'r1')}</div>
        <div class="card"><span class="ct">المبيعات حسب النوع</span>${DS.donut(Object.entries(s.revenueByType).map(([k, v]) => ({ l: TL[k] || k, v: Math.round(v), c: TC[k] || '#999' })))}</div></div>
      <div class="g2"><div class="card"><span class="ct">عدد الحجوزات اليومي</span>${DS.bars(lab, s.series.map(x => x.n), 'var(--blue)')}</div>
        <div class="card"><span class="ct">حالة الحجوزات</span>${DS.hbars(Object.entries(s.byStatus).map(([k, v]) => ({ l: DS.PAY[k] ? DS.PAY[k][0] : k, v, c: DS.STC[k] || '#999' })))}<span class="ct" style="margin-top:18px">إجراءات سريعة</span><div class="qa"><button data-go="الحجوزات">${DS.ic('cal')}الحجوزات</button><button data-go="المحتوى">${DS.ic('layers')}المحتوى</button><button data-go="طلبات الشركاء">${DS.ic('brief')}الطلبات${s.applications ? ' (' + s.applications + ')' : ''}</button><button data-go="الحسابات">${DS.ic('users')}الحسابات</button></div></div></div>
      <h2 class="pt">آخر الحجوزات ${todo ? `<span class="badge b-amber">${todo} عناصر تحتاج متابعة</span>` : ''}</h2>` + table([{ h: 'الحجز', f: b => `<b>${esc(b.id)}</b><div class="muted">${dt(b.createdAt)}</div>` }, { h: 'النوع', f: b => TL[b.type] || b.type }, { h: 'العميل', f: b => esc(b.name || '') }, { h: 'الأونر', f: b => rname(rs, b.ownerUid) }, { h: 'الإجمالي', f: b => money(b.total) }, { h: 'الدفع', f: b => DS.payBadge(b) }], bk.bookings.slice(0, 7), { empty: 'لا توجد حجوزات بعد' });
    m.onclick = e => { const g = e.target.closest('[data-go]'); if (g) DS.go(g.dataset.go); };
  } },
  // ================= accounts: every account type, full control (super admin) =================
  DS.accountsView(),
  // ================= live visitors on a world map =================
  DS.visitorsView(),
  // ================= sellers: verification, deposit / limits, risk signals, customer reports =================
  M.sellers,
  // ================= content (visual editor — no JSON editing) =================
  M.content,
  // ================= bookings =================
  { label: 'الحجوزات', icon: 'cal', render: async m => DS.bookingsView({ admin: true, roles: await roles() })(m) },
  // ================= accounting =================
  { label: 'المحاسبة', icon: 'wallet', render: async m => {
    let tab = 'report', rs = (await roles()).filter(r => r.role !== 'super_admin'), q = { from: '', to: '', basis: 'booked', type: '', owner: '' }, sel = '';
    const PS = { requested: ['قيد المراجعة', 'amber'], paid: ['اتحوّل', 'green'], rejected: ['مرفوض', 'red'], cancelled: ['ملغي', 'gray'] };
    const rawName = id => { const r = rs.find(x => x.uid === id); return r ? (r.name || r.email) : ''; };
    const oname = id => { const r = rs.find(x => x.uid === id); return r ? esc(r.name || r.email) : '—'; };
    const ownerSel = (id, cur, all) => `<select id="${id}">${all ? '<option value="">كل الأونرز</option>' : '<option value="">— اختر أونراً —</option>'}${rs.map(r => `<option value="${r.uid}" ${r.uid === cur ? 'selected' : ''}>${esc(r.name || r.email)} (${ROLE_L[r.role]})</option>`).join('')}</select>`;
    const V = {
      // ---- reports ----
      report: async box => {
        const qs = Object.entries(q).filter(([, v]) => v).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&'), d = await api('/finance/report?' + qs), t = d.totals;
        box.innerHTML = `<div class="card"><div class="row"><label class="muted">من</label><input type="date" id="qf" value="${q.from}" style="max-width:150px"><label class="muted">إلى</label><input type="date" id="qt" value="${q.to}" style="max-width:150px">
          <select id="qb" style="max-width:190px"><option value="booked" ${q.basis === 'booked' ? 'selected' : ''}>بتاريخ الحجز (المبيعات)</option><option value="realized" ${q.basis === 'realized' ? 'selected' : ''}>بتاريخ التنفيذ (المحقق)</option></select>
          <select id="qy" style="max-width:130px"><option value="">كل الأنواع</option><option value="hotel" ${q.type === 'hotel' ? 'selected' : ''}>فنادق</option><option value="excursion" ${q.type === 'excursion' ? 'selected' : ''}>رحلات</option><option value="package" ${q.type === 'package' ? 'selected' : ''}>باكدجات</option><option value="transfer" ${q.type === 'transfer' ? 'selected' : ''}>ترانسفير</option></select>${ownerSel('qo', q.owner, true)}<button class="btn" id="qg">تحديث</button></div></div>
          <div class="stats">${DS.stat(money(t.gross), 'مبيعات مدفوعة (قبل الضرائب)')}${DS.stat(money(t.taxes), 'ضرائب/رسوم محصّلة (للمنصة)')}${DS.stat(money(t.commissionRealized), 'عمولتك المحققة (خدمات اتنفّذت)')}${DS.stat(money(t.commissionPending), 'عمولة معلّقة (الخدمة لم تُنفَّذ بعد)')}${DS.stat(money(t.netRealized), 'صافي الأونرز المحقق')}${DS.stat(money(t.owed), 'مستحق للأونرز حالياً')}${DS.stat(money(t.paidOut), 'اتحوّل للأونرز')}${DS.stat(money(t.pendingPayouts), 'طلبات صرف مفتوحة')}${t.unowned ? DS.stat(money(t.unowned), 'مبيعات بدون أونر') : ''}</div>
          <h2 class="pt">حسب الأونر <button class="btn ghost sm" id="c1">CSV</button></h2>` + table([{ h: 'الأونر', f: o => `<b>${esc(o.name)}</b><div class="muted">${ROLE_L[o.role]}</div>` }, { h: 'حجوزات', f: o => o.bookings }, { h: 'مبيعات', f: o => money(o.gross) }, { h: 'عمولة محققة', f: o => money(o.commissionRealized) }, { h: 'عمولة معلّقة', f: o => money(o.commissionPending) }, { h: 'صافي محقق', f: o => money(o.netRealized) }, { h: 'رصيده المتاح', f: o => `<b>${money(o.balance.available)}</b>` }, { h: 'اتحوّل له', f: o => money(o.balance.paid) }], d.owners) +
          `<h2 class="pt" style="margin-top:16px">تفاصيل الحجوزات ${d.truncated ? '<span class="muted">(أول 1500)</span>' : ''} <button class="btn ghost sm" id="c2">CSV</button></h2>` + table([{ h: 'الحجز', f: r => esc(r.id) }, { h: 'الأونر', f: r => oname(r.ownerUid) }, { h: 'العنصر', f: r => esc(r.item) }, { h: 'الحجز', f: r => dt(r.createdAt) }, { h: 'الخدمة', f: r => esc(r.serviceDate) }, { h: 'المبلغ', f: r => money(r.gross) }, { h: '%', f: r => r.rate ?? '' }, { h: 'العمولة', f: r => r.commission == null ? '' : money(r.commission) }, { h: 'الحالة', f: r => r.realized ? '<span class="badge b-green">محقق</span>' : '<span class="badge b-amber">معلّق</span>' }], d.rows.slice(0, 200));
        box.querySelector('#qg').onclick = () => { q = { from: box.querySelector('#qf').value, to: box.querySelector('#qt').value, basis: box.querySelector('#qb').value, type: box.querySelector('#qy').value, owner: box.querySelector('#qo').value }; draw(); };
        box.querySelector('#c1').onclick = () => DS.csv('owners-report.csv', ['الأونر', 'النوع', 'حجوزات', 'مبيعات', 'عمولة محققة', 'عمولة معلقة', 'صافي محقق', 'رصيد متاح', 'اتحوّل'], d.owners.map(o => [o.name, ROLE_L[o.role], o.bookings, o.gross, o.commissionRealized, o.commissionPending, o.netRealized, o.balance.available, o.balance.paid]));
        box.querySelector('#c2').onclick = () => DS.csv('bookings-report.csv', ['الحجز', 'النوع', 'الأونر', 'العنصر', 'العميل', 'تاريخ الحجز', 'تاريخ الخدمة', 'المبلغ', 'نسبة العمولة', 'العمولة', 'صافي الأونر', 'الحالة'], d.rows.map(r => [r.id, r.type, rawName(r.ownerUid), r.item, r.customer, r.createdAt, r.serviceDate, r.gross, r.rate, r.commission, r.net, r.realized ? 'محقق' : 'معلّق']));
      },
      // ---- payout requests ----
      payouts: async box => {
        const st = V._st ?? 'requested', d = (await api('/finance/payouts' + (st ? '?status=' + st : ''))).payouts;
        box.innerHTML = `<div class="row" style="justify-content:space-between"><div class="chips">${['requested', 'paid', 'rejected', ''].map(k => `<span class="chip ${k === st ? 'on' : ''}" data-s="${k}">${k ? PS[k][0] : 'الكل'}</span>`).join('')}</div><button class="btn" id="mp">+ تسجيل صرف يدوي</button></div>` +
          table([{ h: 'الرقم', f: p => `<b>${esc(p.id)}</b><div class="muted">${dt(p.requestedAt)}</div>` }, { h: 'الأونر', f: p => oname(p.ownerUid) }, { h: 'المبلغ', f: p => `<b>${money(p.amount)}</b>` }, { h: 'التحويل على', f: p => `${DS.METHOD[p.method] || ''}<div class="muted" dir="auto">${esc(DS.acctText(p.account))}</div>` }, { h: 'الحالة', f: p => DS.badge(PS, p.status) + (p.reference ? `<div class="muted">${esc(p.reference)}</div>` : '') },
            { h: '', f: p => p.status === 'requested' ? `<button class="btn sm" data-a="paid" data-i="${p.id}">تم التحويل</button> <button class="btn ghost sm" data-a="rej" data-i="${p.id}">رفض</button>` : '' }], d, { empty: 'لا توجد طلبات' });
        box.onclick = async e => {
          const c = e.target.closest('[data-s]'); if (c) { V._st = c.dataset.s; return draw(); }
          const b = e.target.closest('[data-a]'); if (!b) return;
          try {
            if (b.dataset.a === 'paid') { const ref = prompt('رقم العملية / مرجع التحويل (إنستا باي أو بنك):'); if (!ref) return; await api('/finance/payouts/' + b.dataset.i, { method: 'PUT', body: { status: 'paid', reference: ref } }); }
            if (b.dataset.a === 'rej') { const why = prompt('سبب الرفض (سيظهر للشريك):'); if (!why) return; await api('/finance/payouts/' + b.dataset.i, { method: 'PUT', body: { status: 'rejected', note: why } }); }
            draw();
          } catch (er) { toast(er.message, true); }
        };
        box.querySelector('#mp').onclick = () => { const S = [{ k: 'ownerUid', l: 'الأونر', t: 'select', opts: rs.map(r => [r.uid, r.name || r.email]) }, { k: 'amount', l: 'المبلغ', t: 'num' }, { k: 'method', l: 'الطريقة', t: 'select', opts: [['instapay', 'إنستا باي'], ['bank', 'تحويل بنكي']] }, { k: 'reference', l: 'رقم العملية / المرجع' }, { k: 'note', l: 'ملاحظة' }], f = form(S, {});
          modal({ title: 'تم تسجيل الصرف بالفعل', body: f, actions: [{ t: 'حفظ', fn: async () => { await api('/finance/payouts', { method: 'POST', body: collect(f, S) }); toast('اتسجّل'); draw(); } }] }); };
      },
      // ---- owner statement ----
      owner: async box => {
        box.innerHTML = `<div class="card">${ownerSel('so', sel, false)}</div><div id="st"></div>`;
        box.querySelector('#so').onchange = e => { sel = e.target.value; draw(); };
        if (!sel) return;
        const d = await api('/finance/owner/' + sel), S = d.summary, st = box.querySelector('#st');
        st.innerHTML = `<div class="stats">${DS.stat(money(S.available), 'رصيد متاح')}${DS.stat(money(S.earned), 'أرباح مسجّلة')}${DS.stat(money(S.commission), 'عمولتك من هذا الأونر')}${DS.stat(money(S.paid), 'اتحوّل')}${DS.stat(money(S.pending), 'قيد الصرف')}${DS.stat(money(S.adjustments), 'تسويات')}</div>
          <div class="card"><b>حساب الاستلام:</b> <span class="muted">${d.account ? DS.METHOD[d.account.method] + ' — ' + esc(DS.acctText(d.account)) : 'لم تتم إضافة حساب بعد'}</span> &nbsp; <span class="muted">عمولته: ${d.rate}%</span> <button class="btn ghost sm" id="ad" style="float:left">+ تسوية</button></div>
          <h2 class="pt">الأرباح المسجّلة</h2>` + table([{ h: 'الحجز', f: e => esc(e.id) }, { h: 'العنصر', f: e => esc(e.item) }, { h: 'الخدمة', f: e => esc(e.serviceDate) }, { h: 'المبلغ', f: e => money(e.gross) }, { h: 'العمولة', f: e => `${money(e.commission)} (${e.rate}%)` }, { h: 'الصافي', f: e => money(e.net) }], d.earnings) +
          `<h2 class="pt" style="margin-top:14px">الصرف والتسويات</h2>` + table([{ h: 'التاريخ', f: p => dt(p.paidAt || p.requestedAt) }, { h: 'المبلغ', f: p => money(p.amount) }, { h: 'الحالة', f: p => DS.badge(PS, p.status) }, { h: 'مرجع', f: p => esc(p.reference || p.note || '') }], d.payouts) +
          (d.adjustments.length ? table([{ h: 'التسوية', f: x => dt(x.createdAt) }, { h: 'المبلغ', f: x => money(x.amount) }, { h: 'السبب', f: x => esc(x.reason) }], d.adjustments) : '');
        st.querySelector('#ad').onclick = () => { const S2 = [{ k: 'amount', l: 'المبلغ (موجب = ليه، سالب = عليه)', t: 'num' }, { k: 'reason', l: 'السبب' }], f = form(S2, {});
          f.querySelector('input').removeAttribute('min');
          modal({ title: 'تسوية يدوية', body: f, actions: [{ t: 'حفظ', fn: async () => { const v = collect(f, S2); await api('/finance/adjustments', { method: 'POST', body: { ownerUid: sel, amount: v.amount, reason: v.reason } }); toast('اتسجّلت'); draw(); } }] }); };
      },
      // ---- settings ----
      settings: async box => {
        const d = await api('/finance/settings'), S = [{ k: 'hotel', l: 'عمولة الفنادق %', t: 'num' }, { k: 'excursion', l: 'عمولة الرحلات %', t: 'num' }, { k: 'transfer', l: 'عمولة الترانسفير %', t: 'num' }, { k: 'package', l: 'عمولة الباكدجات %', t: 'num' }, { k: 'nightlife', l: 'عمولة الحياة الليلية %', t: 'num' }, { k: 'photographer', l: 'عمولة المصورين %', t: 'num' }, { k: 'gatewayFee', l: 'رسوم كاشير % (بتتضاف على العميل)', t: 'num' }, { k: 'gatewayFixed', l: 'رسوم كاشير الثابتة (جنيه/عملية)', t: 'num' }, { k: 'gatewayVat', l: 'ضريبة القيمة المضافة على رسوم كاشير %', t: 'num' }, { k: 'sellerRate', l: 'عمولة السيلر % (من سعر الحجز، بتتخصم من عمولة المنصة)', t: 'num' }, { k: 'minPayout', l: 'أقل مبلغ للصرف (جنيه)', t: 'num' }], f = form(S, { ...d.settings.rates, sellerRate: d.settings.sellerRate, minPayout: d.settings.minPayout, gatewayFee: d.settings.gatewayFee, gatewayFixed: d.settings.gatewayFixed, gatewayVat: d.settings.gatewayVat });
        box.innerHTML = '<div class="card"><b>النسب الافتراضية</b><p class="muted" style="margin:6px 0 12px">تُثبَّت على كل حجز وقت الحجز (على السعر قبل الضرائب) وتُخصم مما حصّلته المنصة، فلا يؤثر تغييرها على الحجوزات السابقة. تُحتسب رسوم الكاشير على المبلغ المحصّل أونلاين فقط. لأونر معيّن: من تبويب الأونرز ← تعديل ← نسبة عمولة خاصة.</p></div>';
        box.firstChild.appendChild(f); const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'حفظ'; box.firstChild.appendChild(b);
        b.onclick = async () => { const v = collect(f, S); try { await api('/finance/settings', { method: 'PUT', body: { rates: { hotel: v.hotel, excursion: v.excursion, transfer: v.transfer, package: v.package, nightlife: v.nightlife, photographer: v.photographer }, minPayout: v.minPayout }, gatewayFee: v.gatewayFee, gatewayFixed: v.gatewayFixed, gatewayVat: v.gatewayVat, sellerRate: v.sellerRate }); toast('تم الحفظ'); } catch (e) { toast(e.message, true); } };
      },
    };
    const draw = async () => {
      m.innerHTML = `<h2 class="pt">المحاسبة</h2><div class="chips" id="tb">${[['report', 'التقارير'], ['payouts', 'طلبات الصرف'], ['owner', 'كشف حساب أونر'], ['settings', 'العمولات']].map(([k, l]) => `<span class="chip ${k === tab ? 'on' : ''}" data-t="${k}">${l}</span>`).join('')}</div><div id="fb"><div class="empty">جاري التحميل…</div></div>`;
      m.querySelector('#tb').onclick = e => { const c = e.target.closest('[data-t]'); if (c) { tab = c.dataset.t; draw(); } };
      try { await V[tab](m.querySelector('#fb')); } catch (e) { m.querySelector('#fb').innerHTML = `<div class="err">${esc(e.message)}</div>`; }
    };
    await draw();
  } },
  // ================= booking activation + legacy join enquiries (two tabs, one page) =================
  { label: 'طلبات الشركاء', icon: 'check', render: async m => {
    const tab = window.__bkTab || 'act';
    m.innerHTML = `<div class="tabs" style="display:flex;gap:8px;margin-bottom:14px"><button class="btn sm${tab === 'act' ? '' : ' ghost'}" data-tab="act">طلبات تفعيل الحجز</button><button class="btn sm${tab === 'owners' ? '' : ' ghost'}" data-tab="owners">الأونرز والتفعيل المباشر</button><button class="btn sm${tab === 'apps' ? '' : ' ghost'}" data-tab="apps">استفسارات الانضمام</button></div><div id="bkTabBody"></div>`;
    m.querySelector('.tabs').onclick = e => { const t = e.target.closest('[data-tab]'); if (!t) return; window.__bkTab = t.dataset.tab; DS.reload(); };
    const body = m.querySelector('#bkTabBody');
    await ({ apps: appsTab, owners: ownersTab }[tab] || actTab)(body);
  } },
  // ================= seller (affiliate) applications =================
  M.sellerApps,
  // ================= contact messages =================
  { label: 'الرسائل', icon: 'mail', render: async m => {
    const list = (await api('/messages')).messages, ST = { new: ['جديدة', 'blue'], read: ['اتقرت', 'gray'], replied: ['اتردّ عليها', 'green'] };
    m.innerHTML = '<h2 class="pt">رسائل التواصل</h2>' + table([{ h: 'من', f: x => `<b>${esc(x.name)}</b><div class="muted">${esc(x.email)}</div>` }, { h: 'الرسالة', f: x => esc(String(x.message).slice(0, 90)) }, { h: 'الحالة', f: x => DS.badge(ST, x.status) }, { h: 'التاريخ', f: x => dt(x.createdAt) }], list, { click: true, empty: 'لا توجد رسائل' });
    m.onclick = e => {
      const r = e.target.closest('tr[data-i]'); if (!r) return; const x = list[+r.dataset.i], set = async s => { await api('/messages/' + x.id, { method: 'PUT', body: { status: s } }); DS.reload(); };
      modal({ title: x.name, body: `<div class="kv"><b>الإيميل</b><span>${esc(x.email)}</span><b>التاريخ</b><span>${dt(x.createdAt)}</span></div><p style="white-space:pre-wrap">${esc(x.message)}</p>`, actions: [
        { t: 'رد بالإيميل', fn: async () => { location.href = 'mailto:' + x.email; await set('replied'); } }, { t: 'تمت القراءة', cls: 'ghost', fn: () => set('read') },
        { t: 'مسح', cls: 'red', fn: async () => { await api('/messages/' + x.id, { method: 'DELETE' }); DS.reload(); } }] });
    };
  } },
  // ================= reviews (site-style cards + replies) =================
  { label: 'التقييمات', icon: 'star', render: DS.reviewsView({ admin: true }) },
  // ================= staff accounts + permissions =================
  DS.staffView(),
  // ================= raw files =================
  // ================= maintenance =================
  { label: 'فروع المطاعم', icon: 'pin', render: DS.branchesView({ admin: true }) },
  { label: 'QR Code', icon: 'qr', render: DS.qrView({ admin: true }) },
  { label: 'إعدادات الموقع', icon: 'cog', render: DS.settingsView() },
]) });
})();
