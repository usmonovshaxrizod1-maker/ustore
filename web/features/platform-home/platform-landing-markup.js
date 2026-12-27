// Static, developer-authored markup for the platform landing (no user data, no inline style attributes).
// The shop preview, category chips and tariffs are filled in by platform-home.js.
import { SHOP_KINDS } from './shop-kinds.js?v=20261227a';

const ARROW = '<svg class="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const FEATURES = [
  ['Web sayt', 'nom.ustr.uz yoki o‘z domeningiz', 'laptop'],
  ['Telegram Mini App', 'Bot ichida ochiladi', 'mobile_phone'],
  ['Buyurtmalar', 'Darhol xabar va holat', 'shopping_bags'],
  ['To‘lov', 'O‘zingiz qabul qilasiz: naqd, karta, Click, Payme, Uzum', 'credit_card'],
  ['Yetkazib berish', 'O‘zingiz yetkazasiz: kuryer, taksi, pochta', 'delivery_truck'],
  ['Aksiyalar', 'Promo-kod, banner, sovg‘a', 'wrapped_gift'],
];

const featureCards = FEATURES.map(([title, text, picture]) => `<article class="lv-card lv-spot lv-rv"><span class="lv-ico pic"><img src="./assets/demo/f-${picture}.webp" width="160" height="160" alt="" loading="lazy" decoding="async"></span><h3>${title}</h3><p>${text}</p></article>`).join('');

export const LANDING_NAV = '<div class="lv-glow" data-pl="glow" aria-hidden="true"></div>'
  + '<nav class="lv-nav" aria-label="Asosiy"><div class="lv-bar">'
  + '<a class="lv-logo" href="#platform-top"><b role="img" aria-label="UStorE logo"></b>UStorE</a>'
  + '<div class="lv-links"><a href="https://fitcore.ustr.uz/" target="_blank" rel="noopener">Namuna</a><a href="#platform-benefits">Imkoniyatlar</a><a href="#platform-pricing">Tariflar</a><a href="#platform-faq">Savollar</a></div>'
  + '<div class="lv-actions"><button class="lv-btn ghost sm" type="button" data-act="login">Kirish</button><button class="lv-btn pri sm" type="button" data-act="new-shop">Do‘kon ochish</button></div>'
  + '</div></nav>';

// Namuna do'kon: har kirgan odam o'z nusxasini ko'radi, buyurtma serverga yozilmaydi.
const SAMPLE_SHOP = 'https://fitcore.ustr.uz/';

export const LANDING_MAIN_TOP = '<header class="lv-hero"><div class="lv-wrap lv-hero-grid">'
  + '<div class="lv-hero-copy">'
  + '<span class="lv-badge"><i></i>Onlayn do‘kon platformasi</span>'
  + '<h1>Do‘koningizni <em>hozir ko‘ring</em></h1>'
  + '<p class="lv-sub">Nom yozing, soha tanlang — do‘koningiz shu yerda paydo bo‘ladi.</p>'
  + '<div class="lv-maker">'
  + '<label class="lv-name"><span>Do‘kon nomi</span><input data-pl="name" type="text" maxlength="40" autocomplete="off" placeholder="Masalan: Lola Shop"></label>'
  + '<div class="lv-cats" data-pl="cats" role="group" aria-label="Soha"></div>'
  + `<button class="lv-btn pri lg" data-act="new-shop" type="button">Shu do‘konni ochish${ARROW}</button>`
  + '</div>'
  + `<a class="lv-demo" href="${SAMPLE_SHOP}" target="_blank" rel="noopener"><i aria-hidden="true"><s></s><s></s><s></s></i><span><b>Namuna do‘konni ko‘rish</b><small>Xaridor va admin tomoni</small></span>${ARROW}</a>`
  + '<ul class="lv-trust"><li>Web sayt</li><li>Telegram Mini App</li><li>Kodsiz</li></ul>'
  + '</div>'
  + '<div class="lv-show">'
  + '<div class="lv-views" data-pl="views" role="group" aria-label="Ko‘rinish"><button type="button" data-view="web" aria-pressed="true">Web sayt</button><button type="button" data-view="app" aria-pressed="false">Mini App</button></div>'
  + '<div class="lv-stage" data-pl="stage" aria-hidden="true"><div class="lv-tilt" data-pl="tilt">'
  + '<div class="lv-laptop">'
  + '<div class="lv-screen lv-win">'
  + '<div class="lv-win-bar"><i></i><i></i><i></i><span><b data-pl="domain">sizning-nom</b>.ustr.uz</span></div>'
  + '<div class="lv-shop">'
  + `<div class="lv-shop-head"><span class="lv-shop-logo" data-pl="letter">M</span><b data-pl="brand">Moda uyi</b><div class="lv-shop-tabs" data-pl="tabs"><span>Hammasi</span><span>Ayollar</span><span>Erkaklar</span></div><span class="lv-shop-search">Qidirish</span><span class="lv-shop-cart">${svg('<path d="M6 8h12l1 12H5Z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>')}<em data-pl="count">1</em></span></div>`
  + '<div class="lv-shop-banner"><small>Chegirma −20%</small><strong data-pl="headline">Yangi kolleksiya</strong><em>Xarid qilish</em></div>'
  + '<div class="lv-shop-grid" data-pl="grid"></div>'
  + '</div></div>'
  + '<img class="lv-frame" src="./assets/demo/laptop.webp" width="1100" height="655" alt="">'
  + '</div>'
  + '<div class="lv-phone"><div class="lv-screen lv-phone-screen">'
  + '<div class="lv-status"><b>9:41</b><i></i></div>'
  + '<div class="lv-phone-head"><b data-pl="brand2">Moda uyi</b><small>Telegram Mini App</small></div>'
  + '<div class="lv-shop-banner"><small>Chegirma −20%</small><strong data-pl="headline2">Yangi kolleksiya</strong><em>Xarid qilish</em></div>'
  + '<div class="lv-shop-tabs" data-pl="tabs2"><span>Hammasi</span><span>Ayollar</span><span>Erkaklar</span></div>'
  + '<div class="lv-phone-list" data-pl="list"></div>'
  + '<div class="lv-phone-btn">Savatga qo‘shish</div>'
  + '</div>'
  + '<img class="lv-frame" src="./assets/demo/phone.webp" width="440" height="904" alt="">'
  + '</div>'
  + `<div class="lv-toast"><i>${svg('<path d="M20 6 9 17l-5-5"/>')}</i><div><b>Yangi buyurtma</b><small data-pl="order">260 000 so‘m</small></div></div>`
  + '</div></div></div>'
  + '</div></header>'
  + '<div class="lv-strip" aria-label="Har qanday savdo uchun"><div class="lv-track" data-pl="track"></div></div>'
  + '<section class="lv-sec" id="platform-benefits"><div class="lv-wrap">'
  + '<div class="lv-head lv-rv"><h2>Do‘kon tayyor</h2><p>Tovar, to‘lov va yetkazib berish sizdan.</p></div>'
  + `<div class="lv-cards">${featureCards}</div>`
  + '</div></section>'
  + '<section class="lv-sec" id="platform-steps"><div class="lv-wrap">'
  + '<div class="lv-head lv-rv"><h2>3 qadam</h2></div>'
  + '<ol class="lv-steps">'
  + '<li class="lv-spot lv-rv"><b>1</b><h3>Nom</h3><p>Do‘kon nomini yozing</p></li>'
  + '<li class="lv-spot lv-rv"><b>2</b><h3>Tarif</h3><p>Mahsulot soniga qarab</p></li>'
  + '<li class="lv-spot lv-rv"><b>3</b><h3>To‘lov</h3><p>Chek yuboring — do‘kon ochiladi</p></li>'
  + '</ol></div></section>';

export const LANDING_MAIN_BOTTOM = '<section class="lv-sec" id="platform-faq"><div class="lv-wrap lv-narrow">'
  + '<div class="lv-head lv-rv"><h2>Savol-javob</h2></div>'
  + '<div class="lv-faq">'
  + '<details class="lv-rv"><summary>Qanday to‘lash mumkin?<i></i></summary><p>Kartaga o‘tkazing, chek yuklang.</p></details>'
  + '<details class="lv-rv"><summary>Mijozlarim qanday to‘laydi?<i></i></summary><p>Naqd, karta, QR, Click, Payme, Uzum. Pul UStorE’ga emas, to‘g‘ridan-to‘g‘ri sizga tushadi. Click, Payme va Uzum uchun ular bilan o‘zingiz shartnoma tuzasiz.</p></details>'
  + '<details class="lv-rv"><summary>Buyurtmani kim yetkazadi?<i></i></summary><p>O‘zingiz: kuryer, taksi yoki pochta orqali. Usul va narxni siz belgilaysiz, UStorE yangi buyurtma haqida sizga xabar beradi.</p></details>'
  + '<details class="lv-rv"><summary>Dasturlashni bilishim kerakmi?<i></i></summary><p>Yo‘q.</p></details>'
  + '<details class="lv-rv"><summary>O‘z domenimni ulay olamanmi?<i></i></summary><p>Ha. Bo‘lmasa nom.ustr.uz beriladi.</p></details>'
  + '</div></div></section>'
  + '<section class="lv-final"><div class="lv-wrap"><div class="lv-final-box lv-spot lv-rv">'
  + '<span class="lv-orb a" aria-hidden="true"></span><span class="lv-orb b" aria-hidden="true"></span><span class="lv-orb c" aria-hidden="true"></span>'
  + `<div class="lv-floats" aria-hidden="true">${SHOP_KINDS.slice(0, 8).map((kind, i) => `<i class="f${i + 1}"><img src="./assets/demo/icon-${kind.id}.webp" width="200" height="200" alt="" loading="lazy" decoding="async"></i>`).join('')}</div>`
  + '<h2>Do‘koningizni <em>bugun</em> oching</h2>'
  + '<ol class="lv-final-steps"><li><b>1</b>Nom</li><li><b>2</b>Tarif</li><li><b>3</b>To‘lov</li></ol>'
  + `<button class="lv-btn light lg" data-act="new-shop" type="button">Do‘kon ochish${ARROW}</button>`
  + '</div></div></section>';

export const LANDING_FOOTER = '<div class="lv-wrap lv-foot"><span class="lv-logo"><b role="img" aria-label="UStorE logo"></b>UStorE</span><nav aria-label="Pastki"><a href="#platform-pricing">Tariflar</a><a href="#platform-faq">Savollar</a><a href="/maxfiylik">Maxfiylik siyosati</a></nav></div>';
