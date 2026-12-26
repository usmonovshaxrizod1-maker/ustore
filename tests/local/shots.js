/* Ko'rinishlarni ketma-ket almashtirib tekshirish: yonga siljish, o'qiladigan kontrast, kichik tugmalar. */
window.uiAudit = async (homesOnly) => {
  const out = [];
  const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgb = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  for (const ui of UUI.list) for (const home of ui.homes) for (const palette of homesOnly ? ['p1'] : ui.palettes.map((p) => p.id)) {
    uiDemo({ ui: ui.id, home, palette, tint: '' }); await new Promise((r) => setTimeout(r, 90));
    const id = `${ui.id}/${home}/${palette}`, bad = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) bad.push(`yonga ${document.documentElement.scrollWidth - innerWidth}`);
    for (const el of document.querySelectorAll('.u-page *, #u-nav *, #u-top *')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = el.getBoundingClientRect(); if (!r.width || r.top > 2600) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || el.closest('.has-photo,.u-banner,.is-out,.h-stage article:not(.is-on)')) continue;
      let bg = null, grad = false; for (let n = el; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none' && s.webkitBackgroundClip !== 'text') { grad = true; break; } const c = rgb(s.backgroundColor); if (c[3] > .92) { bg = c; break; } }
      if (grad || !bg) continue; const f = rgb(cs.color); if (f[3] < .3) continue;
      const mixd = [0, 1, 2].map((i) => f[i] * f[3] + bg[i] * (1 - f[3])), a = lum(...mixd), b = lum(...bg), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), big = parseFloat(cs.fontSize) >= 18;
      if (k < (big ? 2.9 : 4.2)) bad.push(`${el.className || el.tagName}<${el.parentElement.className}> ${k.toFixed(1)}`);
    }
    for (const el of document.querySelectorAll('.u-page button, #u-nav button, #u-top button')) { const r = el.getBoundingClientRect(); if (r.width && r.height && r.height < 34 && !el.closest('.u-pips')) bad.push(`kichik ${el.className || el.dataset.u} ${Math.round(r.height)}`); }
    if (bad.length) out.push(id + ': ' + [...new Set(bad)].slice(0, 6).join(' | '));
  }
  return out;
};
