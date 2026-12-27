/* UStorE admin: do'kon ko'rinishini tanlash. Uch qadam: ko'rinish, rang, bosh sahifa.
   Har bir variant do'konning o'z tovarlari bilan chizilgan haqiqiy kichik ekran. Do'kon ochish ustasi ham shuni ishlatadi. */
window.ULook = (() => {
  'use strict';
  const doc = document, say = (uz, ru) => (uiLang === 'ru' ? ru : uz), esc = (v) => escapeHtml(String(v ?? ''));
  const STEPS = () => [['ui', say('Ko‘rinish', 'Вид')], ['palette', say('Rang', 'Цвет')], ['home', say('Bosh sahifa', 'Главная')]];
  let step = 'ui', timer = 0, state = null, onPick = null, host = null, saving = false;

  const complete = (s) => { const ui = UUI.get(s?.ui); return { ...s, ui: ui.id, home: ui.homes.includes(s?.home) ? s.home : ui.homes[0] }; };
  // Eski do'kon rang to'plamini tanlamagan bo'lsa, o'z rangi "Hozirgi rang" bo'lib turadi.
  const own = () => (!state.palette && typeof designSettings !== 'undefined' ? window.UBuyer.ownColors() : null);

  // Kompyuterda kichik ekran alohida ramkada chiziladi (390 px), telefonda esa shu sahifaning o'zida.
  const wide = () => innerWidth >= 760;
  const asset = (name) => doc.querySelector(`link[href*="${name}"]`)?.href || `./${name}`;
  function screen(style, { big = false, colors = null } = {}) {
    const attrs = UUI.scope(style, colors), html = window.UBuyer.sample(style, { full: big });
    const inner = wide() ? `<iframe class="lk-canvas" tabindex="-1" title="" srcdoc="${esc(`<!doctype html><html lang="uz" ${attrs}><head><base href="${doc.baseURI}"><link rel="stylesheet" href="${asset('ustore-ui.css')}"><link rel="stylesheet" href="${asset('ustore-skins.css')}"><link rel="stylesheet" href="${asset('ustore-head.css')}">${UUI.fontUrl(style.ui) ? `<link rel="stylesheet" href="${esc(UUI.fontUrl(style.ui))}">` : ''}<style>html{scrollbar-width:none}body{margin:0}*,*::before{animation:none!important}</style></head><body class="u-on">${html}</body></html>`)}"></iframe>` : `<div class="lk-canvas">${html}</div>`;
    return `<div class="lk-screen${big ? ' is-big' : ''}" ${attrs} aria-hidden="true"${big ? '' : ' inert'}>${inner}</div>`;
  }
  const tile = (key, id, name, note, style, colors) => `<button type="button" class="lk-tile${(key === 'ui' ? state.ui : state.home) === id ? ' is-on' : ''}" data-lk="${key}" data-v="${id}" aria-pressed="${(key === 'ui' ? state.ui : state.home) === id}"><span class="lk-slot" data-draw="${esc(JSON.stringify({ style, colors }))}"></span><b>${esc(name)}</b><small>${esc(note)}</small></button>`;

  function options() {
    const ui = UUI.get(state.ui), L = (x, k) => (uiLang === 'ru' ? x[`${k}Ru`] || x.ru : x[`${k}Uz`] || x.uz);
    if (step === 'ui') return `<div class="lk-grid">${UUI.list.map((u) => tile('ui', u.id, say(u.uz, u.ru), L(u, 'note'), u.id === state.ui ? state : { ui: u.id, home: u.homes[0], palette: 'p1' }, u.id === state.ui ? own() : null)).join('')}</div>`;
    if (step === 'home') return `<div class="lk-grid">${ui.homes.map((id) => { const h = UUI.homes.find((x) => x.id === id); return tile('home', id, say(h.uz, h.ru), L(h, 'note'), { ...state, home: id }, own()); }).join('')}</div>`;
    const mine = own();
    return `<div class="lk-colors">${mine ? `<button type="button" class="lk-color is-on" data-lk="same"><i style="--a:${mine.p};--b:${mine.a};--c:${mine.bg}"></i><b>${say('Hozirgi rang', 'Текущий цвет')}</b></button>` : ''}${ui.palettes.map((p) => `<button type="button" class="lk-color${!state.tint && state.palette === p.id ? ' is-on' : ''}" data-lk="palette" data-v="${p.id}" aria-pressed="${!state.tint && state.palette === p.id}"><i style="--a:${p.p};--b:${p.a};--c:${p.bg}"></i><b>${esc(say(p.uz, p.ru))}</b></button>`).join('')}
      <label class="lk-color${state.tint ? ' is-on' : ''}"><i class="is-own" style="--a:${state.tint || '#888888'};--b:${state.tint || '#888888'};--c:#fff"></i><b>${say('O‘z rangim', 'Свой цвет')}</b><input type="color" data-lk-tint value="${state.tint || UUI.palette(state).p}" aria-label="${say('O‘z rangim', 'Свой цвет')}"></label></div>`;
  }

  function draw({ keep = false } = {}) {
    if (!host?.isConnected) return;
    const at = host.querySelector('.lk-options')?.scrollLeft || 0;
    host.innerHTML = `<div class="lk"><div class="lk-view">${screen(state, { big: true, colors: own() })}</div>
      <div class="lk-side"><div class="lk-tabs" role="tablist">${STEPS().map(([k, l]) => `<button type="button" role="tab" data-lk="step" data-v="${k}" aria-selected="${k === step}" class="${k === step ? 'is-on' : ''}">${l}</button>`).join('')}</div><div class="lk-options">${options()}</div></div></div>`;
    fit(); lazy(); if (keep) host.querySelector('.lk-options').scrollLeft = at;
  }
  // Tanlanganda faqat katta ekran almashadi, kichiklari joyida qoladi.
  function refresh() {
    const view = host.querySelector('.lk-view'); if (!view) return draw();
    view.innerHTML = screen(state, { big: true, colors: own() }); fit();
    host.querySelectorAll('.lk-tile').forEach((b) => { const is = state[b.dataset.lk] === b.dataset.v; b.classList.toggle('is-on', is); b.setAttribute('aria-pressed', is); });
    if (step === 'palette') host.querySelector('.lk-options').innerHTML = options();
  }
  const paint = (slot) => { if (!slot.dataset.draw) return; const { style, colors } = JSON.parse(slot.dataset.draw); delete slot.dataset.draw; slot.innerHTML = screen(style, { colors }); fit(slot); };
  let eye = null;
  function lazy() {
    eye?.disconnect(); eye = new IntersectionObserver((list) => list.forEach((x) => { if (x.isIntersecting) { eye.unobserve(x.target); (window.requestIdleCallback || setTimeout)(() => paint(x.target), { timeout: 300 }); } }), { rootMargin: '120px' });
    host.querySelectorAll('.lk-slot').forEach((s) => eye.observe(s));
  }
  function fit(root = host) { root.querySelectorAll('.lk-screen').forEach((s) => s.style.setProperty('--z', (s.clientWidth / 390).toFixed(4))); }
  let was = innerWidth >= 760;
  addEventListener('resize', () => { if (!host?.isConnected) return; if (was !== wide()) { was = wide(); draw(); } else fit(); }, { passive: true });

  function set(change) {
    state = complete({ ...state, ...change });
    if (change.ui) { state.palette = 'p1'; state.tint = ''; state.home = UUI.get(state.ui).homes[0]; }
    refresh(); onPick?.(state);
  }
  doc.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-lk]'); if (!b || !host?.contains(b)) return;
    const k = b.dataset.lk, v = b.dataset.v;
    if (k === 'step') { step = v; return draw(); }
    if (k === 'palette') return set({ palette: v, tint: '' });
    if (k === 'ui' || k === 'home') { if (state[k] !== v) set({ [k]: v }); }
  });
  doc.addEventListener('change', (e) => { if (e.target.matches?.('[data-lk-tint]') && host?.contains(e.target)) set({ palette: state.palette || 'p1', tint: e.target.value.toLowerCase() }); });

  function picker(el, { style, onChange, start = 'ui' }) { host = el; state = complete(style || {}); onPick = onChange; step = start; draw(); }
  const setStep = (v) => { step = v; draw(); };
  // Faqat bitta katta ekran, tanlovsiz (do'kon ochishning oxirgi qadami).
  function show(el, style) { const s = complete(style || {}); state = s; el.innerHTML = screen(s, { big: true, colors: own() }); fit(el); }

  /* ---------- Dizayn sahifasi ---------- */
  // Tanlov o'zi qoralamaga saqlanadi; mijozlar faqat "Do'konga yuborish"dan keyin ko'radi.
  function save(style) {
    clearTimeout(timer); bar(say('Saqlanmoqda…', 'Сохраняем…'));
    timer = setTimeout(async () => {
      saving = true;
      try { await window.UAdmin.saveDraft({ style, themeId: 'custom', colors: UUI.colors(style), homeView: { layout: style.home === 'klassik' ? 'classic' : 'vitrina', feed: false, nav: 'classic' } }); bar(); }
      catch (e) { console.error(e); bar(say('Saqlanmadi. Internetni tekshiring', 'Не сохранено. Проверьте интернет')); }
      finally { saving = false; }
    }, 500);
  }
  function bar(text = '') { const el = doc.getElementById('lk-bar'); if (el) el.innerHTML = text ? `<p>${esc(text)}</p>` : (window.UAdmin?.draftBarHtml() || `<p class="is-ok">${say('Do‘kondagi ko‘rinish', 'Так сейчас в магазине')}</p>`); safeCreateIcons(); }
  function render(container) {
    if (container.querySelector('#lk-host')) { bar(); return; }
    renderPageShell(container, say('Do‘kon ko‘rinishi', 'Вид магазина'), '<div class="lk-page"><div id="lk-host"></div><div id="lk-bar"></div></div>', { onBack: 'closeDesignSettings(true)' });
    const now = window.UAdmin?.designState() || {}, live = window.UBuyer.style();
    picker(doc.getElementById('lk-host'), { style: { ...now.style, home: now.style?.home || live.home }, onChange: save }); bar();
  }
  return { picker, show, setStep, render, get style() { return state; }, get saving() { return saving; } };
})();
