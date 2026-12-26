// Do'kon ochish ustasi: holat va "ochsa bo'ladimi" tekshiruvi.
// deno-lint-ignore-file no-explicit-any
export function readShopSetup(row: any): { open: boolean; step: number } | null {
  const raw = row?.setup;
  if (!raw || typeof raw !== "object") return null; // eski do'kon
  return { open: raw.open === true, step: Math.min(7, Math.max(0, Math.floor(Number(raw.step) || 0))) };
}
export const isShopOpen = (row: any) => readShopSetup(row)?.open !== false;

const on = (m: any) => m?.enabled === true && Object.values(m.regions || {}).some((r: any) => r?.enabled === true);
export function setupMissing(settings: any, productCount: number): string[] {
  const config = settings?.fulfillment_config || {}, d = config.delivery || {}, out: string[] = [];
  if (!String(settings?.name || "").trim()) out.push("name");
  if (!/^\+998\d{9}$/.test(String(settings?.phone || "").replace(/\s+/g, ""))) out.push("phone");
  if (!(productCount > 0)) out.push("product");
  if (!on(d.free) && !on(d.fixed) && !on(d.taxi) && !(d.post?.enabled === true && (d.post.providers || []).some(on))) out.push("delivery");
  if (!(config.payments?.methods || []).some(on)) out.push("payment");
  return out;
}
