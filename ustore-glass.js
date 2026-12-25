/* UStorE Glass — shisha yon menyu, cho'ziluvchi belgilagich, yorug'lik izi va
 * kutish kataklari. Do'kon ham, platforma ham ishlatadi; ma'lumotni o'zgartirmaydi. */
window.UGlass = (() => {
  'use strict';

  const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const root = () => document.documentElement;

  // Kuchsiz telefonlarda xiralashtirish (blur) o'chadi — sahifa qotmasin.
  const weak = (() => {
    const nav = window.navigator || {};
    return (nav.deviceMemory > 0 && nav.deviceMemory <= 3) || (nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 4);
  })();
  if (weak) root()?.classList?.add('ug-lite');

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Cho'ziluvchi belgilagich ---------- */

  // Belgilagich bir banddan boshqasiga o'tayotganda avval oldingi cheti yuradi,
  // keyin orqa cheti yetib keladi — shuning uchun "cho'ziladi".
  function highlight(list, selector) {
    if (!list) return null;
    let pill = list.querySelector(':scope > .ug-hl');
    if (pill) return pill;
    pill = document.createElement('i');
    pill.className = 'ug-hl';
    pill.setAttribute('aria-hidden', 'true');
    list.prepend(pill);
    list.classList.add('ug-list');
    let lastTop = null;

    const place = (item, instant) => {
      if (!item || !item.offsetHeight) { pill.style.opacity = '0'; return; }
      // offsetTop ochilish harakatidagi siljishni hisobga olmaydi; pastki chet esa
      // "100% - ..." ko'rinishida — ro'yxat kattalashsa ham chiziq cho'zilib ketmaydi.
      let top = 0;
      for (let el = item; el && el !== list; el = el.offsetParent) top += el.offsetTop;
      const bottom = `calc(100% - ${top + item.offsetHeight}px)`;
      const down = lastTop !== null && top > lastTop;
      const lead = '.22s cubic-bezier(.3,.9,.4,1)';
      const trail = '.44s cubic-bezier(.3,1.25,.4,1)';
      pill.style.transition = instant || reduced() ? 'none' : `top ${down ? trail : lead}, bottom ${down ? lead : trail}, left .3s, opacity .2s`;
      pill.style.top = `${top}px`;
      pill.style.bottom = bottom;
      pill.style.left = item.closest('.ug-sub') ? '30px' : '0px';
      pill.style.opacity = '1';
      lastTop = top;
    };
    const resting = () => list.querySelector(`${selector}[aria-current="page"]`) || list.querySelector(`${selector}.active`);
    const follow = (event) => {
      const item = event.target.closest?.(selector);
      if (item && list.contains(item)) place(item);
    };
    list.addEventListener('pointerover', follow);
    list.addEventListener('pointerdown', follow);
    list.addEventListener('focusin', follow);
    list.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') place(resting()); });
    pill.place = place;
    pill.rest = (instant) => place(resting(), instant);
    requestAnimationFrame(() => pill.rest(true));
    return pill;
  }

  /* ---------- Yon menyu ---------- */

  let current = null;

  function close(instant) {
    const open = current;
    if (!open) return;
    current = null;
    document.removeEventListener('keydown', open.onKey);
    document.body.classList.remove('ug-open');
    open.trigger?.setAttribute('aria-expanded', 'false');
    open.el.classList.remove('is-open');
    const remove = () => open.el.remove();
    if (instant || reduced()) remove();
    else setTimeout(remove, 420);
    open.trigger?.focus?.({ preventScroll: true });
  }

  function itemHtml(item, path, order) {
    const children = item.children?.length;
    return `<button type="button" class="ug-item${children ? ' has-sub' : ''}" data-path="${path}" style="--i:${order}"${item.active ? ' aria-current="page"' : ''}${children ? ' aria-expanded="false"' : ''}>
      <span class="ug-icon">${item.icon || ''}</span><span class="ug-label">${esc(item.label)}</span>
      ${item.badge ? `<em class="ug-badge">${item.badge > 99 ? '99+' : esc(item.badge)}</em>` : ''}
      ${children ? '<span class="ug-chev" aria-hidden="true"></span>' : ''}
    </button>`;
  }

  // Quyosh va oy nuqtalardan yig'iladi: almashtirilganda nuqtalar uchib o'tadi.
  function skyDots() {
    const sun = [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2], [2, -2], [-2, 2], [7, 0], [-7, 0], [0, 7], [0, -7], [5, 5], [-5, -5], [5, -5], [-5, 5]];
    const moon = [[-1, -7], [-4, -5], [-6, -2], [-6, 2], [-4, 5], [-1, 7], [2, 6], [5, 4], [-3, -2], [-3, 1], [-2, 4], [1, 4], [1, -5], [-1, -3], [-1, 0], [1, 2], [4, 2]];
    return sun.map(([x, y], i) => `<i style="--sx:${x}px;--sy:${y}px;--mx:${moon[i][0]}px;--my:${moon[i][1]}px;--d:${i * 14}ms"></i>`).join('');
  }

  function drawer(config) {
    close(true);
    const sections = (config.sections || []).filter((section) => section.items?.length);
    const actions = new Map();
    let order = 0;
    const body = sections.map((section, s) => {
      const title = section.title ? `<span class="ug-group" style="--i:${order++}">${esc(section.title)}</span>` : '';
      return title + section.items.map((item, i) => {
        const path = `${s}.${i}`;
        actions.set(path, item);
        const own = itemHtml(item, path, order++);
        if (!item.children?.length) return own;
        const subs = item.children.map((child, k) => {
          actions.set(`${path}.${k}`, child);
          return itemHtml(child, `${path}.${k}`, k);
        }).join('');
        return `${own}<div class="ug-sub"><div>${subs}</div></div>`;
      }).join('');
    }).join('');

    const el = document.createElement('div');
    el.className = `ug-drawer${config.light ? '' : ' is-dark'}`;
    if (config.accent) el.style.setProperty('--ug-accent', config.accent);
    el.innerHTML = `
      <button type="button" class="ug-scrim" tabindex="-1" aria-label="${esc(config.closeLabel || 'Yopish')}"></button>
      <aside class="ug-panel" role="dialog" aria-modal="true" aria-label="${esc(config.title)}">
        <header class="ug-head">
          <span class="ug-logo">${config.logo || esc(String(config.title || 'U').slice(0, 1).toUpperCase())}</span>
          <span class="ug-head-text"><b>${esc(config.title)}</b>${config.subtitle ? `<small>${esc(config.subtitle)}</small>` : ''}</span>
          <button type="button" class="ug-close" aria-label="${esc(config.closeLabel || 'Yopish')}"><i></i><i></i></button>
        </header>
        <nav class="ug-scroll"><div class="ug-items">${body}</div></nav>
        ${config.toggle ? `<button type="button" class="ug-toggle" role="switch" aria-checked="${!!config.toggle.checked}"><span>${esc(config.toggle.label)}</span><span class="ug-switch"><span class="ug-knob">${skyDots()}</span></span></button>` : ''}
        ${config.footer ? `<button type="button" class="ug-foot"><i>${config.footer.avatar || esc(String(config.footer.name || 'U').slice(0, 1).toUpperCase())}</i><span><b>${esc(config.footer.name)}</b><small>${esc(config.footer.sub || '')}</small></span></button>` : ''}
      </aside>`;
    document.body.appendChild(el);
    document.body.classList.add('ug-open');
    const trigger = config.trigger || null;
    trigger?.setAttribute('aria-expanded', 'true');
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    current = { el, trigger, onKey };

    const list = el.querySelector('.ug-items');
    const pill = highlight(list, '.ug-item');

    // Bir kadr kutamiz: aks holda ochilish harakati ko'rinmaydi.
    void el.offsetWidth;
    el.classList.add('is-open');
    setTimeout(() => pill?.rest(true), 40);
    el.querySelector('.ug-item[aria-current="page"]')?.focus?.({ preventScroll: true });

    const run = (fn) => {
      if (reduced()) { close(true); fn?.(); return; }
      setTimeout(() => { close(); fn?.(); }, 170);
    };

    el.addEventListener('click', (event) => {
      if (event.target.closest('.ug-scrim,.ug-close')) { close(); return; }
      const toggle = event.target.closest('.ug-toggle');
      if (toggle) {
        const next = toggle.getAttribute('aria-checked') !== 'true';
        toggle.setAttribute('aria-checked', String(next));
        config.toggle.onChange?.(next);
        return;
      }
      if (event.target.closest('.ug-foot')) { run(config.footer.onClick); return; }
      const button = event.target.closest('.ug-item');
      if (!button) return;
      const item = actions.get(button.dataset.path);
      if (!item) return;
      ripple(button, event);
      if (item.children?.length) {
        const open = button.getAttribute('aria-expanded') !== 'true';
        button.setAttribute('aria-expanded', String(open));
        button.nextElementSibling?.classList.toggle('is-open', open);
        setTimeout(() => pill?.place(button), 360);
        return;
      }
      list.querySelectorAll('[aria-current]').forEach((node) => node.removeAttribute('aria-current'));
      button.setAttribute('aria-current', 'page');
      pill?.place(button);
      run(item.onClick);
    });

    // Chapga surib yopish.
    const panel = el.querySelector('.ug-panel');
    let startX = null;
    panel.addEventListener('pointerdown', (event) => { startX = event.clientX; }, { passive: true });
    panel.addEventListener('pointerup', (event) => {
      if (startX !== null && startX - event.clientX > 70) close();
      startX = null;
    }, { passive: true });
    return el;
  }

  function ripple(button, event) {
    if (reduced() || !button.animate) return;
    const rect = button.getBoundingClientRect();
    const dot = document.createElement('i');
    dot.className = 'ug-ripple';
    dot.style.left = `${(event.clientX || rect.left + rect.width / 2) - rect.left}px`;
    dot.style.top = `${(event.clientY || rect.top + rect.height / 2) - rect.top}px`;
    button.appendChild(dot);
    setTimeout(() => dot.remove(), 600);
  }

  /* ---------- Kartada yorug'lik izi (sichqoncha/barmoq) ---------- */

  const spotted = new Set();
  function spotlight(selector) {
    if (spotted.has(selector) || reduced()) return;
    spotted.add(selector);
    let frame = 0;
    document.addEventListener('pointermove', (event) => {
      const card = event.target.closest?.(selector);
      if (!card || frame) return;
      const { clientX, clientY } = event;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--ug-mx', `${clientX - rect.left}px`);
        card.style.setProperty('--ug-my', `${clientY - rect.top}px`);
        card.classList.add('ug-spot');
      });
    }, { passive: true });
  }

  /* ---------- Kutish: 3x3 surilma kataklar ---------- */

  const loader = (label) => `<div class="ug-loader" role="status"><span class="ug-tiles" aria-hidden="true">${'<i></i>'.repeat(7)}</span>${label ? `<small>${esc(label)}</small>` : ''}</div>`;

  return { drawer, close, highlight, spotlight, loader, isOpen: () => !!current, lite: weak };
})();
