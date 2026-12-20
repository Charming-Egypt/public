
(function () {
const { esc } = DS;
const BUILTIN = [['ar', 'العربية', 'rtl'], ['en', 'English', 'ltr'], ['ru', 'Русский', 'ltr'], ['de', 'Deutsch', 'ltr'], ['it', 'Italiano', 'ltr'], ['tr', 'Türkçe', 'ltr']];
const SECTIONS = [['hotels', 'الفنادق', '🏨'], ['excursions', 'الرحلات', '🧭'], ['packages', 'الباكدجات', '🎁'], ['nightlife', 'الحياة الليلية', '🪩'], ['photographers', 'المصورون', '📸'], ['transfers', 'الترانسفير', '🚐'], ['restaurants', 'المطاعم والكافيهات', '🍽️'], ['destinations', 'الوجهات', '📍'], ['journal', 'المجلة (المقالات)', '📰']];

const TILES = [
  ['hero-weather', 'كارت الطقس', 'الصفحة الرئيسية — الهيرو'], ['hero-cta', 'أزرار الهيرو (احجز / اكتشف)', 'الصفحة الرئيسية — الهيرو'], ['hero-search', 'كارت البحث', 'الصفحة الرئيسية — الهيرو'],
  ['hero-card-featured', 'بلاطة المميّز', 'الصفحة الرئيسية — الهيرو'], ['hero-card-stats', 'بلاطة الأرقام', 'الصفحة الرئيسية — الهيرو'], ['hero-card-story', 'بلاطة المجلة', 'الصفحة الرئيسية — الهيرو'],
  ['home-categories', 'شبكة التصنيفات كلها', 'الصفحة الرئيسية — البلوكات'], ['home-cat-excursions', 'بلاطة الرحلات', 'الصفحة الرئيسية — البلوكات'], ['home-cat-transfers', 'بلاطة الترانسفير', 'الصفحة الرئيسية — البلوكات'],
  ['home-cat-restaurants', 'بلاطة المطاعم', 'الصفحة الرئيسية — البلوكات'], ['home-cat-hotels', 'بلاطة الفنادق', 'الصفحة الرئيسية — البلوكات'],
  ['home-destinations', 'بلوك الوجهات', 'الصفحة الرئيسية — البلوكات'], ['home-excursions', 'بلوك الرحلات المميزة', 'الصفحة الرئيسية — البلوكات'], ['home-packages', 'بلوك الباكدجات', 'الصفحة الرئيسية — البلوكات'],
  ['home-hotels', 'بلوك الفنادق', 'الصفحة الرئيسية — البلوكات'], ['home-transfer-promo', 'بانر الترانسفير', 'الصفحة الرئيسية — البلوكات'], ['home-restaurants', 'بلوك المطاعم', 'الصفحة الرئيسية — البلوكات'], ['home-photographers', 'بلوك المصورين', 'الصفحة الرئيسية — البلوكات'],
  ['home-emergency', 'أرقام الطوارئ والأرقام المهمة', 'الصفحة الرئيسية — البلوكات'], ['home-reviews', 'بلوك التقييمات', 'الصفحة الرئيسية — البلوكات'], ['home-articles', 'بلوك المقالات', 'الصفحة الرئيسية — البلوكات'],
  ['menu-bookings', 'حجوزاتي (في كل القوائم)', 'القوائم والهيدر'], ['menu-reviews', 'التقييمات (في القوائم)', 'القوائم والهيدر'], ['menu-notifications', 'الإشعارات', 'القوائم والهيدر'],
  ['menu-settings', 'الإعدادات (في القوائم)', 'القوائم والهيدر'], ['menu-theme', 'مفتاح الوضع الليلي', 'القوائم والهيدر'], ['menu-language', 'اختيار اللغة', 'القوائم والهيدر'], ['header-book-cta', 'زر "احجز رحلتك" في الهيدر', 'القوائم والهيدر'],
  ['footer-brand', 'تعريف الموقع في الفوتر', 'الفوتر'], ['footer-social', 'أيقونات السوشيال', 'الفوتر'], ['footer-col-1', 'عمود الفوتر 1', 'الفوتر'], ['footer-col-2', 'عمود الفوتر 2', 'الفوتر'],
  ['footer-col-3', 'عمود الفوتر 3', 'الفوتر'], ['footer-payment', 'الدفع والتواصل في الفوتر', 'الفوتر'], ['footer-legal', 'روابط السياسات', 'الفوتر'],
];
const RTL = new Set(['ar', 'fa', 'ur', 'he', 'ps', 'sd', 'ku', 'yi']);
const DEFAULTS = { sections: Object.fromEntries(SECTIONS.map(([k]) => [k, k !== 'hotels'])), languages: { enabled: BUILTIN.map(l => l[0]), default: 'en' },
  tiles: {}, announcement: { enabled: false, text: {}, link: '', tone: 'info' }, maintenance: { enabled: false, message: {} },
  site: { name: 'Discover Sharm' }, mode: 'full' };
const merge = (d, v) => { const o = Array.isArray(d) ? [] : { ...d }; for (const k of Object.keys(v || {})) o[k] = (v[k] && typeof v[k] === 'object' && !Array.isArray(v[k]) && d && typeof d[k] === 'object') ? merge(d[k], v[k]) : v[k]; return o; };


const protect = (s) => { const tok = []; const t = s.replace(/\{[^}]*\}|%\w|<[^>]+>|&\w+;/g, (m) => { tok.push(m); return `XQ${tok.length - 1}X`; }); return { t, tok }; };
const restore = (s, tok) => s.replace(/XQ\s*(\d+)\s*X/g, (_, i) => tok[+i] ?? '');


async function translateAll(text, from, langs) {
  const out = { [from]: text };
  await Promise.all(langs.filter(l => l !== from).map(async l => { try { out[l] = (await DS.translate(from, l, [text]))[0]; } catch (e) { throw new Error('الترجمة فشلت: ' + e.message); } }));
  return out;
}

DS.settingsView = () => async (m) => {
  const res = await DS.api('/settings'); let S = merge(DEFAULTS, res.settings), custom = res.languages || [];
  const allLangs = () => BUILTIN.map(l => l[0]).concat(custom.map(l => l.code));
  const save = async (btn, extra) => {
    btn && (btn.disabled = true);
    try {
      const r = await DS.api('/settings', { method: 'PUT', body: { value: S } });
      if (r && r.success && r.published === false) DS.toast('تم الحفظ، لكن النسخة الثابتة على R2 لم تُحدَّث: ' + (r.publishError || 'سبب غير معروف') + ' — لن يظهر التغيير على الموقع', 'err');
      else if (r && r.success === true && r.published === undefined && !(window.DS_SUPABASE && window.DS_SUPABASE.settingsBase)) DS.toast('تم الحفظ في قاعدة البيانات فقط. المتغير DS_SETTINGS_BASE غير مضبوط في بناء لوحة الإدارة، لذا لن يُحدَّث الموقع ولا R2', 'err');
      else if (r && r.dbSynced === false) DS.toast('تم الحفظ وظهر على الموقع، لكن قاعدة البيانات لم تُحدَّث (' + (r.dbError || '') + ') — لن يعمل منع الحجز للأقسام المغلقة حتى تعيد الحفظ', 'err');
      else DS.toast('تم الحفظ — التغيير ظاهر على الموقع خلال ثواني ✓');
      if (extra) extra(); }
    catch (e) { DS.toast(e.message, true); } finally { btn && (btn.disabled = false); }
  };
  const field = (l, id, v, o = {}) => `<div class="fld"><label>${l}</label><input id="${id}" value="${esc(v || '')}" ${o.dir ? `dir="${o.dir}"` : ''} placeholder="${esc(o.ph || '')}">${o.h ? `<small>${o.h}</small>` : ''}</div>`;
  const sw = (id, on, label) => `<label class="sw"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span>${label}</span></label>`;
  const draw = () => {
    const L = S.languages, en = new Set(L.enabled);
    const langRows = [...BUILTIN.map(([c, n]) => ({ code: c, name: n, builtin: true })), ...custom.map(l => ({ code: l.code, name: l.nativeName + ' · ' + l.name, builtin: false, keys: l.keys, db: l.enabled }))];
    m.innerHTML = `<h2 class="pt">إعدادات الموقع <span class="muted">تظهر التغييرات على www و app مباشرة</span></h2>
      <div class="card"><span class="ct">نمط الموقع</span><p class="muted" style="margin-bottom:12px">اختر شكل الموقع للزوار. التغيير يظهر على www و app فوراً دون حذف أي بيانات.</p>
        <div class="grid2">
          <label class="smopt"><input type="radio" name="sm" value="full" ${S.mode !== 'guide' && S.mode !== 'hybrid' ? 'checked' : ''}><span><b>الموقع الكامل</b><small class="muted">دليل سياحي + حجوزات وأسعار وإشعارات.</small></span></label>
          <label class="smopt"><input type="radio" name="sm" value="guide" ${S.mode === 'guide' ? 'checked' : ''}><span><b>دليل سياحي فقط</b><small class="muted">العناصر تظهر كما هي، لكن تختفي الأسعار ونظام الحجز بالكامل. وتظهر في القائمة السفلية أزرار اللغة والثيم بدل الحجوزات والإشعارات.</small></span></label>
          <label class="smopt"><input type="radio" name="sm" value="hybrid" ${S.mode === 'hybrid' ? 'checked' : ''}><span><b>هجين: دليل + حجز للمفعَّل لهم</b><small class="muted">الموقع دليل سياحي بدون أسعار، لكن العناصر التي فعّل لها السوبر أدمن (أو وافق لأونرها) نظام الحجز تظهر بالوضع الكامل بالأسعار والحجز.</small></span></label>
        </div>
        <div class="row" style="margin-top:14px"><button class="btn" id="s_mode">حفظ النمط</button></div></div>

      <div class="card" id="footCard"><span class="ct">خلفية الفوتر (المناسبات)</span><p class="muted" style="margin-bottom:12px">صورة تظهر في خلفية الفوتر وتذوب تدريجيًا باتجاه الموجات. غيّرها حسب المناسبة (كريسماس، رمضان، عيد...). المقاس المثالي 1600×900 بيكسل. لو مفيش صورة بيظهر الشكل الافتراضي.</p><div id="footBody" class="muted">جاري التحميل…</div></div>
      <div class="card" id="heroCard"><span class="ct">صور الهيرو (الصفحة الرئيسية)</span><p class="muted" style="margin-bottom:12px">من 3 إلى 5 صور تتبدّل بنعومة في الهيرو. المقاس المثالي 2400×1260 بيكسل (نسبة 19:10)، والموضوع الأساسي في المنتصف. رفع صورة في خانة بيستبدل القديمة ويحذفها نهائيًا.</p><div id="heroBody" class="muted">جاري التحميل…</div></div>

      <div class="card"><span class="ct">الأقسام</span><p class="muted" style="margin-bottom:12px">عند إغلاق قسم يختفي من القوائم والصفحة الرئيسية والبحث، ويبقى المحتوى محفوظاً.</p>
        <div class="grid2">${SECTIONS.map(([k, l, ic]) => `<div class="li swc">${sw('sec_' + k, k === 'hotels' ? S.sections[k] === true : S.sections[k] !== false, `<span style="font-size:18px">${ic}</span> ${l}`)}</div>`).join('')}</div>
        <div class="row" style="margin-top:14px"><button class="btn" id="s_sec">حفظ الأقسام</button></div></div>


      <div class="card"><span class="ct">البلاطات والعناصر</span><p class="muted" style="margin-bottom:12px">تحكّم في كل عنصر وقسم ورابط في الموقع على حدة. يختفي العنصر المغلق فوراً دون حذف أي بيانات. وعند إغلاق قسم كامل يختفي كل ما يتبعه تلقائياً.</p>
        ${[...new Set(TILES.map(t => t[2]))].map(g => `<h4 style="margin:14px 0 8px">${g}</h4><div class="grid2">${TILES.filter(t => t[2] === g).map(([k, l]) => `<div class="li swc">${sw('tile_' + k, (S.tiles || {})[k] !== false, l)}</div>`).join('')}</div>`).join('')}
        <div class="row" style="margin-top:14px"><button class="btn" id="s_tiles">حفظ البلاطات</button> <button class="btn ghost" id="s_tiles_all">إظهار الكل</button></div></div>

      <div class="card"><span class="ct">اللغات</span><p class="muted" style="margin-bottom:12px">فعّل لغات الموقع أو عطّلها واختر اللغة الافتراضية للزائر الجديد. تُترجم واجهة أي لغة تضيفها تلقائياً، ويُترجم المحتوى الجديد (رحلات/فنادق/مطاعم) إليها عند الحفظ.</p>
        ${DS.table([{ h: 'اللغة', f: r => `<b>${esc(r.name)}</b> <span class="muted" dir="ltr">${r.code}</span>${r.builtin ? '' : ` <span class="badge b-blue">مضافة · ${r.keys} نص</span>`}` },
          { h: 'مفعّلة', f: r => `<input type="checkbox" data-le="${r.code}" ${en.has(r.code) ? 'checked' : ''}>` },
          { h: 'الافتراضية', f: r => `<input type="radio" name="dl" data-ld="${r.code}" ${L.default === r.code ? 'checked' : ''}>` },
          { h: '', f: r => r.builtin ? '' : `<button class="btn ghost sm" data-lr="${r.code}">إعادة ترجمة</button> <button class="btn red sm" data-lx="${r.code}">حذف</button>` }], langRows)}
        <div class="row" style="margin-top:14px"><button class="btn" id="s_lang">حفظ اللغات</button></div>
        <div class="li" style="margin-top:18px"><b>إضافة لغة جديدة</b><div class="grid2" style="margin-top:12px">${field('رمز اللغة (حرفان)', 'nl_code', '', { dir: 'ltr', ph: 'fr', h: 'ISO 639-1 مثل fr, es, pl, zh' })}${field('الاسم بالإنجليزي', 'nl_name', '', { dir: 'ltr', ph: 'French' })}${field('الاسم كما يظهر للزائر', 'nl_native', '', { ph: 'Français' })}
          <div class="fld"><label>اتجاه الكتابة</label><select id="nl_dir"><option value="ltr">من اليسار لليمين</option><option value="rtl">من اليمين لليسار</option></select></div></div>
          <div class="row"><button class="btn" id="nl_add">إضافة وترجمة الواجهة تلقائيًا</button><span class="muted" id="nl_prog"></span></div><small class="muted">تستغرق نحو دقيقة (حوالي 500 نص). راجع الترجمة بعدها على الموقع.</small></div></div>

      <div class="card"><span class="ct">شريط إعلان أعلى الموقع</span>
        ${sw('an_on', S.announcement.enabled, 'تفعيل الشريط')}
        <div class="grid2" style="margin-top:12px"><div class="fld"><label>نص الإعلان (اكتبه بلغة واحدة)</label><input id="an_text" value="${esc(S.announcement.text.en || '')}" placeholder="Example: 20% off diving trips this week"></div>
          <div class="fld"><label>لغة النص</label><select id="an_lang"><option value="en" selected>English</option></select><small>بيتترجم لباقي اللغات عند الحفظ.</small></div>
          ${field('رابط عند الضغط (اختياري)', 'an_link', S.announcement.link, { dir: 'ltr', ph: 'https://…' })}
          <div class="fld"><label>اللون</label><select id="an_tone"><option value="info" ${S.announcement.tone === 'info' ? 'selected' : ''}>برتقالي (افتراضي)</option><option value="promo" ${S.announcement.tone === 'promo' ? 'selected' : ''}>أخضر (عرض)</option><option value="warn" ${S.announcement.tone === 'warn' ? 'selected' : ''}>أحمر (تنبيه)</option></select></div></div>
        <div class="row"><button class="btn" id="s_an">حفظ الإعلان</button></div></div>

      <div class="card"><span class="ct">وضع الصيانة</span><p class="muted" style="margin-bottom:10px">لو فعّلته الزوار بيشوفوا صفحة صيانة بدل الموقع. للمعاينة كموظف افتح أي رابط بـ <code dir="ltr">?preview=1</code>.</p>
        ${sw('mt_on', S.maintenance.enabled, 'تفعيل وضع الصيانة')}
        <div class="grid2" style="margin-top:12px"><div class="fld"><label>الرسالة (بلغة واحدة)</label><input id="mt_text" value="${esc(S.maintenance.message.en || '')}" placeholder="الموقع تحت الصيانة وهنرجع قريبًا"></div>
          <div class="fld"><label>لغة الرسالة</label><select id="mt_lang"><option value="en" selected>English</option></select></div></div>
        <div class="row"><button class="btn" id="s_mt">حفظ</button></div></div>

      <div class="card"><span class="ct">صيانة البيانات</span><div class="row">
        <button class="btn ghost" id="pp">تنظيف جلسات الدفع غير المكتملة</button><button class="btn ghost" id="ri">إعادة ربط الحجوزات بأصحابها</button></div></div>`;
  };
  draw();
  const $ = (s) => m.querySelector(s), v = (id) => ($('#' + id) || {}).value || '';

  const HERO_N = 5;
  async function drawHero() {
    const box = $('#heroBody'); if (!box) return;
    let imgs = [];
    try { { const h = await DS.api('/hero'); imgs = h.slots || h.images || []; } } catch (e) { box.textContent = 'تعذّر تحميل صور الهيرو: ' + e.message; return; }
    const filled = imgs.slice(0, HERO_N).filter(Boolean).length;
    const fb = $('#footBody');
    if (fb) { fb.className = ''; fb.innerHTML = `<div class="hsg"><div class="hs"><div class="hsp" ${imgs[5] ? `style="background-image:url('${esc(imgs[5])}')"` : ''}>${imgs[5] ? '' : '<i class="muted">فارغة</i>'}</div><div class="row" style="gap:6px"><label class="btn sm ghost" style="cursor:pointer">${imgs[5] ? 'استبدال' : 'رفع صورة'}<input type="file" accept="image/*" hidden data-hs-file="5"></label>${imgs[5] ? '<button class="btn sm ghost" data-hs-del="5">حذف</button>' : ''}</div></div></div>`; }
    box.className = '';
    box.innerHTML = `<div class="hsg">${Array.from({ length: HERO_N }, (_, i) => `<div class="hs"><div class="hsp" ${imgs[i] ? `style="background-image:url('${esc(imgs[i])}')"` : ''}>${imgs[i] ? '' : '<i class="muted">فارغة</i>'}<b>${i + 1}</b></div><div class="row" style="gap:6px"><label class="btn sm ghost" style="cursor:pointer">${imgs[i] ? 'استبدال' : 'رفع صورة'}<input type="file" accept="image/*" hidden data-hs-file="${i}"></label>${imgs[i] ? `<button class="btn sm ghost" data-hs-del="${i}">حذف</button>` : ''}</div></div>`).join('')}</div><p class="muted" style="margin-top:10px">${filled >= 3 ? `الصور المعروضة: ${filled} من 5` : `الصور المرفوعة ${filled} — ارفع 3 صور على الأقل عشان الهيرو يتبدّل`}</p>`;
  }
  drawHero();
  m.addEventListener('change', async (e) => {
    const inp = e.target.closest('[data-hs-file]'); if (!inp || !inp.files[0]) return;
    const i = inp.dataset.hsFile, f = inp.files[0]; inp.value = '';
    try { DS.toast('جاري رفع الصورة…'); await DS.api('/hero/' + i, { method: 'PUT', body: { image: await DS.compressImage(f, { max: 2400, chars: 1000000 }) } }); DS.toast('تم رفع الصورة واستبدال القديمة ✓'); await drawHero(); }
    catch (er) { DS.toast(er.message, true); }
  });
  m.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    try {
      if (b.dataset.hsDel !== undefined) { if (!confirm('حذف هذه الصورة نهائيًا؟')) return; await DS.api('/hero/' + b.dataset.hsDel, { method: 'DELETE' }); DS.toast('تم الحذف'); await drawHero(); return; }
      if (b.id === 's_tiles_all') { TILES.forEach(([k]) => { $('#tile_' + k).checked = true; }); return; }
      if (b.id === 's_tiles') { S.tiles = {}; TILES.forEach(([k]) => { if (!$('#tile_' + k).checked) S.tiles[k] = false; }); await save(b); }
      if (b.id === 's_mode') { { const v = ($('[name=sm]:checked') || {}).value; S.mode = v === 'guide' || v === 'hybrid' ? v : 'full'; } await save(b); }
      if (b.id === 's_sec') { SECTIONS.forEach(([k]) => { S.sections[k] = $('#sec_' + k).checked; }); await save(b); }
      if (b.id === 's_lang') {
        const en = allLangs().filter(c => $(`[data-le="${c}"]`).checked), df = ($('[name=dl]:checked') || {}).dataset ? $('[name=dl]:checked').dataset.ld : S.languages.default;
        if (!en.length) return DS.toast('يجب تفعيل لغة واحدة على الأقل', true); if (!en.includes(df)) return DS.toast('يجب أن تكون اللغة الافتراضية مفعّلة', true);
        S.languages = { enabled: en, default: df }; await save(b);
        for (const l of custom) if (l.enabled !== en.includes(l.code)) { await DS.api('/languages', { method: 'POST', body: { code: l.code, name: l.name, nativeName: l.nativeName, dir: l.dir, enabled: en.includes(l.code) } }); l.enabled = en.includes(l.code); }
      }
      if (b.id === 's_an') { const on = $('#an_on').checked, txt = v('an_text').trim(); if (on && !txt) return DS.toast('أدخل نص الإعلان', true);
        b.disabled = true; b.textContent = 'جاري الترجمة…'; S.announcement = { enabled: on, text: txt ? await translateAll(txt, v('an_lang'), allLangs()) : {}, link: v('an_link').trim(), tone: v('an_tone') }; b.textContent = 'حفظ الإعلان'; await save(b); }
      if (b.id === 's_mt') { const on = $('#mt_on').checked, txt = v('mt_text').trim(); b.disabled = true; b.textContent = 'جاري الترجمة…'; S.maintenance = { enabled: on, message: txt ? await translateAll(txt, v('mt_lang'), allLangs()) : {} }; b.textContent = 'حفظ'; await save(b); }
      if (b.id === 'pp') { if (!confirm('سيتم حذف جلسات الدفع المنتهية منذ أكثر من 24 ساعة. هل تريد المتابعة؟')) return; const r = await DS.api('/maintenance/purge-pending', { method: 'POST', body: {} }); DS.toast('تم حذف ' + r.removed); }
      if (b.id === 'ri') { if (!confirm('سيتم إعادة ربط الحجوزات القديمة بأصحابها. هل تريد المتابعة؟')) return; const r = await DS.api('/maintenance/reindex', { method: 'POST', body: {} }); DS.toast('تم تحديث ' + r.bookingsUpdated + ' حجز'); }
      if (b.id === 'nl_add' || b.dataset.lr) await addLanguage(b);
      if (b.dataset.lx && confirm('حذف اللغة وكل ترجماتها؟')) { await DS.api('/languages/' + b.dataset.lx, { method: 'DELETE' }); custom = custom.filter(l => l.code !== b.dataset.lx); S.languages.enabled = S.languages.enabled.filter(c => c !== b.dataset.lx); if (S.languages.default === b.dataset.lx) S.languages.default = 'en'; await save(null); draw(); }
    } catch (er) { DS.toast(er.message, true); const x = e.target.closest('button'); if (x) x.disabled = false; }
  };
  
  async function addLanguage(btn) {
    const redo = btn.dataset.lr, ex = custom.find(l => l.code === redo);
    const code = (redo || v('nl_code')).trim().toLowerCase(), name = ex ? ex.name : v('nl_name').trim(), nat = ex ? ex.nativeName : v('nl_native').trim(), dir = ex ? ex.dir : v('nl_dir');
    if (!/^[a-z]{2,3}$/.test(code) || !name || !nat) return DS.toast('امل الكود والاسم', true);
    if (!redo && allLangs().includes(code)) return DS.toast('هذه اللغة موجودة بالفعل', true);
    const prog = $('#nl_prog'); btn.disabled = true;
    const base = await (await fetch('/lang/en.json')).json(), keys = Object.keys(base).filter(k => typeof base[k] === 'string'), strings = {};
    const jobs = keys.map(k => { const p = protect(base[k]); return { k, p }; }), todo = jobs.filter(j => /[A-Za-z]{2}/.test(j.p.t));
    jobs.filter(j => !todo.includes(j)).forEach(j => { strings[j.k] = base[j.k]; });
    const CH = 40;
    for (let i = 0; i < todo.length; i += CH) {
      const part = todo.slice(i, i + CH); prog.textContent = `جاري الترجمة… ${Math.min(i + CH, todo.length)} / ${todo.length}`;
      const r = await DS.translate('en', code, part.map(j => j.p.t));
      part.forEach((j, n) => { strings[j.k] = restore(r[n] || j.p.t, j.p.tok); });
    }
    await DS.api('/languages', { method: 'POST', body: { code, name, nativeName: nat, dir: RTL.has(code) ? 'rtl' : dir, strings, enabled: true } });
    if (!S.languages.enabled.includes(code)) S.languages.enabled.push(code);
    await DS.api('/settings', { method: 'PUT', body: { value: S } });
    DS.toast(`تمت إضافة ${nat} وتفعيلها ✓`); const r2 = await DS.api('/settings'); custom = r2.languages; draw();
  }
};
})();
