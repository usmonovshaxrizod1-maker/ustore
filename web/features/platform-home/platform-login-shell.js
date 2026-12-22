// The platform sign-in page in the landing page's visual language. Static copy only; the form itself
// comes from features/auth/login.js and is placed into the card slot.
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
const WAVE = 'M0 100C200 30 400 30 600 100S1000 170 1200 100S1600 30 1800 100S2200 170 2400 100V200H0Z';

const COPY = Object.freeze({
  uz: Object.freeze({
    home: '← Bosh sahifa', eyebrow: 'UStorE kabineti', title: 'Do‘koningiz bir kirish narida',
    points: Object.freeze(['Do‘konlar va obunani boshqaring', 'To‘lov va arizalar holatini kuzating', 'Yordam jamoasi bilan yozishing']),
    order: 'Yangi buyurtma', paid: 'To‘lov tasdiqlandi',
  }),
  ru: Object.freeze({
    home: '← На главную', eyebrow: 'Кабинет UStorE', title: 'Ваш магазин в одном входе',
    points: Object.freeze(['Управляйте магазинами и подпиской', 'Следите за оплатами и заявками', 'Пишите команде поддержки']),
    order: 'Новый заказ', paid: 'Оплата подтверждена',
  }),
});

export function createPlatformLoginShell({ form, onHome, locale = 'uz' } = {}, doc = globalThis.document) {
  const text = COPY[locale] || COPY.uz;
  const shell = doc.createElement('div');
  shell.className = 'pl ps-login uw-root';

  const chrome = doc.createElement('div');
  chrome.className = 'pl-frag';
  chrome.innerHTML = '<div class="aurora" aria-hidden="true"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i></div>'
    + '<nav class="top" aria-label="Asosiy"><div class="bar"><button class="logo ps-logo" type="button"><b role="img" aria-label="UStorE logo"></b>UStorE</button><div class="actions"><button class="btn gl sm ps-home" type="button"></button></div></div></nav>';

  const main = doc.createElement('main');
  main.id = 'uw-main-content';
  main.className = 'ps-grid';

  const side = doc.createElement('aside');
  side.className = 'ps-side';
  side.innerHTML = '<div class="aur2" aria-hidden="true"><i class="a"></i><i class="b"></i><i class="c"></i></div>'
    + `<div class="flow" aria-hidden="true"><div class="floor"></div><svg class="wave w1" viewBox="0 0 2400 200" preserveAspectRatio="none"><path d="${WAVE}"/></svg><svg class="wave w2" viewBox="0 0 2400 200" preserveAspectRatio="none"><path d="${WAVE}"/></svg></div>`
    + '<div class="ps-side__in"><span class="ps-eyebrow"></span><h2></h2><ul></ul></div>'
    + '<div class="ps-pop one" aria-hidden="true"><i></i><span></span></div><div class="ps-pop two" aria-hidden="true"><i></i><span></span></div>';
  side.querySelector('.ps-eyebrow').textContent = text.eyebrow;
  side.querySelector('h2').textContent = text.title;
  const list = side.querySelector('ul');
  for (const point of text.points) {
    const row = doc.createElement('li');
    row.innerHTML = CHECK;
    const label = doc.createElement('span');
    label.textContent = point;
    row.append(label);
    list.append(row);
  }
  side.querySelector('.ps-pop.one span').textContent = `${text.order} · 480 000 so‘m`;
  side.querySelector('.ps-pop.two span').textContent = text.paid;

  const card = doc.createElement('div');
  card.className = 'ps-card';
  card.append(form);
  main.append(side, card);
  shell.append(chrome, main);

  const home = chrome.querySelector('.ps-home');
  home.textContent = text.home;
  for (const button of [home, chrome.querySelector('.ps-logo')]) button.addEventListener('click', () => onHome?.());
  return shell;
}
