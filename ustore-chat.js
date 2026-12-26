/* UStorE chat: platforma va do'kon uchun bitta yengil suhbat oynasi.
   Xabar darhol chiqadi (soat → ✓ → ✓✓), sahifa qayta chizilmaydi,
   yangi xabarlar o'zi keladi. Ma'lumotni chaqiruvchi beradi. */
window.UChat = (() => {
  'use strict';
  const doc = document;
  const cache = new Map();
  let current = null;

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const svg = (paths, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const ICONS = {
    back: '<path d="M15 5l-7 7 7 7"/>',
    send: '<path d="M4 12 20 4l-5 16-3-7z"/><path d="m12 13 8-9"/>',
    clip: '<path d="M20 11.5 12.2 19a5 5 0 0 1-7-7l8-7.800a3.400 3.400 0 0 1 4.800 4.800l-8 7.700a1.700 1.700 0 0 1-2.400-2.400l7-6.800"/>',
    clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
    check: '<path d="M5 12.500l4.500 4.500L19 7"/>',
    checks: '<path d="M2 13l4.500 4.500L16 8"/><path d="m12 17 .500.500L22 8"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.500v.500"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.300-5.600L4 9"/><path d="M4 4v5h5M12 8v4l3 2"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    phone: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    box: '<path d="m12 3 8 4.500v9L12 21l-8-4.500v-9z"/><path d="m4 7.500 8 4.500 8-4.500M12 12v9"/>',
    chat: '<path d="M4 4h16v12H9l-5 4z"/>',
  };
  const MONTHS = {
    uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
    ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  };
  const WORDS = {
    uz: { today: 'Bugun', yesterday: 'Kecha', placeholder: 'Xabar yozing…', send: 'Yuborish', back: 'Orqaga', attach: 'Rasm biriktirish', empty: 'Savolingizni yozing', emptyHint: 'Javob shu yerga keladi', retry: 'Yuborilmadi. Qayta yuborish uchun bosing', failed: 'Yuklab bo‘lmadi', again: 'Qayta urinish', closed: 'Murojaat yopilgan', image: 'Rasm' },
    ru: { today: 'Сегодня', yesterday: 'Вчера', placeholder: 'Напишите сообщение…', send: 'Отправить', back: 'Назад', attach: 'Прикрепить фото', empty: 'Напишите свой вопрос', emptyHint: 'Ответ придёт сюда', retry: 'Не отправлено. Нажмите, чтобы повторить', failed: 'Не удалось загрузить', again: 'Повторить', closed: 'Обращение закрыто', image: 'Фото' },
  };

  const dayKey = (date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  const pad = (n) => String(n).padStart(2, '0');

  function dayLabel(date, lang) {
    const now = new Date();
    if (dayKey(date) === dayKey(now)) return WORDS[lang].today;
    if (dayKey(date) === dayKey(new Date(now.getTime() - 86400000))) return WORDS[lang].yesterday;
    const year = date.getFullYear() === now.getFullYear() ? '' : ` ${date.getFullYear()}`;
    return lang === 'ru' ? `${date.getDate()} ${MONTHS.ru[date.getMonth()]}${year}` : `${date.getDate()}-${MONTHS.uz[date.getMonth()]}${year}`;
  }

  function tick(message, words) {
    if (!message.own) return '';
    if (message.failed) return `<span class="uch-tick is-failed" title="${words.retry}">${svg(ICONS.alert, 15)}</span>`;
    if (message.pending) return `<span class="uch-tick">${svg(ICONS.clock, 13)}</span>`;
    if (message.readAt) return `<span class="uch-tick is-read">${svg(ICONS.checks, 16)}</span>`;
    return `<span class="uch-tick">${svg(ICONS.check, 15)}</span>`;
  }

  function bubble(message, words) {
    const date = new Date(message.createdAt || Date.now());
    const media = message.attachmentUrl ? `<a href="${esc(message.attachmentUrl)}" target="_blank" rel="noopener" class="uch-media"><img src="${esc(message.attachmentUrl)}" alt="${words.image}" loading="lazy"></a>` : '';
    return `${!message.own && message.author ? `<b class="uch-author">${esc(message.author)}</b>` : ''}${media}${message.body ? `<span class="uch-text">${esc(message.body)}</span>` : ''}<span class="uch-meta">${pad(date.getHours())}:${pad(date.getMinutes())}${tick(message, words)}</span>`;
  }

  function open(options) {
    close(true);
    const lang = options.lang === 'ru' ? 'ru' : 'uz';
    const words = WORDS[lang];
    const state = { options, lang, words, messages: cache.get(options.key) || [], timer: 0, quiet: 0, loaded: cache.has(options.key), closed: !!options.closed, file: null };
    const root = doc.createElement('div');
    root.className = 'uch';
    root.innerHTML = `<section class="uch-window" role="dialog" aria-modal="true" aria-label="${esc(options.title)}">
      <header class="uch-head">
        <button type="button" class="uch-icon" data-uch="close" aria-label="${words.back}">${svg(ICONS.back)}</button>
        <span class="uch-avatar">${options.avatar ? `<img src="${esc(options.avatar)}" alt="">` : options.letter ? `<b>${esc(options.letter.trim().charAt(0).toUpperCase())}</b>` : svg(ICONS.chat, 20)}</span>
        <span class="uch-title"><b>${esc(options.title)}</b><small>${esc(options.subtitle || '')}</small></span>
        ${(options.actions || []).map((action, i) => `<button type="button" class="uch-icon" data-uch="action" data-i="${i}" aria-label="${esc(action.label)}" title="${esc(action.label)}">${svg(ICONS[action.icon] || ICONS.history)}</button>`).join('')}
      </header>
      <div class="uch-body" aria-live="polite"></div>
      <div class="uch-closed" hidden>${words.closed}</div>
      <footer class="uch-foot">
        ${options.quick?.length ? `<div class="uch-quick">${options.quick.map((text, i) => `<button type="button" data-uch="quick" data-i="${i}">${esc(text)}</button>`).join('')}</div>` : ''}
        <div class="uch-file" hidden><img alt=""><button type="button" data-uch="unfile" aria-label="×">${svg(ICONS.close, 14)}</button></div>
        <div class="uch-row">
          ${options.attach ? `<input type="file" accept="image/jpeg,image/png,image/webp" hidden><button type="button" class="uch-icon" data-uch="attach" aria-label="${words.attach}" title="${words.attach}">${svg(ICONS.clip)}</button>` : ''}
          <textarea rows="1" maxlength="2000" placeholder="${esc(options.placeholder || words.placeholder)}" aria-label="${words.placeholder}"></textarea>
          <button type="button" class="uch-send" data-uch="send" aria-label="${words.send}" disabled>${svg(ICONS.send)}</button>
        </div>
      </footer>
      <div class="uch-sheet" hidden></div>
    </section>`;
    state.root = root;
    state.body = root.querySelector('.uch-body');
    state.input = root.querySelector('textarea');
    current = state;
    doc.body.appendChild(root);
    doc.body.classList.add('uch-open');
    bind(state);
    setClosed(state, state.closed);
    paint(state, true);
    void refresh(state, true);
    return api(state);
  }

  const api = (state) => ({
    setClosed: (value) => setClosed(state, value),
    refresh: () => refresh(state),
    send: (text) => { if (current === state) { state.input.value = String(text || ''); submit(state); } },
    showList: (items, onPick) => showList(state, items, onPick),
    close: () => { if (current === state) close(); },
  });

  function setClosed(state, value) {
    state.closed = !!value;
    state.root.querySelector('.uch-closed').hidden = !state.closed;
    state.root.querySelector('.uch-foot').hidden = state.closed;
  }

  function showList(state, items, onPick) {
    const sheet = state.root.querySelector('.uch-sheet');
    if (!sheet.hidden) { sheet.hidden = true; return; }
    sheet.innerHTML = items.length
      ? items.map((item, i) => `<button type="button" data-uch="pick" data-i="${i}"><b>${esc(item.title)}</b><small>${esc(item.note || '')}</small></button>`).join('')
      : `<p>—</p>`;
    sheet.hidden = false;
    state.pick = (i) => { sheet.hidden = true; onPick(items[i]); };
  }

  function bind(state) {
    const { root, input } = state;
    const send = root.querySelector('.uch-send');
    const fileInput = root.querySelector('input[type="file"]');
    const fine = window.matchMedia?.('(pointer: fine)').matches;
    const resize = () => {
      input.style.height = 'auto';
      const full = input.scrollHeight + input.offsetHeight - input.clientHeight;
      input.style.height = input.value ? `${Math.min(120, full)}px` : '';
      input.style.overflowY = full > 120 ? 'auto' : 'hidden';
      send.disabled = !input.value.trim() && !state.file;
      root.classList.toggle('is-typing', !!input.value);
    };
    state.resizeInput = resize;
    input.addEventListener('input', resize);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && fine && !event.isComposing) { event.preventDefault(); submit(state); }
    });
    fileInput?.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      setFile(state, file);
      fileInput.value = '';
    });
    // Tugma bosilganda klaviatura yopilib qolmasin.
    send.addEventListener('pointerdown', (event) => event.preventDefault());
    root.addEventListener('click', (event) => {
      const button = event.target.closest('[data-uch]');
      if (event.target === root) { close(); return; }
      if (!button) return;
      const what = button.dataset.uch;
      if (what === 'close') close();
      else if (what === 'send') submit(state);
      else if (what === 'attach') fileInput.click();
      else if (what === 'quick') { input.value = state.options.quick[Number(button.dataset.i)]; resize(); input.focus(); }
      else if (what === 'unfile') setFile(state, null);
      else if (what === 'action') state.options.actions[Number(button.dataset.i)].run(api(state));
      else if (what === 'pick') state.pick?.(Number(button.dataset.i));
      else if (what === 'retry') retry(state, button.dataset.id);
      else if (what === 'reload') void refresh(state, true);
    });
    state.onKey = (event) => { if (event.key === 'Escape') close(); };
    doc.addEventListener('keydown', state.onKey);
    // iPhone klaviaturasi ochilganda oyna ko'rinadigan balandlikka moslashadi.
    state.onViewport = () => {
      const view = window.visualViewport;
      if (!view) return;
      root.style.height = `${view.height}px`;
      root.style.top = `${view.offsetTop}px`;
      scrollDown(state);
    };
    window.visualViewport?.addEventListener('resize', state.onViewport);
    state.onVisible = () => { if (!doc.hidden) void refresh(state); };
    doc.addEventListener('visibilitychange', state.onVisible);
    if (fine) setTimeout(() => input.focus(), 250);
  }

  function setFile(state, file) {
    state.file = file;
    const box = state.root.querySelector('.uch-file');
    const image = box.querySelector('img');
    if (state.fileUrl) URL.revokeObjectURL(state.fileUrl);
    state.fileUrl = file ? URL.createObjectURL(file) : '';
    if (file) image.src = state.fileUrl;
    box.hidden = !file;
    state.resizeInput();
  }

  const atBottom = (body) => body.scrollHeight - body.scrollTop - body.clientHeight < 90;
  const scrollDown = (state) => { state.body.scrollTop = state.body.scrollHeight; };

  // Faqat o'zgargan pufaklar yangilanadi; ro'yxat noldan chizilmaydi.
  function paint(state, forceBottom = false) {
    const { body, words, lang } = state;
    const stick = forceBottom || atBottom(body);
    if (!state.messages.length) {
      body.innerHTML = state.loaded
        ? `<div class="uch-empty"><span>${svg(ICONS.chat, 34)}</span><b>${words.empty}</b><small>${words.emptyHint}</small></div>`
        : '<div class="uch-skeleton"><i></i><i></i><i></i><i></i></div>';
      return;
    }
    body.querySelector('.uch-empty,.uch-skeleton,.uch-error')?.remove();
    const nodes = new Map([...body.children].map((el) => [el.dataset.key, el]));
    let lastDay = '';
    let cursor = body.firstElementChild;
    const place = (key, className, html, extra) => {
      let el = nodes.get(key);
      if (!el) {
        el = doc.createElement('div');
        el.dataset.key = key;
      }
      nodes.delete(key);
      if (el.className !== className) el.className = className;
      if (el._html !== html) { el.innerHTML = html; el._html = html; }
      extra?.(el);
      if (el !== cursor) body.insertBefore(el, cursor);
      else cursor = cursor.nextElementSibling;
    };
    state.messages.forEach((message) => {
      const date = new Date(message.createdAt || Date.now());
      const day = dayKey(date);
      if (day !== lastDay) { place(`d-${day}`, 'uch-day', `<span>${dayLabel(date, lang)}</span>`); lastDay = day; }
      place(`m-${message.id}`, `uch-msg ${message.own ? 'is-own' : ''}${message.failed ? ' is-failed' : ''}${message.fresh ? ' is-new' : ''}`, bubble(message, words), (el) => {
        if (message.failed) { el.dataset.uch = 'retry'; el.dataset.id = message.id; }
        else { delete el.dataset.uch; delete el.dataset.id; }
      });
    });
    nodes.forEach((el) => el.remove());
    if (stick) scrollDown(state);
  }

  const signature = (list) => list.map((m) => `${m.id}:${m.readAt ? 1 : 0}`).join();

  async function refresh(state, first = false) {
    clearTimeout(state.timer);
    if (current !== state) return;
    if (!doc.hidden || first) {
      try {
        const server = await state.options.load();
        if (current !== state) return;
        const known = new Set(state.messages.map((m) => String(m.id)));
        const waiting = state.messages.filter((m) => m.pending || m.failed);
        const hadSome = state.loaded;
        const before = signature(state.messages);
        state.messages = [...server.map((m) => ({ ...m, fresh: hadSome && !known.has(String(m.id)) && !m.own })), ...waiting];
        state.loaded = true;
        cache.set(state.options.key, server);
        const changed = before !== signature(state.messages);
        state.quiet = changed ? 0 : state.quiet + 1;
        if (changed || first) paint(state, first);
      } catch (error) {
        console.error(error);
        if (!state.loaded) {
          state.body.innerHTML = `<div class="uch-empty uch-error"><b>${state.words.failed}</b><button type="button" data-uch="reload">${state.words.again}</button></div>`;
          return;
        }
      }
    }
    // Suhbat jim tursa, so'rovlar siyraklashadi.
    state.timer = setTimeout(() => void refresh(state), state.quiet > 20 ? 12000 : 4000);
  }

  function submit(state) {
    const text = state.input.value.trim();
    const file = state.file;
    if ((!text && !file) || state.closed) return;
    const message = { id: `t${Date.now()}`, own: true, body: text, createdAt: new Date().toISOString(), pending: true, fresh: true, file, attachmentUrl: file ? URL.createObjectURL(file) : null };
    state.messages.push(message);
    state.input.value = '';
    setFile(state, null);
    state.quiet = 0;
    paint(state, true);
    void deliver(state, message);
  }

  async function deliver(state, message) {
    try {
      const saved = await state.options.send(message.body, message.file);
      const index = state.messages.indexOf(message);
      if (index < 0) return;
      const already = saved && state.messages.some((m) => m !== message && String(m.id) === String(saved.id));
      if (already) state.messages.splice(index, 1);
      else state.messages[index] = { ...message, ...(saved || {}), attachmentUrl: saved?.attachmentUrl || message.attachmentUrl, own: true, pending: false, fresh: false };
    } catch (error) {
      console.error(error);
      message.pending = false;
      message.failed = true;
    }
    if (current === state) { paint(state); void refresh(state); }
  }

  function retry(state, id) {
    const message = state.messages.find((m) => m.id === id);
    if (!message) return;
    message.failed = false;
    message.pending = true;
    paint(state);
    void deliver(state, message);
  }

  function close(silent) {
    const state = current;
    if (!state) return;
    current = null;
    clearTimeout(state.timer);
    doc.removeEventListener('keydown', state.onKey);
    doc.removeEventListener('visibilitychange', state.onVisible);
    window.visualViewport?.removeEventListener('resize', state.onViewport);
    doc.body.classList.remove('uch-open');
    state.root.remove();
    if (silent !== true) state.options.onClose?.();
  }

  return { open, close, isOpen: () => !!current };
})();
