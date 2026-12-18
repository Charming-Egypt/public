/* Discover Sharm — photographer owner console (a dedicated page for the photographer).
 *   DS.photographerPanel()   key 'photographers' · views: Home (profile checklist, packages, upcoming sessions, stats) · My profile (the editor) · Bookings · Finance · Reviews
 * The profile is a property of kind 'photographer' (one per account); a booking is a package at a date. */
(function () {
const { esc, tr } = DS;
const SITE = () => ((window.DS_SITES && DS_SITES.app) || 'https://app.discover-sharm.com').replace(/\/$/, '');

DS.photographerPanel = () => {
  const items = async () => (await DS.api('/items')).items;
  DS.start({ key: 'photographers', hub: true, title: 'لوحة المصور', roleLabel: 'مصور', api: '/api/owner/photographers', views: (me) => [
    { label: 'الرئيسية', icon: 'home', render: async m => {
      const [it, bk, fn] = await Promise.all([items(), DS.api('/bookings'), DS.api('/finance')]); const b = bk.bookings, S = fn.summary, p = it[0] || null;
      const days = DS.daysBack(14), cnt = Object.fromEntries(days.map(d => [d, 0])); b.forEach(x => { const d = String(x.createdAt).slice(0, 10); if (d in cnt) cnt[d]++; });
      const wait = b.filter(x => !x.earning && x.status === 'completed').length, today = new Date().toISOString().slice(0, 10);
      const upcoming = b.filter(x => x.status === 'completed' && String(x.date || x.checkin || '') >= today).sort((a, z) => String(a.date || a.checkin).localeCompare(String(z.date || z.checkin))).slice(0, 6);
      const pk = p ? (p.packages || []) : [];
      const CH = p ? [['الصورة الشخصية', !!p.image], ['صورة الغلاف', !!p.banner], ['الوصف (About)', !!tr(p.fullDescription || p.description)], ['4 صور في معرض الأعمال', (p.images || []).length >= 4], ['باقة واحدة على الأقل بسعر', pk.some(x => Number(x.price) > 0)], ['رقم التليفون', !!String(p.phone || '').trim()]] : [];
      const done = CH.filter(c => c[1]).length;
      const st = p ? (p.status === 'published' ? ['منشور على الموقع', 'green'] : p.status === 'pending_review' ? ['بانتظار مراجعة الإدارة', 'amber'] : ['مسودة', 'gray']) : null;
      m.innerHTML = DS.hero('أهلاً ' + esc(me.name || ''), new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
        `<button class="btn" data-go="ملفي كمصور">${DS.ic('plus')} ${p ? 'تعديل ملفي' : 'إنشاء ملفي'}</button><button class="btn ghost" data-go="الحجوزات">${DS.ic('cal')} الحجوزات</button>`) +
        `<div class="stats">${DS.stat(b.length, 'كل الحجوزات', { icon: 'cal' })}${DS.stat(upcoming.length, 'جلسات قادمة', { icon: 'clock', tone: 'gold' })}${DS.stat(wait, 'مدفوعة وبانتظار تسجيل التنفيذ', { icon: 'alert', tone: wait ? 'red' : 'gray' })}${DS.stat(DS.money(S.available), 'متاح للصرف (جنيه)', { icon: 'wallet', tone: 'green' })}</div>
        <div class="grest"><div class="card"><span class="ct">ملفك على الموقع ${st ? `<span class="badge b-${st[1]}">${st[0]}</span>` : ''}</span>
            ${p ? `<div class="muted" style="margin:6px 0 10px">اكتمال الملف: <b>${done}/${CH.length}</b></div><ul class="fnotes-l">${CH.map(c => `<li>${c[1] ? '✅' : '⬜'} ${c[0]}</li>`).join('')}</ul>
            ${p.status === 'published' ? `<a class="btn sm" style="margin-top:12px" target="_blank" rel="noopener" href="${esc(SITE() + '/photographers/view/?id=' + encodeURIComponent(p.id))}">فتح صفحتي على الموقع ↗</a>` : '<p class="muted" style="margin-top:10px">هتظهر صفحتك للسياح بعد موافقة الإدارة.</p>'}`
            : '<p>لسه ماعملتش ملفك. اضغط «إنشاء ملفي» وضيف صورك وباقاتك.</p>'}</div>
          <div class="card"><span class="ct">الحجوزات — آخر 14 يوم</span>${DS.area(days.map(d => d.slice(5).replace('-', '/')), days.map(d => cnt[d]), 'var(--blue)', 'o1')}</div></div>
        <h2 class="pt">باقاتي</h2>${pk.length ? DS.table([{ h: 'الباقة', f: x => `<b>${esc(tr(x.name))}</b>` }, { h: 'المدة', f: x => (x.hours || '—') + ' ساعة' }, { h: 'الصور', f: x => x.photos || '—' }, { h: 'السعر', f: x => DS.money(x.price) + ' EGP' }], pk) : '<div class="card muted">لم تضف باقات بعد — الحجز بيتم من الباقات.</div>'}
        <h2 class="pt">الجلسات القادمة</h2>${DS.table([{ h: 'الموعد', f: x => `<b>${esc(x.date || x.checkin || '')}</b><div class="muted">${esc(x.time || '')}</div>` }, { h: 'العميل', f: x => `${esc(x.name || '')}<div class="muted" dir="ltr">${esc(x.phone || '')}</div>` }, { h: 'الباقة', f: x => esc(tr(x.title) || '—') }, { h: 'مكان اللقاء', f: x => esc(x.place || '—') }, { h: 'عدد الأشخاص', f: x => x.participants || '—' }], upcoming, { empty: 'لا توجد جلسات قادمة' })}`;
      m.onclick = e => { const g = e.target.closest('[data-go]'); if (g) DS.go(g.dataset.go); };
    } },
    { label: 'ملفي كمصور', icon: 'box', render: async m => {
      const list = await items(), it = list[0] || null;
      DS.itemEditor(m, { type: 'photographer', item: it || {}, onBack: () => DS.reload(),
        save: async body => { await DS.api(it ? '/items/' + encodeURIComponent(it.id) : '/items', { method: it ? 'PUT' : 'POST', body }); if (!it) me.itemCount++; } });
    } },
    { label: 'الحجوزات', icon: 'cal', render: DS.bookingsView({}) },
    { label: 'المحاسبة', icon: 'wallet', render: DS.financeView('photographers') },
    ...(me.hasReviews ? [{ label: 'التقييمات', icon: 'star', render: DS.reviewsView({}) }] : []),
    DS.activationView(),
  ] });
};
})();
