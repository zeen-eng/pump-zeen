// ═══════════════════════════════════════════════════════════════
// إعدادات الموقع — الملف الوحيد الذي تحتاج تعديله عند النشر
// ═══════════════════════════════════════════════════════════════
export const CONFIG = {
  siteName: 'pump.zeen',


  // من لوحة Supabase: Project Settings → API
  // (المفتاح العام publishable/anon آمن للنشر؛ لا تضع هنا service_role أبداً)
  supabaseUrl: 'https://rmuwprafvgqwemohrcce.supabase.co',
  supabaseKey: 'sb_publishable_RngE_JXMnTFeSDhN_TwhWg_Ef0ge03k',

  // إغلاق الجلسة تلقائياً بعد عدم النشاط (بالدقائق)
  idleMinutes: 20,

  // قيم افتراضية للتصميم
  defaults: {
    waterTempC: 30,
    altitudeM: 600,          // الرياض تقريباً
    pumpingHours: 4,
    tariffSarPerKwh: 0.18,   // تعرفة سكنية تقريبية؛ عدّلها حسب شريحتك
    gridHz: 60,              // شبكة الكهرباء في السعودية
  },
};
