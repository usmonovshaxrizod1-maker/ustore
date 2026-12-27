// Mini App fayllari GitHub Pages'dan to'g'ridan-to'g'ri (repo ildizidan) beriladi,
// shuning uchun siqilgan nusxalar repo ichida saqlanadi. Manba fayl o'zgarganda
// `node scripts/build-mini.mjs` ishga tushiriladi; tests/ustore-mini-bundle.test.cjs
// eskirgan nusxa bilan chiqarib yuborishga yo'l qo'ymaydi.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { splitShopSource } from './split-shop.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MINI_FILES = [
  ['ustore-shop-app.js', 'ustore-shop-app.min.js', 'js', 'core'],
  ['ustore-shop-app.js', 'ustore-shop-admin.min.js', 'js', 'admin'],
  ['ustore.css', 'ustore.min.css', 'css'],
];

export function minifySource(source, loader) {
  // Yuqori darajadagi nomlar o'zgartirilmaydi (bundle emas) — onclick="..." lar ishlayveradi.
  return transformSync(source.replace(/\r\n/g, '\n'), {
    loader, minify: true, charset: 'utf8', legalComments: 'none',
    ...(loader === 'js' ? { target: 'es2020' } : {}),
  }).code;
}

// Umumiy kod chaqiradigan boshqa fayllar: ulardagi nomlar mijoz faylida qoladi.
const SHARED = ['index.html', 'shop-vitrina.js', 'ustore-hall.js', 'ustore-premium.js', 'ustore-glass.js', 'ustore-motion.js', 'ustore-commerce.js', 'ustore-ui.js', 'ustore-rail.js', 'ustore-homes.js', 'ustore-worlds.js', 'ustore-head.js', 'ustore-buyer.js', 'ustore-cart.js', 'ustore-reviews.js', 'ustore-talk.js', 'ustore-demo.js', 'ustore-demo-store.js'];
export function miniSource(from, part) {
  const source = fs.readFileSync(path.join(root, from), 'utf8').replace(/\r\n/g, '\n');
  if (!part) return source;
  const sharedText = SHARED.filter((name) => fs.existsSync(path.join(root, name))).map((name) => fs.readFileSync(path.join(root, name), 'utf8')).join('\n');
  return splitShopSource(source, { sharedText })[part];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const [from, to, loader, part] of MINI_FILES) {
    const code = minifySource(miniSource(from, part), loader);
    fs.writeFileSync(path.join(root, to), code);
    console.log(`${from} -> ${to}  ${(code.length / 1024).toFixed(0)} KB`);
  }
}
