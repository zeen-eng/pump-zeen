// ═══════════════════════════════════════════════════════════════
// أنواع المباني ومعدلات الاستهلاك
// rate: لتر/شخص/يوم — قيم تصميمية شائعة، عدّلها حسب كود البلدية أو المشروع
// ═══════════════════════════════════════════════════════════════
import { t } from '../i18n/index.js';
export const BUILDINGS = {
  house:   { name: t('بيت'),    rate: 200, perFloor: 5,   floors: 2, floorH: 3.2, people: t('السكان'),  desc: t('سكني — 200 لتر للفرد يومياً') },
  school:  { name: t('مدرسة'),  rate: 45,  perFloor: 120, floors: 3, floorH: 3.6, people: t('الطلاب'),  desc: t('تعليمي — 45 لتر للطالب يومياً') },
  factory: { name: t('مصنع'),   rate: 120, perFloor: 30,  floors: 2, floorH: 5.0, people: t('العمال'),  desc: t('صناعي خفيف — 120 لتر للعامل يومياً') },
  apartment: { name: t('عمارة سكنية'), rate: 200, perFloor: 12, floors: 4, floorH: 3.2, people: t('السكان'), desc: t('شقق — 200 لتر للفرد يومياً') },
  mosque:  { name: t('مسجد'),   rate: 25,  perFloor: 200, floors: 1, floorH: 5.0, people: t('المصلّون'), desc: t('دور عبادة — 25 لتر للمصلّي يومياً (وضوء ودورات مياه)') },
  hotel:   { name: t('فندق'),   rate: 300, perFloor: 30,  floors: 5, floorH: 3.4, people: t('النزلاء'),  desc: t('ضيافة — 300 لتر للنزيل يومياً') },
  rest:    { name: t('استراحة'), rate: 100, perFloor: 25, floors: 1, floorH: 4.0, people: t('الزوار'),   desc: t('استراحة أو شاليه — 100 لتر للزائر يومياً') },
};

// نسب سعة الخزانات من الاستهلاك اليومي
export const TANK_RULES = {
  roofShare: 0.5,     // العلوي = نصف يوم
  groundShare: 1.0,   // الأرضي = يوم كامل
  roofMin: 1, groundMin: 2,
  roofInletAboveRoof: 1.2, // ارتفاع مدخل الخزان العلوي فوق السطح (م)
};
