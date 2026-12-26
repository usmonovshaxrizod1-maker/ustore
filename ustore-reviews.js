/* UStorE: tovar izohlari. Faqat olgan va qo'liga tekkan mijoz yozadi (server tekshiradi). */
window.UReviews = (() => {
  'use strict';
  const B = window.UBuyer, doc = document, $ = (s, r = doc) => r.querySelector(s), $$ = (s, r = doc) => [...r.querySelectorAll(s)];
  const { say, esc, ico, note, sheet, closeSheet } = B;
  const api = { version: 0 };
  const key = () => scopedKey('review-stats');
  let stats = {}, mine = new Set(), asked = 0, open = null;
  const dec = (v) => String((Math.round(v * 10) / 10).toFixed(1)).replace('.', ',');
  const starSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.900l2.800 5.800 6.300.9-4.600 4.400 1.100 6.300-5.600-3-5.600 3 1.100-6.300L2.900 9.600l6.300-.9z"/></svg>';
  const five = (n) => `<span class="ur-five" role="img" aria-label="${n} / 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= Math.round(n) ? 'is-on' : ''}">${starSvg}</i>`).join('')}</span>`;

  try { stats = JSON.parse(localStorage.getItem(key()) || '{}'); } catch (_) { stats = {}; }
  /* Yulduzlar do'kon ochilgandan keyin, bo'sh vaqtda bitta so'rov bilan keladi. */
  async function load(force) {
    if (!B.isOn() || (!force && Date.now() - asked < 300000)) return; asked = Date.now();
    try {
      const r = await callApi('get_reviews', {}); if (!r?.stats) return;
      const next = JSON.stringify(r.stats), changed = next !== JSON.stringify(stats); mine = new Set((r.mine || []).map(String));
      if (changed) { stats = r.stats; localStorage.setItem(key(), next); api.version++; if (['home', 'categories'].includes(currentTab) && !activePage && !doc.body.classList.contains('u-lock')) render(); }
    } catch (_) { /* yulduzsiz ham do'kon ishlayveradi */ }
  }
  const star = (id) => { const s = stats[id]; return s ? `<span class="ur-star">${starSvg}<b>${dec(s[0])}</b><small>${s[1]}</small></span>` : ''; };
  const day = (v) => { const d = new Date(v); return Number.isNaN(+d) ? '' : d.toLocaleDateString(uiLang === 'ru' ? 'ru-RU' : 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '.'); };
  const one = (r) => `<article class="ur-one"><header><span class="ur-ava">${esc((r.author || say('Mijoz', 'Клиент')).slice(0, 1).toUpperCase())}</span><b>${esc(r.author || say('Mijoz', 'Клиент'))}</b><small>${day(r.createdAt)}</small></header>${five(r.rating)}${r.body ? `<p>${esc(r.body)}</p>` : ''}${r.images?.length ? `<div class="ur-pics">${r.images.map((u) => `<button type="button" data-ur="zoom" data-src="${esc(u)}" aria-label="${say('Rasmni ochish', 'Открыть фото')}"><img src="${esc(u)}" alt="" width="76" height="76" loading="lazy" decoding="async"></button>`).join('')}</div>` : ''}${r.reply ? `<div class="ur-reply"><b>${esc(shopDisplayName())}</b><p>${esc(r.reply)}</p></div>` : ''}</article>`;

  /* Tovar sahifasidagi bo'lim. Pastga tushganda yuklanadi, sahifa ochilishini kutdirmaydi. */
  function mount(root, p) {
    const el = $('[data-reviews]', root), top = $('[data-stars]', root); if (top) top.innerHTML = star(p.id);
    if (!el) return; open = null;
    const go = () => void read(el, p);
    if (!('IntersectionObserver' in window)) return go();
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); go(); } }, { root, rootMargin: '500px' }); io.observe(el);
  }
  async function read(el, p) {
    let r; try { r = await callApi('get_reviews', { productId: String(p.id) }); } catch (_) { return; }
    if (!el.isConnected || !r?.reviews) return;
    open = { el, p, list: r.reviews, more: r.more, counts: r.counts || {}, can: r.canReview, all: false }; paint();
  }
  function paint() {
    if (!open?.el.isConnected) return;
    const { el, list, counts, can, more, all } = open, n = Object.values(counts).reduce((a, b) => a + b, 0), avg = n ? Object.entries(counts).reduce((a, [k, v]) => a + k * v, 0) / n : 0, own = list.find((r) => r.isMine);
    const btn = can || own ? `<button type="button" class="u-btn" data-ur="write" data-id="${esc(open.p.id)}">${ico(own ? 'pen' : 'star')}${own ? say('Izohimni o‘zgartirish', 'Изменить отзыв') : say('Baho berish', 'Оценить')}</button>` : '';
    if (!n) { el.innerHTML = btn ? `<h3>${say('Izohlar', 'Отзывы')}</h3><div class="ur-none"><p>${say('Birinchi bo‘lib baho bering', 'Оставьте первый отзыв')}</p>${btn}</div>` : ''; return; }
    const pics = list.flatMap((r) => r.images || []).slice(0, 8);
    el.innerHTML = `<h3>${say('Izohlar', 'Отзывы')}</h3><div class="ur-sum"><div><b>${dec(avg)}</b>${five(avg)}<small>${say(`${n} ta izoh`, `Отзывов: ${n}`)}</small></div><ul>${[5, 4, 3, 2, 1].map((k) => `<li><span>${k}</span><i style="--w:${Math.round((counts[k] || 0) / n * 100)}%"></i></li>`).join('')}</ul></div>
      ${pics.length > 1 ? `<div class="ur-pics is-row">${pics.map((u) => `<button type="button" data-ur="zoom" data-src="${esc(u)}" aria-label="${say('Rasmni ochish', 'Открыть фото')}"><img src="${esc(u)}" alt="" width="76" height="76" loading="lazy" decoding="async"></button>`).join('')}</div>` : ''}
      ${btn}<div class="ur-list">${(all ? list : list.slice(0, 3)).map(one).join('')}</div>${(!all && list.length > 3) || (all && more) ? `<button type="button" class="u-btn is-wide" data-ur="more">${all ? say('Yana', 'Ещё') : say(`Hamma izohlar: ${n}`, `Все отзывы: ${n}`)}</button>` : ''}`;
  }
  async function moreOf() {
    if (!open.all) { open.all = true; return paint(); }
    try { const r = await callApi('get_reviews', { productId: String(open.p.id), offset: open.list.length }); open.list.push(...(r.reviews || [])); open.more = r.more; paint(); } catch (_) { note(say('Yuklanmadi', 'Не загрузилось')); }
  }

  /* ================= Izoh yozish ================= */

  const WORDS = () => ['', say('Yomon', 'Плохо'), say('Bo‘lmaydi', 'Так себе'), say('O‘rtacha', 'Нормально'), say('Yaxshi', 'Хорошо'), say('Zo‘r', 'Отлично')];
  let form = null;
  function write(id) {
    const p = products.find((x) => String(x.id) === String(id)); if (!p) return;
    const old = open?.p === p ? open.list.find((r) => r.isMine) : null;
    form = { p, rating: old?.rating || 0, images: [...(old?.images || [])], busy: 0, text: old?.body || '' };
    const el = sheet(say('Baho berish', 'Оценить товар'), '', 'is-review');
    $('.u-sheet-body', el).innerHTML = `<div class="ur-form"><div class="ur-what"><span class="u-shot">${B.pic(B.info(p).img, 56)}</span><b>${esc(productName(p))}</b></div><div class="ur-rate" role="radiogroup" aria-label="${say('Baho', 'Оценка')}">${[1, 2, 3, 4, 5].map((i) => `<button type="button" role="radio" data-ur="rate" data-n="${i}" aria-label="${i}">${starSvg}</button>`).join('')}<span></span></div>
      <textarea rows="4" maxlength="1000" placeholder="${say('Sizga yoqdimi? Boshqalarga nima deysiz?', 'Понравилось? Что скажете другим?')}">${esc(form.text)}</textarea><div class="ur-shots"></div><button type="button" class="u-btn is-main is-wide" data-ur="send">${say('Yuborish', 'Отправить')}</button></div>`;
    paintForm();
  }
  function paintForm() {
    const el = $('.ur-form'); if (!el || !form) return;
    $$('.ur-rate button', el).forEach((b) => { const is = Number(b.dataset.n) <= form.rating; b.classList.toggle('is-on', is); b.setAttribute('aria-checked', String(Number(b.dataset.n) === form.rating)); });
    $('.ur-rate span', el).textContent = WORDS()[form.rating];
    $('.ur-shots', el).innerHTML = `${form.images.map((u, i) => `<span><img src="${esc(u)}" alt=""><button type="button" data-ur="drop" data-n="${i}" aria-label="${say('Olib tashlash', 'Удалить')}">${ico('x')}</button></span>`).join('')}${'<span class="is-wait"></span>'.repeat(form.busy)}${form.images.length + form.busy < 3 ? `<label>${ico('camera')}<small>${say('Rasm', 'Фото')}</small><input type="file" accept="image/*" multiple hidden></label>` : ''}`;
    $('[data-ur="send"]', el).disabled = !form.rating || form.busy > 0 || form.sending;
  }
  // Rasm telefonda kichraytiriladi (1280 px), keyin to'g'ridan-to'g'ri omborga yuklanadi.
  async function shrink(file) {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file)), k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), c = doc.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('image'))), 'image/jpeg', 0.82));
  }
  async function addPhotos(files) {
    const target = form;
    for (const file of [...files].slice(0, 3 - target.images.length - target.busy)) {
      target.busy++; paintForm();
      try {
        const blob = await shrink(file), slot = await callApi('get_review_photo_url', { mimeType: blob.type, size: blob.size });
        const res = await fetch(slot.signedUrl, { method: 'PUT', headers: { 'content-type': blob.type, 'x-upsert': 'false' }, body: blob });
        if (!res.ok) throw new Error('upload'); target.images.push(slot.url);
      } catch (_) { note(say('Rasm yuklanmadi', 'Фото не загрузилось')); }
      target.busy--; if (form === target) paintForm();
    }
  }
  async function send() {
    const f = form, body = $('.ur-form textarea')?.value.trim() || ''; if (!f?.rating || f.sending) return; f.sending = true; paintForm();
    try {
      await callApi('save_review', { productId: String(f.p.id), rating: f.rating, body, images: f.images });
      mine.add(String(f.p.id)); form = null; closeSheet(); note(say('Rahmat! Izohingiz chiqdi', 'Спасибо! Отзыв опубликован'));
      if (open?.p === f.p) void read(open.el, f.p); void load(true); if (currentTab === 'orders') render();
    } catch (e) { f.sending = false; paintForm(); note(/requires_delivered/.test(e.message) ? say('Tovar qo‘lingizga tekkach baho berasiz', 'Оценить можно после получения') : say('Yuborilmadi, qayta urining', 'Не отправлено, повторите')); }
  }

  doc.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-ur]'); if (!b) return; const act = b.dataset.ur;
    if (act === 'write') write(b.dataset.id); else if (act === 'more') void moreOf(); else if (act === 'send') void send();
    else if (act === 'rate') { form.rating = Number(b.dataset.n); paintForm(); } else if (act === 'drop') { form.images.splice(Number(b.dataset.n), 1); paintForm(); }
    else if (act === 'zoom') sheet(say('Rasm', 'Фото'), `<img class="ur-big" src="${esc(b.dataset.src)}" alt="">`, 'is-photo');
  });
  doc.addEventListener('change', (e) => { if (e.target.matches?.('.ur-shots input')) void addPhotos(e.target.files); });

  return Object.assign(api, { star, five, mount, write, load, day, mine: (id) => mine.has(String(id)) });
})();
