// UStorE: do'kon lifecycle bo'yicha yagona, umumiy konstantalar — platform-api
// (backend action'lar) va platform-subscription-cron (avtomatik tekshiruv)
// ikkalasi ham AYNAN shu faylni import qiladi, shuning uchun "60 kun" kabi
// qiymatlar ikkita joyda mustaqil yozilib, keyinchalik bir-biridan
// chetlashib qolish xavfi yo'q.
//
// Haqiqiy, admin sozlaydigan qiymat hamon platform_lifecycle_settings.
// retention_days ustunida saqlanadi (bu FAQAT o'sha sozlama hali
// yuklanmagan/topilmagan holatlar uchun zaxira qiymat).
export const SHOP_FREEZE_DAYS = 180;
// Muddat tugagach do'kon yana shuncha kun ishlaydi, keyin muzlatiladi. To'langanda shu kunlar yangi muddatdan olinadi.
export const PAYMENT_GRACE_DAYS = 7;
export function usedGraceMs(expiresAt: string | null | undefined, now = Date.now()): number {
  const end = expiresAt ? new Date(expiresAt).getTime() : NaN;
  return Number.isFinite(end) && end < now ? Math.min(now - end, PAYMENT_GRACE_DAYS * 24 * 3600 * 1000) : 0;
}
