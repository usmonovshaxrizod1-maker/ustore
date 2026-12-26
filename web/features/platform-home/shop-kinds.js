// Sample shops for the landing page preview. Static, developer-authored data only.
const icon = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const SHOP_KINDS = Object.freeze([
  { id: 'kiyim', name: 'Kiyim', brand: 'Moda uyi', headline: 'Yangi kolleksiya', tabs: ['Hammasi', 'Ayollar', 'Erkaklar'],
    products: [['Ko‘ylak', 260000], ['Kurtka', 540000], ['Futbolka', 95000]],
    photos: ['koylak', 'kurtka', 'futbolka'],
    icon: icon('<path d="M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0Z"/>') },
  { id: 'kosmetika', name: 'Atir va kosmetika', brand: 'Lola beauty', headline: 'Original atirlar', tabs: ['Hammasi', 'Atir', 'Parvarish'],
    products: [['Atir 50 ml', 420000], ['Krem', 120000], ['Lab bo‘yog‘i', 85000]],
    photos: ['atir', 'krem', 'pomada'],
    icon: icon('<path d="M10 3h4v4h-4z"/><path d="M8 7h8l2 4v9a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-9Z"/><path d="M9 15h6"/>') },
  { id: 'sport', name: 'Sport', brand: 'Sport zona', headline: 'Mashg‘ulot uchun hammasi', tabs: ['Hammasi', 'Poyabzal', 'Anjomlar'],
    products: [['Krossovka', 480000], ['Gantel', 180000], ['Yoga gilam', 150000]],
    photos: ['krossovka', 'gantel', 'yoga'],
    icon: icon('<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>') },
  { id: 'elektronika', name: 'Elektronika', brand: 'Texno market', headline: 'Kafolatli texnika', tabs: ['Hammasi', 'Telefon', 'Aksessuar'],
    products: [['Quloqchin', 320000], ['Smart soat', 690000], ['Powerbank', 210000]],
    photos: ['quloqchin', 'soat', 'powerbank'],
    icon: icon('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20M9 16v4M15 16v4"/>') },
  { id: 'gullar', name: 'Gullar', brand: 'Gul bog‘i', headline: 'Bugun yetkazamiz', tabs: ['Hammasi', 'Buketlar', 'Tuvak'],
    products: [['Atirgul buket', 280000], ['Lolalar', 190000], ['Orxideya', 350000]],
    photos: ['atirgul', 'lola', 'orxideya'],
    icon: icon('<circle cx="12" cy="8" r="2"/><path d="M12 6c0-4 6-3 4 1 4-1 4 5 0 4 2 4-4 5-4 2 0 3-6 2-4-2-4 1-4-5 0-4-2-4 4-5 4-1ZM12 13v8M12 18c-2-3-5-2-5-2s1 4 5 3"/>') },
  { id: 'oziq', name: 'Oziq-ovqat', brand: 'Baraka savat', headline: 'Yangi mahsulotlar', tabs: ['Hammasi', 'Meva', 'Shirinlik'],
    products: [['Asal 1 kg', 110000], ['Quruq meva', 75000], ['Tort', 160000]],
    photos: ['asal', 'quruq-meva', 'tort'],
    icon: icon('<path d="M5 9h14l-1.5 11a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1Z"/><path d="M8 9a4 4 0 0 1 8 0M9 13v4M15 13v4"/>') },
  { id: 'bolalar', name: 'Bolalar uchun', brand: 'Kichkintoy', headline: 'Bolajonlarga quvonch', tabs: ['Hammasi', 'O‘yinchoq', 'Kiyim'],
    products: [['Konstruktor', 230000], ['Ayiqcha', 140000], ['Kombinezon', 170000]],
    photos: ['konstruktor', 'ayiqcha', 'kombinezon'],
    icon: icon('<circle cx="12" cy="13" r="7"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="6.5" r="2.5"/><path d="M9.5 12h.01M14.5 12h.01M10 16c1.3 1 2.7 1 4 0"/>') },
  { id: 'uy', name: 'Uy-ro‘zg‘or', brand: 'Uy qulayligi', headline: 'Uy uchun hammasi', tabs: ['Hammasi', 'Oshxona', 'Dekor'],
    products: [['Choynak', 130000], ['Ko‘rpa', 390000], ['Chiroq', 160000]],
    photos: ['choynak', 'korpa', 'chiroq'],
    icon: icon('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>') },
  { id: 'kitob', name: 'Kitoblar', brand: 'Kitob javoni', headline: 'Yangi nashrlar', tabs: ['Hammasi', 'Badiiy', 'Darslik'],
    products: [['Roman', 65000], ['Lug‘at', 90000], ['Daftar to‘plami', 40000]],
    photos: ['roman', 'lugat', 'daftar'],
    icon: icon('<path d="M4 5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2Z"/><path d="M4 20a2 2 0 0 0 2 1h14v-3"/>') },
  { id: 'sovga', name: 'Sovg‘alar', brand: 'Sovg‘a olami', headline: 'Har bayramga sovg‘a', tabs: ['Hammasi', 'To‘plam', 'Sham'],
    products: [['Sovg‘a to‘plami', 250000], ['Xushbo‘y sham', 70000], ['Fotoramka', 90000]],
    photos: ['quti', 'sham', 'fotoramka'],
    icon: icon('<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v8h14v-8M12 9v12M12 9S10 3 7.5 4.5 9 9 12 9Zm0 0s2-6 4.5-4.5S15 9 12 9Z"/>') },
].map(Object.freeze));

export function findShopKind(id) {
  return SHOP_KINDS.find((kind) => kind.id === id) || SHOP_KINDS[0];
}

// nom.ustr.uz preview for whatever the visitor types.
export function shopSlug(name) {
  return String(name || '').toLowerCase()
    .replace(/[‘’'`ʻʼ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24) || 'sizning-nom';
}
