/* UStorE admin: 3D zal. Egasi o'z zalini istagan payt ko'radi; mijozlarga 3 kunlik sinov yoki oylik to'lov ochadi. */
window.UHallAdmin = (() => {
  'use strict';
  const say = (uz, ru) => (uiLang === 'ru' ? ru : uz), icon = (n) => `<i data-lucide="${n}"></i>`, PRICE = '29 000';
  let busy = false, host = null;
  // Zal sotuvga chiqmaguncha (server ruxsati yo'q) hech qaysi do'konda ko'rinmaydi.
  const visible = () => window.UHall?.sale().offer || window.UHall?.isPaid() === true;
  // Chrome o'zbekcha oy nomlarini bilmaydi ("M12 30" chiqaradi), shuning uchun nomlar o'zimizda.
  const UZ = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
  const day = (v) => { if (uiLang === 'ru') return new Date(v).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'Asia/Tashkent' }); const d = new Date(Date.parse(v) + 5 * 3600000); return `${d.getUTCDate()}-${UZ[d.getUTCMonth()]}`; };
  function html() {
    const { offer, tried } = window.UHall.sale(), on = window.UHall.isPaid(), few = !window.UHall.enough();
    return `<div class="dm"><section class="dm-card"><header>${on ? `<span class="dm-ok">${icon('check')}</span>` : ''}<b>${on ? say(`Mijozlarga ${day(window.UHall.until())}gacha ochiq`, `Открыт покупателям до ${day(window.UHall.until())}`) : say('Mijozlarga yopiq', 'Закрыт для покупателей')}</b></header>
      <p class="dm-soft">${say('Mijoz do‘koningiz ichida yurib, tovarni javondan oladi. Tovar, narx va savat o‘sha-o‘sha.', 'Покупатель ходит по магазину и берёт товар с полки. Товары, цены и корзина те же.')}</p>
      ${few ? `<p class="dm-note">${say('Kamida 6 ta rasmli, sotuvda bor tovar kerak', 'Нужно минимум 6 товаров с фото в наличии')}</p>` : `<button type="button" class="gd-save" data-ha="see">${say('Zalimni ko‘rish', 'Посмотреть мой зал')}</button>`}</section>
      ${few || !offer ? '' : !on && !tried ? `<section class="dm-card"><header><b>${say('3 kun bepul', '3 дня бесплатно')}</b></header><p class="dm-soft">${say('Karta kerak emas, 3 kundan keyin o‘zi yopiladi', 'Карта не нужна, через 3 дня закроется сам')}</p><button type="button" class="gd-save" data-ha="try" ${busy ? 'disabled' : ''}>${busy ? say('Ochilmoqda…', 'Открываем…') : say('Mijozlarga ochish', 'Открыть покупателям')}</button></section>`
        : `<button type="button" class="dm-card dm-buy" data-ha="buy"><span class="dm-buy-icon">${icon('box')}</span><span><b>${on ? say('Muddatni uzaytirish', 'Продлить') : say('Zalni ulash', 'Подключить зал')}</b><small>${PRICE} ${say('so‘m / oy', 'сум / месяц')}</small></span>${icon('chevron-right')}</button>`}</div>`;
  }
  function draw() { if (host?.isConnected) { host.innerHTML = html(); safeCreateIcons(); } }
  async function start() {
    busy = true; draw();
    try { const r = await callApi('hall_try', {}); if (r?.error) throw new Error(r.error); window.UHall.setAccess(r.hallUntil, { hallOffer: true, hallTried: true }); showActionToast(say('Zal ochildi', 'Зал открыт'), 'success', 2000); }
    catch (e) { if (/hall_already_tried/.test(e.message)) window.UHall.sale().tried = true; else showActionToast(say('Bo‘lmadi. Qayta urinib ko‘ring', 'Не получилось. Попробуйте ещё раз'), 'error', 2500); }
    busy = false; draw();
  }
  function mount(el) {
    host = el; el.addEventListener('click', (e) => { const a = e.target.closest('[data-ha]')?.dataset.ha; if (a === 'see') window.UHall.open({ preview: true }); else if (a === 'try' && !busy) start(); else if (a === 'buy') openSubscriptionPayment(); });
    draw();
  }
  return { visible, mount };
})();
