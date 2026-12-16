/* Discover Sharm — the standard list of amenities / services (hotels, restaurants, transfers).
   Owners PICK from this list in the console instead of typing free text; every entry has a real icon and a name in all 6 site languages.
   Row: [icon, group, who, en, ar, ru, de, it, tr]   who: h = hotel, r = restaurant / café, t = transfer vehicle
   The English name is the stored key (so older data keeps matching). Also used by the public pages to show the right icon + translated name. */
(function (root) {
  var GROUPS = [['general', 'خدمات عامة', 'fa-hotel'], ['room', 'داخل الغرفة', 'fa-bed'], ['food', 'الأكل والشرب', 'fa-utensils'], ['pool', 'المسبح والشاطئ', 'fa-water-ladder'], ['well', 'الصحة والرياضة', 'fa-spa'],
    ['kids', 'العائلة والأطفال', 'fa-children'], ['fun', 'الترفيه والتسلية', 'fa-guitar'], ['go', 'المواصلات والانتقالات', 'fa-van-shuttle'], ['biz', 'الأعمال والفعاليات', 'fa-briefcase'], ['safe', 'الأمان والرعاية الصحية', 'fa-shield-halved'],
    ['acc', 'ذوو الاحتياجات والسياسات', 'fa-wheelchair']];
  var R = [
    // ---- general
    ['fa-wifi', 'general', 'hrt', 'Free WiFi', 'واي فاي مجاني', 'Бесплатный Wi-Fi', 'Kostenloses WLAN', 'Wi-Fi gratuito', 'Ücretsiz Wi-Fi'],
    ['fa-clock', 'general', 'h', '24-hour reception', 'استقبال 24 ساعة', 'Круглосуточная стойка регистрации', '24-Stunden-Rezeption', 'Reception 24 ore', '24 saat resepsiyon'],
    ['fa-bell-concierge', 'general', 'h', 'Room service', 'خدمة الغرف', 'Обслуживание номеров', 'Zimmerservice', 'Servizio in camera', 'Oda servisi'],
    ['fa-concierge-bell', 'general', 'h', 'Concierge', 'كونسيرج', 'Консьерж', 'Concierge', 'Concierge', 'Konsiyerj'],
    ['fa-suitcase', 'general', 'h', 'Luggage storage', 'حفظ الأمتعة', 'Камера хранения багажа', 'Gepäckaufbewahrung', 'Deposito bagagli', 'Bagaj emanet'],
    ['fa-calendar-check', 'general', 'h', 'Early check-in / late check-out', 'تسجيل دخول مبكر / خروج متأخر', 'Ранний заезд / поздний выезд', 'Früher Check-in / später Check-out', 'Check-in anticipato / check-out posticipato', 'Erken giriş / geç çıkış'],
    ['fa-shirt', 'general', 'h', 'Laundry service', 'خدمة غسيل الملابس', 'Прачечная', 'Wäscheservice', 'Servizio lavanderia', 'Çamaşırhane hizmeti'],
    ['fa-broom', 'general', 'h', 'Daily housekeeping', 'تنظيف يومي', 'Ежедневная уборка', 'Tägliche Zimmerreinigung', 'Pulizia giornaliera', 'Günlük temizlik'],
    ['fa-language', 'general', 'h', 'Multilingual staff', 'فريق متعدد اللغات', 'Многоязычный персонал', 'Mehrsprachiges Personal', 'Personale multilingue', 'Çok dilli personel'],
    ['fa-money-bill-transfer', 'general', 'h', 'Currency exchange', 'صرافة', 'Обмен валюты', 'Geldwechsel', 'Cambio valuta', 'Döviz bürosu'],
    ['fa-bag-shopping', 'general', 'h', 'Gift shop', 'متجر هدايا', 'Сувенирный магазин', 'Geschenkeladen', 'Negozio di souvenir', 'Hediyelik eşya dükkanı'],
    ['fa-scissors', 'general', 'h', 'Hairdresser / beauty salon', 'كوافير / صالون تجميل', 'Парикмахерская / салон красоты', 'Friseur / Schönheitssalon', 'Parrucchiere / salone di bellezza', 'Kuaför / güzellik salonu'],
    ['fa-credit-card', 'general', 'hr', 'Credit cards accepted', 'يقبل البطاقات الائتمانية', 'Принимаются кредитные карты', 'Kreditkarten akzeptiert', 'Carte di credito accettate', 'Kredi kartı geçerli'],
    // ---- room
    ['fa-snowflake', 'room', 'hrt', 'Air conditioning', 'تكييف', 'Кондиционер', 'Klimaanlage', 'Aria condizionata', 'Klima'],
    ['fa-tv', 'room', 'h', 'Satellite TV', 'تلفزيون بالأقمار الصناعية', 'Спутниковое ТВ', 'Satelliten-TV', 'TV satellitare', 'Uydu TV'],
    ['fa-martini-glass', 'room', 'h', 'Minibar', 'ميني بار', 'Мини-бар', 'Minibar', 'Minibar', 'Minibar'],
    ['fa-vault', 'room', 'h', 'In-room safe', 'خزنة بالغرفة', 'Сейф в номере', 'Safe im Zimmer', 'Cassaforte in camera', 'Oda kasası'],
    ['fa-umbrella', 'room', 'h', 'Balcony / terrace', 'بلكونة / تراس', 'Балкон / терраса', 'Balkon / Terrasse', 'Balcone / terrazza', 'Balkon / teras'],
    ['fa-mountain-sun', 'room', 'h', 'Sea view', 'إطلالة على البحر', 'Вид на море', 'Meerblick', 'Vista mare', 'Deniz manzarası'],
    ['fa-shower', 'room', 'h', 'Private bathroom', 'حمام خاص', 'Отдельная ванная комната', 'Eigenes Badezimmer', 'Bagno privato', 'Özel banyo'],
    ['fa-wind', 'room', 'h', 'Hair dryer', 'سشوار', 'Фен', 'Haartrockner', 'Asciugacapelli', 'Saç kurutma makinesi'],
    ['fa-kitchen-set', 'room', 'h', 'Kitchenette', 'مطبخ صغير', 'Мини-кухня', 'Küchenzeile', 'Angolo cottura', 'Mini mutfak'],
    ['fa-key', 'room', 'h', 'Key card access', 'دخول بكارت', 'Электронные ключ-карты', 'Zutritt per Schlüsselkarte', 'Accesso con key card', 'Kartlı giriş'],
    ['fa-charging-station', 'room', 'ht', 'USB charging', 'شواحن USB', 'USB-зарядка', 'USB-Ladeanschluss', 'Ricarica USB', 'USB şarj'],
    ['fa-ban', 'room', 'h', 'Non-smoking rooms', 'غرف غير مدخنين', 'Номера для некурящих', 'Nichtraucherzimmer', 'Camere per non fumatori', 'Sigara içilmeyen odalar'],
    // ---- food & drink
    ['fa-utensils', 'food', 'h', 'Restaurant', 'مطعم', 'Ресторан', 'Restaurant', 'Ristorante', 'Restoran'],
    ['fa-plate-wheat', 'food', 'h', 'Buffet meals', 'وجبات بوفيه', 'Шведский стол', 'Buffet', 'Buffet', 'Açık büfe'],
    ['fa-mug-saucer', 'food', 'hr', 'Breakfast', 'إفطار', 'Завтрак', 'Frühstück', 'Colazione', 'Kahvaltı'],
    ['fa-gem', 'food', 'h', 'All inclusive', 'شامل كل شيء', 'Всё включено', 'All Inclusive', 'All inclusive', 'Her şey dahil'],
    ['fa-martini-glass-citrus', 'food', 'hr', 'Bar', 'بار', 'Бар', 'Bar', 'Bar', 'Bar'],
    ['fa-mug-hot', 'food', 'hr', 'Café / coffee shop', 'كافيه', 'Кафе', 'Café', 'Caffè', 'Kafe'],
    ['fa-fire-burner', 'food', 'hr', 'BBQ / grill', 'شواء / مشويات', 'Гриль / барбекю', 'Grill / BBQ', 'Griglia / barbecue', 'Izgara / barbekü'],
    ['fa-fish-fins', 'food', 'r', 'Seafood', 'مأكولات بحرية', 'Морепродукты', 'Meeresfrüchte', 'Frutti di mare', 'Deniz ürünleri'],
    ['fa-hand-holding-heart', 'food', 'hr', 'Halal food', 'طعام حلال', 'Халяль', 'Halal-Speisen', 'Cibo halal', 'Helal yemek'],
    ['fa-carrot', 'food', 'r', 'Vegetarian / vegan options', 'خيارات نباتية', 'Вегетарианские блюда', 'Vegetarische / vegane Optionen', 'Opzioni vegetariane / vegane', 'Vejetaryen / vegan seçenekler'],
    ['fa-wheat-awn', 'food', 'r', 'Gluten-free options', 'خيارات بدون جلوتين', 'Блюда без глютена', 'Glutenfreie Optionen', 'Opzioni senza glutine', 'Glütensiz seçenekler'],
    ['fa-ice-cream', 'food', 'r', 'Desserts & ice cream', 'حلويات وآيس كريم', 'Десерты и мороженое', 'Desserts & Eis', 'Dolci e gelati', 'Tatlılar ve dondurma'],
    ['fa-pizza-slice', 'food', 'r', 'Pizza', 'بيتزا', 'Пицца', 'Pizza', 'Pizza', 'Pizza'],
    ['fa-bag-shopping', 'food', 'r', 'Takeaway', 'طلبات سفري', 'Еда навынос', 'Zum Mitnehmen', 'Da asporto', 'Paket servis'],
    ['fa-van-shuttle', 'food', 'r', 'Delivery', 'توصيل', 'Доставка', 'Lieferservice', 'Consegna a domicilio', 'Eve teslimat'],
    ['fa-calendar-check', 'food', 'r', 'Reservations', 'حجز طاولات', 'Бронирование столиков', 'Tischreservierung', 'Prenotazione tavoli', 'Rezervasyon'],
    ['fa-smoking', 'food', 'r', 'Shisha', 'شيشة', 'Кальян', 'Shisha', 'Shisha', 'Nargile'],
    ['fa-umbrella-beach', 'food', 'r', 'Outdoor seating', 'جلسات خارجية', 'Столики на открытом воздухе', 'Außenbereich', 'Posti all\'aperto', 'Açık hava oturma'],
    // ---- pool & beach
    ['fa-water-ladder', 'pool', 'h', 'Swimming pool', 'حمام سباحة', 'Бассейн', 'Swimmingpool', 'Piscina', 'Yüzme havuzu'],
    ['fa-child', 'pool', 'h', 'Kids pool', 'حمام سباحة للأطفال', 'Детский бассейн', 'Kinderbecken', 'Piscina per bambini', 'Çocuk havuzu'],
    ['fa-sun', 'pool', 'h', 'Heated pool', 'حمام سباحة مدفأ', 'Подогреваемый бассейн', 'Beheizter Pool', 'Piscina riscaldata', 'Isıtmalı havuz'],
    ['fa-umbrella-beach', 'pool', 'h', 'Private beach', 'شاطئ خاص', 'Собственный пляж', 'Privatstrand', 'Spiaggia privata', 'Özel plaj'],
    ['fa-umbrella', 'pool', 'h', 'Sun loungers & umbrellas', 'شمسيات وكراسي شاطئ', 'Шезлонги и зонтики', 'Sonnenliegen & Sonnenschirme', 'Lettini e ombrelloni', 'Şezlong ve şemsiye'],
    ['fa-fish', 'pool', 'h', 'Diving center', 'مركز غوص', 'Дайвинг-центр', 'Tauchzentrum', 'Centro immersioni', 'Dalış merkezi'],
    ['fa-sailboat', 'pool', 'h', 'Water sports', 'رياضات مائية', 'Водные виды спорта', 'Wassersport', 'Sport acquatici', 'Su sporları'],
    ['fa-anchor', 'pool', 'h', 'Marina / jetty', 'مرسى / رصيف', 'Пристань', 'Steg / Marina', 'Molo / marina', 'İskele'],
    ['fa-hot-tub-person', 'pool', 'h', 'Jacuzzi', 'جاكوزي', 'Джакузи', 'Whirlpool', 'Jacuzzi', 'Jakuzi'],
    // ---- wellness & sport
    ['fa-spa', 'well', 'h', 'Spa & wellness', 'سبا ومركز صحي', 'Спа и велнес', 'Spa & Wellness', 'Spa e benessere', 'Spa ve wellness'],
    ['fa-dumbbell', 'well', 'h', 'Gym', 'جيم', 'Тренажёрный зал', 'Fitnessstudio', 'Palestra', 'Spor salonu'],
    ['fa-fire', 'well', 'h', 'Sauna & steam room', 'ساونا وغرفة بخار', 'Сауна и парная', 'Sauna & Dampfbad', 'Sauna e bagno turco', 'Sauna ve buhar odası'],
    ['fa-hands-bubbles', 'well', 'h', 'Massage', 'مساج', 'Массаж', 'Massage', 'Massaggi', 'Masaj'],
    ['fa-person-praying', 'well', 'h', 'Yoga & meditation', 'يوجا وتأمل', 'Йога и медитация', 'Yoga & Meditation', 'Yoga e meditazione', 'Yoga ve meditasyon'],
    ['fa-table-tennis-paddle-ball', 'well', 'h', 'Tennis / squash', 'تنس / اسكواش', 'Теннис / сквош', 'Tennis / Squash', 'Tennis / squash', 'Tenis / squash'],
    ['fa-futbol', 'well', 'h', 'Football pitch', 'ملعب كرة قدم', 'Футбольное поле', 'Fußballplatz', 'Campo da calcio', 'Futbol sahası'],
    ['fa-volleyball', 'well', 'h', 'Beach volleyball', 'كرة طائرة شاطئية', 'Пляжный волейбол', 'Beachvolleyball', 'Beach volley', 'Plaj voleybolu'],
    ['fa-golf-ball-tee', 'well', 'h', 'Golf', 'جولف', 'Гольф', 'Golf', 'Golf', 'Golf'],
    ['fa-bicycle', 'well', 'h', 'Bicycle rental', 'تأجير دراجات', 'Прокат велосипедов', 'Fahrradverleih', 'Noleggio biciclette', 'Bisiklet kiralama'],
    ['fa-person-hiking', 'well', 'h', 'Hiking & safari trips', 'رحلات سفاري وهايكنج', 'Походы и сафари', 'Wander- & Safaritouren', 'Escursioni e safari', 'Yürüyüş ve safari turları'],
    // ---- kids & family
    ['fa-children', 'kids', 'hr', 'Kids club', 'نادي أطفال', 'Детский клуб', 'Kinderclub', 'Baby club', 'Çocuk kulübü'],
    ['fa-puzzle-piece', 'kids', 'hr', 'Playground', 'ملعب أطفال', 'Детская площадка', 'Spielplatz', 'Area giochi', 'Oyun alanı'],
    ['fa-baby-carriage', 'kids', 'ht', 'Baby cots & high chairs', 'سراير أطفال وكراسي طعام', 'Детские кроватки и стульчики', 'Babybetten & Hochstühle', 'Culle e seggioloni', 'Bebek yatağı ve mama sandalyesi'],
    ['fa-baby', 'kids', 'ht', 'Child seat', 'كرسي أطفال', 'Детское кресло', 'Kindersitz', 'Seggiolino per bambini', 'Çocuk koltuğu'],
    ['fa-people-roof', 'kids', 'hr', 'Family friendly', 'مناسب للعائلات', 'Подходит для семей', 'Familienfreundlich', 'Adatto alle famiglie', 'Aile dostu'],
    ['fa-utensils', 'kids', 'r', 'Kids menu', 'منيو أطفال', 'Детское меню', 'Kinderkarte', 'Menu bambini', 'Çocuk menüsü'],
    ['fa-heart', 'kids', 'h', 'Romantic / honeymoon packages', 'باقات رومانسية / شهر العسل', 'Романтические пакеты', 'Romantische Pakete', 'Pacchetti romantici', 'Romantik / balayı paketleri'],
    // ---- entertainment
    ['fa-guitar', 'fun', 'hr', 'Live music', 'موسيقى حية', 'Живая музыка', 'Live-Musik', 'Musica dal vivo', 'Canlı müzik'],
    ['fa-masks-theater', 'fun', 'h', 'Entertainment & shows', 'ترفيه وعروض', 'Развлечения и шоу', 'Unterhaltung & Shows', 'Intrattenimento e spettacoli', 'Eğlence ve şovlar'],
    ['fa-microphone', 'fun', 'h', 'Karaoke', 'كاريوكي', 'Караоке', 'Karaoke', 'Karaoke', 'Karaoke'],
    ['fa-gamepad', 'fun', 'h', 'Game room', 'غرفة ألعاب', 'Игровая комната', 'Spielzimmer', 'Sala giochi', 'Oyun odası'],
    ['fa-dice', 'fun', 'h', 'Billiards / casino', 'بلياردو / كازينو', 'Бильярд / казино', 'Billard / Casino', 'Biliardo / casinò', 'Bilardo / kumarhane'],
    ['fa-film', 'fun', 'h', 'Cinema', 'سينما', 'Кинотеатр', 'Kino', 'Cinema', 'Sinema'],
    ['fa-book-open', 'fun', 'h', 'Library', 'مكتبة', 'Библиотека', 'Bibliothek', 'Biblioteca', 'Kütüphane'],
    ['fa-champagne-glasses', 'fun', 'h', 'Nightclub / disco', 'نايت كلوب / ديسكو', 'Ночной клуб / дискотека', 'Nachtclub / Disco', 'Night club / discoteca', 'Gece kulübü / disko'],
    // ---- transport
    ['fa-van-shuttle', 'go', 'h', 'Airport shuttle', 'توصيل من وإلى المطار', 'Трансфер из/в аэропорт', 'Flughafentransfer', 'Navetta aeroportuale', 'Havalimanı transferi'],
    ['fa-van-shuttle', 'go', 'h', 'Free shuttle to town', 'شاتل مجاني للمدينة', 'Бесплатный трансфер в город', 'Kostenloser Shuttle in die Stadt', 'Navetta gratuita per la città', 'Şehre ücretsiz servis'],
    ['fa-square-parking', 'go', 'h', 'Parking', 'موقف سيارات', 'Парковка', 'Parkplatz', 'Parcheggio', 'Otopark'],
    ['fa-car-side', 'go', 'h', 'Valet parking', 'خدمة صف السيارات', 'Парковка с парковщиком', 'Parkservice', 'Servizio di parcheggio', 'Vale hizmeti'],
    ['fa-car', 'go', 'h', 'Car rental', 'تأجير سيارات', 'Аренда автомобилей', 'Autovermietung', 'Noleggio auto', 'Araç kiralama'],
    ['fa-taxi', 'go', 'h', 'Taxi service', 'خدمة تاكسي', 'Услуги такси', 'Taxiservice', 'Servizio taxi', 'Taksi hizmeti'],
    ['fa-binoculars', 'go', 'h', 'Tours & excursions desk', 'مكتب رحلات وجولات', 'Бюро экскурсий', 'Ausflugs- & Tourenschalter', 'Banco escursioni', 'Tur ve gezi masası'],
    ['fa-user-tie', 'go', 't', 'Professional driver', 'سائق محترف', 'Профессиональный водитель', 'Professioneller Fahrer', 'Autista professionista', 'Profesyonel şoför'],
    ['fa-language', 'go', 't', 'English-speaking driver', 'سائق يتحدث الإنجليزية', 'Англоговорящий водитель', 'Englischsprachiger Fahrer', 'Autista di lingua inglese', 'İngilizce konuşan şoför'],
    ['fa-handshake', 'go', 't', 'Meet & greet', 'استقبال باللافتة', 'Встреча с табличкой', 'Empfang mit Namensschild', 'Accoglienza con cartello', 'Karşılama hizmeti'],
    ['fa-suitcase-rolling', 'go', 't', 'Large luggage space', 'مساحة أمتعة كبيرة', 'Большой багажник', 'Großer Kofferraum', 'Ampio spazio bagagli', 'Geniş bagaj alanı'],
    ['fa-bottle-water', 'go', 't', 'Free water', 'مياه مجانية', 'Бесплатная вода', 'Kostenloses Wasser', 'Acqua gratuita', 'Ücretsiz su'],
    ['fa-calendar-check', 'go', 't', 'Free cancellation', 'إلغاء مجاني', 'Бесплатная отмена', 'Kostenlose Stornierung', 'Cancellazione gratuita', 'Ücretsiz iptal'],
    // ---- business & events
    ['fa-briefcase', 'biz', 'h', 'Business center', 'مركز أعمال', 'Бизнес-центр', 'Businesscenter', 'Business center', 'İş merkezi'],
    ['fa-users-rectangle', 'biz', 'h', 'Meeting rooms', 'قاعات اجتماعات', 'Конференц-залы', 'Tagungsräume', 'Sale riunioni', 'Toplantı salonları'],
    ['fa-champagne-glasses', 'biz', 'h', 'Wedding & event venues', 'قاعات أفراح وفعاليات', 'Площадки для свадеб и мероприятий', 'Hochzeits- & Eventlocations', 'Sale per matrimoni ed eventi', 'Düğün ve etkinlik salonları'],
    ['fa-print', 'biz', 'h', 'Printing & copying', 'طباعة وتصوير مستندات', 'Печать и копирование', 'Drucken & Kopieren', 'Stampa e fotocopie', 'Yazdırma ve fotokopi'],
    ['fa-computer', 'biz', 'h', 'Computer / workspace', 'كمبيوتر / مساحة عمل', 'Компьютер / рабочее место', 'Computer / Arbeitsplatz', 'Computer / spazio di lavoro', 'Bilgisayar / çalışma alanı'],
    // ---- safety & health
    ['fa-shield-halved', 'safe', 'h', '24-hour security', 'حراسة وأمن 24 ساعة', 'Круглосуточная охрана', '24-Stunden-Sicherheitsdienst', 'Sicurezza 24 ore', '24 saat güvenlik'],
    ['fa-fire-extinguisher', 'safe', 'h', 'Fire safety', 'أنظمة إطفاء وإنذار حريق', 'Пожарная безопасность', 'Brandschutz', 'Sicurezza antincendio', 'Yangın güvenliği'],
    ['fa-user-doctor', 'safe', 'h', 'Doctor on call', 'طبيب عند الطلب', 'Врач по вызову', 'Arzt auf Abruf', 'Medico su chiamata', 'Çağrı üzerine doktor'],
    ['fa-kit-medical', 'safe', 'h', 'First aid', 'إسعافات أولية', 'Первая помощь', 'Erste Hilfe', 'Primo soccorso', 'İlk yardım'],
    ['fa-pills', 'safe', 'h', 'Pharmacy', 'صيدلية', 'Аптека', 'Apotheke', 'Farmacia', 'Eczane'],
    ['fa-hands-bubbles', 'safe', 'h', 'Enhanced hygiene', 'تعقيم ونظافة معززة', 'Усиленные меры гигиены', 'Erhöhte Hygienestandards', 'Igiene rafforzata', 'Gelişmiş hijyen'],
    // ---- accessibility & policies
    ['fa-wheelchair', 'acc', 'hr', 'Wheelchair accessible', 'مهيأ لذوي الاحتياجات الخاصة', 'Доступно для инвалидных колясок', 'Rollstuhlgerecht', 'Accessibile in sedia a rotelle', 'Tekerlekli sandalye erişimi'],
    ['fa-elevator', 'acc', 'h', 'Elevator', 'مصعد', 'Лифт', 'Aufzug', 'Ascensore', 'Asansör'],
    ['fa-paw', 'acc', 'hr', 'Pets allowed', 'يسمح بالحيوانات الأليفة', 'Размещение с животными', 'Haustiere erlaubt', 'Animali ammessi', 'Evcil hayvan kabul edilir'],
    ['fa-smoking', 'acc', 'hr', 'Smoking area', 'منطقة تدخين', 'Зона для курения', 'Raucherbereich', 'Area fumatori', 'Sigara içme alanı']
  ];
  var LN = ['en', 'ar', 'ru', 'de', 'it', 'tr'], ITEMS = R.map(function (r, i) { var o = { id: i, ic: r[0], g: r[1], who: r[2], n: {} }; LN.forEach(function (l, j) { o.n[l] = r[3 + j]; }); return o; }), BY = {};
  var norm = function (s) { return String(s == null ? '' : s).trim().toLowerCase(); };
  ITEMS.forEach(function (o) { LN.forEach(function (l) { var k = norm(o.n[l]); if (k && !BY[k]) BY[k] = o; }); });
  root.DS_AMEN = {
    groups: GROUPS, items: ITEMS, langs: LN,
    find: function (name) { return BY[norm(name)] || null; },                                   // any language -> catalog entry
    icon: function (name) { var o = BY[norm(name)]; return o ? o.ic : ''; },
    tr: function (name, from, to) { var o = BY[norm(name)]; return o && o.n[to] ? o.n[to] : ''; },   // translated name, '' when the text isn't in the catalog
    label: function (name, lang) { var o = BY[norm(name)]; return (o && o.n[lang]) || name; },
    forWho: function (w) { return ITEMS.filter(function (o) { return o.who.indexOf(w) >= 0; }); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
