/* UStorE admin: tovar lug'ati. Nomidan turini, mos katalogni va xususiyatlarni
   topadi. Ishonchi bo'lmasa jim turadi; narx va qoldiqni hech qachon taxmin qilmaydi. */
window.ULex = (() => {
  'use strict';
  const clean = (v) => String(v || '').toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  const F = (key, ru, sample = '', options = null) => ({ key, ru, sample, options });

  // Xususiyat maydonlari. key do'konda va bazada shu nom bilan saqlanadi.
  const WEIGHT = F("Og'irligi", 'Вес', '2 kg'), VOLUME = F('Hajmi', 'Объём', '500 ml'), FLAVOR = F("Ta'mi", 'Вкус', 'Shokolad'), BRAND = F('Brend', 'Бренд'), COUNT = F('Soni', 'Количество', '60 ta'), MADE = F('Ishlab chiqarilgan', 'Страна', 'Turkiya'),
    COLOR = F('Rangi', 'Цвет', 'Qora'), CLOTH = F('Mato', 'Ткань', 'Paxta', ['Paxta', 'Zig‘ir', 'Ipak', 'Jun', 'Trikotaj', 'Jinsi', 'Poliester', 'Viskoza']), SEASON = F('Mavsum', 'Сезон', 'Yoz', ['Yoz', 'Qish', 'Bahor-kuz', 'Hamma mavsum']), WHO = F('Kimga', 'Для кого', 'Erkaklar', ['Erkaklar', 'Ayollar', 'Bolalar', 'Uniseks']),
    MEM = F('Xotira', 'Память', '256 GB', ['64 GB', '128 GB', '256 GB', '512 GB', '1 TB']), RAM = F('Operativ xotira', 'ОЗУ', '8 GB'), MODEL = F('Model', 'Модель'), WARR = F('Kafolat', 'Гарантия', '12 oy'), MATERIAL = F('Material', 'Материал', "Yog'och"), DIM = F("O'lchami", 'Размеры', '120 × 60 sm'), POWER = F('Quvvati', 'Мощность', '1500 W'), AGE = F('Yosh', 'Возраст', '3+'), HEIGHT = F("Bo'yi", 'Высота', '60 sm'), SERVE = F('Porsiya', 'Порции', '30'), DOSE = F('Dozasi', 'Дозировка', '450 mg'), SKIN = F('Teri turi', 'Тип кожи', 'Quruq', ['Quruq', "Yog'li", 'Aralash', 'Sezgir', 'Hamma tur']), FLOW = F('Gul turi', 'Цветы', 'Atirgul'), PAGES = F('Sahifalar', 'Страниц', '240'), AUTHOR = F('Muallif', 'Автор'), LANG = F('Til', 'Язык', "O'zbek", ["O'zbek", 'Rus', 'Ingliz']), CAR = F('Mashina', 'Авто', 'Cobalt'), PROBE = F('Proba', 'Проба', '585', ['375', '585', '750', '925']);

  const TRADE = {
    sport: [BRAND, WEIGHT, FLAVOR, SERVE, COUNT, DOSE, MADE], gear: [COLOR, MATERIAL, DIM, WHO, MADE], wear: [CLOTH, COLOR, WHO, SEASON, MADE], shoes: [MATERIAL, COLOR, WHO, SEASON, MADE],
    flower: [FLOW, COUNT, COLOR, HEIGHT], beauty: [BRAND, VOLUME, SKIN, WHO, MADE], phone: [BRAND, MODEL, MEM, RAM, COLOR, WARR], tech: [BRAND, MODEL, POWER, COLOR, WARR], food: [WEIGHT, VOLUME, BRAND, MADE],
    home: [MATERIAL, DIM, COLOR, MADE], furniture: [MATERIAL, DIM, COLOR, MADE, WARR], kids: [AGE, MATERIAL, COLOR, MADE], book: [AUTHOR, LANG, PAGES], auto: [CAR, BRAND, VOLUME, WARR], jewel: [PROBE, WEIGHT, MATERIAL, WHO],
  };

  // [tur, soha, yuqori katalog, katalog nomi, nomdagi belgilar, do'kondagi katalog nomida qidiriladigan so'zlar]
  // JS'dagi \\b kirill harflarini bilmaydi, shuning uchun so'z chegarasi o'zimizniki.
  const B = '(?<![\\p{L}\\d])', E = '(?![\\p{L}\\d])', EDGE = '(?:(?<![\\p{L}\\d])(?=[\\p{L}\\d])|(?<=[\\p{L}\\d])(?![\\p{L}\\d]))';
  const rx = (s) => new RegExp(s.replace(/\\b/g, EDGE), 'iu');
  const K = (id, trade, top, title, re, cat = re) => ({ id, trade, top, title, re: rx(re), cat: rx(cat) });
  const KINDS = [
    K('creatine', 'sport', 'Sport ozuqalari', 'Kreatin', 'creatin|kreatin|креатин'),
    K('glutamine', 'sport', 'Sport ozuqalari', 'Glutamin', 'glutamin|глютамин'),
    K('bcaa', 'sport', 'Sport ozuqalari', 'BCAA', `${B}bcaa|${B}бцаа`),
    K('carnitine', 'sport', 'Sport ozuqalari', 'L-Karnitin', 'carnitin|karnitin|карнитин'),
    K('gainer', 'sport', 'Sport ozuqalari', 'Geyner', `gainer|geyner|гейнер|${B}(?:mass|gain)${E}`, 'gainer|geyner|гейнер'),
    K('omega', 'sport', 'Vitaminlar', 'Omega-3', 'omega|омега|fish oil|baliq yog|рыбий жир'),
    K('collagen', 'sport', 'Vitaminlar', 'Kollagen', 'collagen|kollagen|коллаген'),
    K('chlorophyll', 'sport', 'Vitaminlar', 'Xlorofill', 'chloroph|xlorofil|хлорофил'),
    K('zinc', 'sport', 'Vitaminlar', 'Sink', `${B}(?:zinc|sink|цинк)${E}`),
    K('arginine', 'sport', 'Sport ozuqalari', 'Arginin', 'arginin|аргинин|citrul|цитрул', 'arginin|аргинин'),
    K('preworkout', 'sport', 'Sport ozuqalari', 'Energetik', `pre.?work|caffein|kofein|кофеин|guarana|${B}aakg|explode|предтрен`, 'energ|энерг|pre.?work|предтрен'),
    K('amino', 'sport', 'Sport ozuqalari', 'Aminokislota', `${B}amino|амино`),
    K('protein', 'sport', 'Sport ozuqalari', 'Protein', `whey|protein(?!\\s*(?:bar|батон))|протеин(?!овый бат)|${B}isolate|casein|казеин`, 'protein|протеин'),
    K('bar', 'sport', 'Sport ozuqalari', 'Batonchiklar', 'protein bar|baton|батончик|snack', 'baton|батон|snek|снек'),
    K('multivit', 'sport', 'Vitaminlar', 'Kompleks vitaminlar', `multi.?vit|мультивит|b-complex|magnes|магни|${B}iron${E}`, 'kompleks|комплекс|multi|мульти'),
    K('vitamin', 'sport', 'Vitaminlar', 'Vitaminlar', `vitamin|витамин|${B}d3${E}|${B}b-?12${E}|biotin|биотин`, '^vitamin|^витамин'),
    K('shaker', 'gear', 'Sport anjomlari', 'Sheykerlar', 'sh[ae]+ker|sheyker|шейкер'),
    K('mat', 'gear', 'Sport anjomlari', 'Gilamchalar', 'yoga|йога|gilamcha|коврик'),
    K('belt', 'gear', 'Sport anjomlari', 'Kamarlar', `kamar|${B}belt${E}|атлетический пояс`, 'kamar|пояс'),
    K('support', 'gear', 'Sport anjomlari', 'Bandajlar', 'bandaj|бандаж|wrist|tizzaband|наколенник'),
    K('dumbbell', 'gear', 'Sport anjomlari', 'Gantel va shtanga', 'gantel|гантел|shtanga|штанг|girya|гиря|dumbbell'),
    K('scale', 'gear', 'Sport anjomlari', 'Tarozilar', 'tarozi|весы'),

    K('tshirt', 'wear', 'Kiyim', 'Futbolkalar', "futbolka|футболк|t-?shirt|mayka|майк|polo\\b|поло\\b"),
    K('shirt', 'wear', 'Kiyim', "Ko'ylaklar", "ko'?yla[kg]|рубашк|bluzka|блузк|\\bdress|платье|libos", "ko'?ylak|koylak|рубаш|блуз|плать"),
    K('pants', 'wear', 'Kiyim', 'Shimlar', "\\bshim\\b|брюк|jinsi|джинс|jeans|short\\b|shorti|шорт|losina|лосин|leggins"),
    K('hoodie', 'wear', 'Kiyim', 'Xudi va svitshot', 'xudi|hudi|hoodie|худи|svitsh?ot|свитшот|sviter|свитер|kofta|кофт|jemper|джемпер'),
    K('coat', 'wear', 'Kiyim', 'Ustki kiyim', 'kurtka|куртк|palto|пальто|plash|плащ|puxovik|пуховик|jilet|жилет|pidjak|пиджак'),
    K('suit', 'wear', 'Kiyim', 'Kostyumlar', 'kostyum|костюм|sport forma|троечк'),
    K('socks', 'wear', 'Kiyim', 'Paypoq va ichki kiyim', "paypoq|носк|kolgot|колгот|trusi|трус|ichki kiyim|белье"),
    K('cap', 'wear', 'Aksessuarlar', "Bosh kiyim va sharf", "kepka|кепк|shapka|шапк|do'ppi|sharf|шарф|ro'mol|платок"),
    K('sneakers', 'shoes', 'Poyabzal', 'Krossovkalar', 'krosov|krossov|кроссов|sneaker|kedi\\b|кеды'),
    K('shoes', 'shoes', 'Poyabzal', 'Tufli va etik', 'tufli|туфл|botinka|ботинк|etik|сапог|mokasin|мокасин|loafer|лофер'),
    K('slippers', 'shoes', 'Poyabzal', 'Shippak va sandal', 'shippak|тапочк|slanes|сланц|sandal|сандал|bosonoj|босонож'),
    K('bag', 'gear', 'Aksessuarlar', 'Sumkalar', 'sumka|сумк|ryukzak|рюкзак|backpack|portfel|портфел|hamyon|кошел'),

    K('bouquet', 'flower', 'Gullar', 'Guldastalar', "guldasta|buket|букет|bouquet"),
    K('roses', 'flower', 'Gullar', 'Atirgullar', 'atirgul|роз[аыу]?\\b|\\brose'),
    K('tulips', 'flower', 'Gullar', 'Lolalar', "\\blola|тюльпан|tulip"),
    K('otherflower', 'flower', 'Gullar', 'Boshqa gullar', 'xrizantem|хризантем|pion\\b|пион|gortenz|гортенз|orxide|орхиде|liliya|лили[яи]|gipsofil|гипсофил'),
    K('pot', 'flower', 'Gullar', 'Tuvakdagi gullar', 'tuvak|горшеч|kaktus|кактус|fikus|фикус'),

    K('perfume', 'beauty', "Go'zallik", 'Atirlar', "\\batir\\b|parfum|парфюм|perfume|духи|туалетная вода|eau de"),
    K('cream', 'beauty', "Go'zallik", 'Yuz va tana parvarishi', "\\bkrem|крем\\b|\\bcream|serum|сыворотк|loson|лосьон|tonik|тоник|penka|пенк|skrab|скраб|niqob|маска для лица|spf"),
    K('makeup', 'beauty', "Go'zallik", 'Makiyaj', "pomada|помад|lipstick|tush\\b|тушь|mascara|pudra|пудр|tonal|тональн|soya\\b|тени для|kosmetich|lab bo'yoq"),
    K('hair', 'beauty', "Go'zallik", 'Soch parvarishi', "shampun|шампун|shampoo|balzam|бальзам|kondicioner|кондиционер для волос|soch\\b|для волос"),
    K('nails', 'beauty', "Go'zallik", 'Tirnoqlar', "tirnoq|ногт|gel.?lak|гель.?лак|manikyur|маникюр"),
    K('hygiene', 'beauty', "Go'zallik", 'Gigiyena', "sovun|мыло|tish pasta|зубн|dezodorant|дезодорант|dush gel|гель для душа"),

    K('smartphone', 'phone', 'Telefonlar', 'Smartfonlar', "iphone\\s*(?:\\d|se|x)|galaxy [asz]\\d|redmi\\s*(?:note|\\d)|poco\\b|smartfon|смартфон|honor \\d|tecno|infinix|pixel \\d", 'smartfon|смартфон|telefon|телефон'),
    K('case', 'phone', 'Aksessuarlar', "G'iloflar", "chexol|чехол|g'ilof|\\bcase\\b"),
    K('glass', 'phone', 'Aksessuarlar', 'Himoya oynalari', "himoya oyna|защитн\\S* стекл|steklo|protector"),
    K('charger', 'phone', 'Aksessuarlar', 'Quvvatlagich va kabellar', "zaryad|заряд|charger|adapter|адаптер|kabel|кабел|power ?bank|повербанк"),
    K('earbuds', 'phone', 'Aksessuarlar', 'Quloqchinlar', "quloqchin|naushnik|наушник|airpods|earbuds|headphone|гарнитур"),
    K('watch', 'phone', 'Aksessuarlar', 'Soatlar', "smart ?watch|apple watch|\\bsoat\\b|часы|fitnes.?braslet|mi band"),
    K('laptop', 'tech', 'Texnika', 'Noutbuklar', 'noutbuk|ноутбук|laptop|macbook'),
    K('tv', 'tech', 'Texnika', 'Televizorlar', 'televizor|телевизор|smart tv'),
    K('kitchenTech', 'tech', 'Maishiy texnika', 'Oshxona texnikasi', "blender|блендер|choynak elektr|elektr choynak|электрочайник|mikser|миксер|aerogril|аэрогрил|kofemashina|кофемашин|multivarka|мультиварк|mikrotolqin|микроволнов|toster|тостер"),
    K('bigTech', 'tech', 'Maishiy texnika', 'Yirik texnika', "muzlatgich|холодильник|kir yuvish mashina|стиральн|konditsioner(?! для)|кондиционер(?! для)|gaz plita|газовая плита"),
    K('cleaner', 'tech', 'Maishiy texnika', 'Uy texnikasi', "changyutgich|пылесос|dazmol|утюг|fen\\b|фен\\b|isitgich|обогреват|ventilyator|вентилятор"),

    K('nuts', 'food', 'Oziq-ovqat', "Yong'oq va quruq meva", "yong'oq|bodom|pista|орех|миндал|фисташк|mayiz|изюм|turshak|курага|xurmo|финик"),
    K('sweets', 'food', 'Oziq-ovqat', 'Shirinliklar', "shokolad|шоколад(?!н)|konfet|конфет|pechen|печень[ею]|tort\\b|торт|\\bholva|халва|vafli|вафл"),
    K('drinks', 'food', 'Oziq-ovqat', 'Ichimliklar', "sharbat|\\bсок\\b|\\bcola\\b|kola\\b|limonad|лимонад|mineral suv|минеральн|\\bchoy\\b|\\bчай\\b|qahva|кофе\\b|coffee"),
    K('honey', 'food', 'Oziq-ovqat', 'Asal', "\\basal\\b|мед\\b|honey"),
    K('grocery', 'food', 'Oziq-ovqat', 'Bakaleya', "guruch|\\bрис\\b|makaron|макарон|\\bun\\b|мука\\b|shakar|сахар|o'simlik yog|подсолнечн|grechka|гречк|ziravor|специ"),
    K('dairy', 'food', 'Oziq-ovqat', 'Sut mahsulotlari', "\\bsut\\b|молоко|qatiq|кефир|pishloq|\\bсыр\\b|tvorog|творог|yogurt|йогурт|sariyog|сливочное"),

    K('dishes', 'home', "Uy-ro'zg'or", 'Idishlar', "idish|посуд|tovoq|тарелк|kosa\\b|piyola|пиал|stakan|стакан|krujka|кружк|qozon|казан|skovorod|сковород|kastryul|кастрюл|servis|сервиз"),
    K('textile', 'home', "Uy-ro'zg'or", "Uy to'qimachiligi", "choyshab|постельн|sochiq|полотенц|parda\\b|штор|adyol|одеял|yostiq|подушк|pled\\b|плед"),
    K('decor', 'home', "Uy-ro'zg'or", 'Bezaklar', "\\bvaza\\b|\\bваза|\\bsham\\b|свеч|rasm ramka|рамк|dekor|декор|chiroq|лампа|svetilnik|светильник"),
    K('clean', 'home', "Uy-ro'zg'or", 'Tozalash vositalari', "kir yuvish kukun|порошок стир|tozalash vosita|чистящ|idish yuvish|для посуды|salfetka|салфетк"),
    K('sofa', 'furniture', 'Mebel', 'Yumshoq mebel', "divan|диван|kreslo|кресл|pufik|пуф"),
    K('table', 'furniture', 'Mebel', 'Stol va stullar', "\\bstol\\b|\\bстол\\b|\\bstul|\\bстул|taburet|табурет"),
    K('bed', 'furniture', 'Mebel', 'Yotoqxona', "karavot|кровать|matras|матрас|shkaf|шкаф|komod|комод|tumba|тумб"),

    K('toys', 'kids', 'Bolalar uchun', "O'yinchoqlar", "o'yinchoq|oyinchoq|игрушк|lego|лего|konstruktor|конструктор|qo'g'irchoq|кукл|puzzle|пазл|teddy"),
    K('baby', 'kids', 'Bolalar uchun', 'Chaqaloqlar uchun', "taglik|подгузник|pampers|kolyaska|коляск|emizik|соск|beshik|люльк|butilochka|бутылочк"),
    K('school', 'book', 'Kanselyariya', 'Kanselyariya', "daftar|тетрад|ruchka\\b|ручка\\b|qalam|карандаш|marker|маркер|penal|пенал|bloknot|блокнот"),
    K('books', 'book', 'Kitoblar', 'Kitoblar', "kitob|книга|roman\\b|роман\\b|darslik|учебник|muqova"),
    K('autooil', 'auto', 'Avto', 'Moy va suyuqliklar', "motor moy|моторное масло|antifriz|антифриз|\\d+w-?\\d+|tormoz suyuq"),
    K('autoparts', 'auto', 'Avto', 'Avto buyumlar', "kovrik avto|автоковр|avto.?chexol|registrator|регистратор|\\bshina|\\bшина|\\bdisk r\\d|akkumulyator|аккумулятор|kolodka|колодк"),
    K('ring', 'jewel', 'Zargarlik', 'Zargarlik buyumlari', "uzuk|кольц|sirg'a|серьг|zanjir|цепочк|taqinchoq|украшен|braslet|браслет|kulon|кулон"),
  ];
  // Boshqa turning tarkibiy so'zi: "protein + kreatin" bitta mahsulot. Kuchliroq so'z yutadi.
  const YIELD = { vitamin: ['omega', 'collagen', 'zinc', 'multivit'], multivit: ['zinc'], amino: ['bcaa', 'arginine', 'protein'], protein: ['gainer', 'bar', 'collagen'], roses: ['bouquet'], tulips: ['bouquet'], otherflower: ['bouquet', 'pot'], sweets: ['protein', 'gainer', 'bar', 'creatine', 'bcaa', 'preworkout', 'amino'], drinks: ['kitchenTech', 'dishes'], smartphone: ['case', 'glass', 'charger'], watch: ['glass', 'charger', 'case'], case: ['autoparts'], suit: ['ring'], decor: ['cleaner'], shoes: ['sneakers'], bag: ['toys'] };
  const FLAVOR_WORDS = [['chocolate|choco|shokolad|шоколад', 'Shokolad'], ['vanill?a|vanil|ванил', 'Vanil'], ['strawberr|qulupnay|клубни', 'Qulupnay'], ['banana?|банан', 'Banan'], ['blueberr|голубик', 'Golubika'], ['raspberr|malina|малин', 'Malina'], ['cherry|olcha|вишн', 'Olcha'], ['watermelon|tarvuz|арбуз', 'Tarvuz'], ['fruit punch|фруктовый пунш', 'Meva punch'], ['cookies?|печенье', 'Cookies & Cream'], ['caramel|karamel|карамел', 'Karamel'], ['orange|apelsin|апельсин', 'Apelsin'], ['lemon|limon|лимон', 'Limon'], ['mango|манго', 'Mango'], ['green apple|apple|olma|яблок', 'Olma'], ['grape|uzum|виноград', 'Uzum'], ['peach|shaftoli|персик', 'Shaftoli'], ['pineapple|ananas|ананас', 'Ananas'], ['coconut|kokos|кокос', 'Kokos'], ['coffee|cappuccino|qahva|кофе', 'Qahva']].map(([re, name]) => [rx(`${B}(?:${re})`), name]);
  const COLORS = [['qora|черн|black', 'Qora'], ["oq\\b|бел[ыа]|white", 'Oq'], ["ko'?k\\b|син[иея]|blue", "Ko'k"], ['qizil|красн|\\bred\\b', 'Qizil'], ['yashil|зелен|green', 'Yashil'], ['sariq|желт|yellow', 'Sariq'], ['kulrang|сер[ыо]|gr[ae]y', 'Kulrang'], ['jigarrang|коричн|brown', 'Jigarrang'], ['pushti|розов|pink', 'Pushti'], ['bej\\b|бежев|beige', 'Bej'], ['siyohrang|фиолет|purple', 'Siyohrang'], ['oltinrang|золот|\\bgold\\b', 'Oltinrang'], ['kumushrang|серебр|silver', 'Kumushrang']].map(([re, name]) => [rx(`${B}(?:${re})`), name]);
  // Nomida tur so'zi bor brendlar: qidirishdan oldin olib tashlanadi.
  const BRANDS = ['My Protein', 'MyProtein', 'MuscleTech', 'Universal Nutrition', 'Applied Nutrition', 'Optimum Nutrition', 'Ultimate Nutrition', 'BioTechUSA', 'Scitec Nutrition', 'Mutant', 'BSN', 'Dymatize', 'Rule 1', 'Now Foods', 'California Gold', 'Solgar', 'Maxler', 'Olimp', 'QNT', 'Nutrex', 'Cellucor', 'Apple', 'Samsung', 'Xiaomi', 'Redmi', 'Honor', 'Huawei', 'Tecno', 'Infinix', 'Realme', 'JBL', 'Sony', 'LG', 'Artel', 'Philips', 'Bosch', 'Tefal', 'Nike', 'Adidas', 'Puma', 'Reebok', 'New Balance', 'Zara', 'LC Waikiki', 'Nivea', "L'Oreal", 'Maybelline', 'Garnier', 'CeraVe', 'The Ordinary', 'Dior', 'Chanel', 'Lego'];
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const BRAND_RE = BRANDS.map((name) => [new RegExp(`${B}${esc(clean(name))}${E}`, 'iu'), name]);
  const MISLEADING = [...BRAND_RE.filter(([, name]) => /protein|nutrition|muscle|mutant/i.test(name)), [new RegExp(`${B}(?:rule (?:1|one)|r1)(?: proteins?)?${E}`, 'iu')]];
  const kindCache = new Map();

  function kindOf(name) {
    const key = clean(name);
    if (!key) return null;
    if (kindCache.has(key)) return kindCache.get(key);
    let text = key;
    for (const [re] of MISLEADING) text = text.replace(re, ' ');
    let hits = KINDS.filter((k) => k.re.test(text));
    if (hits.length > 1) hits = hits.filter((k) => !(YIELD[k.id] || []).some((id) => hits.some((x) => x.id === id)));
    const found = hits.length === 1 ? hits[0] : null;
    if (kindCache.size > 4000) kindCache.clear();
    kindCache.set(key, found);
    return found;
  }

  // Do'kon egasi shunaqa tovarlarni qayerda saqlasa, yangisi ham o'sha yerga.
  function learned(kind, categories, products) {
    const alive = new Set(categories.map((c) => String(c.id))), votes = new Map();
    let total = 0;
    for (const p of products) if (p.categoryId && alive.has(String(p.categoryId)) && kindOf(p.name) === kind) { votes.set(p.categoryId, (votes.get(p.categoryId) || 0) + 1); total++; }
    const best = [...votes].sort((a, b) => b[1] - a[1])[0];
    return best && best[1] >= 2 && best[1] / total >= 0.65 ? best[0] : null;
  }
  let memo = { key: '', map: new Map() };
  function categoryFor(name, categories, products) {
    const kind = kindOf(name);
    if (!kind) return null;
    const key = `${categories.length}|${products.length}|${products[0]?.id || ''}`;
    if (memo.key !== key) memo = { key, map: new Map() };
    if (!memo.map.has(kind.id)) {
      let id = learned(kind, categories, products);
      if (!id) {
        const named = categories.filter((c) => kind.cat.test(clean(c.name)) || (c.nameRu && kind.cat.test(clean(c.nameRu))));
        const leaf = named.filter((c) => !named.some((x) => x.parentId === c.id));
        if (leaf.length === 1) id = leaf[0].id;
      }
      memo.map.set(kind.id, id || null);
    }
    const id = memo.map.get(kind.id);
    return { id, sure: !!id, kind: kind.id, path: [kind.top, kind.title] };
  }

  function tradeOf(name, path = []) {
    const kind = kindOf(name);
    if (kind) return kind.trade;
    for (const part of [...path].reverse()) { const text = clean(part), hit = KINDS.find((k) => k.cat.test(text) || clean(k.top) === text); if (hit) return hit.trade; }
    return null;
  }
  function fieldsFor(name, path) {
    const trade = tradeOf(name, path);
    return trade ? TRADE[trade].map((f) => ({ ...f, label: label(f.key) })) : [];
  }
  const ALL = new Map(Object.values(TRADE).flat().map((f) => [f.key, f]));
  const label = (key) => (typeof uiLang !== 'undefined' && uiLang === 'ru' && ALL.get(key)?.ru) || key;

  // Faqat nomda aniq yozilgani olinadi.
  function valuesIn(name) {
    const text = clean(name), trade = tradeOf(name), out = {};
    if (!trade) return out;
    const has = (key) => TRADE[trade].some((f) => f.key === key), num = (s) => s.replace(',', '.');
    const m = (re) => text.match(re);
    let x;
    if (has(WEIGHT.key) && (x = m(/(\d+(?:[.,]\d+)?)\s*(kg|кг|g|gr|gramm?|гр?|lb|lbs)(?![\p{L}\d])/iu))) out[WEIGHT.key] = `${num(x[1])} ${/^(kg|кг)$/.test(x[2]) ? 'kg' : /^lb/.test(x[2]) ? 'lb' : 'g'}`;
    if (has(DOSE.key) && (x = m(/(\d+(?:[.,]\d+)?)\s*(mg|мг|mcg|мкг|iu|ме)(?![\p{L}\d])/iu))) out[DOSE.key] = `${num(x[1])} ${{ мг: 'mg', мкг: 'mcg', ме: 'IU', iu: 'IU' }[x[2]] || x[2]}`;
    if (has(VOLUME.key) && (x = m(/(\d+(?:[.,]\d+)?)\s*(ml|мл|l|litr|л)(?![\p{L}\d])/iu))) out[VOLUME.key] = `${num(x[1])} ${/^(ml|мл)$/.test(x[2]) ? 'ml' : 'l'}`;
    if (has(COUNT.key) && (x = m(/(\d+)\s*(caps?|capsules?|kaps\p{L}*|капс\p{L}*|tab\p{L}*|таб\p{L}*|softgels?|ta|dona|шт)(?![\p{L}\d])/iu))) out[COUNT.key] = `${x[1]} ta`;
    if (has(SERVE.key) && (x = m(/(\d+)\s*(serv\p{L}*|porsiya|порци\p{L}*)(?![\p{L}\d])/iu))) out[SERVE.key] = x[1];
    if (has(MEM.key) && (x = m(/(?:(\d+)\s*[/+]\s*)?(\d+)\s*(gb|гб|tb|тб)(?![\p{L}\d])/iu))) { out[MEM.key] = `${x[2]} ${/^(tb|тб)$/.test(x[3]) ? 'TB' : 'GB'}`; if (x[1]) out[RAM.key] = `${x[1]} GB`; }
    if (has(POWER.key) && (x = m(/(\d+)\s*(w|вт|vt)(?![\p{L}\d])/iu))) out[POWER.key] = `${x[1]} W`;
    if (has(PROBE.key) && (x = m(/(?<!\d)(375|585|750|925)(?!\d)/))) out[PROBE.key] = x[1];
    if (has(FLAVOR.key)) { const f = FLAVOR_WORDS.filter(([re]) => re.test(text)); if (f.length === 1) out[FLAVOR.key] = f[0][1]; }
    if (has(COLOR.key)) { const c = COLORS.filter(([re]) => re.test(text)); if (c.length === 1) out[COLOR.key] = c[0][1]; }
    if (has(BRAND.key)) { const b = BRAND_RE.find(([re]) => re.test(text)); if (b) out[BRAND.key] = b[1] === 'My Protein' ? 'MyProtein' : b[1]; }
    return out;
  }
  return { kinds: KINDS.map(({ trade, top, title }) => ({ trade, top, title })), kindOf, categoryFor, fieldsFor, valuesIn, label, tradeOf, clean };
})();
