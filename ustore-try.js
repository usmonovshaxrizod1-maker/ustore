/* Namuna do'kondagi "Do'koningizni yasab ko'ring" oynasi: ko'rinish, rang, bosh sahifa va nom shu zahoti almashadi.
   Faqat ko'ruvchining o'z ekranida ishlaydi, do'konga hech narsa yozmaydi. Tanlov cookie'da turadi: odam ustr.uz'da
   do'kon ochsa, sozlash ustasi shu dizayndan boshlaydi (ustore-setup.js). */
window.UTry = (() => {
  'use strict';
  const doc = document, say = (uz, ru) => (uiLang === 'ru' ? ru : uz), esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const KEY = 'ustore_look', SITE = 'https://ustr.uz/';
  const TINTS = ['#e11d48', '#ea580c', '#d97706', '#65a30d', '#16a34a', '#0d9488', '#0284c7', '#2563eb', '#4f46e5', '#7c3aed', '#c026d3', '#db2777', '#9f1239', '#7c2d12', '#166534', '#1e293b'];
  const GROUNDS = ['#ffffff', '#f4f6f9', '#f7f2e8', '#fdeef1', '#e9f1ff', '#e6f6ee', '#f1ebfe', '#fff3dc', '#0c0c0f', '#171a22', '#0f1a36', '#0d2723', '#2b1118', '#23153b', '#2b1c10', '#2b3340'];
  const SLOTS = { p: 'tint', a: 'tintA', b: 'tintB' };
  const SVG = { x: 'M6 6l12 12M18 6L6 18', go: 'M5 12h14M13 6l6 6-6 6', dice: 'M4 4h16v16H4zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01', check: 'M5 12.5l4.5 4.5L19 7.5' };
  const ico = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${SVG[n]}"/></svg>`;
  let box = null, open = false, tab = 'look', own = false, slot = 'p', real = null;

  /* Saqlash: "glass.sahna.p2.ff8800" */
  const pack = (s) => [s.ui, s.home || '', s.palette || 'p1', (s.tint || ''), (s.tint && s.tintA) || '', (s.tint && s.tintB) || ''].join('.').replace(/#/g, '');
  function unpack(v) { const [ui, home, palette, ...own3] = String(v || '').split('.'), hex6 = (c) => (/^[0-9a-f]{6}$/i.test(c || '') ? `#${c.toLowerCase()}` : ''), u = window.UUI?.list.find((x) => x.id === ui); if (!u) return null; return { ui, home: u.homes.includes(home) ? home : u.homes[0], palette: u.palettes.some((p) => p.id === palette) ? palette : 'p1', tint: hex6(own3[0]), tintA: hex6(own3[1]), tintB: hex6(own3[2]) }; }
  const box0 = () => { try { return localStorage.getItem(KEY) || ''; } catch (_) { return ''; } };
  const stored = () => unpack(box0() || (doc.cookie.match(new RegExp(`(?:^|; )${KEY}=([^;]*)`)) || [])[1]);
  // Saytda do'kon ustr.uz ichidagi alohida oynada turadi: cookie u yerdan o'tmaydi, localStorage esa sozlash ustasi bilan umumiy.
  function keep(s) { if (window.frameElement) return; try { localStorage.setItem(KEY, pack(s)); } catch (_) { /* cookie qoladi */ } const wide = /(^|\.)ustr\.uz$/.test(location.hostname) ? '; domain=.ustr.uz; secure' : ''; doc.cookie = `${KEY}=${pack(s)}; path=/; max-age=2592000; samesite=lax${wide}`; }

  const now = () => UBuyer.style();
  function set(change, { quiet = false } = {}) {
    if (change.tint === '') change = { ...change, tintA: '', tintB: '' };
    shopStyle = { ...shopStyle, palette: shopStyle.palette || 'p1', ...change }; const ui = UUI.get(shopStyle.ui); if (!ui.homes.includes(shopStyle.home)) shopStyle.home = ui.homes[0];
    const c = UUI.colors(shopStyle); designSettings = { themeId: 'custom', colors: c }; applyDesignColors(c, 'custom'); keep(shopStyle);
    if (!quiet || change.home || change.ui) { render(); if (change.home || change.ui) scrollTo({ top: 0, behavior: 'instant' }); } else UUI[isAdminMode && isUserAnAdmin ? 'admin' : 'apply'](now());
    if (quiet) paintColor(); else draw();
  }
  function rename(name) { real ||= { contact: shopContact, logo: shopLogoUrl }; name = name.trim(); shopContact = name ? { ...real.contact, name } : real.contact; shopLogoUrl = name ? null : real.logo; render(); }
  function lucky() { const any = (l) => l[Math.floor(Math.random() * l.length)], ui = any(UUI.list.filter((u) => u.id !== now().ui)); own = false; set({ ui: ui.id, home: any(UUI.homesOf(ui)), palette: any(ui.palettes).id, tint: '' }); }

  const L = (x, k = '') => (uiLang === 'ru' ? x[`${k}Ru`] || x.ru : x[`${k}Uz`] || x.uz);

  function colorHtml(s, ui) {
    return `<div class="ut-colors">${ui.palettes.map((p) => `<button type="button" data-ut="palette" data-v="${p.id}" aria-pressed="${!own && !s.tint && (s.palette || 'p1') === p.id}" style="--p:${p.p};--a:${p.a};--bg:${p.bg}"><i>${ico('check')}</i><span>${esc(L(p))}</span></button>`).join('')}<button type="button" class="is-own" data-ut="own" aria-pressed="${own || !!s.tint}" aria-expanded="${own}"><i class="${s.tint ? 'has' : ''}">${ico('check')}</i><span>${say('O‘zim', 'Свой')}</span></button></div>
      ${own ? ownHtml(s) : ''}`;
  }
  // Uchta rang: qaysi biri bosilsa, pastdagi ranglar o'shani o'zgartiradi. Tegilmagani asosiy rangga o'zi moslashadi.
  function ownHtml(s) {
    const c = UUI.palette(s), key = SLOTS[slot], auto = slot !== 'p' && !s[key];
    return `<div class="ut-own"><div class="ut-three" role="tablist">${[['p', say('Asosiy', 'Основной')], ['a', say('Qo‘shimcha', 'Второй')], ['b', say('Fon', 'Фон')]].map(([k, l]) => `<button type="button" role="tab" data-ut="slot" data-v="${k}" aria-selected="${slot === k}"><i class="c-${k}"></i>${l}</button>`).join('')}</div>
      <div class="ut-tints" role="group" aria-label="${say('Rangni tanlang', 'Выберите цвет')}">${(slot === 'b' ? GROUNDS : TINTS).map((v) => `<button type="button" data-ut="tint" data-v="${v}" aria-label="${v}" class="${UUI.ratio(v, '#ffffff') < 2 ? 'is-pale' : ''}" style="--c:${v}">${ico('check')}</button>`).join('')}</div>
      <div class="ut-more"><label class="ut-any"><input type="color" data-any value="${{ p: s.tint || c.p, a: c.a, b: c.bg }[slot]}"><i></i>${say('Boshqa rang', 'Другой цвет')}</label>${slot === 'p' ? '' : `<button type="button" data-ut="auto" aria-pressed="${auto}">${say('O‘zi moslasin', 'Подобрать')}</button>`}</div></div>`;
  }
  // Qo'shimcha yoki fon birinchi tanlanganda hozirgi asosiy rang o'z joyida qoladi.
  const tinted = (v) => set({ ...(shopStyle.tint ? {} : { tint: UUI.palette(now()).p }), [SLOTS[slot]]: v }, { quiet: true });
  // Rang surilayotganda oyna qayta chizilmaydi, faqat ranglari yangilanadi.
  function paintColor() { if (!box) return; const c = UUI.palette(now()); const plain = UUI.ratio(c.p, '#ffffff'), btn = plain > 15.5 || plain < 1.7 ? '#2563eb' : c.p; box.style.setProperty('--ut-btn', btn); box.style.setProperty('--ut-on', UUI.onColor(btn)); box.style.setProperty('--ut', c.p); box.style.setProperty('--ut-a', c.a); box.style.setProperty('--ut-b', c.bg); box.querySelector('.is-own i')?.classList.toggle('has', !!shopStyle.tint); box.querySelectorAll('[data-ut=tint]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === shopStyle[SLOTS[slot]]))); box.querySelector('[data-ut=auto]')?.setAttribute('aria-pressed', String(!shopStyle[SLOTS[slot]])); }
  const names = (kind, list, on) => `<div class="ut-list" data-k="${kind}">${list.map((x) => `<button type="button" data-ut="${kind}" data-v="${x.id}" aria-pressed="${x.id === on}">${esc(L(x))}</button>`).join('')}</div>`;

  function draw(fresh = false) {
    const s = now(), ui = UUI.get(s.ui), home = UUI.homeFor(s), at = [...box.querySelectorAll('.ut-list, .ut-body')].map((e) => [e.dataset.k, e.scrollLeft, e.scrollTop]), typed = box.querySelector('[data-name]')?.value || '';
    box.classList.toggle('is-open', open); box.dataset.tab = tab; doc.body.classList.toggle('ut-push', open); fit();
    const tabs = [['look', say('Dizayn', 'Дизайн')], ['color', say('Rang', 'Цвет')], ['name', say('Nom', 'Имя')]];
    box.innerHTML = open ? `<section class="ut-panel${fresh ? ' is-new' : ''}" role="dialog" aria-label="${say('Do‘koningizni yasab ko‘ring', 'Соберите свой магазин')}"><header><h2>${say('Do‘koningizni yasab ko‘ring', 'Соберите свой магазин')}</h2><button type="button" class="ut-dice" data-ut="lucky" aria-label="${say('Tasodifiy dizayn', 'Случайный дизайн')}" title="${say('Tasodifiy dizayn', 'Случайный дизайн')}">${ico('dice')}</button><button type="button" data-ut="close" aria-label="${say('Yopish', 'Закрыть')}">${ico('x')}</button></header>
      <nav class="ut-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-ut="tab" data-v="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</nav>
      <div class="ut-body" data-k="body">
        <div class="ut-sec" data-s="name"><h3>${say('Do‘kon nomi', 'Название магазина')}</h3><input data-name maxlength="22" value="${esc(typed)}" placeholder="${say('Nomingizni yozing', 'Напишите своё название')}" autocomplete="off" enterkeyhint="done"></div>
        <div class="ut-sec ut-pair" data-s="look"><h3>${say('Ko‘rinish', 'Вид')}</h3><h3>${say('Bosh sahifa', 'Главная')}</h3>${names('ui', UUI.list, ui.id)}${names('home', UUI.homes.filter((h) => UUI.homesOf(ui).includes(h.id)), home)}</div>
        <div class="ut-sec" data-s="color"><h3>${say('Rang', 'Цвет')}</h3>${colorHtml(s, ui)}</div>
      </div>
      <footer><a href="${SITE}" target="_blank" rel="noopener">${say('Shu dizaynda do‘kon ochish', 'Открыть магазин с этим дизайном')}${ico('go')}</a></footer></section>` : `<button type="button" class="ut-go" data-ut="open"><i></i><span class="is-long">${say('Dizaynni o‘zgartiring', 'Меняйте дизайн')}</span><span class="is-short">${say('Dizayn', 'Дизайн')}</span></button>`;
    at.forEach(([k, x, y]) => { const e = box.querySelector(`[data-k="${k}"]`); if (e) { e.scrollLeft = x; e.scrollTop = y; } }); paintColor();
  }
  // Kompyuterda oyna saytni yopmaydi: sayt o'ngdagi joyga butunligicha kichrayib turadi.
  const fit = () => doc.body.style.setProperty('--ut-z', ((doc.documentElement.clientWidth - 408) / doc.documentElement.clientWidth).toFixed(4));
  const show = () => box.querySelectorAll('.ut-list [aria-pressed=true]').forEach((b) => { const l = b.parentElement; l.scrollTop = b.offsetTop - l.offsetTop - (l.clientHeight - b.offsetHeight) / 2; });

  function bind() {
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ut]'); if (!b) return; e.stopPropagation(); const k = b.dataset.ut, v = b.dataset.v;
      if (k === 'open' || k === 'close') { open = k === 'open'; draw(open); if (open) show(); box.querySelector(open ? '[data-ut=close]' : '.ut-go')?.focus({ preventScroll: true }); }
      else if (k === 'tab') { tab = v; draw(); show(); if (v === 'name') box.querySelector('[data-name]').focus(); }
      else if (k === 'lucky') { lucky(); show(); }
      else if (k === 'own') { own = !own; slot = 'p'; draw(); box.querySelector('.ut-own')?.scrollIntoView({ block: 'nearest' }); }
      else if (k === 'tint') tinted(v);
      else if (k === 'auto') tinted('');
      else if (k === 'slot') { slot = v; draw(); }
      else if (k === 'palette') { own = false; set({ palette: v, tint: '' }); }
      // Bosh sahifa alohida tanlanadi: ko'rinish almashsa ham o'sha sahifa qoladi.
      else if (k === 'ui') set({ ui: v, palette: 'p1' });
      else if (k === 'home') set({ home: v });
    });
    let wait = 0, t = 0;
    box.addEventListener('input', (e) => {
      const el = e.target;
      if (el.matches('[data-any]')) { if (!wait) wait = requestAnimationFrame(() => { wait = 0; tinted(el.value.toLowerCase()); }); }
      else if (el.matches('[data-name]')) { clearTimeout(t); t = setTimeout(() => rename(el.value), 140); }
    });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { open = false; draw(); } if (e.key === 'Enter' && e.target.matches('[data-name]')) e.target.blur(); e.stopPropagation(); });
  }
  function start(first, { fresh = false } = {}) { if (box) return; addEventListener('resize', fit, { passive: true }); box = doc.createElement('div'); box.id = 'ustore-try'; doc.body.append(box); bind(); const s = first || (fresh ? null : stored()); /* yangi kirgan odam do'konni asl holatida ko'radi */ if (s) set(s); else draw(); }
  return { start, set, stored, unpack, open() { open = true; draw(true); show(); } };
})();
