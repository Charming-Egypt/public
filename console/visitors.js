/* Discover Sharm — super admin "الزوار المباشرون": live visitors on a world map.
 * DS.visitorsView() -> console view { label, icon, render }. Data: /api/admin/visitors (database RPC admin_live_visitors, super admin only).
 * Visitors are anonymous sessions written by the `track-visit` edge function (country only; no IP, no cookie). "Online" = a heartbeat in the last 90 s. */
(function () {
const { esc, api } = DS;
const POLL = 8000;
const n0 = v => Number(v || 0).toLocaleString('en-US');
const isAr = () => (window.DS_ALANG || 'ar') === 'ar';
const flag = c => /^[A-Z]{2}$/.test(c || '') && c !== 'XX' ? String.fromCodePoint(...[...c].map(ch => 127397 + ch.charCodeAt(0))) : '🌐';
let dn = null, dnLang = '';
const cname = c => {
  if (!c || c === 'XX') return 'غير معروف';
  const l = isAr() ? 'ar' : 'en';
  try { if (dnLang !== l) { dn = new Intl.DisplayNames([l], { type: 'region' }); dnLang = l; } return dn.of(c) || c; } catch (e) { return (DS_GEO.names && DS_GEO.names[c]) || c; }
};
const ago = iso => { const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000), ar = isAr(); return s < 60 ? 'الآن' : s < 3600 ? Math.floor(s / 60) + (ar ? ' د' : ' m') : s < 86400 ? Math.floor(s / 3600) + (ar ? ' س' : ' h') : Math.floor(s / 86400) + (ar ? ' يوم' : ' d'); };
const DEV = { mobile: ['موبايل', 'mobile'], tablet: ['تابلت', 'tablet'], desktop: ['كمبيوتر', 'desktop'] };
const SITE = { www: 'الموقع (ويب)', app: 'التطبيق' };

DS.visitorsView = () => ({ label: 'الزوار المباشرون', icon: 'globe', render: async m => {
  m.innerHTML = `<div class="lv"><div class="lv-h"><div><h2 class="pt">الزوار المباشرون</h2><p class="muted">زوار الموقع والتطبيق في الوقت الفعلي — بيتحدّث تلقائيًا</p></div><span class="lv-live"><i></i> مباشر</span></div>
    <div class="lv-k" id="lvk"></div>
    <div class="card lv-map"><div class="lv-mh"><span class="ct">خريطة الزوار</span><span class="lv-lg"><i class="d on"></i> متصل الآن <i class="d"></i> آخر 24 ساعة</span></div><div class="lv-cv"><canvas id="lvc"></canvas><div class="lv-tip hide" id="lvt"></div></div></div>
    <div class="lv-g"><div class="card"><span class="ct">أكتر الدول (متصل الآن)</span><div id="lvcn"></div></div><div class="card"><span class="ct">الصفحات المفتوحة الآن</span><div id="lvp"></div></div>
      <div class="card"><span class="ct">الأجهزة والمواقع</span><div id="lvd"></div></div><div class="card"><span class="ct">مصادر الزيارات (24 ساعة)</span><div id="lvr"></div></div></div>
    <div class="card"><span class="ct">الزيارات آخر 24 ساعة</span><div id="lvh"></div></div>
    <div class="card"><span class="ct">آخر الزوار</span><div class="lv-tw"><table class="lv-t"><thead><tr><th>الدولة</th><th>الموقع</th><th>الصفحة</th><th>الجهاز</th><th>النشاط</th><th>الحالة</th></tr></thead><tbody id="lvx"></tbody></table></div>
      <p class="muted" style="font-size:12px;margin:10px 0 0">البيانات مجهولة: بنسجّل الدولة فقط (من الشبكة) بدون عنوان IP ولا كوكيز ولا بيانات شخصية.</p></div></div>`;
  const $ = s => m.querySelector(s), geo = window.DS_GEO;
  let data = null, alive = true, raf = 0, hover = null, dots = [];
  const cv = $('#lvc'), ctx = cv.getContext('2d'), tip = $('#lvt');

  const css = (n, f) => (getComputedStyle(m).getPropertyValue(n) || '').trim() || f;
  const draw = t => {
    if (!alive || !m.isConnected) return;
    const box = cv.parentElement, W = box.clientWidth, cols = geo.rows[0].length, rows = geo.rows.length, step = W / cols, H = Math.round(rows * step), dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const dark = document.documentElement.getAttribute('data-theme') !== 'light';
    ctx.fillStyle = dark ? 'rgba(148,170,205,.26)' : 'rgba(60,80,120,.22)';
    const r = Math.max(1, step * .34);
    for (let y = 0; y < rows; y++) { const row = geo.rows[y]; for (let x = 0; x < cols; x++) if (row.charCodeAt(x) === 49) { ctx.beginPath(); ctx.arc((x + .5) * step, (y + .5) * step, r, 0, 6.2832); ctx.fill(); } }
    const acc = css('--accent', '#ff6a2b'), pos = c => { const p = geo.cc[c]; return p ? [(p[1] + 180) / geo.step * step, (geo.lat0 - p[0]) / geo.step * step] : null; };
    dots = [];
    const on = (data && data.onlineByCountry) || {}, day = {}; ((data && data.countries24) || []).forEach(o => { day[o.c] = o.n; });
    Object.keys(day).forEach(c => { if (on[c]) return; const p = pos(c); if (!p) return; dots.push({ c, n: day[c], x: p[0], y: p[1], on: false }); ctx.fillStyle = dark ? 'rgba(255,162,77,.45)' : 'rgba(242,92,20,.4)'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(2.5, step * .5), 0, 6.2832); ctx.fill(); });
    const mx = Math.max(1, ...Object.values(on));
    Object.keys(on).forEach(c => {
      const p = pos(c); if (!p) return; const n = on[c], base = Math.max(3.5, step * .6) + Math.sqrt(n / mx) * step * 1.5; dots.push({ c, n, x: p[0], y: p[1], on: true });
      const ph = ((t || 0) / 1600 + (c.charCodeAt(0) % 7) / 7) % 1;
      ctx.strokeStyle = acc; ctx.globalAlpha = (1 - ph) * .7; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], base + ph * base * 2.6, 0, 6.2832); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = acc; ctx.shadowColor = acc; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(p[0], p[1], base, 0, 6.2832); ctx.fill(); ctx.shadowBlur = 0;
    });
    raf = requestAnimationFrame(draw);
  };
  cv.addEventListener('pointermove', e => {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, bd = 18 * 18;
    dots.forEach(d => { const q = (d.x - x) ** 2 + (d.y - y) ** 2; if (q < bd) { bd = q; best = d; } });
    if (!best) { tip.classList.add('hide'); return; }
    tip.innerHTML = `<b>${flag(best.c)} ${esc(cname(best.c))}</b><span>${n0(best.n)} ${best.on ? 'متصل الآن' : 'زائر آخر 24 ساعة'}</span>`;
    tip.style.left = Math.min(Math.max(8, best.x), b.width - 8) + 'px'; tip.style.top = (best.y - 14) + 'px'; tip.classList.remove('hide');
  });
  cv.addEventListener('pointerleave', () => tip.classList.add('hide'));

  const list = (rows, empty) => rows.length ? rows.map(([l, n, w]) => `<div class="lv-r"><span>${l}</span><i style="width:${w}%"></i><b>${n0(n)}</b></div>`).join('') : `<p class="muted" style="margin:6px 0">${empty || 'مفيش بيانات لسه'}</p>`;
  const pct = (arr, k) => { const mx = Math.max(1, ...arr.map(x => x[k])); return mx; };
  const paint = () => {
    const d = data; if (!d) return;
    $('#lvk').innerHTML = [['متصل الآن', d.online, 'on'], ['زوار النهارده', d.today], ['آخر 24 ساعة', d.h24], ['آخر 7 أيام', d.d7], ['ذروة النهارده (في الساعة)', d.peakToday]]
      .map(([l, v, c]) => `<div class="lv-kc ${c || ''}"><b>${n0(v)}</b><span>${l}</span></div>`).join('');
    const oc = Object.entries(d.onlineByCountry || {}).sort((a, b) => b[1] - a[1]).slice(0, 8), omx = Math.max(1, ...oc.map(x => x[1]));
    $('#lvcn').innerHTML = list(oc.map(([c, n]) => [`${flag(c)} ${esc(cname(c))}`, n, n / omx * 100]), 'مفيش زوار متصلين دلوقتي');
    const pg = d.pages || [], pmx = pct(pg, 'n'); $('#lvp').innerHTML = list(pg.map(x => [`<code>${esc(x.p || '/')}</code>`, x.n, x.n / pmx * 100]), 'مفيش صفحات مفتوحة دلوقتي');
    const dev = Object.entries(d.byDevice || {}), st = Object.entries(d.bySite || {}), tot = Math.max(1, d.online || 1);
    $('#lvd').innerHTML = list(dev.map(([k, n]) => [esc((DEV[k] || [k])[0]), n, n / tot * 100]).concat(st.map(([k, n]) => [esc(SITE[k] || k), n, n / tot * 100])), 'مفيش بيانات لسه');
    const rf = d.referrers || [], rmx = pct(rf, 'n'); $('#lvr').innerHTML = list(rf.map(x => [x.r === 'direct' ? 'مباشر (بدون مصدر)' : esc(x.r), x.n, x.n / rmx * 100]));
    const h = d.hourly || []; $('#lvh').innerHTML = h.length ? DS.bars(h.map(x => new Date(x.t).getHours() + ''), h.map(x => x.n), 'var(--accent)') : '';
    $('#lvx').innerHTML = (d.recent || []).map(r => `<tr><td>${flag(r.country)} ${esc(cname(r.country))}</td><td>${esc(SITE[r.site] || r.site)}</td><td><code>${esc(r.path || '/')}</code></td><td>${esc((DEV[r.device] || [r.device || '—'])[0])}</td><td>${ago(r.last_seen)}</td><td>${r.online ? '<span class="badge b-green">متصل</span>' : '<span class="badge b-gray">غادر</span>'}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">مفيش زيارات متسجّلة لسه</td></tr>';
  };
  const load = async () => {
    try { data = await api('/visitors'); $('.lv-live').classList.remove('off'); paint(); }
    catch (e) { $('.lv-live').classList.add('off'); if (!data) $('#lvk').innerHTML = `<p class="muted">تعذّر تحميل البيانات — تأكد إنك شغّلت ملف الـ SQL الجديد (20261209000100_live_visitors.sql).</p>`; }
  };
  const timer = setInterval(() => { if (!m.isConnected) { alive = false; clearInterval(timer); cancelAnimationFrame(raf); return; } if (!document.hidden) load(); }, POLL);
  await load(); raf = requestAnimationFrame(draw);
} });
})();
