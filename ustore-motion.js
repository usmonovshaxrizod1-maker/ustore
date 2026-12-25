/* UStorE Motion — pastki menyu ko'rinishlari, muvaffaqiyat belgisi, tugma
 * bandligi, hisobotning birin-ketin ochilishi va kod kataklari.
 * Do'kon ham, platforma ham ishlatadi; ma'lumotni o'zgartirmaydi. */
window.UMotion = (() => {
  'use strict';

  const NAV_STYLES = ['wave', 'lamp', 'notch', 'drop', 'classic'];
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const FX = {
    wave: '<svg class="um-wave"><path/></svg>',
    lamp: '<span class="um-beam"></span>',
    notch: '<span class="um-disc"></span>',
    drop: '<span class="um-pill"></span>',
  };
  const navs = new Map(); // key -> oxirgi joylashuv (platforma menyuni qayta chizadi)

  const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Pastki menyu ---------- */

  // Yumaloq menyuning ust chizig'i faol bo'lim ustida do'ng bo'lib ko'tariladi.
  // Chetdagi bo'limda burchak radiusi do'ngga joy berib torayadi.
  function wavePath(w, h, x) {
    const r = 26, half = 36, lift = 15;
    const left = x - half, right = x + half;
    const rl = Math.max(4, Math.min(r, left));
    const rr = Math.max(4, Math.min(r, w - right));
    return `M0 ${h - r}V${rl}Q0 0 ${rl} 0H${Math.max(rl, left)}C${x - 18} 0 ${x - 19} ${-lift} ${x} ${-lift}`
      + `C${x + 19} ${-lift} ${x + 18} 0 ${Math.min(w - rr, right)} 0H${w - rr}Q${w} 0 ${w} ${rr}`
      + `V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}Z`;
  }

  function drawWave(navEl, path, from, to) {
    const w = navEl.offsetWidth, h = navEl.offsetHeight;
    const key = `${to}:${w}:${h}`;
    if (path.dataset.to === key) return;
    path.dataset.to = key;
    const set = x => path.setAttribute('d', wavePath(w, h, x));
    if (from === undefined || reduced() || Math.abs(from - to) < 4) { set(to); return; }
    set(from);
    const start = performance.now();
    const step = now => {
      if (path.dataset.to !== key || !path.isConnected) return;
      const k = Math.min(1, Math.max(0, (now - start) / 460));
      // Ozgina oshib qaytadigan (ease-out-back) harakat.
      set(from + (to - from) * (1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function moved(navEl, activeEl, style, from, to) {
    if (reduced()) return;
    activeEl.querySelector('svg')?.animate?.([{ scale: '.7' }, { scale: '1.18' }, { scale: '1' }], { duration: 360, easing: 'ease-out' });
    if (style !== 'drop') return;
    // Tomchi eski joydan sakrab, yangi bo'limga tushadi.
    const blob = document.createElement('i');
    blob.className = 'um-blob';
    navEl.appendChild(blob);
    const jump = blob.animate([
      { transform: `translate(${from}px,0) scale(.7)`, opacity: .85 },
      { transform: `translate(${(from + to) / 2}px,-46px) scale(1.15)`, opacity: .9, offset: .5 },
      { transform: `translate(${to}px,0) scale(.7)`, opacity: 0 },
    ], { duration: 520, easing: 'cubic-bezier(.45,.05,.4,1)' });
    jump.onfinish = () => blob.remove();
    jump.oncancel = () => blob.remove();
  }

  function nav(navEl, activeEl, style, key = 'nav') {
    if (!navEl) return;
    const name = NAV_STYLES.includes(style) ? style : 'wave';
    const plain = name === 'classic';
    NAV_STYLES.forEach(s => navEl.classList.toggle(`um-nav--${s}`, !plain && s === name));
    navEl.classList.toggle('um-nav', !plain);
    document.body.classList.toggle('um-floating-nav', !plain && navEl.offsetHeight > 0);
    navEl.querySelectorAll('.um-on').forEach(el => el.classList.remove('um-on'));
    let fx = navEl.querySelector(':scope > .um-fx');
    if (plain) { fx?.remove(); navs.delete(key); return; }
    if (!fx) {
      fx = document.createElement('span');
      fx.className = 'um-fx';
      fx.setAttribute('aria-hidden', 'true');
      navEl.prepend(fx);
    }
    if (fx.dataset.style !== name) { fx.dataset.style = name; fx.innerHTML = FX[name]; }

    const visible = !!activeEl && activeEl.offsetWidth > 0;
    fx.hidden = !visible;
    if (!visible) return;
    activeEl.classList.add('um-on');
    navEl.style.setProperty('--um-w', `${activeEl.offsetWidth}px`);
    const x = activeEl.offsetLeft + activeEl.offsetWidth / 2;
    const previous = navs.get(key)?.x;
    if (!navEl.dataset.umReady) {
      // Yangi chizilgan menyu: avval eski joyga qo'yib, keyin suriladi.
      navEl.style.transition = 'none';
      navEl.style.setProperty('--um-x', `${previous ?? x}px`);
      void navEl.offsetWidth;
      navEl.style.transition = '';
      navEl.dataset.umReady = '1';
    }
    navEl.style.setProperty('--um-x', `${x}px`);
    navs.set(key, { x, el: navEl, active: activeEl, style: name });
    if (name === 'wave') drawWave(navEl, fx.querySelector('path'), previous, x);
    if (previous !== undefined && Math.abs(previous - x) > 4) moved(navEl, activeEl, name, previous, x);
  }

  window.addEventListener('resize', () => navs.forEach((item, key) => {
    if (item.el.isConnected) nav(item.el, item.active, item.style, key);
  }));

  /* ---------- Muvaffaqiyat va bandlik ---------- */

  // `key` berilsa, sahifa qayta chizilganda animatsiya boshidan takrorlanmaydi.
  const shown = new Map();
  function successMark(key) {
    const at = key && shown.get(key);
    if (key && !at) shown.set(key, Date.now());
    const still = at && Date.now() - at > 1500 ? ' um-still' : '';
    return `<span class="um-success${still}" aria-hidden="true"><i class="um-success-spin"></i><i class="um-success-box">${CHECK}</i></span>`;
  }

  function busy(button) {
    if (!button) return;
    button.classList.add('um-busy');
    button.setAttribute('aria-busy', 'true');
  }

  function done(button) {
    if (!button) return;
    button.classList.remove('um-busy');
    button.removeAttribute('aria-busy');
  }

  // Tugma ustida bir lahzalik yashil belgi (tugma qayta chizilsa ham qoladi).
  function flash(rect, radius = '14px') {
    if (reduced() || !rect?.width) return;
    const el = document.createElement('span');
    el.className = 'um-flash';
    el.innerHTML = CHECK;
    Object.assign(el.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, borderRadius: radius });
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  /* ---------- Hisobot: birin-ketin ochilish va sanash ---------- */

  function countUp(el) {
    if (el.children.length) return;
    const text = el.textContent;
    const match = text.match(/\d[\d\s]*\d|\d/);
    if (!match) return;
    const target = Number(match[0].replace(/\s/g, ''));
    if (!Number.isFinite(target) || target < 2) return;
    const before = text.slice(0, match.index);
    const after = text.slice(match.index + match[0].length);
    const format = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const start = performance.now();
    const step = now => {
      const k = Math.min(1, Math.max(0, (now - start) / 850));
      el.textContent = k < 1 ? before + format(Math.round(target * (1 - Math.pow(1 - k, 3)))) + after : text;
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function reveal(root, items, numbers) {
    if (!root || reduced() || !root.animate) return;
    root.querySelectorAll(items).forEach((el, i) => el.animate(
      [{ opacity: 0, translate: '0 16px' }, { opacity: 1, translate: '0 0' }],
      { duration: 450, delay: Math.min(i, 12) * 55, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' },
    ));
    if (numbers) root.querySelectorAll(numbers).forEach(countUp);
  }

  /* ---------- Kod kataklari ---------- */

  // Oddiy raqamli inputni kataklarga aylantiradi; klaviatura va "paste" inputniki.
  function codeBoxes(input, length) {
    if (!input || input.dataset.umCode) return;
    input.dataset.umCode = '1';
    const wrap = document.createElement('span');
    wrap.className = 'um-code';
    const boxes = document.createElement('span');
    boxes.className = 'um-code-boxes';
    boxes.setAttribute('aria-hidden', 'true');
    boxes.innerHTML = '<i></i>'.repeat(length);
    input.before(wrap);
    wrap.append(boxes, input);
    input.classList.add('um-code-input');
    let filled = input.value.length;
    const paint = () => {
      const value = input.value;
      const focused = document.activeElement === input;
      [...boxes.children].forEach((box, i) => {
        const digit = value[i] || '';
        if (box.textContent !== digit) { box.textContent = digit; box.classList.toggle('is-filled', !!digit); }
        box.classList.toggle('is-caret', focused && i === Math.min(value.length, length - 1));
      });
      wrap.classList.toggle('is-full', value.length === length);
    };
    input.addEventListener('input', () => {
      const digits = input.value.replace(/\D/g, '').slice(0, length);
      if (digits !== input.value) input.value = digits;
      paint();
      // Oxirgi raqam yozilganda o'zi tekshiradi.
      if (digits.length === length && filled < length) input.form?.requestSubmit?.();
      filled = digits.length;
    });
    input.addEventListener('focus', paint);
    input.addEventListener('blur', paint);
    paint();
  }

  return { NAV_STYLES, nav, successMark, busy, done, flash, reveal, codeBoxes };
})();
