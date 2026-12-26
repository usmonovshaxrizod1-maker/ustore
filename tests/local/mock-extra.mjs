// Sinov serveriga keyin qo'shilgan amallar (izohlar va boshqalar).
export default function extra({ db, product, live, uid, now, port }) {
  db.files = new Map();
  const mineId = '9001';
  const pick = db.orders.filter((o) => o.status === 'DELIVERED').flatMap((o) => o.items.map((i) => i.productId));
  const popular = db.products.filter((p) => live(p) && p.stock > 0 && p.img).slice(0, 9).map((p) => p.id);
  const names = ['Dilnoza R.', 'Jasur T.', 'Malika S.', 'Bekzod A.', 'Kamola Y.', 'Otabek N.'];
  const texts = ['Juda yoqdi, tez yetib keldi. Qadog‘i butun.', 'Sifati zo‘r, yana olaman.', 'Yaxshi, lekin rangi rasmdagidan sal to‘qroq.', 'Narxiga arziydi.', '', 'Kutganimdan yaxshi chiqdi, rahmat!'];
  db.reviews = [...new Set([...popular, ...pick.slice(0, 3)])].flatMap((productId, n) => names.slice(0, (n * 2) % 6 + 1).map((author, i) => ({
    id: uid(), productId, tgId: `x${i}`, rating: [5, 5, 4, 5, 3, 5][(i + n) % 6], body: texts[(i + n) % 6], images: [], author, reply: i === 1 ? 'Rahmat, yana kutamiz!' : null,
    createdAt: new Date(Date.now() - (i * 6 + n) * 864e5).toISOString(), isHidden: false, orderId: 100000 + i,
  })));
  const shown = (id) => db.reviews.filter((r) => r.productId === id && !r.isHidden).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const out = (role) => ({ tgId, ...r }) => ({ ...r, isMine: role === 'user' && tgId === mineId });
  const bought = (id) => db.orders.some((o) => o.tgId === mineId && o.status === 'DELIVERED' && o.items.some((i) => i.productId === id));
  return {
    get_reviews({ productId, offset = 0 }, role) {
      if (!productId) {
        const stats = {}; for (const id of new Set(db.reviews.map((r) => r.productId))) { const l = shown(id); if (l.length) stats[id] = [Math.round(l.reduce((s, r) => s + r.rating, 0) / l.length * 10) / 10, l.length]; }
        return { stats, mine: role === 'user' ? db.reviews.filter((r) => r.tgId === mineId).map((r) => r.productId) : [] };
      }
      const l = shown(productId), counts = {}; for (const r of l) counts[r.rating] = (counts[r.rating] || 0) + 1;
      return { reviews: l.slice(offset, offset + 20).map(out(role)), more: l.length > offset + 20, counts, canReview: role === 'user' && bought(productId) && !l.some((r) => r.tgId === mineId) };
    },
    save_review({ productId, rating, body, images = [] }) {
      if (!bought(productId)) throw new Error('review_requires_delivered_order');
      db.reviews = db.reviews.filter((r) => !(r.productId === productId && r.tgId === mineId));
      const r = { id: uid(), productId, tgId: mineId, rating, body, images, author: 'Sinov M.', reply: null, createdAt: now(), isHidden: false }; db.reviews.push(r); return { review: r };
    },
    get_review_photo_url() { const path = `/__upload/${uid()}.jpg`; return { path, signedUrl: path, url: path }; },
    list_reviews({ filter, offset = 0 }) {
      const all = [...db.reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), l = all.filter((r) => (filter === 'waiting' ? !r.reply && !r.isHidden : filter === 'low' ? r.rating <= 3 : true));
      return { reviews: l.slice(offset, offset + 20), more: l.length > offset + 20, waiting: all.filter((r) => !r.reply && !r.isHidden).length };
    },
    manage_review({ reviewId, ...p }) { const r = db.reviews.find((x) => x.id === reviewId); if ('reply' in p) r.reply = p.reply || null; if ('isHidden' in p) r.isHidden = p.isHidden; return { review: r }; },
  };
}
