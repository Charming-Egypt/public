/* Discover Sharm — admin modules shared by the super admin console and the staff portal (customers, sellers, seller applications, catalog).
 * DS.adminModules({staff}) -> { sellers, customers, content, sellerApps } — each is a console view { label, icon, render }.
 * The database / content Worker re-check every permission; `opt.staff` only hides what staff can never do. */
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
DS.adminModules = (opt) => { opt = opt || {}; return {
  sellers: { label: 'السيلرز', icon: 'badge', render: async m => {
    const [risk, reps] = await Promise.all([api('/sellers/risk'), api('/sellers/reports?status=open')]);
    const SIG = { repeat_email: 'نفس الإيميل 3+ مرات', repeat_phone: 'نفس الرقم 3+ مرات', many_per_day: '10+ حجوزات في يوم', many_deposits: '5+ حجوزات بعربون', open_report: 'بلاغ مفتوح', flagged: 'موقوف' };
    m.innerHTML = `<h2 class="pt">السيلرز — حماية العملاء</h2><p class="muted" style="margin:-6px 0 14px;line-height:1.9">لا يستطيع السيلر الجديد الحجز للعملاء إلا بعد التوثيق. العربون متاح فقط لمن يُفعَّل له، وبحدٍّ أقصى للمبلغ المتبقي على العميل. يؤدي بلاغان على حجزين مختلفين إلى إيقاف السيلر تلقائياً وتجميد عمولته على الحجز المُبلَّغ عنه.</p>` +
      `<div class="card"><span class="ct">بلاغات العملاء المفتوحة (${reps.reports.length})</span>` + table([
        { h: 'الحجز', f: r => `<b dir="ltr">${esc(r.bookingId)}</b><div class="muted">${dt(r.createdAt)}</div>` }, { h: 'السيلر', f: r => esc(r.seller) },
        { h: 'العميل', f: r => `<span dir="ltr">${esc(r.contact)}</span>` }, { h: 'التفاصيل', f: r => esc(r.reason) },
        { h: 'المبلغ', f: r => `إجمالي ${money(r.total)} · مدفوع أونلاين ${money(r.paidOnline)}<div class="muted">عمولة مجمّدة: ${money(r.held)}</div>` },
        { h: '', f: r => `<button class="btn ghost sm" data-rp="${r.id}" data-up="1">بلاغ صحيح (إيقاف السيلر)</button> <button class="btn ghost sm" data-rp="${r.id}" data-up="0">بلاغ غير صحيح (إعادة العمولة)</button>` }],
        reps.reports, { empty: 'لا توجد بلاغات مفتوحة' }) + `</div>` +
      `<h2 class="pt" style="margin-top:22px">كل السيلرز (آخر 30 يوم)</h2>` + table([
        { h: 'السيلر', f: r => `<b>${esc(r.seller)}</b><div class="muted">${r.verified ? '<span class="badge b-green">موثّق</span>' : '<span class="badge b-amber">غير موثّق</span>'} ${r.flagged ? '<span class="badge b-red">موقوف</span>' : ''}</div>` },
        { h: 'الحجوزات', f: r => `${r.bookings30d} · ${money(r.amount30d)}<div class="muted">عربون: ${r.deposits30d} · أقصى يوم: ${r.maxPerDay}</div>` },
        { h: 'تكرار', f: r => `نفس الإيميل: ${r.sameEmailMax} · نفس الرقم: ${r.samePhoneMax}` },
        { h: 'إشارات', f: r => (r.signals || []).map(x => `<span class="badge b-amber">${SIG[x] || x}</span>`).join(' ') || '<span class="muted">—</span>' },
        { h: 'الصلاحيات', f: r => `عربون: ${r.depositOk ? 'مسموح (متبقي ≤ ' + money(r.depositMaxRemaining) + ')' : 'لأ'}<div class="muted">حد يومي: ${money(r.dailyLimit)}</div>` },
        { h: '', f: r => `<button class="btn ghost sm" data-sa="ver" data-s="${r.sellerId}">${r.verified ? 'إلغاء التوثيق' : 'توثيق'}</button> <button class="btn ghost sm" data-sa="flag" data-s="${r.sellerId}">${r.flagged ? 'فك الإيقاف' : 'إيقاف'}</button> <button class="btn ghost sm" data-sa="lim" data-s="${r.sellerId}">العربون والحدود</button>` }],
        risk.sellers, { empty: 'لا يوجد سيلرز بعد' });
    m.onclick = async e => {
      try {
        const rp = e.target.closest('[data-rp]');
        if (rp) { if (!confirm(rp.dataset.up === '1' ? 'تأكيد إن البلاغ صح؟ هيتوقف السيلر وعمولة الحجز هتفضل ملغية.' : 'رفض البلاغ؟ عمولة السيلر هترجع.')) return; await api('/sellers/reports/' + rp.dataset.rp, { method: 'POST', body: { upheld: rp.dataset.up === '1' } }); DS.reload(); return; }
        const b = e.target.closest('[data-sa]'); if (!b) return; const r = risk.sellers.find(x => x.sellerId === b.dataset.s), a = b.dataset.sa;
        if (a === 'ver') { await api('/sellers/' + r.sellerId + '/controls', { method: 'PUT', body: { verified: !r.verified } }); DS.reload(); }
        if (a === 'flag') { await api('/sellers/' + r.sellerId + '/controls', { method: 'PUT', body: { flagged: !r.flagged } }); DS.reload(); }
        if (a === 'lim') { const S = [{ k: 'depositOk', l: 'السماح بالحجز بعربون', t: 'select', opts: [['false', 'لأ — دفع كامل بس'], ['true', 'مسموح']] }, { k: 'depositMax', l: 'أقصى متبقي على العميل في الموقع (جنيه)', t: 'num' }, { k: 'dailyLimit', l: 'الحد اليومي لقيمة الحجوزات (جنيه)', t: 'num' }], f = form(S, { depositOk: String(!!r.depositOk), depositMax: r.depositMaxRemaining, dailyLimit: r.dailyLimit });
          modal({ title: 'صلاحيات ' + r.seller, body: f, actions: [{ t: 'حفظ', fn: async () => { const v = collect(f, S); await api('/sellers/' + r.sellerId + '/controls', { method: 'PUT', body: { depositOk: String(v.depositOk) === 'true', depositMax: Number(v.depositMax), dailyLimit: Number(v.dailyLimit) } }); DS.reload(); } }] }); }
      } catch (er) { toast(er.message, true); }
    };
  } },
  customers: { label: 'العملاء', icon: 'users', render: async m => {
    let off = 0;
    const load = async () => {
      const d = await api('/customers?offset=' + off + '&limit=50');
      m.innerHTML = `<h2 class="pt">العملاء <span class="muted">${d.total}</span></h2>` + table([
        { h: 'الاسم', f: u => `<b>${esc(u.profile.name || '—')}</b><div class="muted">${esc(u.profile.email || '')}</div>` }, { h: 'التليفون', f: u => esc(u.profile.fullPhone || u.profile.phone || '') },
        { h: 'حجوزات مدفوعة', f: u => u.stats.completedBookings || 0 }, { h: 'صرف', f: u => money(u.stats.totalSpent) }, { h: 'uid', f: u => `<code style="font-size:11px" dir="ltr">${esc(u.uid)}</code>` },
        { h: '', f: u => u.role ? `<span class="badge b-blue">${ROLE_L[u.role] || u.role}</span>` : (opt.staff ? '' : `<button class="btn ghost sm" data-u="${esc(u.uid)}">اجعله أونر</button>`) }], d.users) +
        `<div class="row" style="margin-top:12px"><button class="btn ghost sm" id="pv" ${off ? '' : 'disabled'}>السابق</button><button class="btn ghost sm" id="nx" ${off + 50 < d.total ? '' : 'disabled'}>التالي</button></div>`;
      m.querySelector('#pv').onclick = () => { off -= 50; load(); }; m.querySelector('#nx').onclick = () => { off += 50; load(); };
      m.onclick = e => { const b = e.target.closest('[data-u]'); if (b) { const u = d.users.find(x => x.uid === b.dataset.u); accountModal({ uid: u.uid, name: u.profile.name, phone: u.profile.phone }); } };
    };
    await load();
  } },
  content: { label: 'المحتوى', icon: 'pen', render: async m => {
    let type = 'hotel', q = '', rs = await roles();
    const draw = async () => {
      window.DS_UPLOAD_CAT = type;   // photos go to api/<category>/img/ in the data repo
      const d = await api('/items/' + type), owned = !!OWNER_ROLE[type], schema = DS.SCH_ADMIN[type], items = d.items;
      const list = items.filter(i => !q || (nameOf(i) + ' ' + i.id).toLowerCase().includes(q.toLowerCase()));
      m.innerHTML = `<h2 class="pt">المحتوى <span class="muted">${items.length}</span></h2><div class="chips">${Object.entries(TYPES).filter(([k]) => !STATIC_TYPES.includes(k)).map(([k, v]) => `<span class="chip ${k === type ? 'on' : ''}" data-t="${k}">${v}</span>`).join('')}</div>
        <div class="tools"><input type="search" id="qs" placeholder="بحث بالاسم..." value="${esc(q)}"><button class="btn" id="add">${DS.ic('plus')} إضافة</button></div>` +
        (list.length ? `<div class="igrid">${list.map(i => { const cv = DS.safeSrc(i.image || (i.images || [])[0]); return `<div class="ic"><div class="cv">${cv ? `<img src="${esc(cv)}" loading="lazy" alt="">` : DS.ic('layers')}${owned ? `<span class="badge ${i.owner ? 'b-blue' : 'b-gray'}">${i.owner ? rname(rs, i.owner) : 'Discover Sharm'}</span>${!i.owner && i.bookable ? '<span class="badge b-green" style="top:34px">الحجز مفعّل</span>' : ''}` : ''}${i.status && i.status !== 'published' ? `<span class="badge b-amber" style="inset-inline-end:8px;inset-inline-start:auto">${STL[i.status] || esc(i.status)}</span>` : ''}${i.pendingEdit ? `<span class="badge b-amber" style="inset-inline-end:8px;inset-inline-start:auto;top:34px">تعديل بانتظار الموافقة</span>` : ''}</div>
          <div class="bd"><b>${esc(nameOf(i))}</b><span class="muted">${esc(i.id)}${i.price != null ? ' · ' + money(i.price) + ' EGP' : ''}${i.rating ? ' · ★ ' + Number(i.rating).toFixed(1) : ''}</span></div>
          <div class="ft">${PROP_TYPES.includes(type) && (i.status !== 'published' || i.pendingEdit) ? `<button class="btn sm" data-pub="${esc(i.id)}">${i.pendingEdit ? 'اعتماد التعديل' : 'نشر'}</button>` : ''}<button class="btn ghost sm" data-e="${esc(i.id)}">تعديل</button><button class="btn ghost sm" data-d="${esc(i.id)}">حذف</button></div></div>`; }).join('')}</div>` : '<div class="empty">لا توجد عناصر</div>');
      const EDITOR = ['excursion', 'package', 'nightlife', 'photographer', 'hotel', 'transfer', 'restaurant', 'journal', 'destination'], STS = GH_ONLY.includes(type) ? STL_GH : STL;
      const edit = (it) => {
        const ownList = rs.filter(r => r.role === OWNER_ROLE[type]);
        if (EDITOR.includes(type)) {   // full-page editor with the admin-only controls in the side column
          let sideEl;
          DS.itemEditor(m, { type, item: it || {}, onBack: draw,
            extra: GH_ONLY.includes(type) ? [] : [{ k: 'rating', l: 'التقييم (0-5)', kind: 'num' }, { k: 'reviews', l: 'عدد التقييمات', kind: 'num' }].concat(type === 'hotel' ? [{ k: 'bestseller', l: 'الأكثر طلبًا', kind: 'bool' }] : []),
            side: (el) => {
              sideEl = el; const st = (it ? it.status : 'draft');
              el.insertAdjacentHTML('beforeend', `<div class="edc side-c"><h4>النشر والملكية</h4>
                <div class="edf-in" style="margin-bottom:12px"><label class="edl">حالة النشر</label><div class="wrapi"><select class="edi" id="ps">${Object.entries(STS).map(([k, v]) => `<option value="${k}" ${st === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div><div class="edh">لا تظهر المسودات والعناصر المؤرشفة للعملاء.</div></div>
                ${GH_ONLY.includes(type) ? '' : `<div class="edf-in"><label class="edl">مالك العنصر</label><div class="wrapi"><select class="edi" id="ow"><option value="">Discover Sharm (المنصة نفسها)</option>${ownList.map(r => `<option value="${r.uid}" ${it && it.owner === r.uid ? 'selected' : ''}>${esc(r.name || r.email)}</option>`).join('')}${it && it.owner && !ownList.some(r => r.uid === it.owner) ? `<option value="${esc(it.owner)}" selected>حساب آخر (غير مدرج في القائمة)</option>` : ''}</select></div></div><div id="bkBox" style="margin-top:12px"><label class="sw"><input type="checkbox" id="bk" ${it && it.bookable ? 'checked' : ''}><span>تفعيل نظام الحجز لهذا العنصر</span></label><div class="edh">يخصّ عناصر Discover Sharm فقط. لو مقفول يظهر العنصر كدليل بدون أسعار ولا حجز. عناصر باقي الأونرز تتفعّل من صفحة «تفعيل الحجز».</div></div>`}
                ${type === 'hotel' ? '<label class="sw" style="margin-top:12px"><input type="checkbox" id="fc"><span>تجاوز حد عدد الفنادق للمالك</span></label>' : ''}</div>`);
              const owS = el.querySelector('#ow'), bkB = el.querySelector('#bkBox');
              if (owS && bkB) { const sync = () => { bkB.style.display = owS.value ? 'none' : ''; }; owS.addEventListener('change', sync); sync(); }
            },
            save: async o => {
              const out = { ...(it || {}), ...o };
              const owEl = sideEl.querySelector('#ow'), ow = owEl ? owEl.value : ''; out.owner = ow;   // '' = Discover Sharm itself (clears the owner)
              out.status = sideEl.querySelector('#ps').value;
              const bk = sideEl.querySelector('#bk'); if (bk) { if (ow) delete out.bookable; else out.bookable = bk.checked; }
              const force = sideEl.querySelector('#fc') && sideEl.querySelector('#fc').checked ? '?force=1' : '';
              await api('/items/' + type + (it ? '/' + encodeURIComponent(it.id) : '') + force, { method: it ? 'PUT' : 'POST', body: out });
            } });
          return;
        }
        const b = document.createElement('div'), owners = rs.filter(r => r.role === OWNER_ROLE[type]), f = DS.form(schema, it || {});
        b.innerHTML = owned ? `<div class="card" style="background:var(--soft)"><div class="fld"><label>المالك (الأونر المسؤول عن العنصر)</label><select id="ow"><option value="">— بدون —</option>${owners.map(r => `<option value="${r.uid}" ${it && it.owner === r.uid ? 'selected' : ''}>${esc(r.name || r.email)}</option>`).join('')}</select></div>` + (type === 'hotel' ? '<label class="sw"><input type="checkbox" id="fc"><span>تجاوز حد الفندقين لهذا الأونر</span></label>' : '') + '</div>' : '';
        if (PROP_TYPES.includes(type)) { const st = document.createElement('div'); st.className = 'fld'; st.innerHTML = `<label>حالة النشر</label><select id="ps">${Object.entries(STL).map(([k, v]) => `<option value="${k}" ${(it ? it.status : 'draft') === k ? 'selected' : ''}>${v}</option>`).join('')}</select><small>يظهر في الموقع المحتوى المنشور فقط. تبقى عناصر الأونرز «بانتظار المراجعة» حتى تنشرها.</small>`; b.appendChild(st); }
        b.appendChild(f);
        modal({ title: it ? 'تعديل: ' + nameOf(it) : 'إضافة جديد', body: b, wide: true, actions: [{ t: 'حفظ', fn: async () => {
          const o = { ...(it || {}), ...collect(f, schema) };
          if (!nameOf(o) || nameOf(o) === o.id) throw new Error('أدخل الاسم الأول');
          if (owned) { const ow = b.querySelector('#ow').value; if (ow) o.owner = ow; else delete o.owner; }
          const ps = b.querySelector('#ps'); if (ps) o.status = ps.value;
          const force = b.querySelector('#fc') && b.querySelector('#fc').checked ? '?force=1' : '';
          await api('/items/' + type + (it ? '/' + encodeURIComponent(it.id) : '') + force, { method: it ? 'PUT' : 'POST', body: o }); toast('تم الحفظ'); setTimeout(draw, 100);
        } }] });
      };
      m.querySelector('#add').onclick = () => edit(null);
      m.querySelector('#qs').oninput = e => { q = e.target.value; const p = e.target.selectionStart; draw().then(() => { const i = m.querySelector('#qs'); i.focus(); i.setSelectionRange(p, p); }); };
      m.onclick = async e => {
        const c = e.target.closest('[data-t]'); if (c) { type = c.dataset.t; q = ''; return draw(); }
        const pub = e.target.closest('[data-pub]');
        if (pub) { try { await api('/items/' + type + '/' + encodeURIComponent(pub.dataset.pub) + '/publish', { method: 'POST', body: {} }); toast('اتنشر ✓'); draw(); } catch (er) { toast(er.message, true); } return; }
        const ed = e.target.closest('[data-e]'), de = e.target.closest('[data-d]');
        if (ed) edit(items.find(i => i.id === ed.dataset.e));
        if (de && confirm('حذف نهائي؟')) { try { await api('/items/' + type + '/' + encodeURIComponent(de.dataset.d), { method: 'DELETE' }); draw(); } catch (er) { toast(er.message, true); } }
      };
    };
    await draw();
  } },
  sellerApps: { label: 'طلبات السيلرز', icon: 'userplus', render: async m => {
    const ST = { new: ['جديد', 'blue'], approved: ['مقبول', 'green'], rejected: ['مرفوض', 'red'] }, EXP = { none: 'بدون خبرة', some: 'خبرة بسيطة', pro: 'شغال في المجال' };
    const list = (await api('/sellers/applications')).applications;
    m.innerHTML = '<h2 class="pt">طلبات الشغل كسيلر</h2>' + table([{ h: 'المتقدم', f: a => `<b>${esc(a.fullName)}</b><div class="muted">${esc(a.email || '')}</div>` }, { h: 'التواصل', f: a => `<span dir="ltr">${esc(a.phone)}</span><div class="muted">${esc(a.city || '')}</div>` }, { h: 'الحالة', f: a => DS.badge(ST, a.status) }, { h: 'التاريخ', f: a => dt(a.createdAt) }], list, { click: true, empty: 'لا توجد طلبات سيلرز' });
    m.onclick = e => {
      const r = e.target.closest('tr[data-i]'); if (!r) return; const a = list[+r.dataset.i], b = document.createElement('div'), open = a.status === 'new';
      b.innerHTML = `<div class="kv"><b>الاسم</b><span>${esc(a.fullName)}</span><b>إيميل الحساب</b><span>${esc(a.email || '')}</span><b>تليفون</b><span dir="ltr">${esc(a.phone)}</span><b>واتساب</b><span dir="ltr">${esc(a.whatsapp || '—')}</span><b>المدينة</b><span>${esc(a.city || '—')}</span><b>الخبرة</b><span>${esc(EXP[a.experience] || '—')}</span><b>قنوات الترويج</b><span>${esc((a.channels || []).join('، ') || '—')}</span><b>لينك</b><span dir="ltr">${a.link ? esc(a.link) : '—'}</span><b>حجوزات سابقة</b><span>${esc(a.completedBookings ?? 0)}</span><b>مستندات</b><span>${(a.documents || []).map((d, i) => `<a href="#" data-doc="${i}">${esc(d.name)}</a>`).join(' · ') || '—'}</span></div>
        ${a.message ? `<div class="fld"><label>رسالة المتقدم</label><div class="muted">${esc(a.message)}</div></div>` : ''}
        ${open ? `<div class="fld"><label>نسبة عمولة خاصة % (اتركها فاضية = النسبة الافتراضية)</label><input id="cm" type="number" min="0" max="100" step="0.5"></div>` : ''}
        <div class="fld"><label>ملاحظة (تظهر للمتقدم عند الرفض)</label><textarea id="nt">${esc(a.adminNote || '')}</textarea></div>`;
      b.onclick = async ev => { const l = ev.target.closest('[data-doc]'); if (!l) return; ev.preventDefault(); try { const full = (await api('/sellers/applications/' + a.id)).application, d = full.documents[+l.dataset.doc]; const x = document.createElement('a'); x.href = d.data.startsWith('data:') ? d.data : 'data:application/octet-stream;base64,' + d.data; x.download = d.name; x.click(); } catch (er) { toast(er.message, true); } };
      const decide = approve => async () => { await api('/sellers/applications/' + a.id, { method: 'POST', body: { approve, note: b.querySelector('#nt').value, commission: b.querySelector('#cm') ? b.querySelector('#cm').value : '' } }); DS.reload(); };
      modal({ title: a.fullName, body: b, actions: open ? [{ t: 'قبول وتفعيل كسيلر', fn: decide(true) }, { t: 'رفض', cls: 'red', fn: decide(false) }] : [] });
    };
  } },
}; };
})();
