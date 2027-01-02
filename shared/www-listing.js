/* www only: one listing system for every list page (the sidebar + horizontal cards design).
 * Each page declares its own filters from what its items really contain. Filters are multi-select with live counts;
 * a filter that cannot narrow anything is not shown. The cards are the site's own card renderers. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, PAGE = 8;
  if (root.dataset.site !== 'www') return;
  var $ = function (s, p) { return (p || doc).querySelector(s); };
  var $$ = function (s, p) { return Array.prototype.slice.call((p || doc).querySelectorAll(s)); };
  var E = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var lang = function () { return I18N.get() || 'en'; };

  var LANGS = ['en', 'ar', 'ru', 'de', 'it', 'tr'];
  var TXT = {
    cat: ['Category', 'الفئة', 'Категория', 'Kategorie', 'Categoria', 'Kategori'],
    duration: ['Duration', 'المدة', 'Длительность', 'Dauer', 'Durata', 'Süre'],
    d4: ['Up to 4 hours', 'حتى ٤ ساعات', 'До 4 часов', 'Bis 4 Stunden', 'Fino a 4 ore', '4 saate kadar'],
    d8: ['4 to 8 hours', 'من ٤ إلى ٨ ساعات', 'От 4 до 8 часов', '4 bis 8 Stunden', 'Da 4 a 8 ore', '4-8 saat'],
    dfull: ['Full day', 'يوم كامل', 'Целый день', 'Ganzer Tag', 'Giornata intera', 'Tam gün'],
    dmulti: ['More than one day', 'أكثر من يوم', 'Больше одного дня', 'Mehr als ein Tag', 'Più di un giorno', 'Bir günden fazla'],
    incl: ['What’s included', 'يشمل', 'Включено', 'Inklusive', 'Incluso', 'Dahil olanlar'],
    area: ['Area', 'المنطقة', 'Район', 'Gegend', 'Zona', 'Bölge'],
    amen: ['Facilities', 'المرافق', 'Удобства', 'Ausstattung', 'Servizi', 'Olanaklar'],
    rating: ['Guest rating', 'تقييم الضيوف', 'Оценка гостей', 'Gästebewertung', 'Voto degli ospiti', 'Misafir puanı'],
    any: ['Any', 'الكل', 'Любой', 'Alle', 'Tutti', 'Tümü'],
    seats: ['Seats', 'عدد المقاعد', 'Мест', 'Sitzplätze', 'Posti', 'Koltuk'],
    feats: ['Vehicle features', 'مميزات العربية', 'Особенности авто', 'Fahrzeugmerkmale', 'Dotazioni', 'Araç özellikleri'],
    type: ['Type', 'النوع', 'Тип', 'Art', 'Tipo', 'Tür'],
    cuisine: ['Cuisine', 'المطبخ', 'Кухня', 'Küche', 'Cucina', 'Mutfak'],
    plevel: ['Price level', 'مستوى السعر', 'Уровень цен', 'Preisniveau', 'Fascia di prezzo', 'Fiyat seviyesi'],
    extras: ['Good to have', 'مميزات إضافية', 'Дополнительно', 'Extras', 'Extra', 'Ek özellikler'],
    menu: ['Has a menu', 'فيه منيو', 'Есть меню', 'Mit Speisekarte', 'Con menù', 'Menüsü var'],
    phone: ['Phone available', 'فيه رقم تليفون', 'Есть телефон', 'Mit Telefon', 'Con telefono', 'Telefonu var'],
    exp: ['Experience', 'الخبرة', 'Опыт', 'Erfahrung', 'Esperienza', 'Deneyim'],
    years: ['{n}+ years', '{n}+ سنين', '{n}+ лет', '{n}+ Jahre', '{n}+ anni', '{n}+ yıl'],
    verified: ['Verified', 'موثّق', 'Проверенный', 'Verifiziert', 'Verificato', 'Onaylı'],
    online: ['Available now', 'متاح دلوقتي', 'Сейчас доступен', 'Jetzt verfügbar', 'Disponibile ora', 'Şu an müsait'],
    pkgfeat: ['Package includes', 'الباقة فيها', 'В пакете', 'Im Paket', 'Nel pacchetto', 'Pakette'],
    days: ['Length', 'عدد الأيام', 'Дней', 'Dauer', 'Giorni', 'Gün sayısı'],
    day1: ['1 day', 'يوم واحد', '1 день', '1 Tag', '1 giorno', '1 gün'],
    day3: ['2 to 3 days', 'يومين لـ ٣', '2–3 дня', '2–3 Tage', '2–3 giorni', '2-3 gün'],
    day4: ['4 days or more', '٤ أيام أو أكثر', '4 дня и более', '4 Tage und mehr', '4 giorni o più', '4 gün ve üzeri'],
    when: ['When', 'الميعاد', 'Когда', 'Wann', 'Quando', 'Ne zaman'],
    today: ['Today', 'النهارده', 'Сегодня', 'Heute', 'Oggi', 'Bugün'],
    week: ['This week', 'الأسبوع ده', 'На этой неделе', 'Diese Woche', 'Questa settimana', 'Bu hafta'],
    read: ['Reading time', 'مدة القراءة', 'Время чтения', 'Lesezeit', 'Tempo di lettura', 'Okuma süresi'],
    r3: ['Up to 3 min', 'حتى ٣ دقايق', 'До 3 мин', 'Bis 3 Min.', 'Fino a 3 min', '3 dk’ya kadar'],
    r5: ['4 to 5 min', 'من ٤ لـ ٥ دقايق', '4–5 мин', '4–5 Min.', '4–5 min', '4-5 dk'],
    r9: ['Over 5 min', 'أكتر من ٥ دقايق', 'Более 5 мин', 'Über 5 Min.', 'Oltre 5 min', '5 dk üzeri'],
    author: ['Author', 'الكاتب', 'Автор', 'Autor', 'Autore', 'Yazar'],
    saved: ['Saved type', 'نوع المحفوظات', 'Тип', 'Art', 'Tipo', 'Tür'],
    s_hotels: ['Hotels', 'فنادق', 'Отели', 'Hotels', 'Hotel', 'Oteller'],
    s_excursions: ['Trips', 'رحلات', 'Экскурсии', 'Ausflüge', 'Escursioni', 'Turlar'],
    s_packages: ['Packages', 'باقات', 'Пакеты', 'Pakete', 'Pacchetti', 'Paketler'],
    s_transfers: ['Transfers', 'انتقالات', 'Трансферы', 'Transfers', 'Trasferimenti', 'Transferler'],
    s_restaurants: ['Restaurants & cafes', 'مطاعم وكافيهات', 'Рестораны и кафе', 'Restaurants & Cafés', 'Ristoranti e caffè', 'Restoran ve kafeler'],
    s_nightlife: ['Nightlife', 'سهرات', 'Ночная жизнь', 'Nachtleben', 'Vita notturna', 'Gece hayatı'],
    more: ['Show all ({n})', 'عرض الكل ({n})', 'Показать все ({n})', 'Alle anzeigen ({n})', 'Mostra tutti ({n})', 'Tümünü göster ({n})'],
    less: ['Show less', 'عرض أقل', 'Свернуть', 'Weniger', 'Mostra meno', 'Daha az'],
    none: ['Nothing matches these filters.', 'مفيش نتايج بالفلاتر دي.', 'Ничего не найдено.', 'Keine Treffer.', 'Nessun risultato.', 'Sonuç yok.'],
    search: ['Search', 'بحث', 'Поиск', 'Suchen', 'Cerca', 'Ara'],
    newest: ['Newest', 'الأحدث', 'Сначала новые', 'Neueste', 'Più recenti', 'En yeni'],
    shortest: ['Shortest read', 'الأقصر', 'Сначала короткие', 'Kürzeste', 'Più brevi', 'En kısa'],
    rec: ['Recommended', 'المقترح', 'Рекомендуемые', 'Empfohlen', 'Consigliati', 'Önerilen'],
    soon: ['Next event', 'أقرب حفلة', 'Ближайшее событие', 'Nächstes Event', 'Prossimo evento', 'En yakın etkinlik'],
    show: ['Show results ({n})', 'عرض النتايج ({n})', 'Показать ({n})', 'Anzeigen ({n})', 'Mostra ({n})', 'Göster ({n})'],
    empty: ['Nothing here yet.', 'لسه مفيش حاجة هنا.', 'Пока пусто.', 'Noch nichts vorhanden.', 'Ancora niente.', 'Henüz bir şey yok.'],
    min: ['{n} min', '{n} دقايق', '{n} мин', '{n} Min.', '{n} min', '{n} dk'],
    h_hotels: ['{n} hotels along the Red Sea', '{n} فنادق على البحر الأحمر', '{n} отелей на Красном море', '{n} Hotels am Roten Meer', '{n} hotel sul Mar Rosso', 'Kızıldeniz’de {n} otel'],
    h_excursions: ['{n} experiences in Sharm El-Sheikh', '{n} تجارب في شرم الشيخ', '{n} впечатлений в Шарм-эль-Шейхе', '{n} Erlebnisse in Sharm El-Sheikh', '{n} esperienze a Sharm El-Sheikh', 'Şarm El-Şeyh’te {n} deneyim'],
    h_restaurants: ['{n} places to eat and drink', '{n} مكان للأكل والشرب', '{n} мест, где поесть и выпить', '{n} Lokale zum Essen und Trinken', '{n} posti dove mangiare e bere', '{n} yeme içme mekanı'],
    h_journal: ['{n} guides and stories from Sharm El-Sheikh', '{n} دليل وحكاية من شرم الشيخ', '{n} гидов и историй из Шарм-эль-Шейха', '{n} Guides und Geschichten aus Sharm El-Sheikh', '{n} guide e storie da Sharm El-Sheikh', 'Şarm El-Şeyh’ten {n} rehber ve hikaye'],
    photos: ['With photos', 'بصور', 'С фото', 'Mit Fotos', 'Con foto', 'Fotoğraflı'],
    kind: ['Reviews about', 'تقييمات عن', 'Отзывы о', 'Bewertungen zu', 'Recensioni su', 'Yorum konusu']
  };
  var L = function (k) { var r = TXT[k]; return r ? (r[LANGS.indexOf(lang())] || r[0]) : k; };
  var tr = function (k, def) { var v = t(k); return v === k ? def : v; };
  var loc = function (v) { return (v && typeof v === 'object' && !Array.isArray(v)) ? (v[lang()] || v.en || v.ar || '') : (v || ''); };

  /* ---------------------------------------------------------------- facet helpers */
  var uniq = function (a) { return a.filter(function (x, i) { return x !== '' && x != null && a.indexOf(x) === i; }); };
  var area = function (x) { return String(loc(x.location)).split(/[,،]/)[0].replace(/^[\d٠-٩]+\s*/, '').trim(); };
  var list = function (v) { return Array.isArray(v) ? v.map(loc).map(function (s) { return String(s).trim(); }).filter(Boolean) : []; };
  // checkbox group built from the items' own values; get(item) returns a value or a list of values
  function check(key, title, get, opts) {
    opts = opts || {};
    return { key: key, title: title, type: 'check', values: function (x) { return uniq([].concat(get(x))); }, label: opts.label || function (v) { return v; }, order: opts.order, max: opts.max || 24 };
  }
  function flags(key, title, defs) {
    return check(key, title, function (x) { return defs.filter(function (d) { return d[1](x); }).map(function (d) { return d[0]; }); }, { label: function (v) { return L(v); }, order: defs.map(function (d) { return d[0]; }) });
  }
  function atLeast(key, title, steps, get, label) { return { key: key, title: title, type: 'min', steps: steps, num: get, label: label }; }
  var rating = function () { return atLeast('rating', L('rating'), [4.5, 4, 3], function (x) { return Number(x.rating) || 0; }, function (n) { return '★ ' + n + '+'; }); };
  var price = function (get) { return { key: 'price', title: tr('priceRangeLabel', 'Price'), type: 'price', num: get }; };
  var by = function (get, dir) { return function (a, b) { return dir * ((get(a) || 0) - (get(b) || 0)); }; };
  var num = function (f) { return function (x) { return Number(x[f]) || 0; }; };

  function hoursOf(x) {
    var raw = (CATALOG_RAW.excursions || []).filter(function (r) { return r.id === x.id; })[0];
    var d = raw && raw.duration, s = String((d && typeof d === 'object') ? d.en : (d || x.duration || ''));
    var days = /(\d+)\s*(day|night)s?\b/i.exec(s);
    if (days && +days[1] > 1) return 'dmulti';
    if (/full\s*day/i.test(s)) return 'dfull';
    var h = /(\d+(?:\.\d+)?)\s*(h\b|hr|hour)/i.exec(s);
    if (!h) return '';
    return +h[1] <= 4 ? 'd4' : +h[1] < 8 ? 'd8' : 'dfull';
  }

  /* next date of an event (weekly events repeat), '' when it is over */
  function nextDate(ev) {
    var today = utils.todayIso();
    if (ev.repeat === 'weekly') {
      if (ev.weekday === '' || ev.weekday == null) return '';
      var d = new Date(today + 'T12:00:00'); d.setDate(d.getDate() + ((Number(ev.weekday) - d.getDay() + 7) % 7));
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    return ev.date >= today ? ev.date : '';
  }
  var dates = function (v) { return (v.events || []).map(nextDate).filter(Boolean).sort(); };
  var ticketFrom = function (v) {
    var p = [];
    (v.events || []).filter(nextDate).forEach(function (ev) { (ev.tickets || []).forEach(function (k) { if (Number(k.price) > 0) p.push(Number(k.price)); }); });
    return p.length ? Math.min.apply(null, p) : 0;
  };
  var NL_TYPES = { disco: ['nlDisco', 'Discos'], club: ['nlClub', 'Clubs'], beach: ['nlBeach', 'Beach parties'] };
  var REST_TYPE = function (r) { return r.category === 'cafe' || r.venueType === 'cafe' ? 'cafe' : 'restaurant'; };

  var SAVED = [
    ['s_hotels', function () { return SHOW_HOTELS ? CATALOG.hotels : []; }, function (x) { return hotels.listCard(x); }],
    ['s_excursions', function () { return CATALOG.excursions; }, function (x) { return excursionsUi.renderCard(x); }],
    ['s_packages', function () { return CATALOG.packages; }, function (x) { return packagesUi.renderCard(x); }],
    ['s_transfers', function () { return CATALOG.transfers; }, function (x) { return transfersUi.renderCard(x); }],
    ['s_restaurants', function () { return CATALOG.restaurants; }, function (x) { return restaurantsUi.listCard(x).replace(' lc-full lc-rest', ''); }],
    ['s_nightlife', function () { return CATALOG.nightlife; }, function (x) { return window.nightlifeUi ? nightlifeUi.card(x) : ''; }]
  ];

  var popular = function () { return ['popular', tr('sortPopular', 'Most popular'), by(num('reviews'), -1)]; };
  var topRated = function () { return ['rating', tr('sortTopRated', 'Top rated'), by(num('rating'), -1)]; };
  var priceSorts = function (get) { return window.DS_GUIDE ? [] : [['priceLow', tr('sortPriceLowHigh', 'Price: low to high'), by(function (x) { return get(x) || 1e12; }, 1)], ['priceHigh', tr('sortPriceHighLow', 'Price: high to low'), by(get, -1)]]; };

  /* ---------------------------------------------------------------- pages
   * q/sort: kept in the same `state` fields the rest of the site uses (home search, category links). */
  var K = {
    excursions: {
      list: 'excursionsList', toolbar: 'excursionsToolbar', q: 'excursionSearchQuery', sort: 'excursionSortBy', ui: function () { return excursionsUi; }, fn: 'render',
      items: function () { return CATALOG.excursions; }, card: function (x) { return excursionsUi.renderCard(x); }, count: 'excursionsCount',
      text: function (x) { return [x.title, x.description]; }, seed: { cat: ['currentExcursionFilter', 'all'] },
      sorts: function () { return [popular()].concat(priceSorts(num('price')), [topRated()]); },
      facets: function () {
        return [
          check('cat', L('cat'), function (x) { return excursionsUi.categorySlug(x.category); }, { label: function (v) { var x = CATALOG.excursions.filter(function (o) { return excursionsUi.categorySlug(o.category) === v; })[0]; return x ? excursionsUi.categoryLabel(x.category) : v; } }),
          price(num('price')),
          check('duration', L('duration'), hoursOf, { label: L, order: ['d4', 'd8', 'dfull', 'dmulti'] }),
          rating(),
          check('incl', L('incl'), function (x) { return list(x.includes); })
        ];
      }
    },
    hotels: {
      list: 'hotelsList', toolbar: 'hotelsToolbar', q: 'searchQuery', sort: 'hotelSortBy', ui: function () { return hotels; }, fn: 'render',
      items: function () { return CATALOG.hotels.filter(function (h) { return !hotelUnavailable(h); }); }, card: function (x) { return hotels.listCard(x); }, count: 'hotelsCount',
      text: function (x) { return [x.name, x.location]; }, seed: { cat: ['currentFilter', 'all'] },
      sorts: function () { return [popular()].concat(priceSorts(function (h) { return estimatedHotelPricePerNight(h).perNight; }), [topRated()]); },
      facets: function () {
        return [
          check('cat', L('cat'), function (h) { return String(h.category || '').toLowerCase(); }, { label: function (v) { return hotels.categoryLabel(v); } }),
          price(function (h) { return estimatedHotelPricePerNight(h).perNight; }),
          rating(),
          check('area', L('area'), area),
          check('amen', L('amen'), function (h) { return list(h.amenities); }),
          check('room', tr('roomTypeLabel', 'Room type'), function (h) { return (h.rooms || []).map(function (r) { return String(loc(r.type)); }); })
        ];
      }
    },
    transfers: {
      list: 'transfersList', toolbar: 'transfersToolbar', q: 'transferSearchQuery', sort: 'transferSortBy', ui: function () { return transfersUi; }, fn: 'render',
      items: function () { return CATALOG.transfers.filter(function (v) { return Number(v.capacity || 0) >= (state.tripPax || 2); }); }, card: function (x) { return transfersUi.renderCard(x); }, count: 'transfersCount',
      text: function (x) { return [x.vehicleType, x.description]; },
      sorts: function () { return [['popular', tr('sortPopular', 'Most popular'), by(num('rating'), -1)]].concat(priceSorts(num('price')), [['capacity', tr('sortCapacity', 'Capacity'), by(num('capacity'), -1)]]); },
      facets: function () {
        return [
          price(num('price')),
          atLeast('cap', L('seats'), [10, 7, 4], num('capacity'), function (n) { return n + '+'; }),
          check('feats', L('feats'), function (v) { return list(v.features); }),
          rating()
        ];
      }
    },
    restaurants: {
      list: 'restaurantsFullList', toolbar: 'restaurantsToolbar', q: 'restaurantSearchQuery', sort: 'restaurantSortBy', ui: function () { return restaurantsUi; }, fn: 'renderFull',
      items: function () { return CATALOG.restaurants; }, card: function (x) { return restaurantsUi.listCard(x).replace(' lc-full lc-rest', ''); }, count: 'restaurantsCount',
      text: function (x) { return [x.name, x.cuisine, x.location]; }, seed: { type: ['restaurantType', 'all'], cuisine: ['restaurantCuisine', 'all'] },
      sorts: function () { return [popular(), topRated(), ['priceLow', tr('sortPriceLevelLow', 'Price level: low'), by(num('priceLevel'), 1)], ['priceHigh', tr('sortPriceLevelHigh', 'Price level: high'), by(num('priceLevel'), -1)]]; },
      facets: function () {
        return [
          check('type', L('type'), REST_TYPE, { label: function (v) { return v === 'cafe' ? tr('cafeCategoryLabel', 'Cafe') : tr('restaurantCategoryLabel', 'Restaurant'); } }),
          check('cuisine', L('cuisine'), function (r) { return r.cuisine; }),
          check('area', L('area'), area),
          check('plevel', L('plevel'), function (r) { return Number(r.priceLevel) || ''; }, { label: function (v) { return new Array(Math.min(4, +v) + 1).join('$'); }, order: [1, 2, 3, 4] }),
          rating(),
          flags('extras', L('extras'), [['menu', function (r) { return (r.menu || []).some(function (m) { return (m.items || []).length; }); }], ['phone', function (r) { return !!r.phone; }]])
        ];
      }
    },
    photographers: {
      list: 'photographersList', toolbar: 'photographersToolbar', q: 'phgSearchQuery', sort: 'phgSortBy', ui: function () { return window.photographersUi; }, fn: 'render',
      items: function () { return CATALOG.photographers || []; }, card: function (x) { return photographersUi.card(x); }, count: 'photographersCount',
      text: function (x) { return [x.name, x.tagline, x.location, x.description].concat((x.packages || []).map(function (p) { return loc(p.name); })); },
      sorts: function () { return [popular(), topRated()].concat(priceSorts(function (x) { return photographersUi.fromPrice(x); }), [['experience', tr('phgSortExperience', 'Experience'), by(num('experienceYears'), -1)]]); },
      facets: function () {
        return [
          price(function (x) { return photographersUi.fromPrice(x); }),
          check('pkg', L('pkgfeat'), function (x) { return (x.packages || []).map(function (p) { return String(loc(p.name)); }); }),
          atLeast('exp', L('exp'), [8, 5, 3], num('experienceYears'), function (n) { return L('years').replace('{n}', n); }),
          rating(),
          check('area', L('area'), area),
          flags('extras', L('extras'), [['verified', function (x) { return !!x.verified; }], ['online', function (x) { return !!x.online; }]])
        ];
      }
    },
    packages: {
      list: 'packagesList', count: 'packagesCount', ui: function () { return packagesUi; }, fn: 'render', replaces: ['#packagesChips', '.pkg-intro'],
      items: function () { return packagesUi.all(); }, card: function (x) { return packagesUi.renderCard(x); },
      text: function (x) { return [x.title, x.description].concat(list(x.includes)); }, seed: { type: ['currentPackageFilter', 'all'] },
      sorts: function () { return [popular()].concat(priceSorts(num('price')), [topRated()]); },
      facets: function () {
        return [
          check('type', L('type'), function (x) { return x.packageType; }, { label: pkgLabel }),
          price(num('price')),
          check('days', L('days'), function (x) { var d = Number(x.days) || 0; return !d ? '' : d === 1 ? 'day1' : d <= 3 ? 'day3' : 'day4'; }, { label: L, order: ['day1', 'day3', 'day4'] }),
          check('incl', L('incl'), function (x) { return list(x.includes); }),
          rating()
        ];
      }
    },
    nightlife: {
      list: 'nightlifeList', count: 'nightlifeCount', ui: function () { return window.nightlifeUi; }, fn: 'render', replaces: ['#nightlifeToolbar'],
      items: function () { return CATALOG.nightlife || []; }, card: function (x) { return nightlifeUi.card(x); },
      text: function (x) { return [loc(x.name), loc(x.location), loc(x.description)]; },
      sorts: function () { return [['soon', L('soon'), function (a, b) { return (dates(a)[0] || '9999').localeCompare(dates(b)[0] || '9999'); }]].concat(priceSorts(ticketFrom)); },
      facets: function () {
        var today = utils.todayIso(), end = utils.addDays(today, 7);
        return [
          check('type', L('type'), function (v) { return v.venueType; }, { label: function (k) { var n = NL_TYPES[k]; return n ? tr(n[0], n[1]) : k; } }),
          flags('when', L('when'), [['today', function (v) { return dates(v)[0] === today; }], ['week', function (v) { return !!dates(v)[0] && dates(v)[0] <= end; }]]),
          price(ticketFrom),
          check('area', L('area'), area)
        ];
      }
    },
    journal: {
      list: 'journalGrid', count: 'journalCount',
      items: function () { return CATALOG.articles || []; },
      card: function (a) {
        return lcCard({ cls: 'lc-article', click: "showArticlePage('" + E(a.id) + "')", img: getImageUrl(a.image), title: lf.esc(a.title), tags: [], loc: '',
          meta: [a.readTimeMinutes ? ['fa-regular fa-clock', L('min').replace('{n}', E(a.readTimeMinutes))] : null, a.author ? ['fa-regular fa-user', E(a.author)] : null],
          price: '', cta: tr('viewDetailsBtn', 'View details') }).replace('<div class="lc-foot">', '<p class="lc-ex">' + lf.esc(a.excerpt || '') + '</p><div class="lc-foot">');
      },
      text: function (a) { return [a.title, a.excerpt]; },
      sorts: function () { return [['newest', L('newest'), null], ['shortest', L('shortest'), by(num('readTimeMinutes'), 1)]]; },
      facets: function () {
        return [
          check('read', L('read'), function (a) { var m = Number(a.readTimeMinutes) || 0; return !m ? '' : m <= 3 ? 'r3' : m <= 5 ? 'r5' : 'r9'; }, { label: L, order: ['r3', 'r5', 'r9'] }),
          check('author', L('author'), function (a) { return a.author; })
        ];
      }
    },
    favorites: {
      list: 'favoritesList', count: 'favCount', ui: function () { return favorites; }, fn: 'render',
      items: function () {
        var fav = state.favorites || [], out = [];
        SAVED.forEach(function (s) { (s[1]() || []).forEach(function (x) { if (fav.indexOf(x.id) > -1) out.push({ item: x, kind: s[0], draw: s[2] }); }); });
        return out;
      },
      card: function (r) { return r.draw(r.item); },
      text: function (r) { return [loc(r.item.title), loc(r.item.name), loc(r.item.vehicleType), loc(r.item.location)]; },
      sorts: function () { return []; },
      facets: function () { return [check('kind', L('saved'), function (r) { return r.kind; }, { label: L, order: SAVED.map(function (s) { return s[0]; }) })]; },
      after: function (items) { var e = doc.getElementById('emptyFavorites'); if (e) e.classList.toggle('hidden', !!items.length); var lay = this.lay; if (lay) lay.hidden = !items.length; favorites.paint(); }
    }
  };

  /* ---------------------------------------------------------------- filtering */
  function st(kind) { var c = K[kind]; return c.st || (c.st = { sel: {}, min: null, max: null, q: '', sort: '', page: 1, sig: '', open: {}, all: {} }); }
  function queryOf(kind) { var c = K[kind]; return String((c.q ? state[c.q] : st(kind).q) || '').trim().toLowerCase(); }
  function facetsOf(kind) { return K[kind].facets().filter(function (f) { return !(window.DS_GUIDE && f.type === 'price'); }); }
  function matches(kind, x, f) {
    var s = st(kind);
    if (f.type === 'price') {
      if (s.min == null && s.max == null) return true;
      var p = f.num(x); return !!p && (s.min == null || p >= s.min) && (s.max == null || p <= s.max);
    }
    var sel = s.sel[f.key];
    if (!sel || !sel.length) return true;
    if (f.type === 'min') return f.num(x) >= sel[0];
    return f.values(x).some(function (v) { return sel.indexOf(v) > -1; });
  }
  function searched(kind) {
    var q = queryOf(kind), c = K[kind];
    return c.items().filter(function (x) { return !q || c.text(x).map(loc).join(' ').toLowerCase().indexOf(q) > -1; });
  }
  function filtered(kind, facets, skip) {
    return searched(kind).filter(function (x) { return facets.every(function (f) { return f === skip || matches(kind, x, f); }); });
  }
  function sorted(kind, items) {
    var c = K[kind], cur = c.sort ? state[c.sort] : st(kind).sort, all = c.sorts();
    var s = all.filter(function (o) { return o[0] === cur; })[0] || all[0];
    return s && s[2] ? items.slice().sort(s[2]) : items;
  }
  // options of one facet with the number of results each would give; null = the facet cannot narrow this list
  function options(kind, facets, f) {
    var s = st(kind), every = K[kind].items(), pool = filtered(kind, facets, f), sel = s.sel[f.key] || [];
    if (f.type === 'min') {
      var steps = f.steps.filter(function (n) { return every.some(function (x) { return f.num(x) >= n; }); });
      if (!steps.length || (!sel.length && steps.every(function (n) { return every.every(function (x) { return f.num(x) >= n; }); }))) return null;
      return steps.map(function (n) { return { v: n, label: f.label(n), n: pool.filter(function (x) { return f.num(x) >= n; }).length, on: sel[0] === n }; });
    }
    var values = [], total = {};
    every.forEach(function (x) { f.values(x).forEach(function (v) { if (!total[v]) values.push(v); total[v] = (total[v] || 0) + 1; }); });
    s.sel[f.key] = sel = sel.filter(function (v) { return values.indexOf(v) > -1; });   // e.g. after a language switch
    if (!values.length || (!sel.length && values.length === 1 && total[values[0]] === every.length)) return null;
    if (f.order) values.sort(function (a, b) { return f.order.indexOf(a) - f.order.indexOf(b); });
    else values.sort(function (a, b) { return total[b] - total[a] || String(a).localeCompare(String(b), lang()); });
    return values.slice(0, f.max).map(function (v) {
      return { v: v, label: f.label(v), n: pool.filter(function (x) { return f.values(x).indexOf(v) > -1; }).length, on: sel.indexOf(v) > -1 };
    });
  }
  function activeList(kind, facets) {
    var s = st(kind), out = [];
    facets.forEach(function (f) {
      if (f.type === 'price') {
        if (s.min != null || s.max != null) out.push({ key: 'price', v: '', label: (s.min != null ? lfFromEgp(s.min) : '0') + ' – ' + (s.max != null ? lfFromEgp(s.max) : '∞') + ' ' + lfCur() });
        return;
      }
      (s.sel[f.key] || []).forEach(function (v) { out.push({ key: f.key, v: v, label: f.label(v) }); });
    });
    return out;
  }

  /* ---------------------------------------------------------------- drawing */
  function section(kind, key, title, body) {
    return '<details class="wl-f" data-key="' + E(key) + '"' + (st(kind).open[key] === false ? '' : ' open') + '><summary>' + E(title) + '</summary>' + body + '</details>';
  }
  function optBtn(attrs, o, type) {
    var off = !o.on && o.n === 0;
    return '<button type="button" role="' + type + '" aria-checked="' + o.on + '" class="wl-opt' + (o.on ? ' on' : '') + '"' + (off ? ' disabled' : '') + ' ' + attrs + '><span class="' + (type === 'radio' ? 'wl-dot' : 'wl-box') + '" aria-hidden="true"></span><span class="wl-lb">' + E(o.label) + '</span>' + (o.n == null ? '' : '<span class="wl-n">' + o.n + '</span>') + '</button>';
  }
  function sideBody(kind, facets) {
    var s = st(kind), out = '';
    facets.forEach(function (f) {
      if (f.type === 'price') {
        if (!K[kind].items().some(function (x) { return f.num(x) > 0; })) return;
        out += section(kind, 'price', f.title, '<div class="wl-price"><label><span>' + E(tr('minPriceLabel', 'Min')) + '</span><input type="number" inputmode="numeric" min="0" data-wl="min" value="' + E(lfFromEgp(s.min)) + '" placeholder="0"></label><i aria-hidden="true">–</i><label><span>' + E(tr('maxPriceLabel', 'Max')) + '</span><input type="number" inputmode="numeric" min="0" data-wl="max" value="' + E(lfFromEgp(s.max)) + '" placeholder="∞"></label><em>' + E(lfCur()) + '</em></div>');
        return;
      }
      var opts = options(kind, facets, f); if (!opts) return;
      var radio = f.type === 'min', rows = opts.map(function (o, i) { o._i = i; return o; }), body = '';
      if (radio) body = optBtn('data-wl="any" data-sec="' + f.key + '"', { label: L('any'), on: !(s.sel[f.key] || []).length, n: null }, 'radio');
      var cut = !s.all[f.key] && rows.length > 7;
      body += rows.filter(function (o, i) { return !cut || i < 6 || o.on; }).map(function (o) { return optBtn('data-wl="opt" data-sec="' + f.key + '" data-i="' + o._i + '"', o, radio ? 'radio' : 'checkbox'); }).join('');
      if (rows.length > 7) body += '<button type="button" class="wl-more" data-wl="more" data-sec="' + f.key + '">' + E(cut ? L('more').replace('{n}', rows.length) : L('less')) + '</button>';
      out += section(kind, f.key, f.title, '<div class="wl-opts" role="' + (radio ? 'radiogroup' : 'group') + '">' + body + '</div>');
    });
    return out;
  }

  function pager(listEl, s, total, redraw) {
    var pages = Math.max(1, Math.ceil(total / PAGE)), bar = listEl.nextElementSibling;
    if (!bar || !bar.classList.contains('pgwrap')) bar = null;
    if (pages < 2) { if (bar) bar.remove(); return; }
    if (!bar) { bar = doc.createElement('div'); bar.className = 'pgwrap'; listEl.parentNode.insertBefore(bar, listEl.nextSibling); }
    bar.onclick = function (e) {
      var b = e.target.closest('button[data-p]'); if (!b || b.disabled) return;
      s.page = +b.dataset.p; redraw(); window.scrollTo({ top: listEl.getBoundingClientRect().top + window.scrollY - 150, behavior: 'smooth' });
    };
    var rtl = root.dir === 'rtl', prev = rtl ? '›' : '‹', next = rtl ? '‹' : '›';
    var nav = function (p, txt, off) { return '<button type="button" class="pg-nav" data-p="' + p + '"' + (off ? ' disabled' : '') + '>' + txt + '</button>'; };
    var html = nav(s.page - 1, prev, s.page === 1), shown = {}, last = 0;
    [1, 2, s.page - 1, s.page, s.page + 1, pages - 1, pages].forEach(function (p) { if (p >= 1 && p <= pages) shown[p] = 1; });
    Object.keys(shown).map(Number).sort(function (a, b) { return a - b; }).forEach(function (p) {
      if (last && p - last > 1) html += '<button type="button" class="pg-more" tabindex="-1">…</button>'; last = p;
      html += '<button type="button" data-p="' + p + '"' + (p === s.page ? ' class="on" aria-current="page"' : '') + '>' + p + '</button>';
    });
    bar.innerHTML = '<div class="pgbar">' + html + nav(s.page + 1, next, s.page === pages) + '</div>';
  }

  function draw(kind) {
    var c = K[kind], listEl = doc.getElementById(c.list);
    if (!c.lay || !listEl || !window.__catalogReady) return;
    var s = st(kind);
    // a choice made elsewhere (home category tiles, search box links) becomes a ticked filter here
    Object.keys(c.seed || {}).forEach(function (key) {
      var f = c.seed[key], v = state[f[0]];
      if (v && v !== f[1]) { s.sel[key] = [v]; state[f[0]] = f[1]; }
    });
    var facets = facetsOf(kind), items = sorted(kind, filtered(kind, facets)), act = activeList(kind, facets);
    var sig = JSON.stringify([s.sel, s.min, s.max, queryOf(kind), c.sort ? state[c.sort] : s.sort]);
    if (sig !== s.sig) { s.sig = sig; s.page = 1; }
    s.page = Math.min(s.page, Math.max(1, Math.ceil(items.length / PAGE)));

    listEl.className = 'lc-grid';
    listEl.innerHTML = items.length ? items.slice((s.page - 1) * PAGE, s.page * PAGE).map(c.card).join('') : '<div class="wl-empty"><p>' + E(c.items().length ? L('none') : L('empty')) + '</p></div>';
    pager(listEl, s, items.length, function () { draw(kind); });
    var countEl = c.count && doc.getElementById(c.count);
    if (TXT['h_' + kind] && listEl.closest('.page')) {   // translated line under the page title (the template has it in English only)
      var line = $('.listing-hero .listing-count', listEl.closest('.page'));
      if (line) line.innerHTML = E(L('h_' + kind)).replace('{n}', '<span id="' + c.count + '">' + items.length + '</span>');
    } else if (countEl && kind !== 'favorites') countEl.textContent = items.length;

    var aside = $('.wl-side', c.lay), focus = aside.contains(doc.activeElement) ? doc.activeElement : null;
    var mark = focus && focus.dataset.wl ? '[data-wl="' + focus.dataset.wl + '"]' + (focus.dataset.sec ? '[data-sec="' + focus.dataset.sec + '"]' : '') + (focus.dataset.i ? '[data-i="' + focus.dataset.i + '"]' : '') : '';
    var body = sideBody(kind, facets);
    aside.innerHTML = '<div class="wl-side-h"><h2>' + E(tr('filtersTitle', 'Filters')) + '</h2><button type="button" data-wl="clear">' + E(tr('clearAll', 'Clear all')) + '</button></div>' + body +
      '<button type="button" class="wl-done" data-wl="done">' + E(L('show').replace('{n}', items.length)) + '</button>';
    aside.hidden = !body;
    if (mark) { var again = $(mark, aside); if (again) again.focus({ preventScroll: true }); }

    $('.wl-count', c.lay).textContent = tr('resultsCountLabel', '{n} results').replace('{n}', items.length);
    var sel = $('.wl-sort select', c.lay), sorts = c.sorts(), cur = c.sort ? state[c.sort] : s.sort;
    sel.parentNode.hidden = sorts.length < 2;
    $('.wl-sort span', c.lay).textContent = tr('sortByLabel', 'Sort by');
    sel.innerHTML = sorts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + E(o[1]) + '</option>'; }).join('');
    var own = $('.wl-q', c.lay); if (own) own.placeholder = L('search');

    // phones: filter button badge + removable chips
    var host = c.host, badge = $('.lf-badge', host); if (badge) { badge.textContent = act.length; badge.hidden = !act.length; }
    var btn = $('.lf-btn', host); if (btn) btn.classList.toggle('is-on', !!act.length);
    var word = btn && $('span', btn); if (word) { word.removeAttribute('data-i18n'); word.textContent = tr('filtersTitle', 'Filters'); }
    var row = $('.wl-chips', c.lay);
    row.innerHTML = act.map(function (a, i) { return '<button type="button" class="lf-chip" data-chip="' + i + '">' + E(a.label) + '<i class="fa-solid fa-xmark" aria-hidden="true"></i></button>'; }).join('');
    row.onclick = function (e) {
      var b = e.target.closest('[data-chip]'); if (!b) return;
      var a = act[+b.dataset.chip];
      if (a.key === 'price') s.min = s.max = null; else s.sel[a.key] = s.sel[a.key].filter(function (v) { return v !== a.v; });
      draw(kind);
    };
    if (c.after) c.after.call(c, c.items());
  }

  function clear(kind) {
    var c = K[kind], s = st(kind);
    s.sel = {}; s.min = s.max = null; s.q = '';
    var inp = $('input[type="search"]', c.host); if (inp) inp.value = '';
    if (c.ui && c.ui() && c.ui().clearFilters) c.ui().clearFilters(); else draw(kind);
  }
  function drawer(lay, on) { lay.classList.toggle('wl-open', on); doc.body.classList.toggle('lf-lock', on); }

  /* ---------------------------------------------------------------- mounting */
  function frame(c, listEl) {
    var lay = doc.createElement('div'); lay.className = 'wl-layout';
    var col = doc.createElement('div'); col.className = 'wl-side-col';
    var aside = doc.createElement('aside'); aside.className = 'wl-side'; aside.setAttribute('aria-label', tr('filtersTitle', 'Filters'));
    var main = doc.createElement('div'); main.className = 'wl-main';
    var bar = doc.createElement('div'); bar.className = 'wl-bar';
    bar.innerHTML = '<p class="wl-count" aria-live="polite"></p><label class="wl-sort"><span></span><select></select></label>';
    var chips = doc.createElement('div'); chips.className = 'wl-chips';
    var host = c.toolbar && doc.getElementById(c.toolbar);
    var at = host ? host.parentElement : (listEl.parentElement.classList.contains('page') || listEl.parentElement.parentElement.classList.contains('page') ? listEl : listEl.parentElement);
    at.parentNode.insertBefore(lay, at);
    if (host) col.appendChild(at);
    else {
      host = doc.createElement('div'); host.className = 'wl-tool';
      host.innerHTML = '<div class="lf-bar"><label class="lf-search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input class="wl-q" type="search" autocomplete="off" enterkeyhint="search"></label><button type="button" class="lf-btn"><i class="fa-solid fa-sliders" aria-hidden="true"></i><b class="lf-badge" hidden></b></button></div>';
      var w = doc.createElement('div'); w.appendChild(host); col.appendChild(w);
    }
    col.appendChild(aside); lay.appendChild(col); lay.appendChild(main);
    main.appendChild(bar); main.appendChild(chips); main.appendChild(listEl);
    c.lay = lay; c.host = host;
    return { lay: lay, aside: aside, bar: bar, host: host };
  }

  function mount(kind) {
    var c = K[kind], listEl = doc.getElementById(c.list);
    if (!listEl || c.lay && c.lay.isConnected) return;
    if (c.toolbar && !doc.getElementById(c.toolbar)) return;
    var ui_ = c.ui && c.ui();
    var f = frame(c, listEl), s = st(kind);
    (c.replaces || []).forEach(function (sel) { $$(sel).forEach(function (n) { n.hidden = true; n.classList.add('wl-gone'); }); });
    var own = $('.wl-q', f.host);
    if (own) {
      own.addEventListener('input', function () { s.q = own.value; draw(kind); });
      $('.lf-btn', f.host).addEventListener('click', function () { drawer(f.lay, true); });
    }
    f.lay.addEventListener('click', function (e) { if (e.target === f.lay) drawer(f.lay, false); });
    f.aside.addEventListener('toggle', function (e) { var d = e.target; if (d.dataset && d.dataset.key) s.open[d.dataset.key] = d.open; }, true);
    f.aside.addEventListener('click', function (e) {
      var b = e.target.closest('[data-wl]'); if (!b || b.tagName === 'INPUT') return;
      var act = b.dataset.wl, key = b.dataset.sec;
      if (act === 'done') return drawer(f.lay, false);
      if (act === 'clear') return clear(kind);
      if (act === 'more') s.all[key] = !s.all[key];
      if (act === 'any') s.sel[key] = [];
      if (act === 'opt') {
        var facets = facetsOf(kind), facet = facets.filter(function (x) { return x.key === key; })[0], o = options(kind, facets, facet)[+b.dataset.i];
        if (facet.type === 'min') s.sel[key] = [o.v];
        else s.sel[key] = o.on ? s.sel[key].filter(function (v) { return v !== o.v; }) : (s.sel[key] || []).concat(o.v);
      }
      draw(kind);
    });
    f.aside.addEventListener('change', function (e) {
      if (e.target.dataset.wl !== 'min' && e.target.dataset.wl !== 'max') return;
      s.min = lfToEgp($('[data-wl="min"]', f.aside).value); s.max = lfToEgp($('[data-wl="max"]', f.aside).value);
      draw(kind);
    });
    $('select', f.bar).addEventListener('change', function (e) { if (c.sort) state[c.sort] = e.target.value; else s.sort = e.target.value; draw(kind); });
    // the site's own renderers (language, currency, dates, favourites, catalogue refresh) now draw through this system
    if (kind === 'journal') window.renderJournalPage = function () { draw('journal'); };
    else if (ui_) ui_[c.fn] = function () { draw(kind); };
    draw(kind);
  }

  /* ---------------------------------------------------------------- reviews: same frame; the reviews page keeps its own server-side filtering */
  function mountReviews() {
    var chips = doc.getElementById('rvpFilters'), panel = doc.getElementById('rvpListPanel');
    if (!chips || !panel || chips.dataset.wl) return; chips.dataset.wl = '1';
    var lay = doc.createElement('div'); lay.className = 'wl-layout wl-reviews';
    lay.innerHTML = '<div class="wl-side-col"><aside class="wl-side"></aside></div><div class="wl-main"></div>';
    panel.insertBefore(lay, panel.firstChild);
    var aside = $('.wl-side', lay), main = $('.wl-main', lay);
    [chips, doc.getElementById('rvpList'), doc.getElementById('rvpMore')].forEach(function (n) { if (n) main.appendChild(n); });
    chips.hidden = true; chips.classList.add('wl-gone');
    var paint = function () {
      var btns = $$('button.rvp-chip', chips); if (!btns.length) return;
      var row = function (b, i, role) { return '<button type="button" role="' + role + '" aria-checked="' + b.classList.contains('on') + '" class="wl-opt' + (b.classList.contains('on') ? ' on' : '') + '" data-i="' + i + '"><span class="' + (role === 'radio' ? 'wl-dot' : 'wl-box') + '" aria-hidden="true"></span><span class="wl-lb">' + E(b.textContent.trim()) + '</span></button>'; };
      var kinds = '', extra = '';
      btns.forEach(function (b, i) {
        var m = /filter\('(\w+)'/.exec(b.getAttribute('onclick') || '');
        if (m && m[1] === 'kind') kinds += row(b, i, 'radio'); else if (m && m[1] === 'photos') extra += row(b, i, 'checkbox'); else extra += '<button type="button" class="wl-more" data-i="' + i + '">⇅ ' + E(b.textContent.trim()) + '</button>';
      });
      aside.innerHTML = '<div class="wl-side-h"><h2>' + E(tr('filtersTitle', 'Filters')) + '</h2></div><details class="wl-f" open><summary>' + E(L('kind')) + '</summary><div class="wl-opts">' + kinds + '</div></details><details class="wl-f" open><summary>' + E(L('extras')) + '</summary><div class="wl-opts">' + extra + '</div></details>';
    };
    aside.addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (b) { var t_ = $$('button.rvp-chip', chips)[+b.dataset.i]; if (t_) t_.click(); } });
    new MutationObserver(paint).observe(chips, { childList: true });
    paint();
  }

  /* ---------------------------------------------------------------- start */
  function all() {
    Object.keys(K).forEach(function (kind) { try { mount(kind); if (K[kind].lay) draw(kind); } catch (e) { console.warn('www-listing ' + kind, e); } });
    try { mountReviews(); } catch (e) { console.warn('www-listing reviews', e); }
  }
  function init() {
    if (typeof lf === 'undefined' || typeof lcCard === 'undefined') return;
    lf.sync = function () {};
    lf.open = function (kind) { if (K[kind] && K[kind].lay) drawer(K[kind].lay, true); };
    var n = 0, iv = setInterval(function () { if (window.__catalogReady) { clearInterval(iv); all(); } else if (++n > 200) clearInterval(iv); }, 150);
    var prev = window.DS_renderSiteBits;
    window.DS_renderSiteBits = function () { if (prev) prev.apply(this, arguments); if (window.__catalogReady) all(); };
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') $$('.wl-layout.wl-open').forEach(function (l) { drawer(l, false); }); });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
