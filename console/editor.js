/* Discover Sharm — full-page item editor (excursions, hotels, transfers)
 * Replaces the old pop-up form. One page, grouped into cards, a sticky action bar, a language switcher that drives
 * every translatable field at once, live completeness checklist, drag-and-drop photos, a room builder and an
 * availability calendar. The saved object has exactly the same shape the old form produced (see schemas.js), so the
 * API, the database mapping and the public sites are untouched.
 *
 *   DS.itemEditor(container, { type: 'excursion'|'hotel'|'transfer', item, save(obj), onBack(), extra?, side?, beforeSave? })
 */
(function () {
const { esc, tr, LANGS, LN } = DS;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const clone = o => JSON.parse(JSON.stringify(o == null ? {} : o));
const SH = { ar: 'ع', en: 'EN', ru: 'RU', de: 'DE', it: 'IT', tr: 'TR' };
const P = (en, ar) => ({ en, ar });

// ---------- tiny state helpers (paths like "rooms.0.price") ----------
const getP = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
function setP(o, p, v) { const ks = p.split('.'); let a = o; ks.slice(0, -1).forEach((k, i) => { if (a[k] == null) a[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; a = a[k]; }); a[ks[ks.length - 1]] = v; }

// ---------- presets ----------
const MENU_ICONS = ['utensils', 'fish', 'star', 'bowl-food', 'bell-concierge', 'drumstick-bite', 'martini-glass-citrus', 'cake-candles', 'pizza-slice', 'burger', 'bread-slice', 'leaf', 'ice-cream', 'mug-hot', 'wine-glass', 'bottle-water', 'whiskey-glass'];
const PRE = {
  includes: [P('Hotel pickup & drop-off', 'التوصيل من وإلى الفندق'), P('Lunch', 'وجبة غداء'), P('Soft drinks & water', 'مشروبات ومياه'), P('Snorkeling equipment', 'معدات سنوركلينج'), P('Professional guide', 'مرشد محترف'), P('Entrance fees', 'رسوم الدخول'), P('Insurance', 'تأمين'), P('Towels', 'فوط')],
  excludes: [P('Tips', 'البقشيش'), P('Personal expenses', 'مصاريف شخصية'), P('Alcoholic drinks', 'المشروبات الكحولية'), P('Photos & videos', 'التصوير الفوتوغرافي والفيديو'), P('Extra activities', 'الأنشطة الإضافية')],
  whatToBring: [P('Swimwear', 'ملابس سباحة'), P('Sunscreen', 'واقي شمس'), P('Towel', 'فوطة'), P('Sunglasses & hat', 'نظارة وقبعة'), P('Camera', 'كاميرا'), P('Cash', 'نقود'), P('Comfortable shoes', 'حذاء مريح'), P('Light jacket', 'جاكيت خفيف')],
  amenities: [P('Free WiFi', 'واي فاي مجاني'), P('Swimming pool', 'حمام سباحة'), P('Private beach', 'شاطئ خاص'), P('Spa & wellness', 'سبا ومركز صحي'), P('Gym', 'جيم'), P('Restaurants', 'مطاعم'), P('Kids club', 'نادي أطفال'), P('Air conditioning', 'تكييف'), P('Airport shuttle', 'توصيل من المطار'), P('Parking', 'موقف سيارات'), P('Bar', 'بار'), P('Water sports', 'رياضات مائية'), P('Diving center', 'مركز غوص'), P('Room service', 'خدمة الغرف'), P('Breakfast included', 'الإفطار مشمول'), P('All inclusive', 'شامل كل شيء')],
  restFeatures: [P('Seafood','مأكولات بحرية'), P('Free WiFi','واي فاي مجاني'), P('Air Conditioned','تكييف'), P('Sea view','إطلالة على البحر'), P('Outdoor seating','جلسات خارجية'), P('Live music','موسيقى حية'), P('Family friendly','مناسب للعائلات'), P('Kids menu','منيو للأطفال'), P('Parking','موقف سيارات'), P('Delivery','توصيل'), P('Takeaway','تيك أواي'), P('Vegetarian options','خيارات نباتية'), P('Halal','حلال'), P('Shisha','شيشة'), P('Reservations','حجز مسبق'), P('Wheelchair accessible','مناسب لذوي الاحتياجات')],
  features: [P('Air conditioning', 'تكييف'), P('WiFi on board', 'واي فاي'), P('Child seat', 'كرسي أطفال'), P('Free water', 'مياه مجانية'), P('Meet & greet', 'استقبال باللافتة'), P('Large luggage space', 'مساحة أمتعة كبيرة'), P('Professional driver', 'سائق محترف'), P('Free waiting time', 'انتظار مجاني'), P('Flight tracking', 'متابعة الرحلة')],
};
const CATS = {
  excursion: [['Boat trip', 'رحلة بحرية', '🚤'], ['Desert Safari', 'سفاري صحراوي', '🏜️'], ['Diving', 'غوص', '🤿'], ['Snorkeling', 'سنوركلينج', '🐠'], ['Quad', 'كواد', '🏍️'], ['City Tour', 'جولة المدينة', '🏛️']],
  hotel: [['budget', 'اقتصادي', '🏨'], ['luxury', 'فاخر', '✨']],
};

// ---------- page specs ----------
const hasText = o => o && Object.values(o).some(v => String(v || '').trim());
const hasEnText = o => !!(o && String(o.en || '').trim());   // English is the entry language; everything else is machine-translated from it
const SPEC = {
  excursion: {
    title: 'رحلة', nameKey: 'title', icon: '🧭',
    sections: [
      { id: 'basic', t: 'المعلومات الأساسية', s: 'الاسم والتصنيف ونقطة التجمع', f: [
        { k: 'title', l: 'اسم الرحلة', kind: 'i18n', req: 1, max: 80, ph: 'Example: Giftun Island trip with diving and snorkeling', help: 'اسم واضح ومباشر — يظهر في البحث وفي صفحة الرحلة.' },
        { k: 'category', l: 'نوع الرحلة', kind: 'chips', req: 1, opts: CATS.excursion },
        { k: 'duration', l: 'المدة', kind: 'i18n', w: 'half', max: 40, ph: 'Example: 8 hours', help: 'بالنص: "8 ساعات" أو "نص يوم".' },
        { k: 'meetingPoint', l: 'نقطة التجمع', kind: 'i18n', w: 'half', max: 120, ph: 'Example: Hotel lobby / Marina Sharm', help: 'مكان التقاء العميل بالفريق.' } ] },
      { id: 'desc', t: 'الوصف', s: 'نبذة قصيرة + وصف تفصيلي بيقنع العميل', f: [
        { k: 'description', l: 'نبذة قصيرة', kind: 'i18n', long: 1, rows: 3, max: 180, req: 1, help: 'تظهر على البطاقة في القوائم (سطران تقريباً).' },
        { k: 'fullDescription', l: 'الوصف الكامل', kind: 'i18n', long: 1, rows: 8, max: 3000, help: 'صف التجربة: الأنشطة والوجهات وما يميّزها.' } ] },
      { id: 'photos', t: 'الصور', s: 'أول صورة هي الغلاف — اسحب الصور لترتيبها', f: [{ k: 'gallery', kind: 'gallery', max: 12, min: 3 }] },
      { id: 'inc', t: 'ما يشمله السعر وما لا يشمله', s: 'وضّح للعميل ما يشمله السعر بالتفصيل', f: [
        { k: 'includes', l: 'السعر يشمل', kind: 'tags', presets: 'includes', ph: 'Add an item and press Enter' },
        { k: 'excludes', l: 'السعر لا يشمل', kind: 'tags', presets: 'excludes', ph: 'Add an item and press Enter' },
        { k: 'whatToBring', l: 'ما يجب إحضاره', kind: 'tags', presets: 'whatToBring', ph: 'Add an item and press Enter' } ] },
      { id: 'iti', t: 'برنامج اليوم', s: 'الجدول الزمني خطوة بخطوة', f: [{ k: 'itinerary', kind: 'itinerary' }] },
    ],
    price: { k: 'price', l: 'سعر الفرد', suffix: 'EGP', help: 'السعر للشخص البالغ.' },
    checks: [
      ['اسم الرحلة', d => hasText(d.title)], ['نوع الرحلة', d => !!d.category], ['السعر', d => d.price > 0], ['نبذة قصيرة', d => hasText(d.description)],
      ['3 صور على الأقل', d => (d.gallery || []).length >= 3], ['الوصف الكامل', d => hasText(d.fullDescription)], ['نقطة التجمع', d => hasText(d.meetingPoint)],
      ['بند واحد على الأقل في "يشمل"', d => d.includes && Object.values(d.includes).some(a => a && a.length)], ['برنامج اليوم', d => (d.itinerary || []).length > 0],
    ],
  },
  hotel: {
    title: 'فندق', nameKey: 'name', icon: '🏨',
    sections: [
      { id: 'basic', t: 'المعلومات الأساسية', s: 'الاسم والتصنيف والموقع', f: [
        { k: 'name', l: 'اسم الفندق', kind: 'i18n', req: 1, max: 80, ph: 'Example: Ritz-Carlton Sharm El-Sheikh' },
        { k: 'category', l: 'فئة الفندق', kind: 'chips', req: 1, opts: CATS.hotel },
        { k: 'location', l: 'الموقع', kind: 'i18n', req: 1, max: 100, ph: 'Example: Naama Bay, Sharm El-Sheikh', help: 'المنطقة التي يعرفها العميل — تظهر على البطاقة.' } ] },
      { id: 'desc', t: 'الوصف', s: 'عرّف العميل بالفندق', f: [
        { k: 'description', l: 'نبذة قصيرة', kind: 'i18n', long: 1, rows: 3, max: 180, req: 1 },
        { k: 'fullDescription', l: 'الوصف الكامل', kind: 'i18n', long: 1, rows: 8, max: 3000 } ] },
      { id: 'photos', t: 'الصور', s: 'أول صورة هي الغلاف — صور الغرف والمسبح والشاطئ والمطاعم', f: [{ k: 'gallery', kind: 'gallery', max: 24, min: 5 }] },
      { id: 'amen', t: 'المرافق والخدمات', s: 'اختر من القائمة أو أضف خدمات خاصة', f: [{ k: 'amenities', l: 'مرافق الفندق', kind: 'amen', who: 'h', presets: 'amenities', ph: 'Add an amenity and press Enter', hideLabel: 1 }] },
      { id: 'rooms', t: 'الغرف والأسعار', s: 'لكل نوع غرفة سعره وسياسة الأطفال الخاصة به', f: [{ k: 'rooms', kind: 'rooms' }] },
      { id: 'avail', t: 'التوفر', s: 'حدّد الأيام التي لا يتوفر فيها الفندق', f: [{ k: 'unavailableDates', kind: 'dates' }] },
    ],
    price: { k: 'price', l: 'السعر يبدأ من (لليلة)', suffix: 'EGP', help: 'تظهر عبارة «ابتداءً من» على البطاقة.' },
    checks: [
      ['اسم الفندق', d => hasText(d.name)], ['الموقع', d => hasText(d.location)], ['الفئة', d => !!d.category], ['السعر', d => d.price > 0], ['نبذة قصيرة', d => hasText(d.description)],
      ['5 صور على الأقل', d => (d.gallery || []).length >= 5], ['غرفة واحدة على الأقل', d => (d.rooms || []).length > 0], ['5 مرافق على الأقل', d => d.amenities && Math.max(0, ...Object.values(d.amenities).map(a => (a || []).length)) >= 5],
      ['الوصف الكامل', d => hasText(d.fullDescription)],
    ],
  },

  restaurant: {
    title: 'مطعم / كافيه', nameKey: 'name', icon: '🍽️', imageReq: true,
    sections: [
      { id: 'brand', t: 'الشعار والبانر', s: 'الشعار دايرة صغيرة فوق البانر، والبانر هو الصورة العريضة أعلى صفحة المطعم', f: [
        { k: 'logo', l: 'شعار المطعم (Logo)', kind: 'image', w: 'half', help: 'الأفضل صورة مربعة بخلفية واضحة' },
        { k: 'banner', l: 'البانر (الصورة العريضة)', kind: 'image', w: 'half', wide: 1, help: 'الأفضل صورة أفقية 16:9 — لو تركتها فاضية هنستخدم أول صورة من صور المطعم' } ] },
      { id: 'basic', t: 'المعلومات الأساسية', s: 'الاسم والنوع والمطبخ', f: [
        { k: 'name', l: 'الاسم', kind: 'i18n', req: 1, max: 80, ph: 'Example: Seafood restaurant on the sea' },
        { k: 'venueType', l: 'النوع', kind: 'chips', req: 1, opts: [['restaurant', 'مطعم', '🍽️'], ['cafe', 'كافيه', '☕']] },
        { k: 'cuisine', l: 'نوع المطبخ', kind: 'i18n', w: 'half', max: 50, ph: 'Example: Seafood / Specialty coffee' },
        { k: 'priceLevel', l: 'مستوى الأسعار', kind: 'chips', w: 'half', num: 1, opts: [[1, '$ اقتصادي', ''], [2, '$$ متوسط', ''], [3, '$$$ مرتفع', ''], [4, '$$$$ فاخر', '']] } ] },
      { id: 'desc', t: 'الوصف', s: 'عرّف العملاء بالمكان', f: [
        { k: 'description', l: 'نبذة قصيرة', kind: 'i18n', long: 1, rows: 3, max: 180, req: 1 },
        { k: 'fullDescription', l: 'الوصف الكامل', kind: 'i18n', long: 1, rows: 6, max: 2500 },
        { k: 'features', l: 'المميزات (تظهر كشارات تحت الاسم)', kind: 'amen', who: 'r', presets: 'restFeatures', ph: 'Add a feature and press Enter' } ] },
      { id: 'photos', t: 'صور المطعم', s: 'المكان، الأكل، الجلسات — بتظهر في تبويب Gallery مع صور الزوار', f: [{ k: 'gallery', kind: 'gallery', max: 20, min: 3 }] },
      { id: 'menu', t: 'المنيو', s: 'الأقسام (بأيقونة) والأصناف (بصورة اختيارية) والأسعار — تظهر للعميل في صفحة المطعم وعند مسح رمز QR', f: [{ k: 'menu', kind: 'menu' }] },
      { id: 'contact', t: 'الموقع والتواصل', s: 'العنوان ومواعيد العمل', f: [
        { k: 'location', l: 'المنطقة', kind: 'i18n', req: 1, max: 80, ph: 'Example: Naama Bay', w: 'half' },
        { k: 'openHours', l: 'مواعيد العمل', kind: 'i18n', max: 80, ph: 'Daily 10:00 AM – 2:00 AM', w: 'half' },
        { k: 'address_full', l: 'العنوان بالتفصيل', kind: 'text', ph: 'Street, building, landmark', w: 'full' },
        { k: 'phone', l: 'التليفون', kind: 'text', dir: 'ltr', ph: '+20 10 0000 0000', w: 'half' },
        { k: 'google_maps_url', l: 'رابط Google Maps', kind: 'text', dir: 'ltr', ph: 'https://maps.google.com/…', w: 'half' },
        { k: 'coordinates.lat', l: 'خط العرض (Latitude)', kind: 'num', signed: 1, ph: '27.9158', w: 'half' },
        { k: 'coordinates.lng', l: 'خط الطول (Longitude)', kind: 'num', signed: 1, ph: '34.3300', w: 'half' } ] },
    ],
    need: [['الموقع (المنطقة)', d => hasText(d.location), 'contact']],
    checks: [
      ['الاسم', d => hasText(d.name)], ['النوع (مطعم/كافيه)', d => !!d.venueType], ['نبذة قصيرة', d => hasText(d.description)], ['3 صور على الأقل', d => (d.gallery || []).length >= 3],
      ['صنف واحد على الأقل في المنيو', d => (d.menu || []).some(c => (c.items || []).length)], ['المنطقة', d => hasText(d.location)], ['مواعيد العمل', d => hasText(d.openHours)],
      ['التليفون', d => !!String(d.phone || '').trim()], ['الإحداثيات (للخريطة)', d => d.coordinates && d.coordinates.lat && d.coordinates.lng],
    ],
  },
  branch: {
    title: 'فرع', nameKey: 'name', icon: '📍', imageReq: false, descReq: false,
    sections: [
      { id: 'basic', t: 'بيانات الفرع', s: 'اسم الفرع وعنوانه — يتطلب الفرع الجديد موافقة الإدارة قبل ظهوره للعملاء', f: [
        { k: 'name', l: 'اسم الفرع', kind: 'i18n', req: 1, max: 80, ph: 'Example: Naama Bay branch' },
        { k: 'area', l: 'المنطقة', kind: 'i18n', w: 'half', max: 60, ph: 'Example: Naama Bay' },
        { k: 'openHours', l: 'مواعيد العمل', kind: 'i18n', w: 'half', max: 80, ph: 'Daily 10:00 AM – 2:00 AM' },
        { k: 'address', l: 'العنوان', kind: 'i18n', req: 1, long: 1, rows: 2, max: 200, ph: 'Street, building, landmark' } ] },
      { id: 'contact', t: 'التواصل والخريطة', s: 'لتسهيل وصول العميل إلى الفرع', f: [
        { k: 'phone', l: 'تليفون الفرع', kind: 'text', dir: 'ltr', w: 'half', ph: '+20 10 0000 0000' },
        { k: 'google_maps_url', l: 'رابط Google Maps', kind: 'text', dir: 'ltr', w: 'half', ph: 'https://maps.google.com/…' },
        { k: 'lat', l: 'خط العرض (Latitude)', kind: 'num', signed: 1, w: 'half', ph: '27.9158' },
        { k: 'lng', l: 'خط الطول (Longitude)', kind: 'num', signed: 1, w: 'half', ph: '34.3300' } ] },
      { id: 'photos', t: 'صور الفرع', s: 'اختياري — أول صورة هي الغلاف', f: [{ k: 'gallery', kind: 'gallery', max: 8, min: 1 }] },
    ],
    checks: [['اسم الفرع', d => hasText(d.name)], ['العنوان', d => hasText(d.address)], ['المنطقة', d => hasText(d.area)], ['مواعيد العمل', d => hasText(d.openHours)], ['التليفون', d => !!String(d.phone || '').trim()], ['رابط أو إحداثيات الخريطة', d => !!String(d.google_maps_url || '').trim() || (d.lat && d.lng)]],
  },
  transfer: {
    title: 'سيارة', nameKey: 'vehicleType', icon: '🚐',
    sections: [
      { id: 'basic', t: 'بيانات السيارة', s: 'النوع والسعة', f: [
        { k: 'vehicleType', l: 'نوع السيارة', kind: 'i18n', req: 1, max: 60, ph: 'Example: Mercedes V-Class minivan' },
        { k: 'capacity', l: 'عدد الركاب', kind: 'stepper', req: 1, min: 1, max: 60, help: 'أقصى عدد ركاب مع الشنط.' } ] },
      { id: 'desc', t: 'الوصف', s: 'ميزات الخدمة', f: [{ k: 'description', l: 'وصف الخدمة', kind: 'i18n', long: 1, rows: 4, max: 400, req: 1 }] },
      { id: 'photos', t: 'صور السيارة', s: 'أول صورة هي الغلاف', f: [{ k: 'gallery', kind: 'gallery', max: 8, min: 2 }] },
      { id: 'feat', t: 'المميزات', s: 'ما يميّز خدمتك', f: [{ k: 'features', l: 'مميزات السيارة', kind: 'amen', who: 't', presets: 'features', ph: 'Add a feature and press Enter', hideLabel: 1 }] },
    ],
    price: { k: 'price', l: 'سعر الرحلة', suffix: 'EGP', help: 'سعر السيارة للرحلة الواحدة.' },
    checks: [
      ['نوع السيارة', d => hasText(d.vehicleType)], ['عدد الركاب', d => d.capacity > 0], ['السعر', d => d.price > 0], ['وصف الخدمة', d => hasText(d.description)],
      ['صورتين على الأقل', d => (d.gallery || []).length >= 2], ['3 مميزات على الأقل', d => d.features && Math.max(0, ...Object.values(d.features).map(a => (a || []).length)) >= 3],
    ],
  },
};
// Journal posts and destinations: stored ONLY in the GitHub data repo (api/journal, api/destinations), super admin only. Same full-page editor + AI translation.
SPEC.journal = {
  title: 'تدوينة', fem: 1, nameKey: 'title', icon: '📰', descReq: false,
  sections: [
    { id: 'basic', t: 'بيانات التدوينة', s: 'العنوان والكاتب ووقت القراءة', f: [
      { k: 'title', l: 'عنوان التدوينة', kind: 'i18n', req: 1, max: 120, ph: 'Example: The 5 best snorkeling spots in Sharm El-Sheikh' },
      { k: 'author', l: 'الكاتب', kind: 'text', w: 'half', ph: 'Author name (optional)' },
      { k: 'readTimeMinutes', l: 'وقت القراءة (بالدقايق)', kind: 'num', w: 'half', ph: '5' },
      { k: 'excerpt', l: 'مقتطف', kind: 'i18n', long: 1, rows: 3, max: 220, help: 'سطران يظهران على بطاقة التدوينة في القائمة.' } ] },
    { id: 'photos', t: 'صور السلايدر', s: 'الصورة الأولى هي الغلاف — تظهر جميع الصور في معرض أعلى صفحة التدوينة', f: [{ k: 'gallery', kind: 'gallery', max: 12, min: 1 }] },
    { id: 'body', t: 'نص التدوينة (HTML)', s: 'اكتب بصيغة HTML وتحكّم بالتنسيق كما تشاء — تترجم الترجمة التلقائية النصوص فقط وتترك الوسوم والتنسيق كما هي', f: [
      { k: 'content', l: 'المحتوى', kind: 'html', rows: 18, ph: '<h2>Subheading</h2>\n<p>Paragraph…</p>\n<img src="https://…" style="width:100%;border-radius:16px">',
        help: 'مسموح: عناوين، فقرات، قوايم، جداول، صور، روابط، فيديو يوتيوب (iframe)، و style="…" على أي عنصر. بيتشال تلقائيًا: <script> و <style> وأي onclick=.' } ] },
  ],
  checks: [['العنوان', d => hasText(d.title)], ['صورة واحدة على الأقل', d => (d.gallery || []).length >= 1], ['المقتطف', d => hasText(d.excerpt)], ['نص التدوينة', d => hasText(d.content)], ['الكاتب', d => !!String(d.author || '').trim()]],
};
SPEC.destination = {
  title: 'وجهة', fem: 1, nameKey: 'name', icon: '📍',
  sections: [
    { id: 'basic', t: 'المعلومات الأساسية', s: 'الاسم والموقع والشعار', f: [
      { k: 'name', l: 'اسم الوجهة', kind: 'i18n', req: 1, max: 80, ph: 'Example: Naama Bay' },
      { k: 'tagline', l: 'الشعار', kind: 'i18n', max: 100, ph: 'A short sentence introducing the place' },
      { k: 'location', l: 'الموقع', kind: 'i18n', max: 100, ph: 'Example: Sharm El-Sheikh' } ] },
    { id: 'desc', t: 'الوصف', s: 'نبذة قصيرة + وصف كامل', f: [
      { k: 'description', l: 'نبذة قصيرة', kind: 'i18n', long: 1, rows: 3, max: 180, req: 1 },
      { k: 'fullDescription', l: 'الوصف الكامل', kind: 'i18n', long: 1, rows: 8, max: 3000 } ] },
    { id: 'photos', t: 'الصور', s: 'الصورة الأولى هي الغلاف — تظهر كمعرض أعلى الصفحة', f: [{ k: 'gallery', kind: 'gallery', max: 12, min: 3 }] },
    { id: 'contact', t: 'الموقع على الخريطة', s: 'اختياري', f: [
      { k: 'phone', l: 'التليفون', kind: 'text', dir: 'ltr', w: 'half', ph: '+20 …' },
      { k: 'google_maps_url', l: 'رابط Google Maps', kind: 'text', dir: 'ltr', w: 'half', ph: 'https://maps.google.com/…' },
      { k: 'google_place_id', l: 'Google Place ID', kind: 'text', dir: 'ltr', w: 'half' },
      { k: 'rating', l: 'التقييم (0-5)', kind: 'num', w: 'half', ph: '4.7' },
      { k: 'review_count', l: 'عدد التقييمات', kind: 'num', w: 'half', ph: '120' },
      { k: 'coordinates.lat', l: 'خط العرض (Latitude)', kind: 'num', signed: 1, w: 'half', ph: '27.9158' },
      { k: 'coordinates.lng', l: 'خط الطول (Longitude)', kind: 'num', signed: 1, w: 'half', ph: '34.3300' } ] },
  ],
  checks: [['الاسم', d => hasText(d.name)], ['نبذة قصيرة', d => hasText(d.description)], ['3 صور على الأقل', d => (d.gallery || []).length >= 3], ['الوصف الكامل', d => hasText(d.fullDescription)], ['الموقع', d => hasText(d.location)]],
};

// Nightlife venue (disco / club / beach party): the venue page + its events, each event with ticket / table types (price, places).
SPEC.nightlife = {
  title: 'دسكو / نادي ليلي', nameKey: 'name', icon: '🪩',
  sections: [
    { id: 'basic', t: 'المعلومات الأساسية', s: 'الاسم والنوع والمنطقة', f: [
      { k: 'name', l: 'اسم المكان', kind: 'i18n', req: 1, max: 80, ph: 'Example: Pacha Sharm Beach Club' },
      { k: 'venueType', l: 'النوع', kind: 'chips', req: 1, opts: [['disco', 'ديسكو', '🪩'], ['club', 'نادي ليلي', '🎶'], ['beach', 'بيتش بارتي', '🏖️'], ['lounge', 'لاونج / بار', '🍸']] },
      { k: 'location', l: 'المنطقة', kind: 'i18n', req: 1, max: 80, ph: 'Example: Naama Bay', w: 'half' },
      { k: 'openHours', l: 'مواعيد العمل', kind: 'i18n', max: 80, ph: 'Daily 10:00 PM – 5:00 AM', w: 'half' } ] },
    { id: 'desc', t: 'الوصف', s: 'عرّف السياح بالمكان والأجواء', f: [
      { k: 'description', l: 'نبذة قصيرة', kind: 'i18n', long: 1, rows: 3, max: 180, req: 1 },
      { k: 'fullDescription', l: 'الوصف الكامل', kind: 'i18n', long: 1, rows: 6, max: 2500 } ] },
    { id: 'photos', t: 'الصور', s: 'أول صورة هي الغلاف — المكان، الأجواء، الحفلات', f: [{ k: 'gallery', kind: 'gallery', max: 15, min: 3 }] },
    { id: 'events', t: 'الحفلات والتذاكر', s: 'كل حفلة بتاريخها وساعتها، ولكل حفلة أنواع تذاكر وطاولات بسعر وعدد أماكن — السياح بيحجزوا منها مباشرة', f: [{ k: 'events', kind: 'events' }] },
    { id: 'contact', t: 'الموقع والتواصل', s: 'العنوان وطرق التواصل', f: [
      { k: 'address_full', l: 'العنوان بالتفصيل', kind: 'text', ph: 'Street, building, landmark', w: 'full' },
      { k: 'phone', l: 'التليفون / واتساب', kind: 'text', dir: 'ltr', ph: '+20 10 0000 0000', w: 'half' },
      { k: 'google_maps_url', l: 'رابط Google Maps', kind: 'text', dir: 'ltr', ph: 'https://maps.google.com/…', w: 'half' },
      { k: 'coordinates.lat', l: 'خط العرض (Latitude)', kind: 'num', signed: 1, ph: '27.9158', w: 'half' },
      { k: 'coordinates.lng', l: 'خط الطول (Longitude)', kind: 'num', signed: 1, ph: '34.3300', w: 'half' } ] },
  ],
  checks: [
    ['الاسم', d => hasText(d.name)], ['النوع', d => !!d.venueType], ['المنطقة', d => hasText(d.location)], ['نبذة قصيرة', d => hasText(d.description)], ['3 صور على الأقل', d => (d.gallery || []).length >= 3],
    ['حفلة واحدة على الأقل', d => (d.events || []).length > 0], ['كل حفلة فيها تذكرة بسعر', d => (d.events || []).length > 0 && (d.events || []).every(ev => (ev.tickets || []).some(t => t.price > 0))],
    ['التليفون', d => !!String(d.phone || '').trim()], ['الإحداثيات (للخريطة)', d => d.coordinates && d.coordinates.lat && d.coordinates.lng],
  ],
};
// Photographer: profile + portfolio + photo-session packages (a booking picks one package; the price is per session).
SPEC.photographer = {
  title: 'مصور', nameKey: 'name', icon: '📸', imageReq: false,
  sections: [
    { id: 'basic', t: 'المعلومات الأساسية', s: 'الاسم والشعار والموقع وسنين الخبرة', f: [
      { k: 'name', l: 'اسم المصور / الاستوديو', kind: 'i18n', req: 1, max: 80, ph: 'Example: Ahmed Photography' },
      { k: 'tagline', l: 'الشعار (جملة قصيرة)', kind: 'i18n', max: 90, ph: 'Example: Capture the Beauty of Sharm Forever' },
      { k: 'location', l: 'المنطقة', kind: 'i18n', req: 1, max: 80, ph: 'Example: Sharm El Sheikh, Egypt', w: 'half' },
      { k: 'experienceYears', l: 'سنوات الخبرة', kind: 'num', ph: '8', w: 'half' } ] },
    { id: 'desc', t: 'عن المصور', s: 'نبذة قصيرة + وصف كامل يظهر في صفحتك', f: [
      { k: 'description', l: 'نبذة قصيرة', kind: 'i18n', long: 1, rows: 3, max: 180, req: 1 },
      { k: 'fullDescription', l: 'الوصف الكامل (About)', kind: 'i18n', long: 1, rows: 6, max: 2500 } ] },
    { id: 'look', t: 'الصورة الشخصية والغلاف', s: 'الصورة الشخصية بتظهر مربعة مدورة فوق الغلاف', f: [
      { k: 'image', l: 'الصورة الشخصية', kind: 'image' }, { k: 'banner', l: 'صورة الغلاف (عريضة)', kind: 'image', wide: 1 } ] },
    { id: 'photos', t: 'معرض الأعمال (Portfolio)', s: 'أحلى صورك — بتظهر في Portfolio Gallery', f: [{ k: 'gallery', kind: 'gallery', max: 24, min: 4 }] },
    { id: 'packages', t: 'باقات التصوير', s: 'كل باقة بسعر ثابت للجلسة — السياح بيحجزوا منها مباشرة', f: [{ k: 'packages', kind: 'phpkgs' }] },
    { id: 'contact', t: 'التواصل', s: 'زرّا Call و Chat في صفحتك', f: [
      { k: 'phone', l: 'التليفون', kind: 'text', dir: 'ltr', ph: '+20 10 0000 0000', w: 'half' },
      { k: 'whatsapp', l: 'واتساب (لو مختلف)', kind: 'text', dir: 'ltr', ph: '+20 10 0000 0000', w: 'half' } ] },
  ],
  checks: [
    ['الاسم', d => hasText(d.name)], ['المنطقة', d => hasText(d.location)], ['نبذة قصيرة', d => hasText(d.description)], ['الصورة الشخصية', d => !!d.image], ['صورة الغلاف', d => !!d.banner],
    ['4 صور في المعرض', d => (d.gallery || []).length >= 4], ['باقة واحدة على الأقل بسعر', d => (d.packages || []).some(p => Number(p.price) > 0)], ['التليفون', d => !!String(d.phone || '').trim()],
  ],
};
const PKG_NEW = () => ({ id: uid('p'), name: {}, hours: 1, photos: 30, price: '', image: '', perks: {} });
const uid = (p) => p + Math.random().toString(36).slice(2, 8);
const DAYS_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'], WD_OPTS = DAYS_AR.map((n, k) => [k, 'كل يوم ' + n]);
const esc2 = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// a tap-to-open field: shows the chosen label; the options open in a bottom sheet (see openSheet)
const pickBtn = (path, ty, label, opts, cur) => `<div class="edf-in"><label class="edl">${label}</label><button type="button" class="edi pickbtn" data-act="pick" data-path="${path}" data-ty="${ty}" data-title="${esc2(label)}" data-opts="${esc2(JSON.stringify(opts))}"><span>${esc2((opts.find(o => String(o[0]) === String(cur)) || opts[0])[1])}</span><i aria-hidden="true">⌄</i></button></div>`;
function openSheet(title, opts, cur, done) {
  document.querySelectorAll('.pksheet').forEach(x => x.remove());
  if (!document.getElementById('pkcss')) { const s = document.createElement('style'); s.id = 'pkcss'; s.textContent = `.pickbtn{display:flex;align-items:center;justify-content:space-between;width:100%;text-align:start;cursor:pointer;min-height:46px}.pickbtn i{font-style:normal;opacity:.6}
.pksheet{position:fixed;inset:0;z-index:100000;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.55);animation:pkf .18s}.pksheet .pkp{width:min(560px,100%);max-height:82vh;overflow:auto;background:var(--card,#16181f);color:var(--text,#fff);border-radius:22px 22px 0 0;padding:8px 14px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -12px 40px rgba(0,0,0,.45);animation:pku .22s ease-out}
.pksheet .pkg{width:42px;height:4px;border-radius:4px;background:rgba(128,128,128,.4);margin:6px auto 12px}.pksheet h4{margin:0 4px 10px;font-size:15px;font-weight:700}
.pksheet button.pko{display:flex;align-items:center;justify-content:space-between;width:100%;padding:14px 14px;margin:0 0 6px;border:1px solid var(--line,rgba(128,128,128,.25));border-radius:14px;background:transparent;color:inherit;font:600 15px/1.2 inherit;cursor:pointer;text-align:start}
.pksheet button.pko.on{border-color:#f97316;background:rgba(249,115,22,.12);color:#f97316}.pksheet button.pko b{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:#f97316;color:#fff;font-size:13px}
@keyframes pku{from{transform:translateY(40px);opacity:.4}}@keyframes pkf{from{opacity:0}}`; document.head.appendChild(s); }
  const el = document.createElement('div'); el.className = 'pksheet';
  el.innerHTML = `<div class="pkp" role="dialog" aria-label="${esc2(title)}"><div class="pkg"></div><h4>${esc2(title)}</h4>${opts.map(o => `<button type="button" class="pko ${String(o[0]) === String(cur) ? 'on' : ''}" data-v="${esc2(o[0])}"><span>${esc2(o[1])}</span>${String(o[0]) === String(cur) ? '<b>✓</b>' : ''}</button>`).join('')}</div>`;
  el.onclick = e => { const b = e.target.closest('.pko'); if (b) { el.remove(); done(b.dataset.v); } else if (e.target === el) el.remove(); };
  document.body.appendChild(el);
}
const EVENT_NEW = () => ({ id: uid('e'), title: {}, date: '', doorsOpen: '', startTime: '', description: {}, lineup: {}, dressCode: {}, minAge: 18, tickets: [{ id: uid('t'), type: 'ticket', name: {}, price: '', capacity: '', perks: {} }] });
const ROOM_NEW = () => ({ type: {}, price: '', size: '', beds: {}, guests: 2, baseOccupancy: 2, extraAdultFee: '', freeChildrenPerRoom: 0, extraChildFee: '', image: '', description: {}, childPricingTiers: [] });


// Packages (honeymoon / friends / family / adventure) are excursion items with a packageType, edited in their own section.
const pkgSpec = () => {
  const ex = SPEC.excursion, rename = (f) => f.k === 'title' ? { ...f, l: 'اسم الباكدج', ph: 'Example: Romantic Red Sea escape — 5 days' } : f;
  const basic = { ...ex.sections[0], t: 'المعلومات الأساسية', s: 'الاسم ونوع الباكدج ومدته', f: [
    { k: 'title', l: 'اسم الباكدج', kind: 'i18n', req: 1, max: 80, ph: 'Example: Romantic Red Sea escape — 5 days', help: 'اسم واضح — يظهر في صفحة الباقات وفي البحث.' },
    { k: 'packageType', l: 'نوع الباكدج', kind: 'chips', req: 1, opts: [['honeymoon', 'شهر العسل', '💞'], ['friends', 'أصدقاء', '🎉'], ['family', 'عائلة', '👨‍👩‍👧'], ['adventure', 'مغامرات وغوص', '🤿']] },
    { k: 'days', l: 'عدد الأيام', kind: 'stepper', min: 0, max: 30, w: 'half', help: 'اتركه 0 لو الباكدج يوم واحد.' },
    { k: 'priceMode', l: 'طريقة التسعير', kind: 'chips', req: 1, opts: [['person', 'السعر للفرد', '👤'], ['package', 'السعر للباكدج كله', '📦']], help: '"للفرد": السعر × عدد الأفراد الذي يختاره العميل. «للباقة كلها»: سعر ثابت للباقة بغض النظر عن العدد (مثل شهر العسل للعروسين).' },
    { k: 'groupSize', l: 'عدد الأفراد الذين تغطيهم الباقة', kind: 'stepper', min: 1, max: 50, w: 'half', help: 'يظهر للعميل («لـ 2 أفراد»). مع التسعير «للباقة كلها» يمثّل هذا عدد الأفراد في الحجز.' },
    ...ex.sections[0].f.filter(x => x.k === 'duration' || x.k === 'meetingPoint') ] };
  return { ...ex, title: 'باكدج', sections: [basic, ...ex.sections.slice(1).map(s => s.id === 'iti' ? { ...s, t: 'برنامج الباكدج', s: 'الأيام والأنشطة خطوة بخطوة' } : s)],
    price: { k: 'price', l: 'السعر', suffix: 'EGP', help: 'حسب طريقة التسعير: سعر الفرد، أو سعر الباكدج كله.' },
    checks: ex.checks.map(c => c[0] === 'نوع الرحلة' ? ['نوع الباكدج', d => !!d.packageType] : c[0] === 'اسم الرحلة' ? ['اسم الباكدج', c[1]] : c) };
};


// ---- per-form identity: hue, headline and section icons (each publish form gets its own look) ----
const THEME = {
  excursion:    { hue: '#f97316', hue2: '#fb923c', hero: 'رحلة تستحق الحجز', tip: 'صور قوية وبرنامج واضح وسعر مفهوم = حجوزات أكتر', ico: { basic: '🧭', desc: '✍️', photos: '🖼️', inc: '✅', iti: '🗓️' } },
  package:      { hue: '#f97316', hue2: '#fb923c', hero: 'باكدج متكامل', tip: 'اشرح كل يوم في الباكدج وما يشمله السعر', ico: { basic: '🎁', desc: '✍️', photos: '🖼️', inc: '✅', iti: '🗓️' } },
  hotel:        { hue: '#f97316', hue2: '#fb923c', hero: 'صفحة فندق احترافية', tip: 'ضيف الغرف بأسعارها وسياسة الأطفال وصور حقيقية', ico: { basic: '🏨', desc: '✍️', photos: '🖼️', amen: '✨', rooms: '🛏️', avail: '📅' } },
  restaurant:   { hue: '#f97316', hue2: '#fb923c', hero: 'منيو ومكان يفتح الشهية', tip: 'ارفع الشعار والبانر وصور الأكل وضيف المنيو بالأسعار', ico: { brand: '🎨', basic: '🍽️', desc: '✍️', photos: '🖼️', menu: '📖', contact: '📍' } },
  branch:       { hue: '#f97316', hue2: '#fb923c', hero: 'فرع جديد', tip: 'العنوان والخريطة بيسهّلوا وصول العميل', ico: { basic: '🏢', contact: '🗺️', photos: '🖼️' } },
  transfer:     { hue: '#f97316', hue2: '#fb923c', hero: 'خدمة نقل مريحة', tip: 'حدّد نوع السيارة والسعة والمميزات', ico: { basic: '🚐', desc: '✍️', photos: '🖼️', feat: '⭐' } },
  journal:      { hue: '#f97316', hue2: '#fb923c', hero: 'مقال جديد', tip: 'عنوان جذاب وصور قوية ونص مرتب', ico: { basic: '📰', photos: '🖼️', body: '🧾' } },
  destination:  { hue: '#f97316', hue2: '#fb923c', hero: 'وجهة سياحية', tip: 'عرّف السياح بالمكان بصور وموقع على الخريطة', ico: { basic: '📍', desc: '✍️', photos: '🖼️', contact: '🗺️' } },
  nightlife:    { hue: '#f97316', hue2: '#fb923c', hero: 'ليلة لا تُنسى', tip: 'ضيف الحفلات وأنواع التذاكر وصور الأجواء', ico: { basic: '🪩', desc: '✍️', photos: '🖼️', events: '🎟️', contact: '📞' } },
  photographer: { hue: '#f97316', hue2: '#fb923c', hero: 'ملف مصور محترف', tip: 'ارفع صورتك وأحلى أعمالك وحدّد باقاتك بأسعار ثابتة', ico: { basic: '📸', desc: '✍️', look: '👤', photos: '🎞️', packages: '📦', contact: '☎️' } }
};
DS.itemEditor = (host, o) => {
  host.onclick = null;   // the list view's click handler must not keep firing inside the editor (its [data-f]/[data-e] selectors collide with editor fields)
  const spec = o.type === 'package' ? pkgSpec() : SPEC[o.type], item = clone(o.item);
  const TH = THEME[o.type] || { hue: '#f97316', hue2: '#fb923c', hero: '', tip: '', ico: {} };
  const ORIG = clone(o.item || {});                            // untouched copy: D is edited live, so change detection must compare against this
  const D = item;                                             // working copy
  D.gallery = (Array.isArray(item.images) && item.images.length ? item.images : (item.image ? [item.image] : [])).slice();
  if (o.type === 'hotel') (D.rooms || (D.rooms = [])).forEach(r => { r.childPricingTiers = r.childPricingTiers || []; });
  if (o.type === 'excursion' || o.type === 'package') D.itinerary = D.itinerary || [];
  if (o.type === 'package') { D.packageType = D.packageType || 'honeymoon'; D.category = D.category || 'Package'; D.priceMode = D.priceMode || 'person'; D.groupSize = D.groupSize || 2; }
  if (o.type === 'restaurant') D.menu = D.menu || [];
  if (o.type === 'nightlife') { D.events = D.events || []; D.events.forEach(ev => { ev.id = ev.id || uid('e'); ev.tickets = ev.tickets || []; ev.tickets.forEach(tk => { tk.id = tk.id || uid('t'); }); }); D.venueType = D.venueType || 'disco'; D.category = D.category || 'Nightlife'; }
  if (o.type === 'photographer') { D.gallery = (Array.isArray(item.images) ? item.images : []).slice(); D.packages = D.packages || []; D.packages.forEach(pk => { pk.id = pk.id || uid('p'); }); D.category = D.category || 'photographer'; }
  const hasAr = String(tr((item[spec.nameKey] || {}).ar) || '').trim(), hasEn = String(((item[spec.nameKey] || {}).en) || '').trim();
  const cur = 'en'; let dirty = false, open = new Set([0]), mon = new Date(), anchor = null, rangeMode = false;
  const isNew = !o.item || !o.item.id;
  const fillLangs = k => LANGS.filter(l => String((D[k] || {})[l] || '').trim());

  // ---------- field renderers ----------
  const lab = (f, extra = '') => f.l && !f.hideLabel ? `<label class="edl">${esc(f.l)}${f.req ? '<i class="rq">*</i>' : ''}${extra}</label>` : '';
  const help = f => f.help ? `<div class="edh">${esc(f.help)}</div>` : '';
  const fb = (path, obj) => { const v = getP(D, path) || {}; const alt = LANGS.map(l => v[l]).find(Boolean); return !v[cur] && alt ? alt : ''; };
  function i18nInput(path, f, val) {
    const v = (val && val[cur]) || '', ph = f.ph || '';
    const cnt = f.max ? `<span class="cnt" data-cnt="${path}">${v.length}/${f.max}</span>` : '';
    const dir = cur === 'ar' ? 'rtl' : 'ltr';
    const alt = !v ? fb(path) : '', hint = alt ? `<div class="edh" dir="auto">النص الحالي بلغة أخرى — اكتبه بالإنجليزية: <b>${esc(String(alt).slice(0, 160))}</b></div>` : '';
    return (f.long ? `<textarea class="edi" dir="${dir}" rows="${f.rows || 4}" data-path="${path}" data-ty="i18n" ${f.max ? `maxlength="${f.max}"` : ''} placeholder="${esc(ph)}">${esc(v)}</textarea>${cnt}`
                  : `<input class="edi" dir="${dir}" data-path="${path}" data-ty="i18n" ${f.max ? `maxlength="${f.max}"` : ''} value="${esc(v)}" placeholder="${esc(ph)}">${cnt}`) + hint;
  }
  const K = {
    i18n: f => `<div class="edf-in">${lab(f)}<div class="wrapi">${i18nInput(f.k, f, D[f.k])}</div>${help(f)}</div>`,
    html: f => {
      const v = ((D[f.k] || {})[cur]) || '', pv = (h) => `<!doctype html><meta charset="utf-8"><body dir="${cur === 'ar' ? 'rtl' : 'ltr'}" style="font:15px/1.8 system-ui,sans-serif;margin:14px;color:#222">${h}`;
      return `<div class="edf-in">${lab(f)}<div class="wrapi"><textarea class="edi code" dir="ltr" spellcheck="false" rows="${f.rows || 16}" data-path="${f.k}" data-ty="i18n" data-html="1" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea></div>${help(f)}
        <details class="hprev"><summary>معاينة</summary><iframe sandbox title="preview" data-prev="${f.k}" srcdoc="${esc(pv(v))}"></iframe></details></div>`;
    },
    text: f => `<div class="edf-in">${lab(f)}<div class="wrapi"><input class="edi" ${f.dir ? `dir="${f.dir}"` : ''} data-path="${f.k}" data-ty="text" value="${esc(getP(D, f.k) ?? '')}" placeholder="${esc(f.ph || '')}"></div>${help(f)}</div>`,
    num: f => `<div class="edf-in">${lab(f)}<div class="wrapi num">${f.prefix ? `<span class="fx">${f.prefix}</span>` : ''}<input class="edi" type="number" inputmode="decimal" ${f.signed ? '' : 'min="0"'} step="any" data-path="${f.k}" data-ty="num" value="${getP(D, f.k) ?? ''}" placeholder="${f.ph || ''}">${f.suffix ? `<span class="fx">${f.suffix}</span>` : ''}</div>${help(f)}</div>`,
    stepper: f => `<div class="edf-in">${lab(f)}<div class="stepper"><button type="button" data-act="step" data-k="${f.k}" data-d="-1" aria-label="أقل">−</button><input class="edi" type="number" data-path="${f.k}" data-ty="num" min="${f.min || 0}" max="${f.max || 999}" value="${D[f.k] ?? ''}"><button type="button" data-act="step" data-k="${f.k}" data-d="1" aria-label="أكتر">+</button></div>${help(f)}</div>`,
    chips: f => `<div class="edf-in">${lab(f)}<div class="cchips">${f.opts.map(([v, l, ic]) => `<button type="button" class="cc ${D[f.k] === v ? 'on' : ''}" data-act="cat" data-k="${f.k}" data-v="${esc(String(v))}"><span>${ic || ''}</span>${esc(l)}</button>`).join('')}</div></div>`,
    gallery: f => {
      const g = D.gallery;
      return `<div class="gal" id="gal"><div class="drop" data-act="gpick"><b>اسحب الصور هنا أو اضغط للاختيار</b><span>JPG / PNG / WebP — تُضغط تلقائياً · حد أقصى ${f.max} صورة${f.min ? ` · الأفضل ${f.min}+` : ''}</span><input type="file" accept="image/*" multiple hidden></div>
        <div class="gg">${g.map((u, i) => `<div class="gi ${i === 0 ? 'cover' : ''}" draggable="true" data-i="${i}">${DS.safeSrc(u) ? `<img src="${esc(DS.safeSrc(u))}" alt="" loading="lazy">` : ''}${i === 0 ? '<em>الغلاف</em>' : ''}
          <div class="gt">${i ? `<button type="button" data-act="gcover" data-i="${i}" title="اجعلها الغلاف">★</button>` : ''}<button type="button" data-act="gdel" data-i="${i}" title="حذف">✕</button></div></div>`).join('')}</div>
        <div class="gurl"><input class="edi ur" dir="ltr" placeholder="أو الصق رابط صورة (https://…)"><button type="button" class="btn ghost sm" data-act="gadd">إضافة</button></div></div>`;
    },
    image: f => {
      const u = D[f.k], ok = u && DS.safeSrc(u);
      return `<div class="edf-in simg ${f.wide ? 'wide' : ''}">${lab(f)}<div class="simg-box">${ok ? `<img src="${esc(DS.safeSrc(u))}" alt="">` : '<span>لا توجد صورة</span>'}</div>
        <div class="simg-b"><button type="button" class="btn ghost sm" data-act="simg" data-k="${f.k}">${ok ? 'تغيير' : 'رفع صورة'}</button>${ok ? `<button type="button" class="btn ghost sm" data-act="simgdel" data-k="${f.k}">حذف</button>` : ''}<input type="file" accept="image/*" hidden data-simg="${f.k}"></div>${help(f)}</div>`;
    },
    amen: f => {
      const A = window.DS_AMEN, ob = D[f.k] || {}, nm = x => String(x || '').trim().toLowerCase();
      const isOn = o => A.langs.some(L => (ob[L] || []).some(x => nm(x) === nm(o.n[L])));
      const list = (ob[cur] || []), custom = list.map((t, i) => [t, i]).filter(([t]) => !A.find(t));
      const items = A.forWho(f.who), n = items.filter(isOn).length + custom.length;
      const groups = A.groups.map(([gid, gar, gic]) => [gid, gar, gic, items.filter(o => o.g === gid)]).filter(g => g[3].length);
      return `<div class="edf-in">${lab(f, `<span class="cnt" style="margin-inline-start:auto">${n}</span>`)}
        <div class="amsr"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input class="edi amq" type="search" data-amq="${f.k}" placeholder="ابحث في الخدمات…" autocomplete="off"><span class="amn"><b>${n}</b> خدمة مختارة</span></div>
        ${groups.map(([gid, gar, gic, its]) => `<div class="amg"><h5><i class="fa-solid ${gic}" aria-hidden="true"></i>${gar}</h5><div class="amgrid">${its.map(o => `<button type="button" class="amt ${isOn(o) ? 'on' : ''}" data-act="amtog" data-k="${f.k}" data-id="${o.id}" data-q="${esc(A.langs.map(L => o.n[L]).join(' ').toLowerCase())}"><i class="fa-solid ${o.ic}" aria-hidden="true"></i><span dir="auto">${esc(o.n[cur] || o.n.en)}</span><em class="ck" aria-hidden="true">✓</em></button>`).join('')}</div></div>`).join('')}
        <p class="edh amno" hidden>لا توجد نتيجة — جرّب كلمة أخرى أو أضف خدمة خاصة بالأسفل</p>
        <div class="amg amcu"><h5><i class="fa-solid fa-hand-holding-heart" aria-hidden="true"></i>خدمة أخرى غير موجودة في القائمة</h5>
          <div class="tagbox"><div class="tl">${custom.map(([t, i]) => `<span class="tg">${esc(t)}<button type="button" data-act="tdel" data-k="${f.k}" data-i="${i}" aria-label="حذف">×</button></span>`).join('')}</div>
          <input class="edi tin" dir="${cur === 'ar' ? 'rtl' : 'ltr'}" data-tk="${f.k}" placeholder="${esc(f.ph || 'Add an item and press Enter')}"></div></div></div>`;
    },
    tags: f => {
      const list = ((D[f.k] || {})[cur]) || [], pre = PRE[f.presets] || [];
      const avail = pre.filter(p => !(((D[f.k] || {})[cur] || []).includes(p[cur === 'ar' ? 'ar' : 'en'])));
      return `<div class="edf-in">${lab(f, `<span class="cnt" style="margin-inline-start:auto">${list.length}</span>`)}<div class="tagbox"><div class="tl">${list.map((t, i) => `<span class="tg">${esc(t)}<button type="button" data-act="tdel" data-k="${f.k}" data-i="${i}" aria-label="حذف">×</button></span>`).join('') || '<span class="edh">لا توجد بنود بعد</span>'}</div>
        <input class="edi tin" dir="${cur === 'ar' ? 'rtl' : 'ltr'}" data-tk="${f.k}" placeholder="${esc(f.ph || '')}"></div>
        ${avail.length ? `<div class="sug"><span>اقتراحات:</span>${avail.map(p => `<button type="button" data-act="tpre" data-k="${f.k}" data-en="${esc(p.en)}" data-ar="${esc(p.ar)}">+ ${esc(cur === 'ar' ? p.ar : p.en)}</button>`).join('')}</div>` : ''}</div>`;
    },
    events: f => {
      const EV = D.events, num = (path, l, ph, sfx) => `<div class="edf-in"><label class="edl">${l}</label><div class="wrapi num"><input class="edi" type="number" min="0" step="any" data-path="${path}" data-ty="num" value="${getP(D, path) ?? ''}" placeholder="${ph || ''}">${sfx ? `<span class="fx">${sfx}</span>` : ''}</div></div>`;
      const txt = (path, l, type, w) => `<div class="edf-in ${w || ''}"><label class="edl">${l}</label><div class="wrapi"><input class="edi" type="${type}" dir="ltr" data-path="${path}" data-ty="text" value="${esc(getP(D, path) ?? '')}"></div></div>`;
      return `<div class="rooms">${EV.map((ev, i) => `<div class="room ${open.has(i) ? 'open' : ''}"><div class="rh" data-act="rtoggle" data-i="${i}">${(() => { const d = ev.repeat !== 'weekly' && /^\d{4}-\d\d-\d\d$/.test(ev.date || '') ? new Date(ev.date + 'T12:00:00') : null; return d ? `<span class="evd"><b>${d.getDate()}</b><em>${d.toLocaleString('en', { month: 'short' })}</em></span>` : `<span class="evd wk"><b>↻</b><em>${ev.repeat === 'weekly' ? esc(String(DAYS_AR[+ev.weekday] || '')) : '—'}</em></span>`; })()}<div><b>${esc(tr(ev.title) || 'حفلة جديدة')}</b><small>${esc(ev.repeat === 'weekly' ? 'كل يوم ' + DAYS_AR[+ev.weekday] : (ev.date || 'بدون تاريخ'))}${ev.startTime ? ' · ' + esc(ev.startTime) : ''} · ${(ev.tickets || []).length} نوع تذكرة</small></div>
        <span class="rb2"><button type="button" data-act="evdup" data-i="${i}" title="نسخ">⧉</button><button type="button" data-act="evdel" data-i="${i}" title="حذف">🗑</button><i class="ch">⌄</i></span></div>
        <div class="rbody"><div class="g6">
          <div class="edf-in c6"><label class="edl">اسم الحفلة<i class="rq">*</i></label><div class="wrapi">${i18nInput(`events.${i}.title`, { ph: 'Example: Friday Night Live with DJ Karim', max: 80 }, ev.title)}</div></div>
          <div class="c3 evw">${pickBtn(`events.${i}.repeat`, 'text', 'نوع الموعد', [['', 'حفلة بتاريخ معين'], ['weekly', 'حفلة دورية كل أسبوع']], ev.repeat === 'weekly' ? 'weekly' : '')}</div>
          ${ev.repeat === 'weekly' ? `<div class="c3 evw">${pickBtn(`events.${i}.weekday`, 'num', 'اليوم من الأسبوع', WD_OPTS, ev.weekday)}</div>` : `<div class="c3">${txt(`events.${i}.date`, 'التاريخ *', 'date')}</div>`}
          <div class="c3">${txt(`events.${i}.doorsOpen`, 'فتح الأبواب', 'time')}</div><div class="c3">${txt(`events.${i}.startTime`, 'بداية الحفلة', 'time')}</div>
          <div class="edf-in c6"><label class="edl">الـ Line-up / الضيوف</label><div class="wrapi">${i18nInput(`events.${i}.lineup`, { ph: 'Example: DJ Karim · Live saxophone', max: 160 }, ev.lineup)}</div></div>
          <div class="edf-in c6"><label class="edl">وصف الحفلة</label><div class="wrapi">${i18nInput(`events.${i}.description`, { long: 1, rows: 3, ph: 'What to expect from the night', max: 600 }, ev.description)}</div></div>
          <div class="edf-in c4"><label class="edl">قواعد اللبس</label><div class="wrapi">${i18nInput(`events.${i}.dressCode`, { ph: 'Example: Smart casual', max: 80 }, ev.dressCode)}</div></div>
          <div class="c2">${num(`events.${i}.minAge`, 'أقل سن', '18')}</div>
          <div class="edf-in c6"><label class="edl">التذاكر والطاولات<i class="rq">*</i></label>
            ${(ev.tickets || []).map((tk, j) => `<div class="tkr ${tk.type === 'table' ? 'is-table' : ''}"><div class="tkh"><span>${tk.type === 'table' ? '🪑' : '🎟️'}</span><b>${esc(tr(tk.name) || (tk.type === 'table' ? 'طاولة' : 'تذكرة'))}</b>${Number(tk.price) > 0 ? `<em>${Number(tk.price).toLocaleString('en')} EGP</em>` : ''}</div>
              <div class="tk-1"><div class="wrapi">${i18nInput(`events.${i}.tickets.${j}.name`, { ph: 'Example: General entry (1 drink) / VIP table for 6', max: 60 }, tk.name)}</div></div>
              <div class="tk-1">${pickBtn(`events.${i}.tickets.${j}.type`, 'text', 'النوع', [['ticket', 'تذكرة (للفرد)'], ['table', 'طاولة']], tk.type === 'table' ? 'table' : 'ticket')}</div>
              <div class="tk-1">${num(`events.${i}.tickets.${j}.price`, tk.type === 'table' ? 'سعر الطاولة' : 'سعر التذكرة', '', 'EGP')}</div>
              <div class="tk-1">${num(`events.${i}.tickets.${j}.capacity`, 'عدد المتاح (فاضي = مفتوح)', '∞')}</div>
              ${tk.type === 'table' ? `<div class="tk-1">${num(`events.${i}.tickets.${j}.seats`, 'عدد أفراد الطاولة', '6')}</div>` : ''}
              <div class="edf-in ${tk.type === 'table' ? 'tk-1' : 'tk-1'}"><label class="edl">ما يشمله السعر (مشروبات، مدخل…)</label><div class="wrapi">${i18nInput(`events.${i}.tickets.${j}.perks`, { ph: 'Example: 1 free drink, fast entry', max: 120 }, tk.perks)}</div></div>
              <div class="tk-1" style="text-align:end"><button type="button" class="btn ghost sm" data-act="tkdel" data-i="${i}" data-j="${j}">حذف هذا النوع</button></div></div>`).join('')}
            <button type="button" class="btn ghost sm" data-act="tkadd" data-i="${i}">+ إضافة تذكرة أو طاولة</button></div>
        </div></div></div>`).join('')}<button type="button" class="btn ghost" data-act="evadd">+ إضافة حفلة</button></div>`;
    },
    phpkgs: f => {
      const PK = D.packages, num = (path, l, ph, sfx) => `<div class="edf-in"><label class="edl">${l}</label><div class="wrapi num"><input class="edi" type="number" min="0" step="any" data-path="${path}" data-ty="num" value="${getP(D, path) ?? ''}" placeholder="${ph || ''}">${sfx ? `<span class="fx">${sfx}</span>` : ''}</div></div>`;
      return `<div class="rooms">${PK.map((pk, i) => `<div class="room ${open.has(i) ? 'open' : ''}"><div class="rh" data-act="rtoggle" data-i="${i}"><span class="rn">${i + 1}</span><div><b>${esc(tr(pk.name) || 'باقة جديدة')}</b><small>${pk.price ? Number(pk.price).toLocaleString('en') + ' EGP' : 'لم يُحدد السعر'}${pk.hours ? ` · ${pk.hours} ساعة` : ''}${pk.photos ? ` · ${pk.photos} صورة` : ''}</small></div>
        <span class="rb2"><button type="button" data-act="pkdup" data-i="${i}" title="نسخ">⧉</button><button type="button" data-act="pkdel" data-i="${i}" title="حذف">🗑</button><i class="ch">⌄</i></span></div>
        <div class="rbody"><div class="g6">
          <div class="edf-in c6"><label class="edl">اسم الباقة<i class="rq">*</i></label><div class="wrapi">${i18nInput(`packages.${i}.name`, { ph: 'Example: Holiday Package / Underwater / Desert Adventure', max: 60 }, pk.name)}</div></div>
          <div class="c2">${num(`packages.${i}.hours`, 'مدة التصوير (ساعة)', '1')}</div><div class="c2">${num(`packages.${i}.photos`, 'عدد الصور المعدّلة', '30')}</div><div class="c2">${num(`packages.${i}.price`, 'السعر للجلسة', '', 'EGP')}</div>
          <div class="edf-in c6"><label class="edl">مميزات إضافية (كل سطر ميزة — اختياري)</label><div class="wrapi">${i18nInput(`packages.${i}.perks`, { long: 1, rows: 2, ph: 'Example: Photo book; Drone shots', max: 160 }, pk.perks)}</div></div>
          <div class="edf-in c6"><label class="edl">صورة الباقة</label><div class="rimg pkimg">${pk.image && DS.safeSrc(pk.image) ? `<img src="${esc(DS.safeSrc(pk.image))}" alt="">` : '<span>لا توجد صورة</span>'}<div><button type="button" class="btn ghost sm" data-act="pkimg" data-i="${i}">رفع صورة</button>${pk.image ? `<button type="button" class="btn ghost sm" data-act="pkimgdel" data-i="${i}">إزالة</button>` : ''}<input type="file" accept="image/*" hidden></div></div></div>
        </div></div></div>`).join('')}<button type="button" class="btn ghost" data-act="pkadd">+ إضافة باقة</button></div>`;
    },
    itinerary: f => {
      const L = D.itinerary;
      return `<div class="iti">${L.map((r, i) => `<div class="ir"><div class="itm"><input class="edi tm" type="time" data-path="itinerary.${i}.time" data-ty="text" value="${esc(r.time || '')}" aria-label="الوقت"></div><div class="dot"><b>${i + 1}</b></div><div class="irb">
        <div class="mv"><button type="button" data-act="iup" data-i="${i}" ${i ? '' : 'disabled'} aria-label="أعلى">↑</button><button type="button" data-act="idn" data-i="${i}" ${i < L.length - 1 ? '' : 'disabled'} aria-label="أسفل">↓</button><button type="button" data-act="idel" data-i="${i}" aria-label="حذف">🗑</button></div>
        <div class="wrapi">${i18nInput(`itinerary.${i}.title`, { ph: 'Step title, e.g. Sailing out to the reef' }, r.title)}</div>
        <div class="wrapi">${i18nInput(`itinerary.${i}.description`, { long: 1, rows: 2, ph: 'Step details (optional)' }, r.description)}</div></div></div>`).join('')}
        <button type="button" class="btn ghost" data-act="iadd">+ إضافة خطوة</button></div>`;
    },
    menu: f => {
      const M = D.menu;
      return `<div class="menu"><div class="mcsv"><div class="mt"><b>رفع المنيو من ملف CSV</b><small>أعمدة الملف: القسم، الصنف، السعر، الوصف (اختياري). الأقسام والأصناف بتتكوّن لوحدها والترجمة بتتم عند الحفظ.</small></div>
        <div class="ba"><button type="button" class="btn sm" data-act="csvpick">📄 رفع ملف CSV</button><button type="button" class="btn ghost sm" data-act="csvtpl">⬇ نموذج جاهز</button><input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" data-csv hidden><input type="file" accept="image/*" data-miimgf hidden></div></div>${M.map((c, i) => `<div class="mcat"><div class="mch"><span class="rn">${i + 1}</span><details class="mico"><summary title="أيقونة القسم"><i class="fa-solid fa-${c.icon || 'utensils'}"></i></summary><div class="mico-g">${MENU_ICONS.map(ic => `<button type="button" class="${(c.icon || 'utensils') === ic ? 'on' : ''}" data-act="mico" data-i="${i}" data-ic="${ic}"><i class="fa-solid fa-${ic}"></i></button>`).join('')}</div></details><div class="wrapi">${i18nInput(`menu.${i}.category`, { ph: 'Section name, e.g. Starters', max: 50 }, c.category)}</div>
        <div class="mv"><button type="button" data-act="mup" data-i="${i}" ${i ? '' : 'disabled'}>↑</button><button type="button" data-act="mdn" data-i="${i}" ${i < M.length - 1 ? '' : 'disabled'}>↓</button><button type="button" data-act="mdel" data-i="${i}">حذف القسم</button></div></div>
        ${(c.items || []).map((it, j) => `<div class="mit"><div class="mimg" title="صورة الصنف (اختياري)">${it.image && DS.safeSrc(it.image) ? `<img src="${esc(DS.safeSrc(it.image))}" alt=""><button type="button" class="mimgx" data-act="miimgdel" data-i="${i}" data-j="${j}" aria-label="حذف الصورة">✕</button>` : `<button type="button" class="mimga" data-act="miimg" data-i="${i}" data-j="${j}" aria-label="إضافة صورة">＋<small>صورة</small></button>`}</div><div class="wrapi">${i18nInput(`menu.${i}.items.${j}.name`, { ph: 'Item name', max: 70 }, it.name)}</div>
          <div class="wrapi num"><input class="edi" type="number" min="0" step="any" data-path="menu.${i}.items.${j}.price" data-ty="num" value="${it.price ?? ''}" placeholder="السعر"><span class="fx">EGP</span></div>
          <button type="button" class="x2" data-act="midel" data-i="${i}" data-j="${j}" aria-label="حذف الصنف">✕</button>
          <div class="wrapi mdesc">${i18nInput(`menu.${i}.items.${j}.description`, { ph: 'Short description (optional): ingredients…', max: 140 }, it.description)}</div></div>`).join('')}
        <button type="button" class="btn ghost sm" data-act="miadd" data-i="${i}">+ إضافة صنف</button></div>`).join('')}
        <button type="button" class="btn ghost" data-act="madd">+ إضافة قسم في المنيو</button></div>`;
    },
    rooms: f => {
      const R = D.rooms;
      const num = (path, l, ph, sfx) => `<div class="edf-in"><label class="edl">${l}</label><div class="wrapi num"><input class="edi" type="number" min="0" step="any" data-path="${path}" data-ty="num" value="${getP(D, path) ?? ''}" placeholder="${ph || ''}">${sfx ? `<span class="fx">${sfx}</span>` : ''}</div></div>`;
      return `<div class="rooms">${R.map((r, i) => `<div class="room ${open.has(i) ? 'open' : ''}"><div class="rh" data-act="rtoggle" data-i="${i}"><span class="rn">${i + 1}</span><div><b>${esc(tr(r.type) || 'غرفة جديدة')}</b><small>${r.price ? Number(r.price).toLocaleString('en') + ' EGP / ليلة' : 'لم يُحدد السعر'}${r.guests ? ` · ${r.guests} ضيف` : ''}${r.size ? ` · ${esc(r.size)}` : ''}</small></div>
        <span class="rb2"><button type="button" data-act="rdup" data-i="${i}" title="نسخ">⧉</button><button type="button" data-act="rdel" data-i="${i}" title="حذف">🗑</button><i class="ch">⌄</i></span></div>
        <div class="rbody"><div class="g6">
          <div class="edf-in c6"><label class="edl">نوع الغرفة<i class="rq">*</i></label><div class="wrapi">${i18nInput(`rooms.${i}.type`, { ph: 'Example: Deluxe room with sea view', max: 60 }, r.type)}</div></div>
          ${`<div class="c2">${num(`rooms.${i}.price`, 'السعر / ليلة', '', 'EGP')}</div>`}
          <div class="edf-in c2"><label class="edl">المساحة</label><div class="wrapi"><input class="edi" data-path="rooms.${i}.size" data-ty="text" value="${esc(r.size || '')}" placeholder="35 م²"></div></div>
          <div class="c2">${num(`rooms.${i}.guests`, 'أقصى عدد ضيوف', '2')}</div>
          <div class="edf-in c3"><label class="edl">الأسرّة</label><div class="wrapi">${i18nInput(`rooms.${i}.beds`, { ph: 'Example: King bed or two single beds', max: 60 }, r.beds)}</div></div>
          <div class="c3">${num(`rooms.${i}.baseOccupancy`, 'الإشغال الأساسي', '2')}</div>
          <div class="c2">${num(`rooms.${i}.extraAdultFee`, 'رسوم بالغ إضافي', '', 'EGP')}</div><div class="c2">${num(`rooms.${i}.freeChildrenPerRoom`, 'أطفال مجانًا / غرفة', '0')}</div><div class="c2">${num(`rooms.${i}.extraChildFee`, 'رسوم طفل إضافي', '', 'EGP')}</div>
          <div class="edf-in c6"><label class="edl">وصف الغرفة</label><div class="wrapi">${i18nInput(`rooms.${i}.description`, { long: 1, rows: 3, max: 400, ph: 'Features and view…' }, r.description)}</div></div>
          <div class="edf-in c6"><label class="edl">صورة الغرفة</label><div class="rimg">${r.image && DS.safeSrc(r.image) ? `<img src="${esc(DS.safeSrc(r.image))}" alt="">` : '<span>لا توجد صورة</span>'}<div><button type="button" class="btn ghost sm" data-act="rimg" data-i="${i}">رفع صورة</button>${r.image ? `<button type="button" class="btn ghost sm" data-act="rimgdel" data-i="${i}">إزالة</button>` : ''}<input type="file" accept="image/*" hidden></div></div></div>
          <div class="c6 tiers"><label class="edl">سياسة أسعار الأطفال حسب العمر <span class="edh" style="display:inline">(اختياري)</span></label>
            ${(r.childPricingTiers || []).map((t, j) => `<div class="tr3"><div>${num(`rooms.${i}.childPricingTiers.${j}.minAge`, 'من سن', '0')}</div><div>${num(`rooms.${i}.childPricingTiers.${j}.maxAge`, 'إلى سن', '11')}</div><div>${num(`rooms.${i}.childPricingTiers.${j}.fee`, 'الرسوم / ليلة', '', 'EGP')}</div><button type="button" class="x2" data-act="tierdel" data-i="${i}" data-j="${j}" aria-label="حذف">✕</button></div>`).join('')}
            <button type="button" class="btn ghost sm" data-act="tieradd" data-i="${i}">+ إضافة شريحة عمرية</button></div>
        </div></div></div>`).join('')}<button type="button" class="btn ghost" data-act="radd">+ إضافة نوع غرفة</button></div>`;
    },
    dates: f => {
      const y = mon.getFullYear(), m = mon.getMonth(), first = new Date(y, m, 1), lead = (first.getDay() + 1) % 7, days = new Date(y, m + 1, 0).getDate(), set = new Set(D.unavailableDates || []);
      const MN = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], DN = (window.DS_ALANG === 'ar' ? ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'] : ['S', 'S', 'M', 'T', 'W', 'T', 'F']), iso = d => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      let cells = ''; for (let i = 0; i < lead; i++) cells += '<span class="o"></span>';
      for (let d = 1; d <= days; d++) cells += `<button type="button" class="dc ${set.has(iso(d)) ? 'blk' : ''} ${anchor === iso(d) ? 'anc' : ''}" data-act="day" data-d="${iso(d)}">${d}</button>`;
      return `<div class="dcal"><div class="dh"><button type="button" data-act="mon" data-d="1">›</button><b>${MN[m]} ${y}</b><button type="button" data-act="mon" data-d="-1">‹</button></div><div class="dg">${DN.map(x => `<i>${x}</i>`).join('')}${cells}</div>
        <div class="dfoot"><label class="sw"><input type="checkbox" data-act="rmode" ${rangeMode ? 'checked' : ''}><span>تحديد فترة (اضغط على أول يوم وآخر يوم)</span></label><span class="edh">${set.size} يوم محجوب</span>${set.size ? '<button type="button" class="btn ghost sm" data-act="dclear">مسح الكل</button>' : ''}</div></div>`;
    },
  };
  const field = f => `<div class="edf ${f.w || 'full'}" data-f="${f.k}">${K[f.kind](f)}</div>`;
  // ---------- page-mirror: the top of every form is laid out like the public page of the same item ----------
  const allF = spec.sections.flatMap(x => x.f), FD = k => allF.find(x => x.k === k);
  const MIR = o.type === 'restaurant' ? { layout: 'profile', banner: 'banner', logo: 'logo', name: 'name', chips: ['venueType'], more: ['cuisine', 'priceLevel'], serif: 1 }
    : o.type === 'photographer' ? { layout: 'profile', banner: 'banner', logo: 'image', name: 'name', chips: [], more: ['tagline', 'location', 'experienceYears'], serif: 1 }
    : { layout: 'cover', name: spec.nameKey, chips: ['category', 'venueType', 'packageType', 'type', 'vehicleType'].filter(k => FD(k) && FD(k).kind === 'chips').slice(0, 1), more: ['location', 'area', 'author'].filter(k => FD(k)) };
  const mirKeys = [MIR.banner, MIR.logo, MIR.name, ...MIR.chips, ...MIR.more].filter(k => k && FD(k));
  const SECS = spec.sections.map(x => ({ ...x, f: x.f.filter(f => !mirKeys.includes(f.k)) })).filter(x => x.f.length);
  const mf = k => FD(k) ? field({ ...FD(k), l: FD(k).kind === 'image' ? '' : FD(k).l }) : '';
  const mirror = () => {
    const nameF = FD(MIR.name), chips = MIR.chips.map(mf).join(''), more = MIR.more.map(mf).join('');
    if (MIR.layout === 'profile') return `<div class="mir mir-profile"><div class="mi-banner">${mf(MIR.banner)}<svg class="mi-wave" viewBox="0 0 400 40" preserveAspectRatio="none"><path d="M0 22 C60 0 120 38 200 20 S340 2 400 24 V40 H0Z"/></svg></div>
      <div class="mi-row"><div class="mi-logo">${mf(MIR.logo)}</div><div class="mi-id">${mf(MIR.name)}${chips}</div></div><div class="mi-more">${more}</div></div>`;
    return `<div class="mir mir-cover"><div class="mi-hero" id="mircover"><span class="mi-ph">🖼️<b>الغلاف = أول صورة في المعرض</b></span><button type="button" class="mi-gb" data-act="jump" data-id="photos">إدارة الصور</button></div>
      <div class="mi-body">${chips ? `<div class="mi-cat">${chips}</div>` : ''}<div class="mi-name">${nameF ? mf(MIR.name) : ''}</div><div class="mi-more">${more}</div></div></div>`;
  };
  const paintCover = () => { const el = $('#mircover', host); if (!el) return; const u = D.gallery && D.gallery[0], ok = u && DS.safeSrc(u); el.style.backgroundImage = ok ? `url("${DS.safeSrc(u)}")` : ''; el.classList.toggle('has', !!ok); };
  const sections = () => mirror() + SECS.map((s, i) => `<section class="edc" id="sec-${s.id}"><header><span class="si" data-n="${i + 1}">${TH.ico[s.id] || (i + 1)}</span><div><h3>${s.t}</h3><p>${s.s || ''}</p></div></header><div class="edg">${s.f.map(field).join('')}</div></section>`).join('');

  // ---------- side column ----------
  const score = () => { const r = spec.checks.map(([l, fn]) => [l, !!fn(D)]); return { r, pct: Math.round(r.filter(x => x[1]).length / r.length * 100) }; };
  const sideHtml = () => {
    const { r, pct } = score(), p = spec.price;
    return `${p ? `<div class="edc side-c"><h4>${p.l}</h4><div class="wrapi num big"><input class="edi" type="number" min="0" step="any" data-path="${p.k}" data-ty="num" value="${D[p.k] ?? ''}" placeholder="0"><span class="fx">${p.suffix}</span></div><div class="edh">${p.help}</div></div>` : ''}
      <div class="edc side-c"><h4>اكتمال الصفحة <b class="pc2" id="pct">${pct}%</b></h4><div class="pbar"><i id="pbar" style="width:${pct}%"></i></div><ul class="ck" id="ck">${r.map(([l, ok]) => `<li class="${ok ? 'ok' : ''}">${l}</li>`).join('')}</ul></div>
      <div id="sidex"></div>`;
  };
  const paintTop = (r, pct) => { const q = id => $(id, host); if (q('#pct2')) { q('#pct2').textContent = pct + '%'; q('#pbar2').style.width = pct + '%'; const n = r.find(x => !x[1]); q('#nextstep').textContent = n ? n[0] : 'كل البيانات جاهزة'; } };
  const refreshScore = () => { const { r, pct } = score(); paintTop(r, pct); paintCover(); $('#pct', host).textContent = pct + '%'; $('#pbar', host).style.width = pct + '%'; $('#ck', host).innerHTML = r.map(([l, ok]) => `<li class="${ok ? 'ok' : ''}">${l}</li>`).join(''); };

  // ---------- page ----------
  host.innerHTML = `<div class="ed" data-type="${o.type}" data-mir="${MIR.layout}" style="--ta:${TH.hue};--ta2:${TH.hue2}"><div class="edbar"><button type="button" class="ib" data-act="back" aria-label="رجوع">→</button><div class="ett"><h2>${isNew ? 'إضافة ' + spec.title + (spec.fem ? ' جديدة' : ' جديد') : 'تعديل: ' + esc(tr(item[spec.nameKey]) || item.id)}</h2><span class="edh" id="dirty">${isNew ? 'لم يتم الحفظ بعد' : 'كل التعديلات محفوظة'}</span></div>
    <button type="button" class="btn ghost" data-act="back">إلغاء</button><button type="button" class="btn" id="saveb" data-act="save">حفظ ${isNew ? 'ونشر' : 'التعديلات'}</button></div>
    <div class="edprog"><div class="epr1"><span>اكتمال الصفحة</span><b id="pct2"></b></div><div class="pbar"><i id="pbar2"></i></div></div>
    <div class="edhero"><span class="ehi">${spec.icon}</span><div><b>${TH.hero}</b><small>${TH.tip}</small><small class="nx">الخطوة التالية: <em id="nextstep"></em></small></div></div>
    <nav class="ednav">${SECS.map((x, i) => `<button type="button" data-act="jump" data-id="${x.id}"><i>${TH.ico[x.id] || i + 1}</i>${x.t}</button>`).join('')}</nav>
    <div class="edgrid"><div class="edmain" id="edmain"><div class="edc tbanner"><div class="tbh"><span class="si">🌐</span><b>اكتب بالإنجليزي بس</b></div><p>أدخل كل البيانات بالإنجليزية. عند الحفظ بتتترجم تلقائيًا لباقي لغات الموقع:</p><div id="tl" class="tbl"></div>${{ hotel: 'اسم الفندق بيتكتب بحروف كل لغة بنفس نطقه، من غير ترجمة المعنى.', restaurant: 'اسم المطعم بيتكتب بحروف كل لغة بنفس نطقه، من غير ترجمة المعنى.', nightlife: 'اسم المكان بيتكتب بحروف كل لغة بنفس نطقه، من غير ترجمة المعنى.' }[o.type] ? `<div class="tbn">${{ hotel: 'اسم الفندق بيتكتب بحروف كل لغة بنفس نطقه، من غير ترجمة المعنى.', restaurant: 'اسم المطعم بيتكتب بحروف كل لغة بنفس نطقه، من غير ترجمة المعنى.', nightlife: 'اسم المكان بيتكتب بحروف كل لغة بنفس نطقه، من غير ترجمة المعنى.' }[o.type]}</div>` : ''}<label class="sw tbr"><input type="checkbox" id="retr"><span>أعد ترجمة كل النصوص (يكتب فوق الترجمات الحالية)</span></label></div>${sections()}</div><aside class="edside" id="edside">${sideHtml()}</aside></div><div class="edfoot"><button type="button" class="btn ghost" data-act="back">إلغاء</button><button type="button" class="btn" data-act="save">${isNew ? 'حفظ ونشر' : 'حفظ التعديلات'} ✓</button></div></div>`;
  const root = $('.ed', host), main = $('#edmain', host);
  { const { r, pct } = score(); paintTop(r, pct); paintCover(); }
  { const b = $('.tbanner', main), m = $('.mir', main); if (b && m) m.after(b); }
  const tlabel = () => { $('#tl', host).innerHTML = LANGS.filter(l => l !== cur).map(l => `<bdi dir="auto" class="tlc">${esc(LN[l])}</bdi>`).join(''); }; tlabel();   // chips: mixed Arabic/Latin names keep their own direction
  if (o.side) o.side($('#sidex', host), D);                                           // admin extras (owner, status…)
  if (o.extra) $('#sidex', host).insertAdjacentHTML('afterbegin', `<div class="edc side-c"><h4>إعدادات الإدارة</h4>${o.extra.map(x => x.kind === 'bool' ? `<label class="sw" style="margin-bottom:10px"><input type="checkbox" data-path="${x.k}" data-ty="bool" ${D[x.k] ? 'checked' : ''}><span>${esc(x.l)}</span></label>` : `<div class="edf-in" style="margin-bottom:10px"><label class="edl">${esc(x.l)}</label><div class="wrapi num"><input class="edi" type="number" step="any" min="0" data-path="${x.k}" data-ty="num" value="${D[x.k] ?? ''}"></div></div>`).join('')}</div>`);

  const markDirty = () => { if (!dirty) { dirty = true; $('#dirty', host).textContent = 'توجد تعديلات غير محفوظة'; $('#dirty', host).classList.add('warn'); } };
  const redraw = k => { const f = spec.sections.flatMap(s => s.f).find(x => x.k === k), el = $(`.edf[data-f="${k}"]`, main); if (el && f) el.innerHTML = K[f.kind](f); };
  const redrawAll = () => { const y = window.scrollY; main.innerHTML = sections(); window.scrollTo(0, y); paintCover(); };
  const upload = async files => {
    const max = (spec.sections.flatMap(s => s.f).find(x => x.kind === 'gallery') || {}).max || 12; let n = 0;
    for (const f of files) {
      if (D.gallery.length >= max) { DS.toast('وصلت للحد الأقصى من الصور', true); break; }
      try { DS.toast(`جاري رفع الصورة ${++n} من ${files.length}…`); const { url } = await DS.api('/upload', { method: 'POST', body: { image: await DS.compressImage(f) } }); D.gallery.push(url); markDirty(); redraw('gallery'); } catch (e) { DS.toast(e.message, true); }
    }
    refreshScore(); if (n) DS.toast('تم رفع الصور ✓');
  };

  // ---------- menu CSV import ----------
  // Reads UTF-8 (BOM ok) or Windows-1256, auto-detects , ; or tab, quoted cells, header names in Arabic/English (or fixed order: section, item, price, description)
  function parseCsv(txt) {
    txt = txt.replace(/^﻿/, '');
    const first = txt.split(/\r?\n/).find(l => l.trim()) || '';
    const cnt = ch => (first.match(new RegExp(ch === '\t' ? '\\t' : '\\' + ch, 'g')) || []).length;
    const d = [',', ';', '\t'].map(c => [c, cnt(c)]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let r = [], c = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true;
      else if (ch === d) { r.push(c); c = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; r.push(c); c = ''; if (r.some(x => x.trim())) rows.push(r); r = []; }
      else c += ch;
    }
    r.push(c); if (r.some(x => x.trim())) rows.push(r);
    return rows.map(x => x.map(v => v.trim()));
  }
  const AR_DIG = s => String(s).replace(/[٠-٩]/g, x => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/[۰-۹]/g, x => '۰۱۲۳۴۵۶۷۸۹'.indexOf(x)).replace(/[٫]/g, '.').replace(/[٬،]/g, '');
  const isAr = s => /[؀-ۿ]/.test(s);
  const i18nVal = s => { const o = {}; if (s) o[isAr(s) ? 'ar' : 'en'] = s; return o; };
  const sameName = (ob, s) => Object.values(ob || {}).some(v => String(v).trim().toLowerCase() === s.trim().toLowerCase());
  async function importMenuCsv(file) {
    try {
      const buf = await file.arrayBuffer();
      let txt = new TextDecoder('utf-8').decode(buf);
      if (txt.includes('�')) { try { txt = new TextDecoder('windows-1256').decode(buf); } catch (_) {} }
      const rows = parseCsv(txt);
      if (!rows.length) return DS.toast('الملف فاضي', true);
      const H = { cat: /^(القسم|الفئة|قسم|التصنيف|category|section|group|cat)$/i, name: /^(الصنف|الاسم|اسم الصنف|الوجبة|name|item|dish|title)$/i, price: /^(السعر|سعر|price|cost|egp|جنيه)$/i, desc: /^(الوصف|وصف|المكونات|description|desc|details|ingredients)$/i };
      const head = rows[0].map(x => x.trim()); const idx = {};
      for (const k in H) idx[k] = head.findIndex(x => H[k].test(x));
      const hasHead = idx.name >= 0 || idx.price >= 0 || idx.cat >= 0;
      let body = rows;
      if (hasHead) { body = rows.slice(1); if (idx.name < 0) idx.name = head.findIndex((x, i) => i !== idx.cat && i !== idx.price && i !== idx.desc); }
      else { Object.assign(idx, { cat: 0, name: 1, price: 2, desc: 3 }); if (rows[0].length === 3 && isNaN(parseFloat(AR_DIG(rows[0][2])))) {} }
      if (!hasHead && rows[0].length < 2) return DS.toast('يجب أن يحتوي الملف على عمودي الصنف والسعر على الأقل', true);
      const out = [], by = new Map(); let items = 0, cut = 0, bad = 0, lastCat = '';
      const cap = (s, n) => { s = String(s || '').trim(); if (s.length > n) { cut++; return s.slice(0, n); } return s; };
      for (const r of body) {
        const name = cap(r[idx.name], 70); if (!name) continue;
        let cat = idx.cat >= 0 ? cap(r[idx.cat], 50) : ''; if (!cat) cat = lastCat || (isAr(name) ? 'الأصناف' : 'Menu'); lastCat = cat;
        const raw = idx.price >= 0 ? AR_DIG(r[idx.price] || '').replace(/[^\d.]/g, '') : ''; const price = raw === '' ? '' : Number(raw); if (price === '' || isNaN(price)) bad++;
        const key = cat.toLowerCase(); let g = by.get(key);
        if (!g) { g = { category: i18nVal(cat), items: [] }; by.set(key, g); out.push(g); }
        g.items.push({ name: i18nVal(name), price: price === '' || isNaN(price) ? '' : price, description: i18nVal(cap(idx.desc >= 0 ? r[idx.desc] : '', 140)) }); items++;
      }
      if (!items) return DS.toast('لم يتم العثور على أصناف في الملف. تحقق من عمود الصنف', true);
      const had = D.menu.length;
      const msg = `هيتضاف ${out.length} قسم و ${items} صنف من الملف.` + (had ? `\nالمنيو الحالي فيه ${had} قسم — الأقسام بنفس الاسم هتتدمج والباقي هيتضاف في الآخر.` : '') + (bad ? `\n⚠ ${bad} صنف بدون سعر صالح (يمكنك استكماله لاحقاً).` : '') + (cut ? `\n⚠ ${cut} نص اتقص لأنه أطول من الحد المسموح.` : '') + '\n\nمتابعة؟';
      if (!confirm(msg)) return;
      for (const g of out) { const ex = D.menu.find(c => ['ar', 'en'].some(l => g.category[l] && sameName(c.category, g.category[l]))); if (ex) (ex.items = ex.items || []).push(...g.items); else D.menu.push(g); }
      markDirty(); redraw('menu'); refreshScore(); DS.toast(`تم استيراد ${items} صنف في ${out.length} قسم. راجعها ثم اضغط حفظ`);
    } catch (e) { DS.toast('تعذّر قراءة الملف: ' + (e.message || e), true); }
  }

  // ---------- events ----------
  root.addEventListener('input', e => {
    const t = e.target, path = t.dataset.path; if (!path) return;
    const ty = t.dataset.ty; let v;
    if (ty === 'i18n') { let ob = getP(D, path); if (!ob || typeof ob !== 'object') { ob = {}; setP(D, path, ob); } ob[cur] = t.value; const c = $(`[data-cnt="${path}"]`, root); if (c) c.textContent = `${t.value.length}/${t.maxLength}`; if (t.dataset.html) { const fr = $(`iframe[data-prev="${path}"]`, root); if (fr) fr.srcdoc = `<!doctype html><meta charset="utf-8"><body dir="${cur === 'ar' ? 'rtl' : 'ltr'}" style="font:15px/1.8 system-ui,sans-serif;margin:14px;color:#222">${t.value}`; } }
    else { v = ty === 'num' ? (t.value === '' ? '' : Number(t.value)) : ty === 'bool' ? t.checked : t.value; setP(D, path, v); }
    markDirty(); refreshScore();
    if (/^events\.\d+\.repeat$/.test(path)) { const ev = D.events[+path.split('.')[1]]; if (t.value === 'weekly') { if (ev.weekday == null || ev.weekday === '') ev.weekday = 5; } else { delete ev.repeat; } redraw('events'); }
    if (/^events\.\d+\.tickets\.\d+\.type$/.test(path)) redraw('events');   // a table has a head count, a ticket does not
    if (/^rooms\.\d+\.(type|price|guests|size)/.test(path)) { const i = path.split('.')[1], rh = $(`.room:nth-child(${+i + 1}) .rh div`, root); if (rh) { const r = D.rooms[i]; rh.innerHTML = `<b>${esc(tr(r.type) || 'غرفة جديدة')}</b><small>${r.price ? Number(r.price).toLocaleString('en') + ' EGP / ليلة' : 'لم يُحدد السعر'}${r.guests ? ` · ${r.guests} ضيف` : ''}${r.size ? ` · ${esc(r.size)}` : ''}</small>`; } }
  });
  root.addEventListener('input', e => {
    const el = e.target; if (!el.classList || !el.classList.contains('amq')) return;
    const q = el.value.trim().toLowerCase(), f = el.closest('.edf-in'); let any = false;
    $$('.amg:not(.amcu)', f).forEach(g => { let v = 0; $$('.amt', g).forEach(t => { const m = !q || t.dataset.q.includes(q); t.hidden = !m; if (m) v++; }); g.hidden = !v; if (v) any = true; });
    const no = $('.amno', f); if (no) no.hidden = any || !q;
  });
  root.addEventListener('keydown', e => {
    if (e.target.classList.contains('tin') && (e.key === 'Enter' || e.key === ',' || e.key === '،')) { e.preventDefault(); const el = e.target, v = el.value; el.value = ''; addTag(el.dataset.tk, v); }
    if (e.key === 'Enter' && e.target.classList.contains('ur')) { e.preventDefault(); $('[data-act=gadd]', root).click(); }
  });
  root.addEventListener('focusout', e => { const el = e.target; if (el.classList && el.classList.contains('tin') && el.value.trim()) { const v = el.value; el.value = ''; addTag(el.dataset.tk, v); } });
  function addTag(k, v) { v = String(v).trim().replace(/[,،]+$/, ''); if (!v) return; const ob = D[k] || (D[k] = {}); const a = ob[cur] || (ob[cur] = []); if (!a.includes(v)) a.push(v); markDirty(); redraw(k); $(`.edf[data-f="${k}"] .tin`, root)?.focus(); refreshScore(); }
  root.addEventListener('change', async e => {
    const t = e.target;
    if (t.matches('input[data-csv]')) { const f = t.files[0]; t.value = ''; if (f) importMenuCsv(f); return; }
    if (t.matches('input[data-simg]')) { const k = t.dataset.simg, f = t.files[0]; t.value = ''; if (!f) return; try { DS.toast('جاري رفع الصورة…'); const { url } = await DS.api('/upload', { method: 'POST', body: { image: await DS.compressImage(f) } }); D[k] = url; markDirty(); redraw(k); DS.toast('تم رفع الصورة ✓'); } catch (er) { DS.toast(er.message, true); } return; }
    if (t.matches('input[data-miimgf]')) { const [i, j] = (t.dataset.at || '').split('.').map(Number), f = t.files[0]; t.value = ''; if (!f || isNaN(i)) return; try { DS.toast('جاري رفع الصورة…'); const { url } = await DS.api('/upload', { method: 'POST', body: { image: await DS.compressImage(f) } }); D.menu[i].items[j].image = url; markDirty(); redraw('menu'); DS.toast('تم رفع الصورة ✓'); } catch (er) { DS.toast(er.message, true); } return; }
    if (t.matches('#gal input[type=file]')) { const fs = [...t.files]; t.value = ''; upload(fs); }
    if (t.matches('.pkimg input[type=file]')) { const i = t.dataset.i, f = t.files[0]; t.value = ''; if (!f) return; try { DS.toast('جاري رفع الصورة…'); const { url } = await DS.api('/upload', { method: 'POST', body: { image: await DS.compressImage(f) } }); D.packages[i].image = url; markDirty(); redraw('packages'); } catch (er) { DS.toast(er.message, true); } return; }
    if (t.matches('.rimg:not(.pkimg) input[type=file]')) { const i = t.dataset.i, f = t.files[0]; t.value = ''; if (!f) return; try { DS.toast('جاري رفع الصورة…'); const { url } = await DS.api('/upload', { method: 'POST', body: { image: await DS.compressImage(f) } }); D.rooms[i].image = url; markDirty(); redraw('rooms'); } catch (er) { DS.toast(er.message, true); } }
    if (t.dataset.act === 'rmode') { rangeMode = t.checked; anchor = null; redraw('unavailableDates'); }
  });
  // drag & drop: files onto the gallery, reorder thumbnails
  let dragI = null;
  root.addEventListener('dragstart', e => { const g = e.target.closest('.gi'); if (g) { dragI = +g.dataset.i; e.dataTransfer.effectAllowed = 'move'; } });
  root.addEventListener('dragover', e => { if (e.target.closest('#gal')) { e.preventDefault(); if (e.dataTransfer.types.includes('Files')) e.target.closest('.drop,#gal')?.classList.add('over'); } });
  root.addEventListener('dragleave', e => { $$('.over', root).forEach(x => x.classList.remove('over')); });
  root.addEventListener('drop', e => {
    const gal = e.target.closest('#gal'); if (!gal) return; e.preventDefault(); $$('.over', root).forEach(x => x.classList.remove('over'));
    if (e.dataTransfer.files && e.dataTransfer.files.length) { upload([...e.dataTransfer.files].filter(f => /^image\//.test(f.type))); return; }
    const to = e.target.closest('.gi'); if (to != null && dragI != null) { const j = +to.dataset.i; D.gallery.splice(j, 0, D.gallery.splice(dragI, 1)[0]); dragI = null; markDirty(); redraw('gallery'); refreshScore(); }
  });
  // ---------- auto-translation: every translatable value -> all site languages ----------
  const filled = v => Array.isArray(v) ? v.some(x => String(x || '').trim()) : !!String(v || '').trim();
  const NAME_TYPES = new Set(['hotel', 'restaurant', 'nightlife', 'photographer']);   // proper names: same name, other letters — never translated by meaning
  function holders(out) {
    const hs = [];
    for (const f of spec.sections.flatMap(x => x.f)) if (f.kind === 'i18n' || f.kind === 'tags') hs.push({ o: out, k: f.k, path: f.k, list: f.kind === 'tags', name: f.k === 'name' && f.kind === 'i18n' && NAME_TYPES.has(o.type) });
    (out.itinerary || []).forEach((r, i) => ['title', 'description'].forEach(k => hs.push({ o: r, k, path: `itinerary.${i}.${k}`, list: false })));
    (out.menu || []).forEach((c, i) => { hs.push({ o: c, k: 'category', path: `menu.${i}.category`, list: false }); (c.items || []).forEach((it, j) => ['name', 'description'].forEach(k => hs.push({ o: it, k, path: `menu.${i}.items.${j}.${k}`, list: false }))); });
    (out.events || []).forEach((ev, i) => { ['title', 'lineup', 'description', 'dressCode'].forEach(k => hs.push({ o: ev, k, path: `events.${i}.${k}`, list: false })); (ev.tickets || []).forEach((tk, j) => ['name', 'perks'].forEach(k => hs.push({ o: tk, k, path: `events.${i}.tickets.${j}.${k}`, list: false }))); });
    (out.packages || []).forEach((pk, i) => ['name', 'perks'].forEach(k => hs.push({ o: pk, k, path: `packages.${i}.${k}`, list: false })));
    (out.rooms || []).forEach((r, i) => ['type', 'beds', 'description'].forEach(k => hs.push({ o: r, k, path: `rooms.${i}.${k}`, list: false })));
    return hs.filter(h => h.o[h.k] && typeof h.o[h.k] === 'object' && Object.values(h.o[h.k]).some(filled));
  }
  async function translateAll(out, progress) {
    const force = !!($('#retr', host) || {}).checked;                // "re-translate everything" overwrites translations that look wrong
    const jobs = {}, plan = [];                                      // jobs[lang] = Set(texts); plan = what to write back afterwards
    for (const h of holders(out)) {
      const v = h.o[h.k], orig = getP(ORIG, h.path) || {};
      const sl = filled(v[cur]) ? cur : ['ar', 'en', ...LANGS].find(l => filled(v[l]));                // the language this value was typed in
      const src = h.list ? (v[sl] || []).map(x => String(x).trim()).filter(Boolean) : String(v[sl]).trim();
      const same = JSON.stringify(orig[sl] ?? null) === JSON.stringify(h.list ? src : src);
      for (const L of LANGS) {
        if (L === sl) continue;
        const have = h.list ? (v[L] || []).length === src.length && src.length : filled(v[L]);
        if (have && same && !force) continue;                                  // unchanged and already translated -> keep (saves quota, keeps manual fixes)
        (jobs[L + (h.name ? '#n' : '')] ||= new Set()); (h.list ? src : [src]).filter(t => !(h.list && window.DS_AMEN && DS_AMEN.tr(t, sl, L))).forEach(t => jobs[L + (h.name ? '#n' : '')].add(t));
        plan.push({ h, L, src, sl });
      }
      if (h.list) v[sl] = src;
    }
    const langs = Object.keys(jobs); if (!langs.length) return;
    const maps = {}; let done = 0;
    await Promise.all(langs.map(async K => {
      const L = K.split('#')[0], isName = K.endsWith('#n');
      const bySrc = {};                                              // a text can come from different source languages -> translate per source language
      for (const t of jobs[K]) { const sl = plan.find(p => p.L === L && !!p.h.name === isName && (p.h.list ? p.src.includes(t) : p.src === t)).sl; (bySrc[sl] ||= []).push(t); }
      maps[K] = {};
      for (const [sl, texts] of Object.entries(bySrc)) { const r = await DS.translate(sl, L, texts, isName ? 'name' : undefined); texts.forEach((t, i) => { maps[K][t] = r[i]; }); }
      progress(`${++done}/${langs.length}`);
    }));
    for (const { h, L, src, sl } of plan) { const K = L + (h.name ? '#n' : ''); h.o[h.k][L] = h.list ? src.map(t => (window.DS_AMEN && DS_AMEN.tr(t, sl, L)) || (maps[K] || {})[t] || t) : maps[K][src]; }
  }
  // HTML bodies: translate ONLY the text nodes, then put the translated texts back into the same markup (tags, classes, styles, images untouched)
  const NO_TR = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA']);
  function htmlParts(html) {
    const doc = new DOMParser().parseFromString('<body>' + html, 'text/html'), nodes = [], w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { if (!n.nodeValue.trim()) continue; let p = n.parentNode, skip = false; while (p && p !== doc.body) { if (NO_TR.has(p.nodeName)) { skip = true; break; } p = p.parentNode; } if (!skip) nodes.push(n); }
    return { doc, nodes };
  }
  async function translateHtml(out, progress) {
    const force = !!($('#retr', host) || {}).checked;
    for (const f of spec.sections.flatMap(x => x.f).filter(x => x.kind === 'html')) {
      const v = out[f.k]; if (!v || typeof v !== 'object') continue;
      const sl = filled(v[cur]) ? cur : ['ar', 'en', ...LANGS].find(l => filled(v[l])); if (!sl) continue;
      const src = v[sl], same = ((getP(ORIG, f.k) || {})[sl]) === src;
      for (const L of LANGS) {
        if (L === sl || (filled(v[L]) && same && !force)) continue;              // unchanged and already translated -> keep
        const { doc, nodes } = htmlParts(src), texts = nodes.map(n => n.nodeValue.trim()), done = [];
        for (let i = 0; i < texts.length;) { let j = i, chars = 0; while (j < texts.length && j - i < 40 && chars + texts[j].length <= 12000) chars += texts[j++].length; if (j === i) j++; done.push(...await DS.translate(sl, L, texts.slice(i, j))); i = j; }
        nodes.forEach((n, k) => { const o2 = n.nodeValue; n.nodeValue = o2.match(/^\s*/)[0] + (done[k] || texts[k]) + o2.match(/\s*$/)[0]; });
        v[L] = doc.body.innerHTML; progress(L);
      }
    }
  }
  const A = {
    jump: b => { const t = $('#sec-' + b.dataset.id, host); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    back: () => { if (dirty && !confirm('توجد تعديلات غير محفوظة. هل تريد المغادرة دون حفظ؟')) return; window.onbeforeunload = null; o.onBack(); },
    cat: b => { const fl = spec.sections.flatMap(x => x.f).find(x => x.k === b.dataset.k); D[b.dataset.k] = fl && fl.num ? Number(b.dataset.v) : b.dataset.v; markDirty(); redraw(b.dataset.k); refreshScore(); },
    step: b => { const k = b.dataset.k; D[k] = Math.max(1, (Number(D[k]) || 0) + Number(b.dataset.d)); markDirty(); redraw(k); refreshScore(); },
    gpick: b => $('input[type=file]', b).click(),
    gdel: b => { D.gallery.splice(+b.dataset.i, 1); markDirty(); redraw('gallery'); refreshScore(); },
    gcover: b => { D.gallery.unshift(D.gallery.splice(+b.dataset.i, 1)[0]); markDirty(); redraw('gallery'); },
    gadd: () => { const i = $('.ur', root), u = i.value.trim(); if (!/^https?:\/\//i.test(u)) return DS.toast('يجب أن يبدأ الرابط بـ https://', true); D.gallery.push(u); markDirty(); redraw('gallery'); refreshScore(); },
    tdel: b => { D[b.dataset.k][cur].splice(+b.dataset.i, 1); markDirty(); redraw(b.dataset.k); refreshScore(); },
    amtog: b => {
      const A = window.DS_AMEN, k = b.dataset.k, o = A.items[+b.dataset.id], ob = D[k] || (D[k] = {}), nm = x => String(x || '').trim().toLowerCase();
      const on = !b.classList.contains('on');
      for (const L of A.langs) { let a = ob[L] || (ob[L] = []); if (on) { if (!a.some(x => nm(x) === nm(o.n[L]))) a.push(o.n[L]); } else ob[L] = a.filter(x => nm(x) !== nm(o.n[L])); }
      b.classList.toggle('on', on); const c = $(`.edf[data-f="${k}"] .amn b`, root); if (c) c.textContent = String((+c.textContent || 0) + (on ? 1 : -1));
      markDirty(); refreshScore();   // no full redraw: the search text and scroll position stay where they are
    },
    tpre: b => { const k = b.dataset.k, ob = D[k] || (D[k] = {}); for (const l of ['en', 'ar']) { const a = ob[l] || (ob[l] = []), v = b.dataset[l]; if (!a.includes(v)) a.push(v); } markDirty(); redraw(k); refreshScore(); },
    iadd: () => { D.itinerary.push({ time: '', title: {}, description: {} }); markDirty(); redraw('itinerary'); refreshScore(); },
    idel: b => { D.itinerary.splice(+b.dataset.i, 1); markDirty(); redraw('itinerary'); refreshScore(); },
    iup: b => { const i = +b.dataset.i; D.itinerary.splice(i - 1, 0, D.itinerary.splice(i, 1)[0]); markDirty(); redraw('itinerary'); },
    idn: b => { const i = +b.dataset.i; D.itinerary.splice(i + 1, 0, D.itinerary.splice(i, 1)[0]); markDirty(); redraw('itinerary'); },
    csvpick: b => { const i = b.parentNode.querySelector('input[data-csv]'); if (i) i.click(); },
    csvtpl: () => {
      const rows = [['القسم', 'الصنف', 'السعر', 'الوصف'], ['مشويات', 'كباب مشكل', '250', 'كباب وكفتة وريش مع أرز وسلطة'], ['مشويات', 'فراخ مشوية', '180', ''], ['Starters', 'Hummus', '60', 'Chickpea dip with tahini'], ['مشروبات', 'عصير ليمون', '45', '']];
      const csv = '\ufeff' + rows.map(r => r.map(c => /[",\n;]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(',')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'menu-template.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    },
    madd: () => { D.menu.push({ category: {}, items: [{ name: {}, price: '', description: {} }] }); markDirty(); redraw('menu'); refreshScore(); },
    mdel: b => { if (!confirm('حذف القسم وكل أصنافه؟')) return; D.menu.splice(+b.dataset.i, 1); markDirty(); redraw('menu'); refreshScore(); },
    mup: b => { const i = +b.dataset.i; D.menu.splice(i - 1, 0, D.menu.splice(i, 1)[0]); markDirty(); redraw('menu'); },
    mdn: b => { const i = +b.dataset.i; D.menu.splice(i + 1, 0, D.menu.splice(i, 1)[0]); markDirty(); redraw('menu'); },
    miadd: b => { D.menu[+b.dataset.i].items.push({ name: {}, price: '', description: {} }); markDirty(); redraw('menu'); refreshScore(); },
    midel: b => { D.menu[+b.dataset.i].items.splice(+b.dataset.j, 1); markDirty(); redraw('menu'); refreshScore(); },
    pick: b => {
      const path = b.dataset.path, ty = b.dataset.ty, opts = JSON.parse(b.dataset.opts), cur = getP(D, path);
      openSheet(b.dataset.title, opts, ty === 'num' ? (cur ?? opts[0][0]) : (cur || ''), val => {
        setP(D, path, ty === 'num' ? Number(val) : val);
        if (/^events\.\d+\.repeat$/.test(path)) { const ev = D.events[+path.split('.')[1]]; if (val === 'weekly') { if (ev.weekday == null || ev.weekday === '') ev.weekday = 5; } else delete ev.repeat; }
        markDirty(); refreshScore(); redraw('events');
      });
    },
    evadd: () => { D.events.push(EVENT_NEW()); open = new Set([D.events.length - 1]); markDirty(); redraw('events'); refreshScore(); },
    evdel: b => { if (!confirm('حذف هذه الحفلة وجميع تذاكرها؟ ستبقى الحجوزات السابقة محفوظة.')) return; D.events.splice(+b.dataset.i, 1); open = new Set(); markDirty(); redraw('events'); refreshScore(); },
    evdup: b => { const c = clone(D.events[+b.dataset.i]); c.id = uid('e'); (c.tickets || []).forEach(t => { t.id = uid('t'); }); c.date = ''; D.events.splice(+b.dataset.i + 1, 0, c); open = new Set([+b.dataset.i + 1]); markDirty(); redraw('events'); },
    tkadd: b => { D.events[+b.dataset.i].tickets.push({ id: uid('t'), type: 'ticket', name: {}, price: '', capacity: '', perks: {} }); markDirty(); redraw('events'); refreshScore(); },
    tkdel: b => { D.events[+b.dataset.i].tickets.splice(+b.dataset.j, 1); markDirty(); redraw('events'); refreshScore(); },
    pkadd: () => { D.packages.push(PKG_NEW()); open = new Set([D.packages.length - 1]); markDirty(); redraw('packages'); refreshScore(); },
    pkdel: b => { if (!confirm('حذف هذه الباقة؟ ستبقى الحجوزات السابقة محفوظة.')) return; D.packages.splice(+b.dataset.i, 1); open = new Set(); markDirty(); redraw('packages'); refreshScore(); },
    pkdup: b => { const c = clone(D.packages[+b.dataset.i]); c.id = uid('p'); D.packages.splice(+b.dataset.i + 1, 0, c); open = new Set([+b.dataset.i + 1]); markDirty(); redraw('packages'); },
    pkimg: b => { const inp = $('input[type=file]', b.parentNode); inp.dataset.i = b.dataset.i; inp.click(); },
    pkimgdel: b => { D.packages[+b.dataset.i].image = ''; markDirty(); redraw('packages'); },
    radd: () => { D.rooms.push(ROOM_NEW()); open = new Set([D.rooms.length - 1]); markDirty(); redraw('rooms'); refreshScore(); },
    rdel: b => { if (!confirm('حذف نوع الغرفة هذا؟')) return; D.rooms.splice(+b.dataset.i, 1); open = new Set(); markDirty(); redraw('rooms'); refreshScore(); },
    rdup: b => { const c = clone(D.rooms[+b.dataset.i]); D.rooms.splice(+b.dataset.i + 1, 0, c); open = new Set([+b.dataset.i + 1]); markDirty(); redraw('rooms'); },
    rtoggle: b => { const i = +b.dataset.i; open.has(i) ? open.delete(i) : open.add(i); b.closest('.room').classList.toggle('open', open.has(i)); },
    simg: b => { const inp = $(`input[data-simg="${b.dataset.k}"]`, b.parentNode); if (inp) inp.click(); },
    simgdel: b => { delete D[b.dataset.k]; markDirty(); redraw(b.dataset.k); },
    mico: b => { D.menu[+b.dataset.i].icon = b.dataset.ic; markDirty(); redraw('menu'); },
    miimg: b => { const inp = $('input[data-miimgf]', root); if (!inp) return; inp.dataset.at = b.dataset.i + '.' + b.dataset.j; inp.click(); },
    miimgdel: b => { delete D.menu[+b.dataset.i].items[+b.dataset.j].image; markDirty(); redraw('menu'); },
    rimg: b => { const inp = $('input[type=file]', b.parentNode); inp.dataset.i = b.dataset.i; inp.click(); },
    rimgdel: b => { D.rooms[+b.dataset.i].image = ''; markDirty(); redraw('rooms'); },
    tieradd: b => { (D.rooms[+b.dataset.i].childPricingTiers ||= []).push({ minAge: '', maxAge: '', fee: '' }); markDirty(); redraw('rooms'); },
    tierdel: b => { D.rooms[+b.dataset.i].childPricingTiers.splice(+b.dataset.j, 1); markDirty(); redraw('rooms'); },
    mon: b => { mon = new Date(mon.getFullYear(), mon.getMonth() + Number(b.dataset.d), 1); redraw('unavailableDates'); },
    dclear: () => { D.unavailableDates = []; markDirty(); redraw('unavailableDates'); },
    day: b => {
      const set = new Set(D.unavailableDates || []), d = b.dataset.d;
      if (rangeMode && anchor && anchor !== d) { let a = new Date(anchor), z = new Date(d); if (a > z) [a, z] = [z, a]; const block = !set.has(d); for (let x = new Date(a); x <= z; x.setDate(x.getDate() + 1)) { const k = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; block ? set.add(k) : set.delete(k); } anchor = null; }
      else if (rangeMode) { anchor = d; }
      else set.has(d) ? set.delete(d) : set.add(d);
      D.unavailableDates = [...set].sort(); markDirty(); redraw('unavailableDates');
    },
    save: async b => {
      const out = clone(item); Object.assign(out, D); delete out.gallery;
      out.image = D.gallery[0] || ''; out.images = D.gallery.slice();
      if (o.type === 'photographer') { out.image = D.image || ''; out.banner = D.banner || ''; out.packages = (D.packages || []).filter(pk => pk.price !== '' || hasText(pk.name)); out.packages.forEach(pk => { pk.name = pk.name || {}; pk.perks = pk.perks || {}; for (const k of ['name', 'perks']) for (const l of Object.keys(pk[k])) if (!String(pk[k][l]).trim()) delete pk[k][l]; }); }
      for (const [k, v] of Object.entries(out)) if (v && typeof v === 'object' && !Array.isArray(v)) { for (const l of Object.keys(v)) if (Array.isArray(v[l]) ? !v[l].length : !String(v[l] ?? '').trim()) delete v[l]; }
      if (out.rooms) out.rooms.forEach(r => { for (const k of ['type', 'beds', 'description']) { r[k] = r[k] || {}; for (const l of Object.keys(r[k])) if (!String(r[k][l]).trim()) delete r[k][l]; } });
      if (out.events) out.events.forEach(ev => { for (const k of ['title', 'lineup', 'description', 'dressCode']) { ev[k] = ev[k] || {}; for (const l of Object.keys(ev[k])) if (!String(ev[k][l]).trim()) delete ev[k][l]; } (ev.tickets || []).forEach(tk => { for (const k of ['name', 'perks']) { tk[k] = tk[k] || {}; for (const l of Object.keys(tk[k])) if (!String(tk[k][l]).trim()) delete tk[k][l]; } if (tk.type !== 'table') delete tk.seats; if (!(Number(tk.capacity) > 0)) delete tk.capacity; }); });
      if (out.coordinates && !(out.coordinates.lat && out.coordinates.lng)) delete out.coordinates;
      if (o.type === 'branch') { if (!out.lat || !out.lng) { delete out.lat; delete out.lng; } }
      const miss = [];
      if (!hasEnText(out[spec.nameKey])) miss.push(['الاسم', 'basic']);   // (any language: translation fills the rest)
      if (spec.price && !(out.price > 0)) miss.push(['السعر', null]);
      if (spec.imageReq !== false && !out.image) miss.push(['صورة الغلاف', 'photos']);
      if (spec.descReq !== false && !hasEnText(out.description)) miss.push(['النبذة القصيرة', 'desc']);
      (spec.need || []).forEach(([l, fn, sec]) => { if (!fn(out)) miss.push([l, sec]); });
      if (o.type === 'hotel' && !hasText(out.location)) miss.push(['الموقع', 'basic']);
      if (o.type === 'nightlife' && (out.events || []).some(ev => !hasEnText(ev.title) || !(ev.repeat === 'weekly' ? (Number(ev.weekday) >= 0 && Number(ev.weekday) <= 6 && ev.weekday !== '') : /^\d{4}-\d{2}-\d{2}$/.test(ev.date || '')) || !(ev.tickets || []).length || (ev.tickets || []).some(tk => !hasEnText(tk.name) || !(Number(tk.price) > 0)))) miss.push(['اسم وتاريخ كل حفلة + اسم وسعر كل تذكرة', 'events']);
      if (o.type === 'photographer' && (!out.image || !(out.packages || []).length || out.packages.some(pk => !hasEnText(pk.name) || !(Number(pk.price) > 0)))) miss.push(['الصورة الشخصية + باقة واحدة على الأقل باسم وسعر', 'packages']);
      if (o.type === 'transfer' && !(out.capacity > 0)) miss.push(['عدد الركاب', 'basic']);
      if (o.type === 'hotel' && (out.rooms || []).some(r => !hasText(r.type) || !(r.price > 0))) miss.push(['اسم وسعر كل غرفة', 'rooms']);
      if (miss.length) { DS.toast('ناقص: ' + miss.map(x => x[0]).join('، '), true); const t = miss.find(x => x[1]); (t ? $('#sec-' + t[1], host) : $('#edside', host))?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      b.disabled = true; const old = b.textContent;
      try {
        b.textContent = 'جاري الترجمة…';
        try { await translateAll(out, (n) => { b.textContent = `جاري الترجمة… (${n})`; }); await translateHtml(out, (l) => { b.textContent = `جاري ترجمة النص… (${l})`; }); }
        catch (e) { if (!confirm('الترجمة التلقائية فشلت: ' + (e.message || e) + '\n\nتحفظ النص بلغته الأصلية بس؟ (باقي اللغات هتفضل ناقصة)')) { DS.toast('تم إلغاء الحفظ — فشلت الترجمة: ' + (e.message || e), true); b.disabled = false; b.textContent = old; return; } }
        b.textContent = 'جاري الحفظ…';
        if (o.beforeSave) await o.beforeSave(out, host); await o.save(out); dirty = false; window.onbeforeunload = null; DS.toast('تم الحفظ ✓'); o.onDone ? o.onDone(out) : o.onBack(); }
      catch (e) { DS.toast(e.message || 'تعذّر الحفظ', true); b.disabled = false; b.textContent = old; }
    },
  };
  root.addEventListener('click', e => { if (e.target.tagName === 'INPUT' && e.target.type === 'file') return; const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'INPUT') return; const f = A[b.dataset.act]; if (f) { e.stopPropagation(); f(b, e); } });
  window.onbeforeunload = () => dirty ? 'توجد تعديلات غير محفوظة' : undefined;
  const appEl = document.getElementById('app'); if (appEl) appEl.classList.add('app-ed');   // the editor gets the full width (no right panel)
  window.scrollTo(0, 0);
};
})();
