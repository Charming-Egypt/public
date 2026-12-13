/* Discover Sharm — super admin "Accounts": every account of every type in one place.
 * DS.accountsView() -> console view { label, icon, render }. Talks to /api/admin/accounts (database RPCs; super admin only). */
(function () {
const { esc, api, toast } = DS;
const TYPES = { guest: ['ضيف', 'blue'], partner: ['شريك', 'orange'], seller: ['سيلر', 'green'], staff: ['موظف', 'amber'], admin: ['مسؤول', 'ink'] };
const KINDS = { hotel: 'فنادق', excursion: 'رحلات', package: 'باقات', transfer: 'ترانسفير', restaurant: 'مطاعم وكافيهات', nightlife: 'ديسكو', photographer: 'مصورين' };
const dt = v => v ? new Date(v).toLocaleDateString(window.DS_ALANG === 'ar' ? 'ar-EG' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
const dtm = v => v ? new Date(v).toLocaleString(window.DS_ALANG === 'ar' ? 'ar-EG' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'لم يسجّل الدخول بعد';
const init = a => ((a.name || a.email || '?').trim()[0] || '?').toUpperCase();
const money = n => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
const sw = (k, label, on, dis) => `<label class="acsw"><span>${label}</span><input type="checkbox" data-k="${k}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}><i></i></label>`;
const fld = (k, label, v, o = {}) => `<div class="acf"><label>${label}</label><input data-k="${k}" ${o.type ? `type="${o.type}"` : ''} ${o.dir ? `dir="${o.dir}"` : ''} ${o.step ? `step="${o.step}"` : ''} ${o.min != null ? `min="${o.min}"` : ''} ${o.ph ? `placeholder="${o.ph}"` : ''} value="${esc(v == null ? '' : v)}" ${o.dis ? 'disabled' : ''}></div>`;

function summary(a) {
  const s = a.summary || {};
  if (a.type === 'guest') return `${s.bookings || 0} حجز · ${money(s.spent)} ج.م`;
  if (a.type === 'partner') return `${esc(s.business || '')}${(s.kinds || []).length ? ' · ' + s.kinds.map(k => KINDS[k] || k).join('، ') : ''} · ${s.items || 0} عنصر`;
  if (a.type === 'seller') return s.code ? `كود ${esc(s.code)}${s.verified ? ' · موثّق' : ''}${s.flagged ? ' · مُعلَّم' : ''}` : 'بانتظار الموافقة';
  if (a.type === 'staff') return `${esc(s.role || 'custom')} · ${s.perms || 0} صلاحية`;
  return 'مدير النظام';
}
function stateOf(a) {
  if (!a.active) return ['موقوف', 'red'];
  const s = a.summary || {};
  if ((a.type === 'partner' || a.type === 'seller') && !s.approved) return ['بانتظار الموافقة', 'amber'];
  return ['نشط', 'green'];
}

DS.accountsView = () => ({ label: 'الحسابات', icon: 'idcard', render: async m => {
  const st = { type: '', status: '', q: '', off: 0 }, LIM = 25;
  m.innerHTML = `<div class="acv"><div class="acv-h"><div><h2 class="pt">الحسابات</h2><p class="muted" id="acn"></p></div><button class="btn" id="acadd">${DS.ic('plus')} إضافة حساب</button></div>
    <div class="acv-types" id="act"></div>
    <div class="acv-tools"><label class="acv-s">${DS.ic('search')}<input id="acq" type="search" placeholder="بحث بالاسم أو البريد أو الهاتف" autocomplete="off"></label>
      <div class="acv-seg" id="acst">${[['', 'الكل'], ['active', 'نشط'], ['suspended', 'موقوف']].map(([k, l]) => `<button data-s="${k}" class="${st.status === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div id="acl" class="acv-list"></div><div id="acp" class="acv-pg"></div></div>`;
  const $ = s => m.querySelector(s);
  let ov = null, timer;

  const drawTypes = () => {
    const bt = ov.byType || {};
    const PL = { guest: 'الضيوف', partner: 'الشركاء', seller: 'السيلرز', staff: 'الموظفون', admin: 'المسؤولون' };
    $('#act').innerHTML = [['', 'الكل', ov.total]].concat(Object.keys(TYPES).map(k => [k, PL[k], bt[k] || 0]))
      .map(([k, l, n]) => `<button class="acv-t ${st.type === k ? 'on' : ''} ${k ? 't-' + TYPES[k][1] : ''}" data-t="${k}"><b>${n}</b><span>${l}</span></button>`).join('');
    const pend = (ov.pendingPartners || 0) + (ov.pendingSellers || 0);
    $('#acn').textContent = `${ov.total} حساب · ${ov.suspended} موقوف` + (pend ? ` · ${pend} بانتظار الموافقة` : '');
  };
  const load = async () => {
    const box = $('#acl'); box.classList.add('ld');
    try {
      const qs = new URLSearchParams({ offset: st.off, limit: LIM }); if (st.type) qs.set('type', st.type); if (st.status) qs.set('status', st.status); if (st.q) qs.set('q', st.q);
      const d = await api('/accounts?' + qs);
      box.classList.remove('ld');
      box.innerHTML = d.rows.length ? d.rows.map(a => { const [tl, tc] = TYPES[a.type] || ['', 'ink'], [sl, sc] = stateOf(a);
        return `<button class="acv-r" data-id="${esc(a.id)}"><span class="acv-av t-${tc}">${esc(init(a))}</span>
          <span class="acv-m"><b>${esc(a.name || a.email || '—')}</b><small dir="auto">${esc(a.email || '')}</small></span>
          <span class="acv-x">${summary(a)}</span><span class="acv-b"><i class="bd t-${tc}">${tl}</i><i class="bd s-${sc}">${sl}</i></span>
          <span class="acv-d">${dt(a.created_at)}</span><span class="acv-c">${DS.ic('chevl')}</span></button>`; }).join('')
        : '<div class="empty">لا توجد حسابات مطابقة للبحث</div>';
      const from = d.total ? st.off + 1 : 0, to = Math.min(st.off + LIM, d.total);
      $('#acp').innerHTML = d.total > LIM ? `<span class="muted">${from}–${to} من ${d.total}</span><div><button class="btn ghost sm" data-p="-1" ${st.off ? '' : 'disabled'}>السابق</button> <button class="btn ghost sm" data-p="1" ${to < d.total ? '' : 'disabled'}>التالي</button></div>` : '';
    } catch (e) { box.classList.remove('ld'); box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  };
  const refresh = async () => { ov = await api('/accounts/overview'); drawTypes(); await load(); };

  m.onclick = e => {
    const t = e.target.closest('[data-t]'); if (t) { st.type = t.dataset.t; st.off = 0; drawTypes(); load(); return; }
    const s = e.target.closest('[data-s]'); if (s) { st.status = s.dataset.s; st.off = 0; m.querySelectorAll('#acst button').forEach(b => b.classList.toggle('on', b === s)); load(); return; }
    const p = e.target.closest('[data-p]'); if (p) { st.off = Math.max(0, st.off + (+p.dataset.p) * LIM); load(); m.scrollIntoView({ block: 'start' }); return; }
    const r = e.target.closest('.acv-r'); if (r) { detail(r.dataset.id, refresh); return; }
    if (e.target.closest('#acadd')) addAccount(refresh);
  };
  $('#acq').oninput = e => { clearTimeout(timer); timer = setTimeout(() => { st.q = e.target.value.trim(); st.off = 0; load(); }, 300); };
  await refresh();
} });

// ---------- bottom sheet (full-width on phones, centred panel on desktop) ----------
function sheet(html, onReady) {
  const bg = document.createElement('div'); bg.className = 'acs-bg'; const sh = document.createElement('div'); sh.className = 'acs'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true');
  sh.innerHTML = '<div class="acs-grab"></div>' + html; document.body.append(bg, sh);
  const close = () => { bg.classList.remove('on'); sh.classList.remove('on'); setTimeout(() => { bg.remove(); sh.remove(); }, 260); document.removeEventListener('keydown', esc_); };
  const esc_ = e => { if (e.key === 'Escape') close(); };
  bg.onclick = close; document.addEventListener('keydown', esc_);
  requestAnimationFrame(() => { bg.classList.add('on'); sh.classList.add('on'); });
  sh.querySelectorAll('[data-close]').forEach(b => b.onclick = close);
  onReady && onReady(sh, close); return { sh, close };
}

async function detail(id, done) {
  let A;
  try { A = (await api('/accounts/' + encodeURIComponent(id))).account; } catch (e) { return toast(e.message, true); }
  const [tl, tc] = TYPES[A.type] || ['', 'ink'], D = A.data || {}, locked = A.type === 'admin', c = A.counts || {}, me = (window.DS_ME && window.DS_ME.uid) || null;
  const kinds = new Set(D.owner_kinds || []);
  const typeSec = A.type === 'guest' ? `<section class="acs-s"><h4>بيانات الضيف</h4><div class="acs-g2">${fld('countryCode', 'رمز الدولة', D.country_code, { dir: 'ltr' })}
      <div class="acf"><label>مستوى الولاء</label><div class="acs-chips" data-tier>${[0, 1, 2, 3].map(n => `<button type="button" class="${(D.loyalty_tier || 0) === n ? 'on' : ''}" data-v="${n}">${n}</button>`).join('')}</div></div></div>
      <div class="acs-kv"><span>الحجوزات المكتملة</span><b>${D.completed_bookings || 0}</b><span>إجمالي الإنفاق</span><b>${money(D.total_spent)} ج.م</b></div></section>`
    : A.type === 'partner' ? `<section class="acs-s"><h4>بيانات الشريك</h4>${fld('businessName', 'اسم المنشأة', D.business_name)}${sw('approved', 'الحساب معتمد (يمكنه الوصول للوحة الشريك)', D.approved)}
      <div class="acf"><label>أنواع النشاط</label><div class="acs-chips multi" data-kinds>${Object.entries(KINDS).map(([k, l]) => `<button type="button" class="${kinds.has(k) ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div></div>
      <div class="acs-g2">${fld('commissionRate', 'العمولة الخاصة (%)', D.commission_rate != null ? +(D.commission_rate * 100).toFixed(2) : '', { type: 'number', step: '0.1', min: 0, ph: 'الافتراضية' })}${fld('maxItems', 'الحد الأقصى للعناصر', D.max_items, { type: 'number', min: 0, ph: 'بلا حد' })}</div></section>`
    : A.type === 'seller' ? `<section class="acs-s"><h4>بيانات السيلر</h4>${fld('fullName', 'الاسم الكامل', D.full_name)}${sw('approved', 'الحساب معتمد', D.approved)}
      <div class="acs-kv"><span>كود الإحالة</span><b dir="ltr">${esc(D.seller_code || '—')}</b></div>
      ${fld('commissionRate', 'العمولة الخاصة (%)', D.commission_rate != null ? +(D.commission_rate * 100).toFixed(2) : '', { type: 'number', step: '0.1', min: 0, ph: 'الافتراضية' })}
      ${sw('verified', 'حساب موثّق', D.seller_verified)}${sw('flagged', 'مُعلَّم للمراجعة', D.seller_flagged)}${sw('depositOk', 'السماح بالحجز بعربون', D.seller_deposit_ok)}
      <div class="acs-g2">${fld('depositMax', 'أقصى متبقٍّ على العميل (ج.م)', D.seller_deposit_max_remaining, { type: 'number', min: 0 })}${fld('dailyLimit', 'الحد اليومي (ج.م)', D.seller_daily_limit, { type: 'number', min: 0 })}</div></section>`
    : A.type === 'staff' ? `<section class="acs-s"><h4>بيانات الموظف</h4><div class="acs-kv"><span>الدور</span><b>${esc(D.role_key || 'custom')}</b><span>عدد الصلاحيات</span><b>${(D.permissions || []).length}</b><span>الحالة الوظيفية</span><b>${D.is_active ? 'فعّال' : 'موقوف'}</b></div>
      <button type="button" class="btn ghost" id="acgo">إدارة الصلاحيات من صفحة الموظفين</button></section>`
    : '<section class="acs-s"><h4>حساب المسؤول</h4><p class="muted">حساب مدير النظام محمي: لا يمكن إيقافه أو حذفه من هنا.</p></section>';
  const { sh, close } = sheet(`<header class="acs-h"><span class="acv-av lg t-${tc}">${esc(init(A))}</span><div class="acs-t"><h3>${esc(A.name || A.email || '—')}</h3><small dir="auto">${esc(A.email || '')}</small>
      <div><i class="bd t-${tc}">${tl}</i> <i class="bd s-${A.active ? 'green' : 'red'}">${A.active ? 'نشط' : 'موقوف'}</i></div></div><button class="acs-x" data-close aria-label="إغلاق">×</button></header>
    <div class="acs-body">
      <section class="acs-s"><h4>بيانات الحساب</h4><div class="acs-g2">${fld('name', 'الاسم', A.name)}${fld('phone', 'الهاتف', A.phone, { type: 'tel', dir: 'ltr' })}</div>
        ${locked ? '' : sw('active', 'الحساب نشط (إيقافه يمنع تسجيل الدخول)', A.active, A.id === me)}</section>
      ${typeSec}
      <section class="acs-s"><h4>النشاط</h4><div class="acs-kv"><span>تاريخ الإنشاء</span><b>${dt(A.created_at)}</b><span>آخر تسجيل دخول</span><b>${dtm(A.auth && A.auth.lastSignIn)}</b>
        <span>تأكيد البريد</span><b>${A.auth && A.auth.confirmed ? 'مؤكَّد' : 'غير مؤكَّد'}</b><span>طريقة الدخول</span><b>${esc((A.auth && A.auth.provider) || 'email')}</b>
        <span>الحجوزات</span><b>${c.bookings || 0}</b>${A.type === 'partner' ? `<span>العناصر المنشورة</span><b>${c.items || 0}</b>` : ''}<span>التقييمات</span><b>${c.reviews || 0}</b></div></section>
    </div>
    <footer class="acs-f"><button class="btn" id="acsv">حفظ التغييرات</button><div class="acs-f2"><button class="btn ghost" id="acrs">إرسال رابط إعادة تعيين كلمة المرور</button>${locked ? '' : '<button class="btn ghost red" id="acdl">حذف الحساب</button>'}</div></footer>`);
  const q = k => sh.querySelector(`[data-k="${k}"]`);
  const tier = sh.querySelector('[data-tier]'); if (tier) tier.onclick = e => { const b = e.target.closest('button'); if (!b) return; tier.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
  const kp = sh.querySelector('[data-kinds]'); if (kp) kp.onclick = e => { const b = e.target.closest('button'); if (b) b.classList.toggle('on'); };
  const go = sh.querySelector('#acgo'); if (go) go.onclick = () => { close(); DS.go('الموظفين'); };
  const num = k => { const v = q(k) && q(k).value.trim(); return v === '' || v == null ? null : Number(v); };
  sh.querySelector('#acsv').onclick = async ev => {
    const b = ev.currentTarget; b.disabled = true;
    const p = { name: q('name').value.trim(), phone: q('phone').value.trim() };
    if (q('active') && !q('active').disabled) p.active = q('active').checked;
    if (A.type === 'guest') { p.countryCode = q('countryCode').value.trim(); const t = tier.querySelector('.on'); if (t) p.loyaltyTier = +t.dataset.v; }
    if (A.type === 'partner') { p.businessName = q('businessName').value.trim(); p.approved = q('approved').checked; p.ownerKinds = [...kp.querySelectorAll('.on')].map(x => x.dataset.v); p.commissionRate = num('commissionRate'); p.maxItems = num('maxItems'); }
    if (A.type === 'seller') { p.fullName = q('fullName').value.trim(); p.approved = q('approved').checked; p.commissionRate = num('commissionRate'); p.verified = q('verified').checked; p.flagged = q('flagged').checked; p.depositOk = q('depositOk').checked; p.depositMax = num('depositMax') ?? 0; p.dailyLimit = num('dailyLimit') ?? 0; }
    try { await api('/accounts/' + encodeURIComponent(A.id), { method: 'PUT', body: p }); toast('تم حفظ التغييرات'); close(); done && done(); } catch (e) { toast(e.message, true); b.disabled = false; }
  };
  sh.querySelector('#acrs').onclick = async () => { if (!A.email) return; try { await api('/accounts/' + encodeURIComponent(A.id) + '/reset-password', { method: 'POST', body: {} }); toast('تم إرسال رابط إعادة التعيين إلى ' + A.email); } catch (e) { toast(e.message, true); } };
  const dl = sh.querySelector('#acdl'); if (dl) dl.onclick = () => confirmSheet('حذف الحساب نهائيًا؟', 'سيُحذف حساب «' + (A.name || A.email) + '» وبياناته نهائيًا ولا يمكن التراجع. إذا كانت له حجوزات أو مدفوعات فيُنصح بإيقافه بدلًا من حذفه.', 'حذف نهائي', async () => { await api('/accounts/' + encodeURIComponent(A.id), { method: 'DELETE' }); toast('تم حذف الحساب'); close(); done && done(); });
}

function confirmSheet(title, text, label, fn) {
  const { sh, close } = sheet(`<div class="acs-body"><section class="acs-s"><h3>${title}</h3><p class="muted">${esc(text)}</p></section></div><footer class="acs-f"><button class="btn red" id="cfy">${label}</button><div class="acs-f2"><button class="btn ghost" data-close>إلغاء</button></div></footer>`);
  sh.querySelector('#cfy').onclick = async e => { e.currentTarget.disabled = true; try { await fn(); close(); } catch (er) { toast(er.message, true); e.currentTarget.disabled = false; } };
}

function addAccount(done) {
  let type = 'partner'; const kinds = new Set();
  const { sh, close } = sheet(`<header class="acs-h"><div class="acs-t"><h3>إضافة حساب</h3><small>حساب جاهز للدخول بكلمة مرور مبدئية</small></div><button class="acs-x" data-close aria-label="إغلاق">×</button></header>
    <div class="acs-body"><section class="acs-s"><div class="acf"><label>نوع الحساب</label><div class="acs-chips" id="aat"><button type="button" class="on" data-v="partner">شريك (منشأة)</button><button type="button" data-v="seller">سيلر</button></div></div>
      <p class="muted" style="margin:-2px 0 12px">حسابات الموظفين تُنشأ من صفحة «الموظفين» عبر الدعوة، وحسابات الضيوف يسجّلها أصحابها من الموقع.</p>
      ${fld('name', '<span id="aan">اسم المنشأة</span>', '')}${fld('email', 'البريد الإلكتروني', '', { type: 'email', dir: 'ltr' })}${fld('phone', 'الهاتف', '', { type: 'tel', dir: 'ltr' })}${fld('password', 'كلمة المرور المبدئية (8 أحرف على الأقل)', '', { type: 'password' })}
      <div class="acf" id="aak"><label>أنواع النشاط</label><div class="acs-chips multi">${Object.entries(KINDS).map(([k, l]) => `<button type="button" data-v="${k}">${l}</button>`).join('')}</div></div></section></div>
    <footer class="acs-f"><button class="btn" id="aasv">إنشاء الحساب</button></footer>`);
  const q = k => sh.querySelector(`[data-k="${k}"]`);
  sh.querySelector('#aat').onclick = e => { const b = e.target.closest('button'); if (!b) return; type = b.dataset.v; sh.querySelectorAll('#aat button').forEach(x => x.classList.toggle('on', x === b)); sh.querySelector('#aan').textContent = type === 'seller' ? 'الاسم الكامل' : 'اسم المنشأة'; sh.querySelector('#aak').style.display = type === 'partner' ? '' : 'none'; };
  sh.querySelector('#aak').onclick = e => { const b = e.target.closest('button'); if (b) { b.classList.toggle('on'); kinds[b.classList.contains('on') ? 'add' : 'delete'](b.dataset.v); } };
  sh.querySelector('#aasv').onclick = async ev => {
    const b = ev.currentTarget, name = q('name').value.trim(), email = q('email').value.trim(), password = q('password').value;
    if (name.length < 2) return toast('يرجى إدخال الاسم', true); if (!email) return toast('يرجى إدخال البريد الإلكتروني', true); if (password.length < 8) return toast('يجب ألا تقل كلمة المرور عن 8 أحرف', true);
    if (type === 'partner' && !kinds.size) return toast('يرجى اختيار نوع نشاط واحد على الأقل', true);
    b.disabled = true;
    try {
      const r = await api('/accounts', { method: 'POST', body: { type, name, email, phone: q('phone').value.trim(), password } });
      await api('/accounts/' + encodeURIComponent(r.uid), { method: 'PUT', body: type === 'partner' ? { approved: true, ownerKinds: [...kinds] } : { approved: true } });
      toast('تم إنشاء الحساب'); close(); done && done();
    } catch (e) { toast(e.message, true); b.disabled = false; }
  };
}
})();
