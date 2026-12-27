/* UStorE: 11 ta ko'rinish (UI), har birining 5 ta rangi va mos bosh sahifalari.
   Shu yerda faqat tavsif va ranglarni qo'llash; chizish ustore-buyer.js va ustore-homes.js'da. */
window.UUI = (() => {
  'use strict';
  const root = document.documentElement;
  // [id, uz, ru, asosiy, ustidagi yozuv, ikkinchi rang, fon, karta, matn, xira matn, chiziq]
  const P = (id, uz, ru, p, on, a, bg, card, text, mute, line) => ({ id, uz, ru, p, on, a, bg, card, text, mute, line });
  const list = [
    { id: 'hozirgi', uz: 'Hozirgi', ru: 'Текущий', noteUz: 'Tanish, yengil', noteRu: 'Привычный, лёгкий', homes: ['klassik', 'oqim', 'yorliq', 'bolim', 'maqsad', 'kun', 'juft', 'ramka', 'top', 'bloklar', 'tezkor', 'sahna', 'kutish', 'rasta', 'yordamchi'], palettes: [
      P('p1', 'Moviy', 'Синий', '#2563eb', '#ffffff', '#0ea5e9', '#f6f8fb', '#ffffff', '#172033', '#5f6d82', '#e2e8f0'),
      P('p2', 'Zumrad', 'Изумруд', '#0c7d55', '#ffffff', '#34c38f', '#f3f9f6', '#ffffff', '#14291f', '#5a7065', '#dcebe3'),
      P('p3', 'Olcha', 'Вишня', '#c81e4a', '#ffffff', '#ff7a8a', '#fcf6f7', '#ffffff', '#2f141b', '#7c6068', '#f1dfe3'),
      P('p4', 'Binafsha', 'Фиолет', '#6d3fe0', '#ffffff', '#b08cff', '#f8f6fd', '#ffffff', '#231a3d', '#6d6486', '#e7e0f6'),
      P('p5', 'Grafit', 'Графит', '#1f2937', '#ffffff', '#f59e0b', '#f5f5f6', '#ffffff', '#16181d', '#666b75', '#e2e3e6')] },
    { id: 'glass', uz: 'Shisha', ru: 'Стекло', noteUz: 'Shaffof, yorqin fon', noteRu: 'Прозрачный, яркий фон', homes: ['sahna', 'top', 'klassik', 'bloklar', 'kun', 'ramka', 'oqim', 'yorliq', 'maqsad', 'juft', 'kutish', 'yordamchi'], palettes: [
      P('p1', 'Tong', 'Рассвет', '#3b5bfd', '#ffffff', '#ff8fb1', '#dfe6ff', '#f7f9ff', '#18204a', '#545d88', '#ffffff'),
      P('p2', 'Dengiz', 'Море', '#08708f', '#ffffff', '#4fd8c6', '#d3eef3', '#f3fcfd', '#0b2f3a', '#466873', '#ffffff'),
      P('p3', 'Lavanda', 'Лаванда', '#7345f0', '#ffffff', '#ffa6e2', '#e8dfff', '#fbf8ff', '#2a1a55', '#665a8c', '#ffffff'),
      P('p4', 'Shaftoli', 'Персик', '#cf3f67', '#ffffff', '#ffbc6b', '#ffe4db', '#fff9f6', '#451a26', '#84606a', '#ffffff'),
      P('p5', 'Tun', 'Ночь', '#8ea8ff', '#0c1230', '#c58bff', '#10162e', '#1b2446', '#f1f4ff', '#a9b3d8', '#3a4675')] },
    { id: 'minimal', uz: 'Minimal', ru: 'Минимал', noteUz: 'Faqat tovar ko‘rinadi', noteRu: 'Только товар', homes: ['klassik', 'oqim', 'sahna', 'top', 'bloklar', 'tezkor', 'bolim', 'kun', 'yorliq', 'yordamchi', 'rasta'], palettes: [
      P('p1', 'Oq', 'Белый', '#111111', '#ffffff', '#111111', '#ffffff', '#f5f5f4', '#111111', '#6f6f6d', '#e7e7e5'),
      P('p2', 'Qum', 'Песок', '#3d352b', '#ffffff', '#a07f4e', '#fbf8f3', '#f1ece2', '#2b251d', '#6b6256', '#e5ddd0'),
      P('p3', 'Tutun', 'Дымка', '#24343f', '#ffffff', '#4d7c93', '#f8fafb', '#ebf0f2', '#1a262e', '#58656e', '#dbe3e7'),
      P('p4', 'Zaytun', 'Олива', '#3f4a2e', '#ffffff', '#8a9a5b', '#f9faf5', '#ecefe2', '#262c1b', '#5e654e', '#dde2cf'),
      P('p5', 'Gil', 'Глина', '#a04a2a', '#ffffff', '#a04a2a', '#fdf9f6', '#f5eae3', '#36211a', '#775b50', '#ecdcd2')] },
    { id: 'tungi', uz: 'Tungi premium', ru: 'Ночной премиум', noteUz: 'Qora va oltin', noteRu: 'Чёрный и золото', homes: ['sahna', 'top', 'kun', 'klassik', 'kutish', 'ramka', 'bloklar', 'juft'], palettes: [
      P('p1', 'Oltin', 'Золото', '#d8b46a', '#1a1408', '#f3dfa9', '#0c0c0f', '#17171c', '#f6f0e3', '#a79f8f', '#2e2c2b'),
      P('p2', 'Platina', 'Платина', '#d5dbe6', '#10141b', '#ffffff', '#0b0e13', '#151a21', '#f2f5fa', '#97a1b0', '#28303b'),
      P('p3', 'Zumrad', 'Изумруд', '#5fcaa0', '#04140d', '#d5b56d', '#07110e', '#0f1c17', '#ecf7f1', '#8fa89c', '#1f332b'),
      P('p4', 'Yoqut', 'Рубин', '#ea7688', '#1f060b', '#f1c58c', '#12080b', '#1e1014', '#fbeef0', '#b3949a', '#382027'),
      P('p5', 'Osmon', 'Сапфир', '#86b1ff', '#071127', '#d9c08a', '#080d1a', '#111a2d', '#eef4ff', '#93a4c6', '#22304d')] },
    { id: 'jurnal', uz: 'Jurnal', ru: 'Журнал', noteUz: 'Katta sarlavha, hikoya', noteRu: 'Крупные заголовки', homes: ['kun', 'klassik', 'sahna', 'top', 'bolim', 'oqim', 'yorliq'], palettes: [
      P('p1', 'Qog‘oz', 'Бумага', '#1b1b1b', '#fffdf8', '#c0392b', '#f7f3eb', '#fffdf8', '#1b1b1b', '#6e675c', '#1b1b1b'),
      P('p2', 'Vino', 'Вино', '#74202f', '#fffaf6', '#bd7b58', '#faf4ef', '#fffcf9', '#33131a', '#7d6260', '#74202f'),
      P('p3', 'O‘rmon', 'Лес', '#20463a', '#fbfcf6', '#b1843a', '#f3f4ec', '#fdfdf8', '#15291f', '#5f6d62', '#20463a'),
      P('p4', 'Siyoh', 'Чернила', '#1d2f5a', '#ffffff', '#c95d2e', '#f3f4f7', '#ffffff', '#141f3b', '#5f6880', '#1d2f5a'),
      P('p5', 'Gulob', 'Роза', '#97294f', '#fffafb', '#97294f', '#fcf2f3', '#fffcfc', '#3b1423', '#846069', '#97294f')] },
    { id: 'bento', uz: 'Bento', ru: 'Бенто', noteUz: 'Rangli plitkalar', noteRu: 'Цветные плитки', homes: ['bloklar', 'maqsad', 'klassik', 'top', 'tezkor', 'yordamchi', 'kun', 'yorliq', 'ramka'], palettes: [
      P('p1', 'Bahor', 'Весна', '#4338ca', '#ffffff', '#ffb020', '#eceef3', '#ffffff', '#17162b', '#62637a', '#dfe1ea'),
      P('p2', 'Sitrus', 'Цитрус', '#c84a06', '#ffffff', '#ffd23f', '#f5f0e6', '#fffdf9', '#2e1b0d', '#77675a', '#e9dfcf'),
      P('p3', 'Okean', 'Океан', '#0b62bb', '#ffffff', '#5ee0c3', '#e7eff5', '#ffffff', '#0d2236', '#586c7f', '#d6e2eb'),
      P('p4', 'Malina', 'Малина', '#b8144f', '#ffffff', '#9a86ff', '#f6ebf1', '#ffffff', '#331021', '#7b5f6d', '#ecd9e2'),
      P('p5', 'Tungi', 'Ночь', '#8ab4ff', '#0b1220', '#ffcf5c', '#111316', '#1d2126', '#f3f5f8', '#9ea6b2', '#2f353d')] },
    { id: 'market', uz: 'Market', ru: 'Маркет', noteUz: 'Zich, narx birinchi', noteRu: 'Плотно, цена первой', homes: ['oqim', 'tezkor', 'bolim', 'ramka', 'maqsad', 'yorliq', 'juft', 'klassik', 'bloklar', 'kun', 'rasta', 'kutish'], palettes: [
      P('p1', 'Olov', 'Огонь', '#d90429', '#ffffff', '#ffb800', '#f2f3f5', '#ffffff', '#1b1d22', '#6a6f79', '#e6e8ec'),
      P('p2', 'Apelsin', 'Апельсин', '#d14a00', '#ffffff', '#ffc93c', '#f5f3f1', '#ffffff', '#251a13', '#74675f', '#ebe5e0'),
      P('p3', 'Siren', 'Сирень', '#7a1be0', '#ffffff', '#ff3d8b', '#f4f2f8', '#ffffff', '#1f1430', '#6d647e', '#e8e2f1'),
      P('p4', 'Yashil', 'Зелёный', '#08803a', '#ffffff', '#ffcc00', '#f1f5f2', '#ffffff', '#11241a', '#5d6d63', '#dfe9e2'),
      P('p5', 'Ko‘k', 'Синий', '#0050e6', '#ffffff', '#ff6a00', '#f1f4f9', '#ffffff', '#0f1a30', '#5f6b82', '#dfe6f1')] },
    { id: 'yumshoq', uz: 'Yumshoq', ru: 'Мягкий', noteUz: 'Mayin, dumaloq', noteRu: 'Нежный, округлый', homes: ['yordamchi', 'maqsad', 'klassik', 'sahna', 'bloklar', 'yorliq', 'juft', 'ramka', 'rasta'], palettes: [
      P('p1', 'Pushti', 'Розовый', '#c93b6b', '#ffffff', '#ffd3a1', '#fdeef3', '#ffffff', '#4a2333', '#8a6472', '#f7dae4'),
      P('p2', 'Yalpiz', 'Мята', '#14805f', '#ffffff', '#ffe08f', '#e6f6f0', '#ffffff', '#163a2e', '#54776a', '#cdebdf'),
      P('p3', 'Osmon', 'Небо', '#2a6fc4', '#ffffff', '#ffc6d6', '#e7f1fc', '#ffffff', '#182f4c', '#58708d', '#d0e2f5'),
      P('p4', 'Siren', 'Сирень', '#7a4bc4', '#ffffff', '#aeeed8', '#f1eafb', '#ffffff', '#30214c', '#725f8f', '#e1d4f4'),
      P('p5', 'Asal', 'Мёд', '#a85f00', '#ffffff', '#ffb39c', '#fdf3df', '#fffdf8', '#432b0c', '#846a47', '#f3e2bf')] },
    { id: 'dadil', uz: 'Dadil', ru: 'Дерзкий', noteUz: 'Qalin chiziq, baland ovoz', noteRu: 'Жирные линии, громко', homes: ['kutish', 'top', 'juft', 'sahna', 'bloklar', 'klassik', 'ramka', 'maqsad'], palettes: [
      P('p1', 'Sariq', 'Жёлтый', '#ffe100', '#000000', '#ff4d2e', '#fffdf0', '#ffffff', '#000000', '#4a4a45', '#000000'),
      P('p2', 'Laym', 'Лайм', '#b6ff3b', '#000000', '#7a3cff', '#f6ffec', '#ffffff', '#000000', '#475040', '#000000'),
      P('p3', 'Qizil', 'Красный', '#ff5136', '#000000', '#ffe100', '#fff5ef', '#ffffff', '#000000', '#5a463f', '#000000'),
      P('p4', 'Ko‘k', 'Синий', '#2b4bff', '#ffffff', '#b6ff3b', '#f1f3ff', '#ffffff', '#000000', '#474c66', '#000000'),
      P('p5', 'Qora', 'Чёрный', '#ffe100', '#000000', '#ff4d2e', '#0d0d0d', '#1b1b1b', '#ffffff', '#b8b8b2', '#ffffff')] },
    { id: 'milliy', uz: 'Milliy', ru: 'Национальный', noteUz: 'Atlas naqshi, ravoqlar', noteRu: 'Узоры атласа, арки', homes: ['rasta', 'klassik', 'ramka', 'kun', 'sahna', 'bolim', 'yordamchi', 'top'], palettes: [
      P('p1', 'Anor', 'Гранат', '#9e1b32', '#fff8ea', '#d39a2f', '#fbf4e7', '#fffdf8', '#3a1016', '#7d5f55', '#ead9bd'),
      P('p2', 'Firuza', 'Бирюза', '#0b6d76', '#ffffff', '#d39a2f', '#eff7f3', '#fffffc', '#0b2f33', '#56706f', '#cfe3dc'),
      P('p3', 'Registon', 'Регистан', '#1f4e9c', '#ffffff', '#dba63f', '#f1f4f9', '#ffffff', '#12264a', '#5c6b87', '#d5deec'),
      P('p4', 'Za’faron', 'Шафран', '#a54a12', '#fffaf0', '#1f7a6d', '#fdf5e6', '#fffdf8', '#3b2010', '#80664f', '#eddcbe'),
      P('p5', 'Baxmal', 'Бархат', '#f0c266', '#2a0d14', '#e2607a', '#240b13', '#36131f', '#fbeed9', '#c3a39a', '#54283a')] },
    { id: 'kubik', uz: 'Kubik', ru: 'Кубики', noteUz: 'Kub va piksel dunyosi', noteRu: 'Мир из кубов и пикселей', homes: ['shaharcha', 'avtomat', 'bloklar', 'klassik', 'rasta', 'top', 'devor', 'kun', 'suring', 'yordamchi'], palettes: [
      P('p1', 'Maysa', 'Трава', '#3b7d2a', '#ffffff', '#f0a531', '#d3e8f5', '#f3f1ea', '#1f2420', '#545a50', '#a5a193'),
      P('p2', 'Cho‘l', 'Пустыня', '#a1551a', '#ffffff', '#36b3aa', '#f1e2b8', '#fcf6e4', '#33240f', '#6b583a', '#c4ab72'),
      P('p3', 'Muz', 'Лёд', '#1f6db3', '#ffffff', '#7fd6e8', '#dcf0fa', '#f7fcff', '#12293b', '#4a6375', '#9cbccd'),
      P('p4', 'Lava', 'Лава', '#ff8a2b', '#1d0d05', '#ffd24a', '#1e1413', '#32211f', '#fff0e4', '#cdb0a2', '#5c3d37'),
      P('p5', 'G‘or', 'Пещера', '#5fd67a', '#06210e', '#58c7f0', '#1b1d21', '#2b2e34', '#f1f4f6', '#b0b7c0', '#4a4f59')] },
  ];
  const homes = [
    { id: 'klassik', uz: 'Klassik', ru: 'Классика', noteUz: 'Katta tovar va kartalar', noteRu: 'Крупный товар и карточки' },
    { id: 'oqim', uz: 'Oqim', ru: 'Лента', noteUz: 'Banner, keyin tinmay tovar', noteRu: 'Баннер и бесконечная лента' },
    { id: 'yorliq', uz: 'Yorliqlar', ru: 'Вкладки', noteUz: 'Katalog bosilsa joyida almashadi', noteRu: 'Товары меняются на месте' },
    { id: 'sahna', uz: 'Sahna', ru: 'Сцена', noteUz: 'Ikki so‘z orasida tovar', noteRu: 'Товар между двух слов' },
    { id: 'bolim', uz: 'Bo‘limlar', ru: 'Отделы', noteUz: 'Har katalogga bitta qator', noteRu: 'Ряд на каждый каталог' },
    { id: 'maqsad', uz: 'Maqsad', ru: 'Подбор', noteUz: 'Maqsad va pulga qarab', noteRu: 'По цели и бюджету' },
    { id: 'kun', uz: 'Kun tovari', ru: 'Товар дня', noteUz: 'Afishalar va kun tovari', noteRu: 'Афиши и товар дня' },
    { id: 'juft', uz: 'Juftlik', ru: 'Вместе', noteUz: 'Birga olinadigan tovarlar', noteRu: 'Товары, которые берут вместе' },
    { id: 'ramka', uz: 'Ramka', ru: 'Рамка', noteUz: 'Rangli ramkada tovarlar', noteRu: 'Товары в цветной рамке' },
    { id: 'top', uz: 'Top 5', ru: 'Топ 5', noteUz: 'Shohsupada beshta tovar', noteRu: 'Пять товаров на подиуме' },
    { id: 'bloklar', uz: 'Bloklar', ru: 'Блоки', noteUz: 'Har xil plitkalar', noteRu: 'Плитки разных размеров' },
    { id: 'tezkor', uz: 'Tezkor', ru: 'Быстрая', noteUz: 'Zich ro‘yxat, tez tanlash', noteRu: 'Плотный список, быстрый выбор' },
    { id: 'yordamchi', uz: 'Yordamchi', ru: 'Помощник', noteUz: 'Savol berib topib beradi', noteRu: 'Подбирает по вопросам' },
    { id: 'kutish', uz: 'Aksiya', ru: 'Акция', noteUz: 'Banneringiz va aksiya soati', noteRu: 'Ваш баннер и таймер акции' },
    { id: 'rasta', uz: 'Rasta', ru: 'Полки', noteUz: 'Har katalog bitta tokcha', noteRu: 'Полка на каждый каталог' },
    { id: 'ilgich', uz: 'Ilgich', ru: 'Вешалка', noteUz: 'Kiyimlar ilgichda buriladi', noteRu: 'Одежда поворачивается на вешалке' },
    { id: 'suring', uz: 'Suring', ru: 'Листай', noteUz: 'Bitta ekran, bitta tovar', noteRu: 'Один экран, один товар' },
    { id: 'davomi', uz: 'Davomi', ru: 'Продолжить', noteUz: 'Ko‘rganlari va to‘rttalik bloklar', noteRu: 'Просмотренное и блоки по четыре' },
    { id: 'devor', uz: 'Devor', ru: 'Стена', noteUz: 'Har tomonga suriladi', noteRu: 'Тянется во все стороны' },
    { id: 'avtomat', uz: 'Avtomat', ru: 'Автомат', noteUz: 'Tovar avtomatdan tushadi', noteRu: 'Товар выпадает из автомата' },
    { id: 'shaharcha', uz: 'Shaharcha', ru: 'Городок', noteUz: 'Har katalog bitta uycha', noteRu: 'Каждый каталог это домик' },
  ];

  const get = (id) => list.find((u) => u.id === id) || list[0];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const hex = (c) => `#${c.map((n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')).join('')}`;
  const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((n, i) => n + (y[i] - n) * k)); };
  const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
  const onColor = (p) => (ratio(p, '#ffffff') >= ratio(p, '#000000') * 0.62 ? '#ffffff' : '#0b0b0f');

  const turn = (c, deg) => { const [r, g, b] = rgb(c).map((v) => v / 255), x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n; if (d < 0.06) return c; let h = x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + deg + 360) % 360; const l = Math.max(0.46, Math.min(0.64, (x + n) / 2)), q = Math.min(0.9, d / (1 - Math.abs(x + n - 1))) * Math.min(l, 1 - l), f = (k) => { const m = (k + h / 30) % 12; return (l - q * Math.max(-1, Math.min(m - 3, 9 - m, 1))) * 255; }; return hex([f(0), f(8), f(4)]); };
  // Egasining o'z rangi: bitta rang tanlanadi, qo'shimcha rang va fon shunga moslanadi (o'qilishi tekshiriladi).
  function palette(style) {
    const ui = get(style?.ui), base = ui.palettes.find((p) => p.id === style?.palette) || ui.palettes[0];
    if (!isHex(style?.tint)) return base;
    const own = style.tint.toLowerCase(), ground = isHex(style.tintB) ? style.tintB.toLowerCase() : '', dark = lum(ground || base.bg) < 0.2, glass = ui.id === 'glass' && !dark; let p = own;
    const bg = ground || (ui.id === 'dadil' ? base.bg : glass ? mix('#ffffff', own, lum(own) < 0.12 ? 0.1 : 0.17) : mix(base.bg, own, dark ? 0.05 : 0.035));
    if (ui.id !== 'dadil') for (let i = 0; i < 14 && ratio(p, bg) < 3.6; i++) p = mix(p, dark ? '#ffffff' : '#000000', 0.1);
    const a = isHex(style.tintA) ? style.tintA.toLowerCase() : ui.id === 'dadil' ? base.a : ['minimal', 'jurnal'].includes(ui.id) ? p : ui.id === 'tungi' ? mix(p, '#ffffff', 0.45) : turn(own, ui.id === 'glass' ? 52 : 34);
    const out = { ...base, id: 'own', p, on: onColor(p), a, bg, card: glass ? mix('#ffffff', own, 0.03) : base.card, line: mix(base.line, own, 0.08) };
    // Fon o'zi tanlansa yozuv, karta va chiziqlar ham shu fonda o'qiladigan rangga o'tadi.
    if (ground) {
      out.card = dark ? mix(bg, '#ffffff', 0.09) : lum(base.card) > 0.8 ? base.card : '#ffffff'; if (ratio(out.card, bg) < 1.03 && ui.id === 'minimal') out.card = mix(bg, '#000000', 0.04);
      if (dark && ratio(out.card, '#ffffff') < 4.7) out.card = mix(bg, '#000000', 0.16);
      const worst = (c) => Math.min(ratio(c, bg), ratio(c, out.card)); out.text = worst(base.text) >= 7 ? base.text : worst('#0f1424') >= worst('#ffffff') ? '#0f1424' : '#ffffff';
      out.mute = mix(out.text, bg, 0.36); for (let i = 0; i < 12 && worst(out.mute) < 4.6; i++) out.mute = mix(out.mute, out.text, 0.15); out.line = ui.id === 'dadil' || ui.id === 'jurnal' ? out.text : mix(bg, out.text, 0.14);
    }
    return out;
  }
  // Eski sahifalar (rasmiylashtirish, buyurtmalar, profil) ham shu rangda chiqadi.
  function colors(style) {
    const c = palette(style), line = ['jurnal', 'dadil'].includes(style.ui) ? mix(c.bg, c.text, 0.16) : style.ui === 'glass' ? mix(c.bg, c.text, 0.1) : c.line;
    const button = ratio(c.p, c.on) >= 3 ? c.p : mix(c.p, '#000000', 0.2);
    return { primary: ratio(c.p, c.card) >= 3 ? c.p : c.text, accent: c.a, button, buttonText: c.on, secondaryButton: mix(c.card, c.text, 0.07), pageBg: c.bg, panelBg: mix(c.bg, c.text, 0.035), cardBg: c.card, inputBg: mix(c.card, c.bg, 0.5), headerBg: c.card, headerText: c.text, bottomNavBg: c.card, bottomNavText: c.mute, border: line, text: c.text, secondaryText: mix(c.mute, c.text, 0.25), mutedText: c.mute };
  }

  const lite = (() => { const n = navigator; return !!(n.connection?.saveData || (n.deviceMemory && n.deviceMemory <= 3) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4 && matchMedia('(pointer:coarse)').matches) || matchMedia('(prefers-reduced-motion:reduce)').matches); })();
  let applied = '';
  // Qalin shriftlar faqat tanlangan ko'rinish uchun yuklanadi; yetib kelmasa ichki nusxa (U ...) turaveradi.
  const FONTS = { glass: 'Manrope:wght@400..800', minimal: 'Golos+Text:wght@400..700', tungi: 'Manrope:wght@400..800', jurnal: 'Playfair+Display:ital,wght@0,400..900;1,500..700&family=Golos+Text:wght@400..700', bento: 'Unbounded:wght@500..700&family=Manrope:wght@400..800', market: 'Rubik:wght@400..800', yumshoq: 'Nunito:wght@500..900', dadil: 'Golos+Text:wght@400..900', milliy: 'Golos+Text:wght@400..800', kubik: 'Pixelify+Sans:wght@500..700&family=Golos+Text:wght@400..800' };
  const fontUrl = (id) => (FONTS[id] ? `https://fonts.googleapis.com/css2?family=${FONTS[id]}&display=swap` : '');
  function font(id) {
    const old = document.getElementById('u-font'); if (old?.dataset.id === id) return; old?.remove();
    if (!FONTS[id]) return; const el = document.createElement('link'); el.id = 'u-font'; el.dataset.id = id; el.rel = 'stylesheet'; el.href = fontUrl(id); document.head.append(el);
  }
  const vars = (c) => ({ ...Object.fromEntries(['p', 'on', 'a', 'bg', 'card', 'text', 'mute', 'line'].map((k) => [`--u-${k}`, c[k]])), '--u-soft': mix(c.card, c.p, lum(c.bg) < 0.2 ? 0.16 : 0.1), '--u-ink': ratio(c.p, c.bg) >= 3 ? c.p : c.text, '--u-aon': onColor(c.a) });
  // Kichik oyna (admin tanlovi) ichida boshqa ko'rinishni ko'rsatish uchun atributlar.
  const scope = (style, own) => { const ui = get(style.ui), c = own || palette(style); return `data-ui="${ui.id}" data-tone="${lum(c.bg) < 0.2 ? 'dark' : 'light'}" style="${Object.entries(vars(c)).map(([k, v]) => `${k}:${v}`).join(';')}"`; };
  function apply(style, own) {
    const ui = get(style.ui), c = own ? { ...palette(style), ...own } : palette(style), key = JSON.stringify([ui.id, c, style.home]);
    if (key === applied) return ui; applied = key;
    delete root.dataset.aui; delete root.dataset.atone; root.dataset.ui = ui.id; root.dataset.tone = lum(c.bg) < 0.2 ? 'dark' : 'light'; root.classList.toggle('u-lite', lite);
    for (const [k, v] of Object.entries(vars(c))) root.style.setProperty(k, v);
    font(ui.id);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c.bg);
    return ui;
  }
  // Boshqaruv sahifalari ham shu ko'rinishda chiqadi: shakl va shrift ustore-admin-ui.css'da.
  function admin(style, own) {
    const ui = get(style.ui), c = own ? { ...palette(style), ...own } : palette(style), key = `admin${JSON.stringify([ui.id, c])}`;
    if (key === applied) return; applied = key; delete root.dataset.ui; delete root.dataset.tone;
    root.dataset.aui = ui.id; root.dataset.atone = lum(c.bg) < 0.2 ? 'dark' : 'light';
    for (const [k, v] of Object.entries(vars(c))) root.style.setProperty(k, v);
    font(ui.id);
  }
  function clear() { if (!applied) return; applied = ''; delete root.dataset.ui; delete root.dataset.tone; delete root.dataset.aui; delete root.dataset.atone; }
  // Har bir ko'rinishda hamma bosh sahifa bor; ro'yxat boshida unga eng yarashganlari turadi.
  for (const u of list) for (const h of homes) if (!u.homes.includes(h.id)) u.homes.push(h.id);
  // Ilgich faqat kiyim do'koniga: tovarlar kelmaguncha tanlov o'zgarmaydi.
  const goods = () => (typeof products !== 'undefined' ? products : []);
  const homesOf = (ui) => (window.URail?.fits(goods()) ? ui.homes : ui.homes.filter((h) => h !== 'ilgich'));
  const homeFor = (style) => { const ui = get(style?.ui), h = style?.home; return !ui.homes.includes(h) || (h === 'ilgich' && goods().length && window.URail && !homesOf(ui).includes(h)) ? ui.homes[0] : h; };
  return { scope, fontUrl, list, homes, get, palette, colors, apply, admin, clear, homeFor, homesOf, lum, mix, ratio, isHex, onColor, lite };
})();
