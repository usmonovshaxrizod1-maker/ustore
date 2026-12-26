// Fon kesish xizmati. Rasm faqat bir martalik chipta bilan qabul qilinadi:
// chiptani do'kon admini shop-api'dan oladi, bu yerda u bir marta "sarflanadi".
// Shu sabab manzil ochiq bo'lsa ham begona odam oylik limitni ishlata olmaydi.
const MAX_BYTES = 12 * 1024 * 1024;
const TICKET = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' };
const fail = (error, status) => new Response(JSON.stringify({ error }), { status, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function spendTicket(ticket, env) {
  const response = await fetch(env.CHECK_URL, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'cutout_take', payload: { ticket } }), signal: AbortSignal.timeout(8000),
  });
  return response.ok && (await response.json().catch(() => ({}))).ok === true;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST') return fail('method_not_allowed', 405);
    const ticket = new URL(request.url).searchParams.get('ticket') || '';
    if (!TICKET.test(ticket)) return fail('bad_ticket', 403);
    if (Number(request.headers.get('content-length') || 0) > MAX_BYTES) return fail('photo_too_large', 413);
    const photo = await request.arrayBuffer();
    if (!photo.byteLength || photo.byteLength > MAX_BYTES) return fail('photo_too_large', 413);
    try {
      if (!(await spendTicket(ticket, env))) return fail('ticket_used', 403);
    } catch (_) { return fail('check_unavailable', 503); }
    try {
      const cut = await env.IMAGES.input(new Response(photo).body)
        .transform({ width: 1400, height: 1400, fit: 'scale-down', segment: 'foreground' })
        .output({ format: 'image/webp', quality: 90 });
      return cut.response({ headers: { ...CORS, 'cache-control': 'no-store' } });
    } catch (error) {
      console.error('cut_failed', error?.code, error?.message);
      return fail(error?.code === 9422 ? 'monthly_limit' : 'cut_failed', error?.code === 9422 ? 429 : 422);
    }
  },
};
