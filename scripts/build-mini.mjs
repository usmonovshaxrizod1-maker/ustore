// Mini App fayllari GitHub Pages'dan to'g'ridan-to'g'ri (repo ildizidan) beriladi,
// shuning uchun siqilgan nusxalar repo ichida saqlanadi. Manba fayl o'zgarganda
// `node scripts/build-mini.mjs` ishga tushiriladi; tests/ustore-mini-bundle.test.cjs
// eskirgan nusxa bilan chiqarib yuborishga yo'l qo'ymaydi.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MINI_FILES = [
  ['ustore-shop-app.js', 'ustore-shop-app.min.js', 'js'],
  ['ustore.css', 'ustore.min.css', 'css'],
];

export function minifySource(source, loader) {
  // Yuqori darajadagi nomlar o'zgartirilmaydi (bundle emas) — onclick="..." lar ishlayveradi.
  return transformSync(source.replace(/\r\n/g, '\n'), {
    loader, minify: true, charset: 'utf8', legalComments: 'none',
    ...(loader === 'js' ? { target: 'es2020' } : {}),
  }).code;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const [from, to, loader] of MINI_FILES) {
    const code = minifySource(fs.readFileSync(path.join(root, from), 'utf8'), loader);
    fs.writeFileSync(path.join(root, to), code);
    console.log(`${from} -> ${to}  ${(code.length / 1024).toFixed(0)} KB`);
  }
}
