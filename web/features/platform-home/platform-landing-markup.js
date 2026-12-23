// Static, developer-authored markup for the platform landing (no user data, no inline style attributes).
// The shop preview, category chips and tariffs are filled in by platform-home.js.
import { SHOP_KINDS } from './shop-kinds.js?v=20261224b';

const ARROW = '<svg class="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const FEATURES = [
  ['Web sayt', 'nom.ustr.uz yoki o‘z domeningiz', svg('<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 9h18M8 21h8M12 18v3"/>')],
  ['Telegram Mini App', 'Bot ichida ochiladi', svg('<path d="M21 4 3 11l6 2 2 6 3-4 5 4Z"/><path d="m9 13 8-6"/>')],
  ['Buyurtmalar', 'Darhol xabar va holat', svg('<path d="M6 8h12l1 12H5Z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>')],
  ['To‘lov', 'Naqd, karta, Click, Payme, Uzum', svg('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>')],
  ['Yetkazib berish', 'Bepul, aniq narx, taksi, pochta', svg('<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>')],
  ['Aksiyalar', 'Promo-kod, banner, sovg‘a', svg('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><path d="M7.5 7.5h.01"/>')],
];

const featureCards = FEATURES.map(([title, text, mark]) => `<article class="lv-card lv-spot lv-rv"><span class="lv-ico">${mark}</span><h3>${title}</h3><p>${text}</p></article>`).join('');

export const LANDING_NAV = '<div class="lv-glow" data-pl="glow" aria-hidden="true"></div>'
  + '<nav class="lv-nav" aria-label="Asosiy"><div class="lv-bar">'
  + '<a class="lv-logo" href="#platform-top"><b role="img" aria-label="UStorE logo"></b>UStorE</a>'
  + '<div class="lv-links"><a href="#platform-benefits">Imkoniyatlar</a><a href="#platform-pricing">Tariflar</a><a href="#platform-faq">Savollar</a></div>'
  + '<div class="lv-actions"><button class="lv-btn ghost sm" type="button" data-act="login">Kirish</button><button class="lv-btn pri sm" type="button" data-act="new-shop">Do‘kon ochish</button></div>'
  + '</div></nav>';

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
  + '<ul class="lv-trust"><li>Web sayt</li><li>Telegram Mini App</li><li>Kodsiz</li></ul>'
  + '</div>'
  + '<div class="lv-show">'
  + '<div class="lv-views" data-pl="views" role="group" aria-label="Ko‘rinish"><button type="button" data-view="web" aria-pressed="true">Web sayt</button><button type="button" data-view="app" aria-pressed="false">Mini App</button></div>'
  + '<div class="lv-stage" data-pl="stage" aria-hidden="true"><div class="lv-tilt" data-pl="tilt">'
  + '<div class="lv-win">'
  + '<div class="lv-win-bar"><i></i><i></i><i></i><span><b data-pl="domain">sizning-nom</b>.ustr.uz</span></div>'
  + '<div class="lv-shop">'
  + `<div class="lv-shop-head"><span class="lv-shop-logo" data-pl="letter">M</span><b data-pl="brand">Moda uyi</b><span class="lv-shop-search">Qidirish</span><span class="lv-shop-cart">${svg('<path d="M6 8h12l1 12H5Z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>')}<em data-pl="count">1</em></span></div>`
  + '<div class="lv-shop-banner"><small>Chegirma −20%</small><strong data-pl="headline">Yangi kolleksiya</strong><span data-pl="art"></span></div>'
  + '<div class="lv-shop-tabs" data-pl="tabs"><span>Hammasi</span><span>Ayollar</span><span>Erkaklar</span></div>'
  + '<div class="lv-shop-grid" data-pl="grid"></div>'
  + '</div></div>'
  + '<div class="lv-phone"><div class="lv-phone-screen">'
  + '<div class="lv-phone-head"><b data-pl="brand2">Moda uyi</b><small>Telegram Mini App</small></div>'
  + '<div class="lv-phone-list" data-pl="list"></div>'
  + '<div class="lv-phone-btn">Savatga qo‘shish</div>'
  + '</div></div>'
  + `<div class="lv-toast"><i>${svg('<path d="M20 6 9 17l-5-5"/>')}</i><div><b>Yangi buyurtma</b><small data-pl="order">260 000 so‘m</small></div></div>`
  + '</div></div></div>'
  + '</div></header>'
  + '<div class="lv-strip" aria-label="Har qanday savdo uchun"><div class="lv-track" data-pl="track"></div></div>'
  + '<section class="lv-sec" id="platform-benefits"><div class="lv-wrap">'
  + '<div class="lv-head lv-rv"><h2>Hammasi tayyor</h2><p>Siz faqat mahsulot qo‘shasiz.</p></div>'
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
  + '<details class="lv-rv"><summary>Mijozlarim qanday to‘laydi?<i></i></summary><p>Naqd, karta, QR, Click, Payme, Uzum.</p></details>'
  + '<details class="lv-rv"><summary>Dasturlashni bilishim kerakmi?<i></i></summary><p>Yo‘q.</p></details>'
  + '<details class="lv-rv"><summary>O‘z domenimni ulay olamanmi?<i></i></summary><p>Ha. Bo‘lmasa nom.ustr.uz beriladi.</p></details>'
  + '</div></div></section>'
  + '<section class="lv-final"><div class="lv-wrap"><div class="lv-final-box lv-spot lv-rv">'
  + '<span class="lv-orb a" aria-hidden="true"></span><span class="lv-orb b" aria-hidden="true"></span><span class="lv-orb c" aria-hidden="true"></span>'
  + `<div class="lv-floats" aria-hidden="true">${SHOP_KINDS.slice(0, 8).map((kind, i) => `<i class="f${i + 1}">${kind.icon}</i>`).join('')}</div>`
  + '<h2>Do‘koningizni <em>bugun</em> oching</h2>'
  + '<ol class="lv-final-steps"><li><b>1</b>Nom</li><li><b>2</b>Tarif</li><li><b>3</b>To‘lov</li></ol>'
  + `<button class="lv-btn light lg" data-act="new-shop" type="button">Do‘kon ochish${ARROW}</button>`
  + '</div></div></section>';

export const LANDING_FOOTER = '<div class="lv-wrap lv-foot"><span class="lv-logo"><b role="img" aria-label="UStorE logo"></b>UStorE</span><nav aria-label="Pastki"><a href="#platform-pricing">Tariflar</a><a href="#platform-faq">Savollar</a><a href="/maxfiylik">Maxfiylik siyosati</a></nav></div>';
