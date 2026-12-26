// Mijoz izohlari. Hamma so'rov do'kon raqami (shopId) bilan cheklanadi.
// Bu yerda huquq tekshirilmaydi: uni chaqiruvchi (shop-api) qiladi.
// deno-lint-ignore-file no-explicit-any
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE = 20;

const cleanText = (value: unknown, max: number) => {
  // deno-lint-ignore no-control-regex
  const text = String(value ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
  return text || null;
};
// Mijozning familiyasi ochiq ko'rinmaydi: "Dilnoza R."
export const publicAuthorName = (value: unknown) => {
  const [first = "", last = ""] = String(value ?? "").trim().split(/\s+/);
  return first ? `${first.slice(0, 40)}${last ? ` ${[...last][0]}.` : ""}` : "";
};
export const reviewFolder = (shopId: string) => `shops/${shopId}/reviews`;

export function readReviewInput(payload: any): { ok: true; value: any } | { ok: false; error: string } {
  const productId = String(payload?.productId || "");
  const rating = Number(payload?.rating);
  if (!UUID.test(productId)) return { ok: false, error: "invalid_product" };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, error: "invalid_rating" };
  const images = Array.isArray(payload?.images) ? payload.images.map(String).slice(0, 3) : [];
  return { ok: true, value: { productId, rating, body: cleanText(payload?.body, 1000), images } };
}

const shape = (row: any, tgId: string | null, staff = false) => ({
  id: row.id, productId: row.product_id, rating: row.rating, body: row.body, images: row.images || [],
  author: staff ? row.author_name : publicAuthorName(row.author_name), createdAt: row.created_at,
  reply: row.reply, repliedAt: row.replied_at, isMine: !!tgId && String(row.tg_id) === String(tgId),
  ...(staff ? { isHidden: row.is_hidden, orderId: row.order_id } : {}),
});

async function boughtOrder(db: any, shopId: string, tgId: string, productId: string) {
  const { data, error } = await db.from("orders").select("id,user_name").eq("shop_id", shopId).eq("tg_id", tgId)
    .eq("status", "DELIVERED").contains("items", JSON.stringify([{ product_id: productId }])).order("id", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data;
}

// productId berilmasa: hamma tovarlarning o'rtacha bahosi (va kirgan mijozning o'zi yozganlari).
export async function readReviews(db: any, shopId: string, tgId: string | null, payload: any) {
  const productId = String(payload?.productId || "");
  if (!productId) {
    const [stats, mine] = await Promise.all([
      db.rpc("ustore_review_stats", { p_shop_id: shopId }),
      tgId ? db.from("product_reviews").select("product_id").eq("shop_id", shopId).eq("tg_id", tgId).limit(500) : Promise.resolve({ data: [] }),
    ]);
    if (stats.error) throw stats.error;
    if (mine.error) throw mine.error;
    return {
      stats: Object.fromEntries((stats.data || []).map((r: any) => [r.product_id, [Number(r.average), Number(r.total)]])),
      mine: (mine.data || []).map((r: any) => r.product_id),
    };
  }
  if (!UUID.test(productId)) return { __error: "invalid_product", __status: 400 };
  const from = Math.max(0, Math.floor(Number(payload?.offset) || 0));
  const { data, error } = await db.from("product_reviews").select("*").eq("shop_id", shopId).eq("product_id", productId).eq("is_hidden", false)
    .order("created_at", { ascending: false }).range(from, from + PAGE);
  if (error) throw error;
  const counts: Record<string, number> = {};
  if (!from) {
    const { data: all, error: countError } = await db.from("product_reviews").select("rating").eq("shop_id", shopId).eq("product_id", productId).eq("is_hidden", false).limit(5000);
    if (countError) throw countError;
    for (const r of all || []) counts[r.rating] = (counts[r.rating] || 0) + 1;
  }
  let canReview = false;
  if (tgId && !from) {
    const { data: own, error: ownError } = await db.from("product_reviews").select("id").eq("shop_id", shopId).eq("product_id", productId).eq("tg_id", tgId).maybeSingle();
    if (ownError) throw ownError;
    canReview = !own && !!(await boughtOrder(db, shopId, tgId, productId));
  }
  return { reviews: (data || []).slice(0, PAGE).map((r: any) => shape(r, tgId)), more: (data || []).length > PAGE, counts, canReview };
}

export async function saveReview(db: any, shopId: string, tgId: string, payload: any) {
  const read = readReviewInput(payload);
  if (!read.ok) return { __error: read.error, __status: 400 };
  const { productId, rating, body, images } = read.value;
  const order = await boughtOrder(db, shopId, tgId, productId);
  if (!order) return { __error: "review_requires_delivered_order", __status: 403 };
  // Rasm manzili faqat shu do'konning izohlar papkasidan bo'ladi, begona havola saqlanmaydi.
  const prefix = `${db.storage.from("images").getPublicUrl(reviewFolder(shopId)).data.publicUrl}/`;
  if (images.some((url: string) => !url.startsWith(prefix) || !/^[0-9a-f-]+\.(?:jpg|jpeg|png|webp)$/i.test(url.slice(prefix.length)))) return { __error: "invalid_image_path", __status: 400 };
  const now = new Date().toISOString();
  // Qayta yozilsa eski javob olib tashlanadi: do'kon yangi matnni ko'rib javob beradi. Yashirilgan izoh yashirinligicha qoladi.
  const { data, error } = await db.from("product_reviews").upsert({
    shop_id: shopId, product_id: productId, tg_id: tgId, order_id: order.id, author_name: cleanText(order.user_name, 120),
    rating, body, images, reply: null, replied_at: null, updated_at: now,
  }, { onConflict: "shop_id,product_id,tg_id" }).select("*").single();
  if (error) throw error;
  return { review: shape(data, tgId) };
}

export async function reviewPhotoUpload(db: any, shopId: string, tgId: string, payload: any) {
  const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string, string>)[String(payload?.mimeType || "").toLowerCase()];
  const size = Number(payload?.size || 0);
  if (!ext || !(size > 0) || size > 3 * 1024 * 1024) return { __error: "invalid_image_type", __status: 400 };
  const { data: bought, error: boughtError } = await db.from("orders").select("id").eq("shop_id", shopId).eq("tg_id", tgId).eq("status", "DELIVERED").limit(1).maybeSingle();
  if (boughtError) throw boughtError;
  if (!bought) return { __error: "review_requires_delivered_order", __status: 403 };
  const path = `${reviewFolder(shopId)}/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await db.storage.from("images").createSignedUploadUrl(path);
  if (error) throw error;
  return { path, token: data.token, signedUrl: data.signedUrl, url: db.storage.from("images").getPublicUrl(path).data.publicUrl };
}

/* ---------- Do'kon egasi ---------- */

export async function listShopReviews(db: any, shopId: string, payload: any) {
  const from = Math.max(0, Math.floor(Number(payload?.offset) || 0));
  let query = db.from("product_reviews").select("*").eq("shop_id", shopId);
  if (payload?.filter === "waiting") query = query.is("reply", null).eq("is_hidden", false);
  else if (payload?.filter === "low") query = query.lte("rating", 3);
  const [{ data, error }, waiting] = await Promise.all([
    query.order("created_at", { ascending: false }).range(from, from + PAGE),
    db.from("product_reviews").select("id", { count: "exact", head: true }).eq("shop_id", shopId).is("reply", null).eq("is_hidden", false),
  ]);
  if (error) throw error;
  return { reviews: (data || []).slice(0, PAGE).map((r: any) => shape(r, null, true)), more: (data || []).length > PAGE, waiting: waiting.count || 0 };
}

export async function manageReview(db: any, shopId: string, payload: any) {
  const id = String(payload?.reviewId || "");
  if (!UUID.test(id)) return { __error: "review_not_found", __status: 404 };
  const patch: Record<string, unknown> = {};
  if ("reply" in (payload || {})) { patch.reply = cleanText(payload.reply, 1000); patch.replied_at = patch.reply ? new Date().toISOString() : null; }
  if (typeof payload?.isHidden === "boolean") patch.is_hidden = payload.isHidden;
  if (!Object.keys(patch).length) return { __error: "nothing_to_change", __status: 400 };
  const { data, error } = await db.from("product_reviews").update(patch).eq("shop_id", shopId).eq("id", id).select("*").maybeSingle();
  if (error) throw error;
  return data ? { review: shape(data, null, true) } : { __error: "review_not_found", __status: 404 };
}
