// Rasm fonini kesish: ruxsat, oylik hisob va super adminga ogohlantirish.
// Kesishning o'zi alohida Cloudflare xizmatida (cloud/cutout): u rasmni faqat shu yerda berilgan chipta bilan oladi.
// deno-lint-ignore-file no-explicit-any
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const CUTS_FREE = 5000;      // Cloudflare har oy bepul beradi
export const CUTS_WARN = 4000;      // shu yerda super adminga xabar boradi
export const CUTS_UNLIMITED = 1000; // cheksiz tarifda bir do'konga oyiga

export function cutQuota(productLimit: unknown): number {
  const limit = Number(productLimit);
  return productLimit == null || !Number.isFinite(limit) || limit <= 0 ? CUTS_UNLIMITED : Math.min(CUTS_UNLIMITED, Math.floor(limit));
}
export function cutsLeft(state: any, quota: number): number {
  return Math.max(0, quota - Number(state?.accepted || 0)) + Number(state?.credits || 0);
}

async function readState(db: any, shopId: string) {
  const [state, settings] = await Promise.all([
    db.rpc("ustore_cut_state", { p_shop: shopId }),
    db.from("shop_settings").select("product_limit").eq("shop_id", shopId).maybeSingle(),
  ]);
  if (state.error) throw state.error;
  if (settings.error) throw settings.error;
  const quota = cutQuota(settings.data?.product_limit);
  return { state: state.data || {}, quota, left: cutsLeft(state.data, quota) };
}

// "device" = qurilmaning o'zida kesish (limit tugagan yoki xizmat ulanmagan): egasi baribir to'xtab qolmaydi.
export async function startCuts(db: any, shopId: string, tgId: string, serviceUrl: string, wanted: unknown) {
  const { state, quota, left } = await readState(db, shopId);
  const room = CUTS_FREE - 10 - Number(state.all || 0);
  if (!serviceUrl || room <= 0) return { mode: "device", reason: "busy", left, quota };
  if (left <= 0) return { mode: "device", reason: "quota", left: 0, quota };
  // Qabul qilinmagan urinishlar ham cheklangan: bitta do'kon hammaning limitini ishlatib yubormasin.
  const tries = (quota + Number(state.credits || 0)) * 2 + 20 - Number(state.taken || 0);
  if (tries <= 0) return { mode: "device", reason: "quota", left, quota };
  const count = Math.max(1, Math.min(20, Math.floor(Number(wanted) || 1), left, room, tries));
  const { data, error } = await db.from("photo_cuts").insert(Array.from({ length: count }, () => ({ shop_id: shopId, tg_id: Number(tgId) }))).select("id");
  if (error) throw error;
  return { mode: "cloud", url: serviceUrl, tickets: (data || []).map((row: any) => row.id), left, quota };
}

export async function acceptCuts(db: any, shopId: string, tickets: unknown) {
  const ids = (Array.isArray(tickets) ? tickets : [tickets]).map(String).filter((id) => UUID.test(id)).slice(0, 20);
  const { quota } = await readState(db, shopId);
  for (const id of ids) {
    const { error } = await db.rpc("ustore_accept_cut", { p_shop: shopId, p_ticket: id, p_quota: quota });
    if (error) throw error;
  }
  const after = await readState(db, shopId);
  return { ok: true, left: after.left, quota };
}

// Cloudflare xizmati chaqiradi. Maxfiy narsa yo'q: chiptaning o'zi bir martalik ruxsat.
export async function takeCut(db: any, ticket: unknown, warn: (used: number) => Promise<unknown>): Promise<boolean> {
  if (!UUID.test(String(ticket || ""))) return false;
  const { data, error } = await db.rpc("ustore_take_cut", { p_ticket: String(ticket) });
  if (error) throw error;
  const used = Number(data);
  if (!(used > 0)) return false;
  if (used >= CUTS_WARN) {
    const { error: seen } = await db.from("platform_notices").insert({ key: `cuts:${new Date().toISOString().slice(0, 7)}` });
    if (!seen) { try { await warn(used); } catch (e) { console.error("cut limit notice failed", e); } }
  }
  return true;
}
