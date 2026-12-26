// Brauzer konsolida: platforma sahifalarini aylanib, xatolarni yig'adi.
window.crawlPlatform = async (steps) => {
  const errors = [], on = (e) => errors.push(String(e.message || e.reason?.message || e.reason || e).slice(0, 160)), ce = console.error;
  console.error = (...a) => { errors.push(a.map((x) => x?.error?.message || x?.message || String(x)).join(' ').slice(0, 160)); ce(...a); };
  addEventListener('error', on); addEventListener('unhandledrejection', on);
  const out = {};
  for (const [name, fn] of steps) { const n = errors.length; try { await fn(); } catch (e) { errors.push(e.message); } await new Promise((r) => setTimeout(r, 250)); const t = document.getElementById('app').textContent; out[name] = errors.length > n ? `XATO ${errors.slice(n).join(' | ')}` : `ok ${t.replace(/\s+/g, ' ').length}${/undefined|NaN|\[object/.test(t) ? ' ⚠' : ''}`; }
  console.error = ce; return out;
};
