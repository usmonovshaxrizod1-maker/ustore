// Faqat lokal sinov: sahifalarni aylanib chiqib, ko'zga tashlanadigan nosozliklarni ro'yxat qiladi.
window.sweepShop = async (pages, ms = 420) => {
  const W = (t) => new Promise((r) => setTimeout(r, t)), out = [], errors = [];
  const onErr = (e) => errors.push(String(e.message || e.reason?.message || e.reason).slice(0, 140));
  addEventListener('error', onErr); addEventListener('unhandledrejection', onErr);
  for (const p of pages) {
    errors.length = 0;
    try { if (p.startsWith('tab:')) switchTab(p.slice(4)); else openPage(p); } catch (e) { errors.push(`ochilmadi: ${e.message}`); }
    await W(ms); scrollTo(0, 0);
    const text = document.body.innerText, wide = document.documentElement.scrollWidth - innerWidth, bad = [];
    if (wide > 1) { const el = [...document.querySelectorAll('main *, #app *')].filter((x) => x.getBoundingClientRect().right > innerWidth + 1 && getComputedStyle(x).position !== 'fixed').pop(); bad.push(`eni +${wide} ${el?.className?.toString().slice(0, 50) || ''}`); }
    const junk = text.match(/.{0,18}\b(undefined|NaN|\[object Object\]|Invalid Date)\b.{0,18}/); if (junk) bad.push(`matn: ${junk[0]}`);
    if (uiLang === 'uz') { const ru = text.match(/[а-яё]{4,}[^\n]{0,30}/i); if (ru) bad.push(`ruscha: ${ru[0]}`); }
    if (document.querySelector('i[data-lucide]:not(:empty)')) bad.push('belgi chizilmadi');
    const small = [...document.querySelectorAll('main button, #app button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && r.height && (r.height < 32 || r.width < 28); }).length; if (small) bad.push(`mayda tugma ${small}`);
    if (text.trim().length < 60) bad.push('bo‘sh sahifa');
    if (errors.length) bad.push(`xato: ${[...new Set(errors)].join(' | ')}`);
    if (bad.length) out.push(`${p}: ${bad.join('; ')}`);
  }
  removeEventListener('error', onErr); removeEventListener('unhandledrejection', onErr);
  return out.length ? out : 'toza';
};
