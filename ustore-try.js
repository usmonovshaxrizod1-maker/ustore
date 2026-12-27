/* Namuna do'kondagi "Do'koningizni yasab ko'ring" oynasi: ko'rinish, rang, bosh sahifa va nom shu zahoti almashadi.
   Faqat ko'ruvchining o'z ekranida ishlaydi, do'konga hech narsa yozmaydi. Tanlov cookie'da turadi: odam ustr.uz'da
   do'kon ochsa, sozlash ustasi shu dizayndan boshlaydi (ustore-setup.js). */
window.UTry = (() => {
  'use strict';
  const doc = document, say = (uz, ru) => (uiLang === 'ru' ? ru : uz), esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const KEY = 'ustore_look', SITE = 'https://ustr.uz/';
  const SHAPE = { klassik: 'hero dots two', oqim: 'chips hero dots two', yorliq: 'hero dots chips two', sahna: 'full', bolim: 'hero dots two list', maqsad: 'dots chips hero', kun: 'stage dots two', juft: 'pair dots two', ramka: 'hero frame', top: 'title podium dots', bloklar: 'hero tiles', tezkor: 'dots list list', yordamchi: 'face list two', kutish: 'stage list two', rasta: 'chips shelf shelf' };
  const PARTS = { hero: 1, full: 1, stage: 1, frame: 3, title: 1, two: 2, dots: 4, chips: 3, list: 3, tiles: 4, shelf: 3, pair: 3, podium: 3, face: 1 };
  const SVG = { x: 'M6 6l12 12M18 6L6 18', go: 'M5 12h14M13 6l6 6-6 6', dice: 'M4 4h16v16H4zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01', check: 'M5 12.5l4.5 4.5L19 7.5' };
  const ico = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${SVG[n]}"/></svg>`;
  let box = null, open = false, tab = 'ui', own = false, real = null, hsl = { h: 220, s: 80, l: 50 };

  /* Saqlash: "glass.sahna.p2.ff8800" */
  const pack = (s) => [s.ui, s.home || '', s.palette || 'p1', (s.tint || '').replace('#', '')].join('.');
  function unpack(v) { const [ui, home, palette, tint] = String(v || '').split('.'), u = window.UUI?.list.find((x) => x.id === ui); if (!u) return null; return { ui, home: u.homes.includes(home) ? home : u.homes[0], palette: u.palettes.some((p) => p.id === palette) ? palette : 'p1', tint: /^[0-9a-f]{6}$/i.test(tint || '') ? `#${tint.toLowerCase()}` : '' }; }
  const stored = () => unpack((doc.cookie.match(new RegExp(`(?:^|; )${KEY}=([^;]*)`)) || [])[1]);
  function keep(s) { if (window.frameElement) return; const wide = /(^|\.)ustr\.uz$/.test(location.hostname) ? '; domain=.ustr.uz; secure' : ''; doc.cookie = `${KEY}=${pack(s)}; path=/; max-age=2592000; samesite=lax${wide}`; }

  const hex = ({ h, s, l }) => { const a = s / 100 * Math.min(l / 100, 1 - l / 100), f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
  function toHsl(c) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), x = Math.max(r, g, b), n = Math.min(r, g, b), l = (x + n) / 2, d = x - n; let h = 0; if (d) h = x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: Math.round(h * 60), s: Math.round(d ? d / (1 - Math.abs(2 * l - 1)) * 100 : 0), l: Math.round(l * 100) }; }

  const now = () => UBuyer.style();
  function set(change, { quiet = false } = {}) {
    shopStyle = { ...shopStyle, palette: shopStyle.palette || 'p1', ...change }; const ui = UUI.get(shopStyle.ui); if (!ui.homes.includes(shopStyle.home)) shopStyle.home = ui.homes[0];
    const c = UUI.colors(shopStyle); designSettings = { themeId: 'custom', colors: c }; applyDesignColors(c, 'custom'); keep(shopStyle);
    if (!quiet || change.home || change.ui) { render(); if (change.home || change.ui) scrollTo({ top: 0, behavior: 'instant' }); } else UUI.apply(now());
    if (quiet) paintColor(); else draw();
  }
  function rename(name) { real ||= { contact: shopContact, logo: shopLogoUrl }; name = name.trim(); shopContact = name ? { ...real.contact, name } : real.contact; shopLogoUrl = name ? null : real.logo; render(); }
  function lucky() { const any = (l) => l[Math.floor(Math.random() * l.length)], ui = any(UUI.list.filter((u) => u.id !== now().ui)); own = false; set({ ui: ui.id, home: any(ui.homes.slice(0, 6)), palette: any(ui.palettes).id, tint: '' }); }

  const mini = (u) => { const p = u.palettes[0]; return `<span class="ut-mini is-${u.id}" style="--p:${p.p};--a:${p.a};--bg:${p.bg};--card:${p.card};--t:${p.text}" aria-hidden="true"><i class="m-top"><b>Aa</b><u></u></i><i class="m-hero"></i><i class="m-card"></i><i class="m-card"></i></span>`; };
  const wire = (id) => `<span class="ut-wire" aria-hidden="true">${SHAPE[id].split(' ').map((n) => `<i class="w-${n}">${'<u></u>'.repeat(PARTS[n])}</i>`).join('')}</span>`;
  const L = (x, k = '') => (uiLang === 'ru' ? x[`${k}Ru`] || x.ru : x[`${k}Uz`] || x.uz);

  function colorHtml(s, ui) {
    return `<div class="ut-colors">${ui.palettes.map((p) => `<button type="button" data-ut="palette" data-v="${p.id}" aria-pressed="${!own && !s.tint && (s.palette || 'p1') === p.id}" style="--p:${p.p};--a:${p.a};--bg:${p.bg}"><i>${ico('check')}</i><span>${esc(L(p))}</span></button>`).join('')}<button type="button" class="is-own" data-ut="own" aria-pressed="${own || !!s.tint}" aria-expanded="${own}" style="--p:${s.tint || '#888'}"><i class="${s.tint ? 'has' : ''}">${ico('check')}</i><span>${say('O‘z rangim', 'Свой цвет')}</span></button></div>
      ${own ? `<div class="ut-own"><label><span>${say('Rang', 'Оттенок')}</span><input type="range" class="r-h" min="0" max="359" value="${hsl.h}" data-hsl="h"></label><label><span>${say('To‘qligi', 'Насыщенность')}</span><input type="range" class="r-s" min="10" max="100" value="${hsl.s}" data-hsl="s"></label><label><span>${say('Yorug‘ligi', 'Яркость')}</span><input type="range" class="r-l" min="15" max="75" value="${hsl.l}" data-hsl="l"></label><label class="ut-hex"><i></i><input value="${s.tint || hex(hsl)}" maxlength="7" spellcheck="false" data-hex aria-label="${say('Rang kodi', 'Код цвета')}"></label></div>` : ''}`;
  }
  function paintColor() { if (!box) return; const c = shopStyle.tint || hex(hsl); box.style.setProperty('--ut', UUI.palette(now()).p); const o = box.querySelector('.ut-own'); if (o) { o.style.setProperty('--c', c); o.style.setProperty('--h', hsl.h); o.style.setProperty('--s', `${hsl.s}%`); o.style.setProperty('--l', `${hsl.l}%`); const i = o.querySelector('[data-hex]'); if (i !== doc.activeElement) i.value = c; } const b = box.querySelector('.is-own'); if (b) { b.style.setProperty('--p', c); b.querySelector('i').classList.add('has'); } }

  function draw() {
    const s = now(), ui = UUI.get(s.ui), home = UUI.homeFor(s), at = [...box.querySelectorAll('.ut-row, .ut-body')].map((e) => [e.dataset.k, e.scrollLeft, e.scrollTop]), typed = box.querySelector('[data-name]')?.value || '';
    box.classList.toggle('is-open', open); box.dataset.tab = tab; doc.body.classList.toggle('ut-push', open); fit();
    const tabs = [['ui', say('Ko‘rinish', 'Вид')], ['color', say('Rang', 'Цвет')], ['home', say('Bosh sahifa', 'Главная')], ['name', say('Nom', 'Имя')]];
    box.innerHTML = open ? `<section class="ut-panel" role="dialog" aria-label="${say('Do‘koningizni yasab ko‘ring', 'Соберите свой магазин')}"><header><h2>${say('Do‘koningizni yasab ko‘ring', 'Соберите свой магазин')}</h2><button type="button" class="ut-dice" data-ut="lucky" aria-label="${say('Tasodifiy dizayn', 'Случайный дизайн')}" title="${say('Tasodifiy dizayn', 'Случайный дизайн')}">${ico('dice')}</button><button type="button" data-ut="close" aria-label="${say('Yopish', 'Закрыть')}">${ico('x')}</button></header>
      <nav class="ut-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-ut="tab" data-v="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</nav>
      <div class="ut-body" data-k="body">
        <div class="ut-sec" data-s="name"><h3>${say('Do‘kon nomi', 'Название магазина')}</h3><input data-name maxlength="22" value="${esc(typed)}" placeholder="${say('Nomingizni yozing', 'Напишите своё название')}" autocomplete="off" enterkeyhint="done"></div>
        <div class="ut-sec" data-s="ui"><h3>${say('Ko‘rinish', 'Вид')}</h3><div class="ut-row is-ui" data-k="ui">${UUI.list.map((u) => `<button type="button" data-ut="ui" data-v="${u.id}" aria-pressed="${u.id === ui.id}">${mini(u)}<b>${esc(L(u))}</b></button>`).join('')}</div></div>
        <div class="ut-sec" data-s="color"><h3>${say('Rang', 'Цвет')}</h3>${colorHtml(s, ui)}</div>
        <div class="ut-sec" data-s="home"><h3>${say('Bosh sahifa', 'Главная страница')}</h3><div class="ut-row is-home" data-k="home">${ui.homes.map((id) => { const h = UUI.homes.find((x) => x.id === id); return `<button type="button" data-ut="home" data-v="${id}" aria-pressed="${id === home}" title="${esc(L(h, 'note'))}">${wire(id)}<b>${esc(L(h))}</b></button>`; }).join('')}</div></div>
      </div>
      <footer><a href="${SITE}" target="_blank" rel="noopener">${say('Shu dizaynda do‘kon ochish', 'Открыть магазин с этим дизайном')}${ico('go')}</a></footer></section>` : `<button type="button" class="ut-go" data-ut="open"><i></i><span class="is-long">${say('Dizaynni o‘zgartiring', 'Меняйте дизайн')}</span><span class="is-short">${say('Dizayn', 'Дизайн')}</span></button>`;
    at.forEach(([k, x, y]) => { const e = box.querySelector(`[data-k="${k}"]`); if (e) { e.scrollLeft = x; e.scrollTop = y; } }); paintColor();
  }
  // Kompyuterda oyna saytni yopmaydi: sayt o'ngdagi joyga butunligicha kichrayib turadi.
  const fit = () => doc.body.style.setProperty('--ut-z', ((doc.documentElement.clientWidth - 408) / doc.documentElement.clientWidth).toFixed(4));
  const show = () => box.querySelectorAll('[aria-pressed=true]').forEach((b) => { const row = b.closest('.ut-row'); if (row) row.scrollLeft = b.offsetLeft - row.offsetLeft - (row.clientWidth - b.offsetWidth) / 2; });

  function bind() {
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ut]'); if (!b) return; e.stopPropagation(); const k = b.dataset.ut, v = b.dataset.v;
      if (k === 'open' || k === 'close') { open = k === 'open'; draw(); if (open) show(); box.querySelector(open ? '[data-ut=close]' : '.ut-go')?.focus({ preventScroll: true }); }
      else if (k === 'tab') { tab = v; draw(); show(); if (v === 'name') box.querySelector('[data-name]').focus(); }
      else if (k === 'lucky') { lucky(); show(); }
      else if (k === 'own') { if (own) { own = false; return draw(); } own = true; hsl = toHsl(shopStyle.tint || UUI.palette(now()).p); hsl.l = Math.max(15, Math.min(75, hsl.l)); hsl.s = Math.max(10, hsl.s); set({ tint: shopStyle.tint || hex(hsl) }); box.querySelector('.ut-own').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      else if (k === 'palette') { own = false; set({ palette: v, tint: '' }); }
      else if (k === 'ui') { own = false; const u = UUI.get(v); set({ ui: v, palette: 'p1', tint: '', home: u.homes[0] }); }
      else if (k === 'home') set({ home: v });
    });
    let wait = 0, t = 0;
    box.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.hsl) { hsl[el.dataset.hsl] = Number(el.value); if (!wait) wait = requestAnimationFrame(() => { wait = 0; set({ tint: hex(hsl) }, { quiet: true }); }); }
      else if (el.matches('[data-hex]')) { const v = el.value.trim().replace(/^#?/, '#'); if (/^#[0-9a-f]{6}$/i.test(v)) { hsl = toHsl(v); set({ tint: v.toLowerCase() }, { quiet: true }); ['h', 's', 'l'].forEach((k) => { box.querySelector(`[data-hsl=${k}]`).value = hsl[k]; }); } }
      else if (el.matches('[data-name]')) { clearTimeout(t); t = setTimeout(() => rename(el.value), 140); }
    });
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) { open = false; draw(); } if (e.key === 'Enter' && e.target.matches('[data-name]')) e.target.blur(); e.stopPropagation(); });
  }
  function start(first) { if (box) return; addEventListener('resize', fit, { passive: true }); box = doc.createElement('div'); box.id = 'ustore-try'; doc.body.append(box); bind(); const s = first || stored(); if (s) set(s); else draw(); }
  return { start, set, stored, unpack, open() { open = true; draw(); show(); } };
})();
