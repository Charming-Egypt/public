/* Discover Sharm — www only: every detail page except the photographer's, built on the owner's reference mock-up:
   gallery slider that passes behind a sticky booking card, title card, section cards, header title that turns into section tabs.
   Loaded after booking.js / frontend.js and BEFORE router.js, so the router wraps these renderers. Booking, reviews,
   favourites, date picker and guests dialog are the existing ones. */
(function () {
  'use strict';
  var doc = document, current = null;

  var TXT = {
    about: ['About', 'عن المكان', 'Описание', 'Überblick', 'Informazioni', 'Hakkında'],
    map: ['Map', 'الخريطة', 'Карта', 'Karte', 'Mappa', 'Harita'],
    rooms: ['Rooms', 'الغرف', 'Номера', 'Zimmer', 'Camere', 'Odalar'],
    infra: ['Infrastructure', 'المرافق', 'Инфраструктура', 'Ausstattung', 'Servizi', 'Olanaklar'],
    food: ['Food', 'الأكل والشرب', 'Питание', 'Verpflegung', 'Ristorazione', 'Yeme içme'],
    vibe: ['Vibe', 'أجواء المكان', 'Атмосфера', 'Atmosphäre', 'Atmosfera', 'Atmosfer'],
    docs: ['Docs', 'الملفات', 'Документы', 'Dokumente', 'Documenti', 'Belgeler'],
    reviews: ['Reviews', 'التقييمات', 'Отзывы', 'Bewertungen', 'Recensioni', 'Yorumlar'],
    program: ['Schedule', 'البرنامج', 'Программа', 'Programm', 'Programma', 'Program'],
    included: ['Included', 'يشمل', 'Включено', 'Inklusive', 'Incluso', 'Dahil'],
    hotel: ['Hotel', 'فندق', 'Отель', 'Hotel', 'Hotel', 'Otel'],
    trip: ['Tour', 'رحلة', 'Тур', 'Tour', 'Tour', 'Tur'],
    share: ['Share', 'مشاركة', 'Поделиться', 'Teilen', 'Condividi', 'Paylaş'],
    contact: ['Contact me', 'تواصل معايا', 'Связаться', 'Kontakt', 'Contattami', 'Bana ulaşın'],
    save: ['Add to favorites', 'أضف للمفضلة', 'В избранное', 'Merken', 'Salva', 'Favorilere ekle'],
    copy: ['Copy link', 'نسخ الرابط', 'Копировать ссылку', 'Link kopieren', 'Copia link', 'Bağlantıyı kopyala'],
    cont: ['Continue', 'متابعة', 'Продолжить', 'Weiter', 'Continua', 'Devam'],
    openMaps: ['Open in Maps', 'افتح في الخرايط', 'Открыть в картах', 'In Karten öffnen', 'Apri in Mappe', 'Haritada aç'],
    more: ['More details', 'تفاصيل أكتر', 'Подробнее', 'Mehr Details', 'Più dettagli', 'Detaylar'],
    choose: ['Choose room', 'اختار الغرفة', 'Выбрать', 'Zimmer wählen', 'Scegli', 'Odayı seç'],
    chosen: ['Selected', 'مختارة', 'Выбрано', 'Ausgewählt', 'Selezionata', 'Seçildi'],
    checkin: ['Check-in', 'الوصول', 'Заезд', 'Anreise', 'Arrivo', 'Giriş'],
    checkout: ['Check-out', 'المغادرة', 'Выезд', 'Abreise', 'Partenza', 'Çıkış'],
    guests: ['Guests', 'الأفراد', 'Гости', 'Gäste', 'Ospiti', 'Misafir'],
    nights: ['Nights', 'الليالي', 'Ночей', 'Nächte', 'Notti', 'Gece'],
    roomsN: ['Rooms', 'عدد الغرف', 'Номеров', 'Zimmer', 'Camere', 'Oda'],
    roomType: ['Room type', 'نوع الغرفة', 'Тип номера', 'Zimmertyp', 'Tipo camera', 'Oda tipi'],
    date: ['Date', 'التاريخ', 'Дата', 'Datum', 'Data', 'Tarih'],
    duration: ['Duration', 'المدة', 'Длительность', 'Dauer', 'Durata', 'Süre'],
    schedule: ['Schedule', 'المواعيد', 'Расписание', 'Termine', 'Frequenza', 'Sıklık'],
    category: ['Category', 'الفئة', 'Категория', 'Kategorie', 'Categoria', 'Kategori'],
    meeting: ['Meeting point', 'نقطة التجمع', 'Место встречи', 'Treffpunkt', 'Punto d’incontro', 'Buluşma noktası'],
    rating: ['Rating', 'التقييم', 'Рейтинг', 'Bewertung', 'Valutazione', 'Puan'],
    address: ['Address', 'العنوان', 'Адрес', 'Adresse', 'Indirizzo', 'Adres'],
    size: ['Size', 'المساحة', 'Площадь', 'Größe', 'Superficie', 'Boyut'],
    maxGuests: ['Maximum guests', 'أقصى عدد', 'Макс. гостей', 'Max. Gäste', 'Max ospiti', 'Maks. misafir'],
    pool: ['Pool & beach', 'المسبح والشاطئ', 'Бассейн и пляж', 'Pool & Strand', 'Piscina e spiaggia', 'Havuz ve plaj'],
    well: ['Sport & wellness', 'الرياضة والصحة', 'Спорт и здоровье', 'Sport & Wellness', 'Sport e benessere', 'Spor ve sağlık'],
    kids: ['Children', 'الأطفال', 'Детям', 'Kinder', 'Bambini', 'Çocuklar'],
    fun: ['Entertainment', 'الترفيه', 'Развлечения', 'Unterhaltung', 'Intrattenimento', 'Eğlence'],
    services: ['Hotel services', 'خدمات الفندق', 'Услуги отеля', 'Hotelservice', 'Servizi hotel', 'Otel hizmetleri'],
    vBeach: ['Beach vacation', 'إجازة بحر', 'Пляжный отдых', 'Strandurlaub', 'Vacanza al mare', 'Plaj tatili'],
    vFamily: ['Family vacation', 'إجازة عائلية', 'Семейный отдых', 'Familienurlaub', 'Vacanza in famiglia', 'Aile tatili'],
    vSpa: ['Relax & spa', 'استجمام وسبا', 'Релакс и спа', 'Entspannung & Spa', 'Relax e spa', 'Dinlenme ve spa'],
    vFun: ['Entertainment', 'ترفيه وسهر', 'Развлечения', 'Unterhaltung', 'Divertimento', 'Eğlence'],
    transfer: ['Transfer', 'انتقالات', 'Трансфер', 'Transfer', 'Transfer', 'Transfer'],
    restaurant: ['Restaurant', 'مطعم', 'Ресторан', 'Restaurant', 'Ristorante', 'Restoran'],
    cafe: ['Café', 'كافيه', 'Кафе', 'Café', 'Caffè', 'Kafe'],
    night: ['Nightlife', 'سهرات', 'Ночная жизнь', 'Nachtleben', 'Vita notturna', 'Gece hayatı'],
    place: ['Destination', 'وجهة', 'Место', 'Reiseziel', 'Destinazione', 'Yer'],
    article: ['Guide', 'دليل', 'Гид', 'Ratgeber', 'Guida', 'Rehber'],
    features: ['Features', 'المميزات', 'Особенности', 'Merkmale', 'Caratteristiche', 'Özellikler'],
    vehicle: ['Vehicle', 'العربية', 'Транспорт', 'Fahrzeug', 'Veicolo', 'Araç'],
    capacity: ['Seats', 'عدد المقاعد', 'Мест', 'Plätze', 'Posti', 'Koltuk'],
    oneWay: ['One way', 'اتجاه واحد', 'В одну сторону', 'Einfache Fahrt', 'Sola andata', 'Tek yön'],
    menu: ['Menu', 'المنيو', 'Меню', 'Speisekarte', 'Menù', 'Menü'],
    events: ['Events', 'الحفلات', 'События', 'Events', 'Eventi', 'Etkinlikler'],
    cuisine: ['Cuisine', 'المطبخ', 'Кухня', 'Küche', 'Cucina', 'Mutfak'],
    hours: ['Opening hours', 'المواعيد', 'Часы работы', 'Öffnungszeiten', 'Orari', 'Çalışma saatleri'],
    phone: ['Phone', 'التليفون', 'Телефон', 'Telefon', 'Telefono', 'Telefon'],
    level: ['Price level', 'مستوى السعر', 'Уровень цен', 'Preisniveau', 'Fascia di prezzo', 'Fiyat düzeyi'],
    call: ['Call', 'اتصال', 'Позвонить', 'Anrufen', 'Chiama', 'Ara'],
    dir: ['Directions', 'الاتجاهات', 'Маршрут', 'Route', 'Indicazioni', 'Yol tarifi'],
    author: ['Author', 'الكاتب', 'Автор', 'Autor', 'Autore', 'Yazar'],
    readTime: ['Reading time', 'مدة القراءة', 'Время чтения', 'Lesezeit', 'Lettura', 'Okuma süresi'],
    moreArticles: ['More guides', 'مقالات تانية', 'Ещё статьи', 'Mehr Artikel', 'Altri articoli', 'Diğer yazılar'],
    morePlaces: ['More places', 'أماكن تانية', 'Другие места', 'Weitere Orte', 'Altri luoghi', 'Diğer yerler'],
    allArticles: ['All guides', 'كل المقالات', 'Все статьи', 'Alle Artikel', 'Tutti gli articoli', 'Tüm yazılar']
  };
  var LANGS = ['en', 'ar', 'ru', 'de', 'it', 'tr'];
  function L(k) { var i = LANGS.indexOf(I18N.get()); return TXT[k][i < 0 ? 0 : i]; }
  var E = function (v) { return esc(String(v == null ? '' : v)); };

  function svg(p, w) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var I = {
    star: svg('<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>'),
    share: svg('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 3.9M15.4 6.5l-6.8 3.9"/>', 2.2),
    phone: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.5 2.1L8 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2z"/>', 2.2),
    add: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 8v8M8 12h8"/>', 2.2),
    ext: svg('<path d="M15 3h6v6M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>', 2.2),
    copy: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
    check: svg('<path d="M20 6 9 17l-5-5"/>', 3),
    prev: svg('<path d="M19 12H5M12 19l-7-7 7-7"/>', 2.4),
    next: svg('<path d="M5 12h14M12 5l7 7-7 7"/>', 2.4),
    cal: svg('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
    smile: svg('<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>'),
    moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
    bed: svg('<path d="M3 10h18M5 10V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 18v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5M7 18v2M17 18v2"/>'),
    door: svg('<path d="M4 21h16M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M14 12h.01"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    tag: svg('<path d="M3 12V3h9l9 9-9 9-9-9z"/><path d="M7.5 7.5h.01"/>'),
    pin: svg('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>'),
    file: svg('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>')
  };

  /* ---------- shared blocks ---------- */
  function cells(imgs) {
    // mock-up rhythm: one photo, two photos, one tall + two small, repeat
    var out = [], i = 0, k = 0, rhythm = [1, 2, 3];
    while (i < imgs.length) {
      var n = Math.min(rhythm[k++ % 3], imgs.length - i), h = '';
      for (var j = 0; j < n; j++, i++) h += '<div class="mk-cell" data-photo="' + i + '"><img alt="" src="' + E(getImageUrl(imgs[i])) + '" referrerpolicy="no-referrer"></div>';
      out.push('<div class="mk-slide"><div class="mk-grid mk-grid-' + n + '">' + h + '</div></div>');
    }
    return out.join('');
  }
  function gallery(imgs) {
    return '<div class="mk-stage"><div class="mk-track">' + cells(imgs) + '</div>' +
      '<button type="button" class="mk-arrow mk-arrow--prev" aria-label="Previous">' + I.prev + '</button>' +
      '<button type="button" class="mk-arrow mk-arrow--next" aria-label="Next">' + I.next + '</button></div>';
  }
  function titleCard(x, name, crumbs, noFav) {
    var fav = (state.favorites || []).indexOf(x.id) >= 0;
    return '<section class="mk-card mk-title-card"><div class="mk-bc">' + crumbs.map(function (c) { return E(c); }).join(' <span>•</span> ') + ' <span>•</span> <span class="mk-current">' + E(name) + '</span></div>' +
      '<h1 class="mk-h1">' + E(name) + (hasRating(x) ? I.star + '<b>' + ratingNum(x) + '</b>' : '') + '</h1>' +
      '<div class="mk-actions">' +
      '<button type="button" class="mk-act" data-a="share">' + I.share + E(L('share')) + '</button>' +
      (noFav ? '' : '<button type="button" class="mk-act ds-fav' + (fav ? ' is-on' : '') + '" data-fav="' + E(x.id) + '" data-a="fav" aria-pressed="' + fav + '">' + I.add + E(L('save')) + '</button>') +
      '</div></section>';
  }
  function section(id, title, body) { return '<section class="mk-card mk-sec" id="' + id + '"><h2 class="mk-sec-title">' + E(title) + '</h2>' + body + '</section>'; }
  function facts(rows) { return '<dl class="mk-about-grid">' + rows.filter(function (r) { return r[1] !== '' && r[1] != null; }).map(function (r) { return '<div><dt>' + E(r[0]) + ':</dt><dd>' + E(r[1]) + '</dd></div>'; }).join('') + '</dl>'; }
  function checks(list) { return '<div class="mk-checks">' + list.map(function (a) { return '<div class="mk-check">' + I.check + E(a) + '</div>'; }).join('') + '</div>'; }
  function tabbed(groups) {   // [[label, html]]
    return '<div class="mk-tabs" role="tablist">' + groups.map(function (g, i) { return '<button type="button" role="tab" class="mk-tab' + (i ? '' : ' is-active') + '" data-tab="' + i + '">' + E(g[0]) + '</button>'; }).join('') + '</div>' +
      groups.map(function (g, i) { return '<div class="mk-panel"' + (i ? ' hidden' : '') + '>' + g[1] + '</div>'; }).join('');
  }
  function mapBlock(x, query, info) {
    var c = x.coordinates, q = c && c.lat && c.lng ? c.lat + ',' + c.lng : query;
    return '<div class="mk-map"><iframe title="' + E(L('map')) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=' + encodeURIComponent(q) + '&output=embed&hl=' + I18N.get() + '"></iframe>' +
      '<a class="mk-map-open" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q) + '">' + E(L('openMaps')) + I.ext + '</a></div>' +
      '<div class="mk-map-info">' + info + '</div>';
  }
  function reviewsBlock(kind, id) {
    return section('mk-reviews', L('reviews'),
      '<div class="rating-summary-block"><div class="rating-summary-score"><p class="rating-summary-number" id="' + kind + 'RatingSummary">–</p><div class="text-gold-500 text-sm" id="' + kind + 'RatingStars"></div><p class="rating-summary-count" id="' + kind + 'RatingCount"></p></div><div class="rating-bar-chart" id="' + kind + 'RatingBars"></div></div>' +
      '<button type="button" class="mk-btn-info" data-a="review">' + E(t('writeReviewBtn')) + '</button><div class="space-y-3 mk-reviews-list" id="' + kind + 'ReviewsList"></div>');
  }
  function docsBlock(x) {
    var d = (x.docs || []).filter(function (f) { return f && /^https:\/\//.test(f.url); });
    return d.length ? section('mk-docs', L('docs'), '<div class="mk-docs">' + d.map(function (f) { return '<a class="mk-doc" target="_blank" rel="noopener" href="' + E(f.url) + '">' + I.file + E(f.title || f.url) + '</a>'; }).join('') + '</div>') : '';
  }
  function field(label, value, icon, action) {
    var tag = action ? 'button type="button" data-a="' + action + '"' : 'div';
    return '<div class="mk-field' + (String(value).length > 14 ? ' is-wide' : '') + '"><div class="mk-field__label">' + E(label) + '</div><' + tag + ' class="mk-field__box"><span class="mk-field__val" title="' + E(value) + '">' + E(value) + '</span>' + icon + '</' + (action ? 'button' : 'div') + '></div>';
  }
  // booking is on for an item in full mode, or in hybrid mode when its owner has activated it
  function canBook(x) { return !guideOn() || dsBookable(x && x.id); }
  function cardHead(name) { return '<div class="mk-bk-title" title="' + E(name) + '">' + E(name) + '</div>'; }
  function icoBtn(action, icon) { return '<button type="button" class="mk-ico" data-a="' + action + '" aria-label="' + E(L(action)) + '" title="' + E(L(action)) + '">' + icon + '</button>'; }
  function cardActions(main, side) { return '<div class="mk-bk-actions">' + (side || icoBtn('copy', I.copy)) + main + icoBtn('share', I.share) + '</div>'; }
  function mainBtn(action, label) { return '<button type="button" class="mk-continue" data-a="' + action + '">' + E(label) + '</button>'; }
  function bookingCard(name, fields, price) {
    return '<aside class="mk-aside"><div class="mk-booking">' + cardHead(name) + '<div class="mk-fields">' + fields + '</div><div class="mk-price">' + price + '</div>' +
      cardActions(mainBtn('book', L('cont'))) + '</div></aside>';
  }
  // first whole sentence that is short enough for the card; the full text is in the About section
  function shortText(list) {
    for (var i = 0; i < list.length; i++) {
      var s = String(list[i] || '').replace(/\s+/g, ' ').trim();
      if (!s) continue;
      if (s.length <= 120) return s;
      var first = s.match(/^.*?[.!؟?](?=\s|$)/);
      if (first && first[0].length <= 120) return first[0];
    }
    return '';
  }
  // the item's own way to reach it (never a "contact us")
  function callBtn(phone) { var tel = String(phone || '').replace(/[^\d+]/g, ''); return tel ? '<a class="mk-continue" href="tel:' + E(tel) + '">' + E(L('call')) + '</a>' : ''; }
  // same card when the item cannot be booked: facts about the item itself, no dates, guests or price
  function infoCard(x, name, facts4, tags, o) {
    o = o || {};
    var text = shortText([o.text, loc(x.tagline), loc(x.description), loc(x.fullDescription)]);
    var rows = facts4.filter(function (f) { return f[1] !== '' && f[1] != null; }).slice(0, 4);
    // a half-width box left alone takes the whole row
    var half = rows.filter(function (f) { return String(f[1]).length <= 14; });
    var lone = half.length % 2 ? half[half.length - 1] : null;
    return '<aside class="mk-aside"><div class="mk-booking mk-booking--info">' + cardHead(name) +
      (text ? '<p class="mk-bk-text">' + E(text) + '</p>' : '') +
      '<div class="mk-fields">' + rows.map(function (f) { var h = field(f[0], f[1], f[2], f[3]); return f === lone ? h.replace('class="mk-field"', 'class="mk-field is-wide"') : h; }).join('') + '</div>' +
      '<div class="mk-bk-tags">' + (tags || []).filter(Boolean).slice(0, 4).map(function (g) { return '<span class="mk-badge">' + E(g) + '</span>'; }).join('') + '</div>' +
      cardActions(o.main || '', o.side) + '</div></aside>';
  }

  /* ---------- hotel ---------- */
  function guestsText() { return String(state.guests.adults + (state.guests.children || 0)); }
  // free-text amenities (older data) that are not in the standard list
  function guessGroup(a) {
    var n = String(a).toLowerCase();
    if (/pool|beach|مسبح|شاطئ/.test(n)) return 'pool';
    if (/spa|gym|fitness|massage|سبا|صالة رياضية|مساج/.test(n)) return 'well';
    if (/breakfast|restaurant|\bbar\b|buffet|all inclusive|إفطار|افطار|مطعم|بوفيه/.test(n)) return 'food';
    if (/kids|children|أطفال|اطفال/.test(n)) return 'kids';
    return 'general';
  }
  function amenityGroups(list) {
    var out = {};
    list.forEach(function (a) { var o = window.DS_AMEN && DS_AMEN.find(a), g = o ? o.g : guessGroup(a); (out[g] = out[g] || []).push(a); });
    return out;
  }
  function hotelHtml(h, roomIdx) {
    var guide = !canBook(h), rooms = h.rooms || [], room = rooms[roomIdx];
    var imgs = (h.images && h.images.length ? h.images : [h.image]).filter(Boolean);
    var cat = h.category ? hotels.categoryLabel(h.category) : '';
    var G = amenityGroups(h.amenities || []);
    var secs = [], nav = [];
    function add(id, label, body) { secs.push(section(id, label, body)); nav.push([id, label]); }

    add('mk-about', L('about'), '<p class="mk-about-text">' + E(h.fullDescription || h.description || '') + '</p>' +
      facts([[L('category'), cat], [L('rating'), hasRating(h) ? ratingNum(h) : ''], [L('roomsN'), rooms.length || ''], [L('address'), h.location]]));
    if (h.location || h.coordinates) add('mk-map-sec', L('map'), mapBlock(h, h.name + ', ' + h.location, (cat ? '<p><b>' + E(L('category')) + ': ' + E(cat) + '</b></p>' : '') + '<p>' + E(h.location || '') + '</p>'));
    if (rooms.length) add('mk-rooms', L('rooms'), rooms.map(function (r, i) {
      var pics = (r.images && r.images.length ? r.images : [r.image]).filter(Boolean), am = r.amenities || [];
      return '<div class="mk-room' + (!guide && i === roomIdx ? ' is-selected' : '') + '" data-room="' + i + '"><div class="mk-room__media">' +
        pics.map(function (p, j) { return '<img class="' + (j ? '' : 'is-active') + '" alt="' + E(r.type) + '" loading="lazy" referrerpolicy="no-referrer" src="' + E(getImageUrl(p)) + '">'; }).join('') +
        (pics.length > 1 ? '<div class="mk-room__dots">' + pics.map(function (_, j) { return '<button type="button" class="mk-room__dot' + (j ? '' : ' is-active') + '" data-dot="' + j + '" aria-label="' + (j + 1) + '"></button>'; }).join('') + '</div>' : '') +
        '</div><div><h3 class="mk-room__title">' + E(r.type) + '</h3><div class="mk-badges">' +
        (r.size ? '<span class="mk-badge">' + E(L('size')) + ': ' + E(r.size) + '</span>' : '') + '<span class="mk-badge">' + E(L('maxGuests')) + ': ' + E(r.guests || 2) + '</span>' +
        (guide ? '' : '<span class="mk-badge">' + utils.formatPrice(r.price) + ' / ' + E(t('nightLabel')) + '</span>') + '</div>' +
        '<div class="mk-opts">' + [r.beds].concat(am).filter(Boolean).map(function (a) { return '<div class="mk-opt"><span>' + I.check + '</span>' + E(a) + '</div>'; }).join('') + '</div>' +
        (r.description ? '<p class="mk-room__desc" hidden>' + E(r.description) + '</p>' : '') +
        '<div class="mk-room__btns">' + (r.description ? '<button type="button" class="mk-btn-info" data-a="more">' + E(L('more')) + '</button>' : '') +
        (guide ? '' : '<button type="button" class="mk-btn-info mk-choose" data-a="choose">' + E(i === roomIdx ? L('chosen') : L('choose')) + '</button>') + '</div></div></div>';
    }).join(''));
    var infra = [];
    [['pool', L('pool'), ['pool']], ['well', L('well'), ['well']], ['kids', L('kids'), ['kids']], ['fun', L('fun'), ['fun']], ['srv', L('services'), ['general', 'room', 'go', 'biz', 'safe', 'acc']]].forEach(function (g) {
      var list = g[2].reduce(function (a, k) { return a.concat(G[k] || []); }, []);
      if (list.length) infra.push([g[1], checks(list)]);
    });
    if (infra.length) add('mk-infra', L('infra'), tabbed(infra));
    if (G.food) add('mk-food', L('food'), checks(G.food));
    var vibes = [];
    var has = function (re) { return (h.amenities || []).some(function (a) { var o = window.DS_AMEN && DS_AMEN.find(a); return re.test(o ? o.n.en : a); }); };
    if (h.category === 'beachfront' || h.category === 'resort' || has(/beach/i)) vibes.push(['🏖️', L('vBeach')]);
    if (h.category === 'family' || G.kids) vibes.push(['👨‍👩‍👧', L('vFamily')]);
    if (has(/spa|massage/i)) vibes.push(['💆', L('vSpa')]);
    if (G.fun) vibes.push(['🎉', L('vFun')]);
    if (vibes.length) add('mk-vibe', L('vibe'), '<div class="mk-vibes">' + vibes.map(function (v) { return '<div class="mk-vibe"><div class="mk-vibe__ico">' + v[0] + '</div><div class="mk-vibe__label">' + E(v[1]) + '</div></div>'; }).join('') + '</div>');
    var docs = docsBlock(h); if (docs) { secs.push(docs); nav.push(['mk-docs', L('docs')]); }
    secs.push(reviewsBlock('hotel', h.id)); nav.push(['mk-reviews', L('reviews')]);

    var card;
    if (guide) {
      card = infoCard(h, h.name, [[L('category'), cat, I.tag], [L('rating'), hasRating(h) ? ratingNum(h) : '', I.star], [L('address'), h.location, I.pin, h.location || h.coordinates ? 'map' : '']], h.amenities,
        { main: h.location || h.coordinates ? mainBtn('map', L('map')) : callBtn(h.phone) });
    } else {
      var s = search.stay(), est = estimatedHotelPricePerNight(h);
      var price = room ? room.price : est.perNight;
      card = bookingCard(h.name,
        field(L('checkin'), utils.formatDate(s.ci), I.cal, 'checkin') + field(L('checkout'), utils.formatDate(s.co), I.cal, 'checkout') +
        field(L('guests'), guestsText(), I.smile, 'guests') + field(L('roomsN'), state.guests.rooms || 1, I.door, 'guests') +
        field(L('nights'), s.nights, I.moon, 'checkout') + field(L('roomType'), room ? room.type : '—', I.bed, 'rooms'),
        utils.formatPrice(price) + '<small> / ' + E(t('nightLabel')) + '</small>');
    }
    return { nav: nav, title: h.name, star: hasRating(h) ? ratingNum(h) : '',
      html: '<div class="mk-layout"><div class="mk-content">' + gallery(imgs) + titleCard(h, h.name, ['Discover Sharm', t('navHotels')]) + secs.join('') + '</div>' + card + '</div>' };
  }

  /* ---------- trip / package ---------- */
  function tripHtml(x) {
    var guide = !canBook(x);
    var imgs = (x.images && x.images.length ? x.images : [x.image]).filter(Boolean);
    var meet = x.meetingPoint || t('defaultMeetingPoint');
    var cat = x.packageType ? pkgLabel(x.packageType) : (x.category ? excursionsUi.categoryLabel(x.category) : '');
    var inc = x.includes || [], exc = x.excludes || [], bring = x.whatToBring || [], steps = x.itinerary || [];
    var secs = [], nav = [];
    function add(id, label, body) { secs.push(section(id, label, body)); nav.push([id, label]); }

    add('mk-about', L('about'), '<p class="mk-about-text">' + E(x.fullDescription || x.description || '') + '</p>' +
      facts([[L('duration'), x.duration], [L('schedule'), t('dailyLabel')], [L('category'), cat], [L('rating'), hasRating(x) ? ratingNum(x) : '']]) +
      (guide ? '' : '<div class="mk-trust"><span>' + I.check + E(t('freeCancellationBadge')) + '</span><span>' + I.check + E(t('instantConfirmationBadge')) + '</span><span>' + I.check + E(t('secureBookingBadge')) + '</span></div>'));
    add('mk-map-sec', L('map'), mapBlock(x, meet, '<p><b>' + E(L('meeting')) + '</b></p><p>' + E(meet) + '</p>'));
    if (steps.length) add('mk-program', L('program'), '<ol class="mk-steps">' + steps.map(function (s, i) {
      return '<li class="mk-step"><span class="mk-step__n">' + (i + 1) + '</span><div>' + (s.time ? '<span class="mk-badge">' + E(s.time) + '</span>' : '') + '<h3 class="mk-room__title">' + E(s.title || '') + '</h3>' + (s.description ? '<p>' + E(s.description) + '</p>' : '') + '</div></li>';
    }).join('') + '</ol>');
    var groups = [];
    if (inc.length) groups.push([t('excSectionIncluded'), checks(inc)]);
    if (exc.length) groups.push([t('notIncludedLabel'), '<ul class="mk-list">' + exc.map(function (a) { return '<li>- ' + E(a) + '</li>'; }).join('') + '</ul>']);
    if (bring.length) groups.push([t('whatToBringHeader'), checks(bring)]);
    if (groups.length) add('mk-included', L('included'), tabbed(groups));
    var docs = docsBlock(x); if (docs) { secs.push(docs); nav.push(['mk-docs', L('docs')]); }
    secs.push(reviewsBlock('excursion', x.id)); nav.push(['mk-reviews', L('reviews')]);

    var card;
    if (guide) {
      card = infoCard(x, x.title, [[L('duration'), x.duration, I.clock], [L('category'), cat, I.tag], [L('meeting'), meet, I.pin, 'map']], inc, { main: mainBtn('map', L('map')) });
    } else {
      var pack = pkgByPackage(x), n = pack ? pkgPeople(x) : Math.min(15, state.tripPax || 2), date = search.selectedCheckIn || utils.addDays(utils.todayIso(), 1);
      card = bookingCard(x.title,
        field(L('date'), utils.formatDate(date), I.cal, 'date') +
        (pack ? field(L('guests'), n, I.smile) : '<div class="mk-field"><div class="mk-field__label">' + E(L('guests')) + '</div><div class="mk-field__box"><button type="button" class="mk-step-btn" data-a="pax-" aria-label="-">−</button><span class="mk-field__val">' + n + '</span><button type="button" class="mk-step-btn" data-a="pax+" aria-label="+">+</button></div></div>') +
        field(L('duration'), x.duration || '—', I.clock) + field(L('schedule'), t('dailyLabel'), I.cal) +
        field(L('category'), cat || '—', I.tag) + field(L('meeting'), meet, I.pin, 'map'),
        utils.formatPrice(x.price) + '<small> / ' + E(pack ? t('pkgPerPackage', 'package') : t('perPersonLabel')) + '</small>');
    }
    return { nav: nav, title: x.title, star: hasRating(x) ? ratingNum(x) : '',
      html: '<div class="mk-layout"><div class="mk-content">' + gallery(imgs) + titleCard(x, x.title, ['Discover Sharm', t(x.__pkg ? 'navPackages' : 'wv2NavTours')]) + secs.join('') + '</div>' + card + '</div>' };
  }

  /* ---------- the other detail pages (transfer, destination, article, restaurant, nightlife) ---------- */
  function imagesOf(x) { var a = (x.images && x.images.length ? x.images : [x.image]).filter(Boolean); return a.length ? a : [PLACEHOLDER_IMG]; }
  function loc(v) { return (v && typeof v === 'object') ? (v[I18N.get()] || v.en || v.ar || '') : (v || ''); }
  function mapsUrl(x) { var c = x.coordinates; return x.google_maps_url || (c && c.lat && c.lng ? 'https://www.google.com/maps?q=' + c.lat + ',' + c.lng : ''); }
  // info card in the booking-card style: item name, fields, price, the main button and up to one icon on each side
  function sideCard(name, fields, price, main, side) {
    return '<aside class="mk-aside"><div class="mk-booking">' + cardHead(name) + '<div class="mk-fields">' + fields + '</div>' +
      '<div class="mk-price">' + (price || '') + '</div>' + cardActions(main, side) + '</div></aside>';
  }
  function layout(imgs, x, name, crumbs, secs, aside, noFav) {
    return '<div class="mk-layout"><div class="mk-content">' + gallery(imgs) + titleCard(x, name, crumbs, noFav) + secs.join('') + '</div>' + aside + '</div>';
  }

  function transferHtml(v) {
    var name = v.vehicleType + ' ' + t('transferWord'), guide = !canBook(v), secs = [], nav = [];
    function add(id, label, body) { secs.push(section(id, label, body)); nav.push([id, label]); }
    add('mk-about', L('about'), '<p class="mk-about-text">' + E(v.fullDescription || v.description || '') + '</p>' +
      facts([[L('vehicle'), v.vehicleType], [L('capacity'), v.capacity], [L('rating'), hasRating(v) ? ratingNum(v) : '']]) +
      (guide ? '' : '<div class="mk-trust"><span>' + I.check + E(t('freeCancellationBadge')) + '</span><span>' + I.check + E(t('instantConfirmationBadge')) + '</span><span>' + I.check + E(t('secureBookingBadge')) + '</span></div>'));
    if ((v.features || []).length) add('mk-features', L('features'), checks(v.features));
    secs.push(reviewsBlock('transfer', v.id)); nav.push(['mk-reviews', L('reviews')]);
    var card = guide
      ? infoCard(v, name, [[L('vehicle'), v.vehicleType, I.tag], [L('capacity'), v.capacity, I.smile], [L('rating'), hasRating(v) ? ratingNum(v) : '', I.star]], v.features)
      : sideCard(name, field(L('vehicle'), v.vehicleType, I.tag) + field(L('capacity'), v.capacity, I.smile),
        utils.formatPrice(v.price) + '<small> / ' + E(L('oneWay')) + '</small>', mainBtn('book', t('bookNowBtn')));
    return { nav: nav, title: name, star: hasRating(v) ? ratingNum(v) : '', html: layout(imagesOf(v), v, name, ['Discover Sharm', L('transfer')], secs, card) };
  }

  function destinationHtml(d) {
    var secs = [], nav = [], url = mapsUrl(d), phone = String(d.phone || '').trim(), others = CATALOG.destinations.filter(function (o) { return o.id !== d.id; });
    function add(id, label, body) { secs.push(section(id, label, body)); nav.push([id, label]); }
    add('mk-about', L('about'), (d.tagline ? '<p class="mk-about-text"><b>' + E(d.tagline) + '</b></p>' : '') + '<p class="mk-about-text">' + E(d.fullDescription || d.description || '') + '</p>' + facts([[L('address'), d.location], [L('phone'), phone]]));
    if (d.location || d.coordinates) add('mk-map-sec', L('map'), mapBlock(d, d.name + ', ' + (d.location || 'Sharm El Sheikh'), '<p><b>' + E(d.location || d.name) + '</b></p>'));
    if (others.length) add('mk-others', L('morePlaces'), '<div class="mk-more">' + others.map(function (o) { return moreCard('dest', o.id, o.image || (o.images || [])[0], o.name); }).join('') + '</div>');
    var card = infoCard(d, d.name, [[L('address'), d.location, I.pin, 'map'], [L('phone'), phone, I.phone]], [], {
      main: url ? '<a class="mk-continue" target="_blank" rel="noopener" href="' + E(url) + '">' + E(L('dir')) + '</a>' : '' });
    return { nav: nav, title: d.name, star: '', html: layout(imagesOf(d), d, d.name, ['Discover Sharm', L('place')], secs, card, true) };
  }

  function moreCard(kind, id, img, label) {
    return '<button type="button" class="mk-more__card" data-a="open-' + kind + '" data-id="' + E(id) + '"><img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + E(getImageUrl(img || PLACEHOLDER_IMG)) + '"><span>' + E(label) + '</span></button>';
  }

  function articleHtml(a) {
    var secs = [], nav = [], more = CATALOG.articles.filter(function (o) { return o.id !== a.id; }).slice(0, 3);
    function add(id, label, body) { secs.push(section(id, label, body)); nav.push([id, label]); }
    add('mk-about', L('article'), '<div class="article-body">' + sanitizeHtml(articleBodyHtml(a.content)) + '</div>');
    if (more.length) add('mk-others', L('moreArticles'), '<div class="mk-more">' + more.map(function (o) { return moreCard('art', o.id, o.image, o.title); }).join('') + '</div>');
    var intro = doc.createElement('div'); intro.innerHTML = sanitizeHtml(articleBodyHtml(a.content));
    var first = Array.prototype.map.call(intro.querySelectorAll('p'), function (p) { return p.textContent.trim(); }).filter(Boolean)[0] || intro.textContent;
    var card = infoCard(a, a.title, [[L('author'), a.author || 'Discover Sharm', I.smile], [L('readTime'), a.readTimeMinutes ? a.readTimeMinutes + ' min' : '', I.clock]], a.tags,
      { text: a.excerpt || a.description || first, main: '<a class="mk-continue" href="/journal/">' + E(L('allArticles')) + '</a>' });
    return { nav: nav, title: a.title, star: '', html: layout(imagesOf(a), a, a.title, ['Discover Sharm', L('article')], secs, card, true) };
  }

  /* Restaurants and nightlife keep their own renderers (menu, search, dish favourites, events, ticket booking, QR tracking);
     their finished blocks are then moved into the shared layout. */
  function adopt(page, view) {
    var keep = view.keep, holder = doc.createElement('div'); holder.innerHTML = view.html;
    Object.keys(keep).forEach(function (slot) {
      var at = holder.querySelector('[data-slot="' + slot + '"]');
      keep[slot].forEach(function (n) { if (n && at) at.appendChild(n); });
    });
    page.innerHTML = '';
    var root = doc.createElement('div'); root.className = view.cls;
    while (holder.firstChild) root.appendChild(holder.firstChild);
    page.appendChild(root);
    page.classList.add('mk-page');
    page.addEventListener('click', onClick);
    window.__lightboxImages = view.imgs;
    initGallery(page); headerFor(view); page.__relayout();
  }

  function restaurantView(r, page) {
    var cafe = r.category === 'cafe' || r.venueType === 'cafe', phone = String(r.phone || '').trim(), tel = phone.replace(/[^\d+]/g, ''), url = mapsUrl(r);
    var lvl = Number(r.priceLevel) ? '$'.repeat(Math.min(4, Number(r.priceLevel))) : '', kind = L(cafe ? 'cafe' : 'restaurant'), imgs = imagesOf(r);
    var q = function (sel) { return Array.prototype.slice.call(page.querySelectorAll(sel)); };
    var secs = [section('mk-about', L('about'), '<div class="rx-sheet" data-slot="about"></div>' + facts([[L('cuisine'), r.cuisine], [L('hours'), r.openHours], [L('address'), r.address_full || r.location], [L('phone'), phone], [L('level'), lvl]])),
      '<section class="mk-card mk-sec" id="mk-menu"><div class="rx-sheet" data-slot="tabs"></div></section>'];
    var side = tel ? '<a class="mk-ico" data-track="call" href="tel:' + E(tel) + '" aria-label="' + E(L('call')) + '">' + I.phone + '</a>' : '';
    var main = url ? '<a class="mk-continue" data-track="directions" target="_blank" rel="noopener" href="' + E(url) + '">' + E(L('dir')) + '</a>' : mainBtn('rx-menu', L('menu'));
    var card = infoCard(r, r.name, [[L('hours'), r.openHours, I.clock], [L('cuisine'), r.cuisine, I.tag], [L('level'), lvl, I.tag]], r.features || r.amenities, { main: main, side: side });
    return { title: r.name, star: hasRating(r) ? ratingNum(r) : '', imgs: imgs, cls: 'restaurant-lux rd rx',
      nav: [['mk-about', L('about')], ['rx:menu', L('menu')], ['rx:reviews', L('reviews')], ['rx:address', L('address')]],
      html: layout(imgs, r, r.name, ['Discover Sharm', kind], secs, card),
      keep: { about: q('#rxAbout, #rxAboutMore'), tabs: q('#rxTabs, .rx-panel') } };
  }

  function nightlifeView(v, page) {
    var name = loc(v.name), place = loc(v.location), phone = String(v.phone || '').trim(), tel = phone.replace(/[^\d+]/g, ''), url = mapsUrl(v), imgs = imagesOf(v);
    var text = loc(v.fullDescription) || loc(v.description), events = page.querySelector('#nlEvents');
    var secs = [section('mk-about', L('about'), '<p class="mk-about-text">' + E(text) + '</p>' + facts([[L('address'), place], [L('phone'), phone]])),
      section('mk-events', L('events'), '<div data-slot="events"></div>')];
    var nav = [['mk-about', L('about')], ['mk-events', L('events')]];
    if (place || v.coordinates) { secs.push(section('mk-map-sec', L('map'), mapBlock(v, name + ', ' + place, '<p><b>' + E(place) + '</b></p>'))); nav.push(['mk-map-sec', L('map')]); }
    var side = tel ? '<a class="mk-ico" href="tel:' + E(tel) + '" aria-label="' + E(L('call')) + '">' + I.phone + '</a>' : '';
    var card = infoCard(v, name, [[L('address'), place, I.pin], [L('phone'), phone, I.phone]], [],
      { text: text, main: mainBtn('nl-events', L('events')), side: side });
    return { title: name, star: '', imgs: imgs, cls: 'rd', nav: nav, html: layout(imgs, v, name, ['Discover Sharm', L('night')], secs, card, true), keep: { events: [events] } };
  }

  function phMoney(n) { return String(utils.formatPriceAlways(Number(n))).replace(/^ج\.م\s*/, 'EGP '); }   // photographer prices are shown as EGP, as on their cards
  function photographerView(v, page) {
    var name = loc(v.name), place = loc(v.location), tagline = loc(v.tagline), text = loc(v.fullDescription) || loc(v.description);
    var phone = String(v.phone || '').trim(), tel = phone.replace(/[^\d+]/g, ''), wa = String(v.whatsapp || v.phone || '').replace(/\D/g, '');
    var port = (v.images || []).filter(Boolean), imgs = [v.banner].concat(port, [v.image]).filter(function (u, i, a) { return u && a.indexOf(u) === i; });
    if (!imgs.length) imgs = [PLACEHOLDER_IMG];
    var pk = (v.packages || []).filter(function (p) { return p && Number(p.price) > 0; }), yrs = Number(v.experienceYears) || 0, can = canBook(v);
    var from = pk.length ? Math.min.apply(null, pk.map(function (p) { return Number(p.price); })) : 0;
    var lblExp = t('phgYearsExp', 'Years Experience'), lblPk = t('phgPackages', 'Photography Packages'), lblPort = t('phgPortfolio', 'Portfolio Gallery'), lblBook = t('phgBookNow', 'Book Now'), role = t('phgProRole', 'Professional Photographer');
    var secs = [], nav = [];
    function add(id, label, body) { secs.push(section(id, label, body)); nav.push([id, label]); }
    add('mk-about', L('about'), (tagline ? '<p class="mk-about-text"><b>' + E(tagline) + '</b></p>' : '') + '<p class="mk-about-text">' + E(text) + '</p>' +
      facts([[lblExp, yrs ? yrs + '+' : ''], [L('rating'), hasRating(v) ? ratingNum(v) : ''], [L('address'), place], [L('phone'), phone]]));
    if (port.length) add('mk-portfolio', lblPort, '<div class="mk-portfolio">' + port.map(function (u, i) {
      return '<button type="button" data-a="ph-photo" data-v="' + E(v.id) + '" data-i="' + i + '"' + (i >= 8 ? ' hidden' : '') + '><img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + E(getImageUrl(u)) + '">' + (i === 7 && port.length > 8 ? '<span>+' + (port.length - 8) + '</span>' : '') + '</button>';
    }).join('') + '</div>');
    add('mk-packages', lblPk, pk.length ? pk.map(function (p) {
      var feats = [Number(p.hours) ? (Number(p.hours) === 1 ? t('phgHour1', '{n} Hour Shooting') : t('phgHourN', '{n} Hours Shooting')).replace('{n}', p.hours) : '', Number(p.photos) ? t('phgPhotosN', '{n} Edited Photos').replace('{n}', p.photos) : '']
        .concat(String(loc(p.perks) || '').split(/\r?\n|;|،/).map(function (x) { return x.trim(); })).filter(Boolean);
      return '<div class="mk-room"><div class="mk-room__media"><img class="is-active" alt="' + E(loc(p.name)) + '" loading="lazy" referrerpolicy="no-referrer" src="' + E(getImageUrl(p.image || imgs[0])) + '"></div><div>' +
        '<h3 class="mk-room__title">' + E(loc(p.name)) + '</h3><div class="mk-badges"><span class="mk-badge">' + E(phMoney(p.price)) + '</span></div>' +
        '<div class="mk-opts">' + feats.map(function (f) { return '<div class="mk-opt"><span>' + I.check + '</span>' + E(f) + '</div>'; }).join('') + '</div>' +
        '<div class="mk-room__btns">' + (can ? '<button type="button" class="mk-btn-info mk-choose" data-a="ph-book" data-v="' + E(v.id) + '" data-id="' + E(p.id) + '">' + E(lblBook) + '</button>' : (wa ? '<a class="mk-btn-info" target="_blank" rel="noopener" href="https://wa.me/' + E(wa) + '">' + E(t('phgChat', 'Chat')) + '</a>' : '')) + '</div></div></div>';
    }).join('') : '<p class="mk-about-text">' + E(t('phgNoPackages', 'Packages will be available soon.')) + '</p>');
    add('mk-why', t('phgWhy', 'Why Choose {name}?').replace('{name}', name.split(/\s+/)[0]), '<div class="mk-vibes">' +
      [['📷', t('phgW1', 'Professional Quality')], ['⏱️', t('phgW2', 'On-Time Service')], ['💰', t('phgW3', 'Affordable Prices')], ['💙', t('phgW4', '100% Customer Satisfaction')]].map(function (w) { return '<div class="mk-vibe"><div class="mk-vibe__ico">' + w[0] + '</div><div class="mk-vibe__label">' + E(w[1]) + '</div></div>'; }).join('') + '</div>');
    var revs = page.querySelector('#phRevList');
    add('mk-reviews', L('reviews'), '<div data-slot="revs"></div><a class="mk-btn-info" href="/reviews/">' + E(t('phgViewAll', 'View All')) + '</a>');
    var side = tel ? '<a class="mk-ico" href="tel:' + E(tel) + '" aria-label="' + E(L('call')) + '">' + I.phone + '</a>' : '';
    var chat = wa ? '<a class="mk-continue" target="_blank" rel="noopener" href="https://wa.me/' + E(wa) + '">' + E(t('phgChat', 'Chat')) + '</a>' : '';
    var card = can
      ? sideCard(name, field(lblExp, yrs ? yrs + '+' : '—', I.clock) + field(L('rating'), hasRating(v) ? ratingNum(v) : '—', I.star) + field(lblPk, pk.length || '—', I.tag, 'ph-pkgs') + field(L('address'), place || '—', I.pin),
        from ? '<small>' + E(t('fromLabel', 'From')) + ' </small>' + E(phMoney(from)) : '', mainBtn('ph-pkgs', lblBook), side)
      : infoCard(v, name, [[lblExp, yrs ? yrs + '+' : '', I.clock], [L('rating'), hasRating(v) ? ratingNum(v) : '', I.star], [L('address'), place, I.pin]], [], { text: tagline || text, main: chat, side: side });
    return { title: name, star: hasRating(v) ? ratingNum(v) : '', imgs: imgs, cls: 'rd ph-mk', nav: nav, html: layout(imgs, v, name, ['Discover Sharm', role], secs, card), keep: { revs: [revs] } };
  }

  /* ---------- gallery slider (mock-up: the next slide waits beyond the booking card and passes behind it) ---------- */
  function initGallery(page) {
    var stage = page.querySelector('.mk-stage'), track = page.querySelector('.mk-track');
    var real = Array.prototype.slice.call(track.children), N = real.length;
    var prev = stage.querySelector('.mk-arrow--prev'), next = stage.querySelector('.mk-arrow--next');
    if (N < 2) { prev.remove(); next.remove(); }
    else for (var c = 1; c < 3; c++) real.forEach(function (s) { var k = s.cloneNode(true); k.setAttribute('aria-hidden', 'true'); track.appendChild(k); });
    var slides = Array.prototype.slice.call(track.children), pos = N < 2 ? 0 : N, busy = false, timer = 0, off = 0, step = 0, sign = 1;
    function measure() {
      var w = stage.clientWidth, aside = page.querySelector('.mk-aside'), gap = 28;
      sign = doc.documentElement.dir === 'rtl' ? -1 : 1;
      step = w + gap;
      off = aside && getComputedStyle(aside).position === 'sticky' ? w + 2 * gap + aside.offsetWidth : step;
      slides.forEach(function (s) { s.style.width = w + 'px'; });
    }
    function x(rel) { return sign * (rel === 0 ? 0 : rel > 0 ? off + (rel - 1) * step : rel * step); }
    function apply(anim) {
      slides.forEach(function (s, i) {
        s.style.transition = anim ? 'transform .45s cubic-bezier(.22,.61,.36,1)' : 'none';
        s.style.transform = 'translate3d(' + x(i - pos) + 'px,0,0)';
      });
    }
    function end() { if (!busy) return; busy = false; clearTimeout(timer); stage.classList.remove('is-moving'); pos = N + ((pos - N) % N + N) % N; apply(false); }
    function go(d) {
      if (busy || N < 2) return;
      pos += d; busy = true; stage.classList.add('is-moving'); apply(true);
      timer = setTimeout(end, 520);
    }
    track.addEventListener('transitionend', function (e) { if (e.propertyName === 'transform') end(); });
    if (N > 1) { prev.addEventListener('click', function () { go(-1); }); next.addEventListener('click', function () { go(1); }); }
    track.addEventListener('click', function (e) { var c = e.target.closest('[data-photo]'); if (c) openLightbox(+c.dataset.photo); });
    track.querySelectorAll('img').forEach(function (i) { i.addEventListener('error', function () { i.src = PLACEHOLDER_IMG; }, { once: true }); });
    page.__relayout = function () { measure(); apply(false); };
    page.__go = go;
  }

  /* ---------- header: item name, then section tabs once scrolled ---------- */
  function headerFor(view) {
    var nav = doc.getElementById('desktopNav'); if (!nav) return;
    var box = nav.querySelector('.mk-hdr');
    if (!box) { box = doc.createElement('div'); box.className = 'mk-hdr'; nav.insertBefore(box, nav.querySelector('.dn-right')); }
    box.innerHTML = '<div class="mk-hdr-title">' + E(view.title) + (view.star ? I.star + '<b>' + view.star + '</b>' : '') + '</div>' +
      '<div class="mk-hdr-nav" hidden>' + view.nav.map(function (n) { return '<button type="button" data-sec="' + n[0] + '">' + E(n[1]) + '</button>'; }).join('') + '</div>';
    box.onclick = function (e) {
      var b = e.target.closest('[data-sec]'); if (!b) return;
      var id = b.dataset.sec; if (id.indexOf('rx:') === 0) { rxTab(id.slice(3)); id = 'mk-menu'; }
      var el = doc.getElementById(id); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 100, behavior: 'smooth' });
    };
    onScroll();
  }
  function onScroll() {
    var nav = doc.getElementById('desktopNav'), box = nav && nav.querySelector('.mk-hdr');
    var page = doc.querySelector('.page.mk-page.active');
    doc.documentElement.classList.toggle('mk-on', !!page);
    if (!box) return;
    if (!page) return;
    var scrolled = window.scrollY > 280;
    box.querySelector('.mk-hdr-title').hidden = scrolled;
    box.querySelector('.mk-hdr-nav').hidden = !scrolled;
    var active = null, first = null;
    box.querySelectorAll('[data-sec]').forEach(function (b) {
      var s = doc.getElementById(b.dataset.sec); if (!s) return;
      first = first || b;
      if (s.getBoundingClientRect().top <= 130) active = b;
    });
    box.querySelectorAll('[data-sec]').forEach(function (b) { b.classList.toggle('is-active', b === (active || first)); });
  }

  /* ---------- mount + events ---------- */
  function signature() { return [I18N.get(), state.currency, !!window.DS_GUIDE, canBook(current && current.item), SHOW_HOTELS, JSON.stringify(current && current.item)].join('|'); }
  function draw() {
    var page = doc.getElementById(current.pageId); if (!page) return;
    var view = build();
    page.innerHTML = view.html;
    window.__lightboxImages = (current.item.images && current.item.images.length ? current.item.images : [current.item.image]).filter(Boolean);
    current.sig = signature();
    initGallery(page);
    headerFor(view);
    page.__relayout();
    if (page.querySelector('#' + current.kind + 'ReviewsList')) loadReviews(current.kind, current.item.id, current.kind + 'ReviewsList', current.kind + 'RatingSummary', current.kind + 'RatingBars');
  }
  var BUILD = { hotel: function (x) { return hotelHtml(x, current.room); }, excursion: tripHtml, transfer: transferHtml, destination: destinationHtml, article: articleHtml };
  function build() { return BUILD[current.kind](current.item); }
  // re-draw only the booking card after a date / guest / room change (the gallery and reviews stay as they are)
  function drawCard() {
    var page = current && doc.getElementById(current.pageId), old = page && page.querySelector('.mk-aside'); if (!old) return;
    var tmp = doc.createElement('div'); tmp.innerHTML = build().html;
    old.replaceWith(tmp.querySelector('.mk-aside'));
  }
  function mount(kind, pageId, item, section, name, opts) {
    var old = doc.getElementById(pageId); if (old) old.remove();
    var page = doc.createElement('div'); page.id = pageId; page.className = 'page mk-page';
    current = { kind: kind, pageId: pageId, item: item, room: 0 };
    if (window.DS_GUIDE && canBook(item)) dsFullMode();   // hybrid mode: this item's booking is switched on
    page.addEventListener('click', onClick);
    doc.getElementById('mainApp').appendChild(page);
    doc.querySelectorAll('.page').forEach(function (p) { p.classList.remove('active'); });
    page.classList.add('active');
    window.scrollTo(0, 0);
    draw();
    routeToDetail(section, item.id, name, opts);
  }
  function selectRoom(i) {
    current.room = i;
    var page = doc.getElementById(current.pageId);
    page.querySelectorAll('.mk-room').forEach(function (r, j) {
      r.classList.toggle('is-selected', j === i);
      var b = r.querySelector('.mk-choose'); if (b) b.textContent = j === i ? L('chosen') : L('choose');
    });
    drawCard();
  }
  function copyLink() { try { navigator.clipboard.writeText(location.href).then(function () { toast(t('rdCopied', 'Link copied'), 'success'); }, function () { toast(location.href); }); } catch (e) { toast(location.href); } }
  function onClick(e) {
    var page = e.currentTarget, track = e.target.closest('[data-track]');
    if (track) { dsTrack(page.dataset.rid, track.dataset.track); return; }
    var el = e.target.closest('[data-tab],[data-dot],[data-a]'); if (!el) return;
    if (el.dataset.tab !== undefined) {
      var sec = el.closest('.mk-sec');
      sec.querySelectorAll('.mk-tab').forEach(function (b) { b.classList.toggle('is-active', b === el); });
      sec.querySelectorAll('.mk-panel').forEach(function (p, j) { p.hidden = j !== +el.dataset.tab; });
      return;
    }
    if (el.dataset.a === 'ph-pkgs') { var pkgs = page.querySelector('#mk-packages'); if (pkgs) window.scrollTo({ top: pkgs.getBoundingClientRect().top + window.scrollY - 100, behavior: 'smooth' }); return; }
    if (el.dataset.a === 'ph-book') { startPhotographerBooking(el.dataset.v, el.dataset.id); return; }
    if (el.dataset.a === 'ph-photo') {
      var ph = (CATALOG.photographers || []).filter(function (o) { return o.id === el.dataset.v; })[0];
      if (ph) { window.__reviewPhotoSets = window.__reviewPhotoSets || {}; window.__reviewPhotoSets['ph_' + ph.id] = (ph.images || []).filter(Boolean); openLightboxSet('ph_' + ph.id, +el.dataset.i); }
      return;
    }
    if (el.dataset.dot !== undefined) {
      var m = el.closest('.mk-room__media'), n = +el.dataset.dot;
      m.querySelectorAll('img').forEach(function (i, j) { i.classList.toggle('is-active', j === n); });
      m.querySelectorAll('.mk-room__dot').forEach(function (d, j) { d.classList.toggle('is-active', j === n); });
      return;
    }
    var a = el.dataset.a, id = current && current.item.id;
    var jump = function (sel) { var n = page.querySelector(sel); if (n) window.scrollTo({ top: n.getBoundingClientRect().top + window.scrollY - 100, behavior: 'smooth' }); };
    if (a === 'rx-menu') { rxTab('menu'); jump('#mk-menu'); }
    else if (a === 'nl-events') jump('#mk-events');
    else if (a === 'open-dest') showDestinationPage(el.dataset.id);
    else if (a === 'open-art') showArticlePage(el.dataset.id);
    else if (a === 'share') dhShare();
    else if (a === 'copy') copyLink();
    else if (a === 'review') reviews.openModal(current.kind, id);
    else if (a === 'checkin') datepicker.open('searchCheckIn');
    else if (a === 'checkout') datepicker.open('searchCheckOut');
    else if (a === 'date') datepicker.open('excursionDate');
    else if (a === 'guests') openGuestsModal();
    else if (a === 'rooms') { var r = page.querySelector('#mk-rooms'); if (r) window.scrollTo({ top: r.getBoundingClientRect().top + window.scrollY - 100, behavior: 'smooth' }); }
    else if (a === 'map') { var s = page.querySelector('#mk-map-sec'); if (s) window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - 100, behavior: 'smooth' }); }
    else if (a === 'pax-' || a === 'pax+') { state.tripPax = Math.max(1, Math.min(15, (state.tripPax || 2) + (a === 'pax+' ? 1 : -1))); drawCard(); }
    else if (a === 'more') { var d = el.closest('.mk-room').querySelector('.mk-room__desc'); if (d) d.hidden = !d.hidden; }
    else if (a === 'choose') selectRoom(+el.closest('.mk-room').dataset.room);
    else if (a === 'book') { if (current.kind === 'hotel') startBooking(id, current.room); else if (current.kind === 'transfer') startTransferBooking(id); else startExcursionBooking(id); }
  }

  window.showHotelPage = function (hotelId, opts) {
    var h = CATALOG.hotels.find(function (x) { return x.id === hotelId; });
    if (!h) return toast(t('errHotelNotFound'), 'error');
    state.currentHotel = h;
    mount('hotel', 'hotelDetailPage', h, 'hotels', h.name, opts || {});
  };
  window.showExcursionPage = function (excursionId, opts) {
    var x = findExcursionOrPackage(excursionId);
    if (!x) return toast(t('errExcursionNotFound'), 'error');
    state.currentExcursion = x;
    mount('excursion', 'excursionDetailPage', x, 'excursions', x.title, opts || {});
  };

  function simple(fn, kind, listName, section_, title) {
    window[fn] = function (id, opts) {
      var x = (CATALOG[listName] || []).find(function (o) { return o.id === id; }); if (!x) return;
      if (kind === 'transfer') state.currentTransfer = x;
      mount(kind, kind + 'DetailPage', x, section_, title(x), opts || {});
    };
  }
  simple('showTransferPage', 'transfer', 'transfers', 'transfers', function (v) { return v.vehicleType + ' ' + t('transferWord'); });
  simple('showDestinationPage', 'destination', 'destinations', 'destinations', function (d) { return d.name; });
  simple('showArticlePage', 'article', 'articles', 'articles', function (a) { return a.title; });
  function wrap(fn, listName, pageId, view) {
    var original = window[fn]; if (typeof original !== 'function') return;
    window[fn] = function (id, opts) {
      var out = original.call(this, id, opts || {});
      var x = (CATALOG[listName] || []).find(function (o) { return o.id === id; }), page = doc.getElementById(pageId);
      if (x && page) { current = null; adopt(page, view(x, page)); }
      return out;
    };
  }
  wrap('showRestaurantPage', 'restaurants', 'restaurantDetailPage', restaurantView);
  wrap('showNightlifePage', 'nightlife', 'nightlifeDetailPage', nightlifeView);
  wrap('showPhotographerPage', 'photographers', 'photographerDetailPage', photographerView);

  // the date picker and guests dialog report back through these two; refresh the card when they do
  ['updateDateDisplays', 'updateGuestDisplay'].forEach(function (name) {
    var f = search[name];
    search[name] = function () { var r = f.apply(this, arguments); drawCard(); return r; };
  });
  // language / currency / live catalog refresh
  function watch() {
    if (!current || !doc.getElementById(current.pageId)) return;
    var list = current.kind === 'excursion' ? CATALOG.excursions.concat(CATALOG.packages || []) : CATALOG[current.kind + 's'];
    var item = list.find(function (x) { return x.id === current.item.id; }); if (item) current.item = item;
    if (signature() !== current.sig) { var y = window.scrollY; draw(); window.scrollTo(0, y); }
    onScroll();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { var p = doc.querySelector('.page.mk-page.active'); if (p && p.__relayout) p.__relayout(); });
  doc.addEventListener('keydown', function (e) {
    var p = doc.querySelector('.page.mk-page.active');
    if (!p || !p.__go || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '') ) return;
    var rtl = doc.documentElement.dir === 'rtl';
    if (e.key === 'ArrowLeft') p.__go(rtl ? 1 : -1);
    if (e.key === 'ArrowRight') p.__go(rtl ? -1 : 1);
  });
  // pages are switched by toggling .active (booking flow, nav): keep the header and <html> class in step
  function boot() {
    var main = doc.getElementById('mainApp');
    if (main) new MutationObserver(onScroll).observe(main, { subtree: true, attributes: true, attributeFilter: ['class'] });
    if (main) new MutationObserver(onScroll).observe(main, { childList: true });
    // www-v2.js (loaded later) chains DS_renderSiteBits, so hook in once everything is in place
    var prev = window.DS_renderSiteBits;
    window.DS_renderSiteBits = function () { if (prev) prev.apply(this, arguments); watch(); };
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})();
