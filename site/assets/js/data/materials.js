// ═══════════════════════════════════════════════════════════════
// مواد المواسير والأقطار والقطع
// e: الخشونة المطلقة (مم)، pn: ضغط التشغيل الاسمي (بار)، a: سرعة موجة الضغط (م/ث)
// القيم نموذجية من المراجع الهندسية الشائعة (Crane TP-410، كتب الهيدروليك)
// ═══════════════════════════════════════════════════════════════
import { t } from '../i18n/index.js';
export const MATERIALS = {
  pvc:   { name: 'PVC',         e: 0.0015, pn: 10, a: 400,  tMax: 45, plastic: true, pns: [10, 16] },
  ppr:   { name: 'PPR',         e: 0.007,  pn: 20, a: 350,  tMax: 70, plastic: true, pns: [10, 16, 20] },
  steel: { name: t('حديد أسود'),   e: 0.045,  pn: 40, a: 1200, tMax: 120 },
  galv:  { name: t('حديد مجلفن'),  e: 0.15,   pn: 25, a: 1150, tMax: 120 },
  cast:  { name: t('زهر'),         e: 0.26,   pn: 16, a: 1100, tMax: 120 },
};

// تخفيض ضغط PVC مع الحرارة (معامل × PN)
export function pvcDerate(tC) {
  if (tC <= 25) return 1;
  if (tC <= 35) return 0.8;
  if (tC <= 45) return 0.63;
  return 0.5;
}

// تخفيض ضغط PPR مع الحرارة (عمر 50 سنة تقريباً، DIN 8077)
export function pprDerate(tC) {
  if (tC <= 20) return 1;
  if (tC <= 30) return 0.87;
  if (tC <= 40) return 0.73;
  if (tC <= 50) return 0.62;
  if (tC <= 60) return 0.53;
  return 0.44;
}
export function derateOf(mat, tC) {
  return mat === 'pvc' ? pvcDerate(tC) : mat === 'ppr' ? pprDerate(tC) : 1;
}

// ── المقاسات ──
// d في التصميم هو المقاس الاسمي: القطر الخارجي (مم) للبلاستيك، ويقابله مقاس بالبوصة للحديد.
// الحساب الهيدروليكي يستخدم القطر الداخلي الحقيقي = الخارجي − 2 × سماكة الجدار حسب درجة الضغط.
export const DIAMETERS = [20, 25, 32, 40, 50, 63, 75, 90, 110];

// سماكة الجدار (مم) لكل قطر خارجي
// PVC-U: ISO 1452-2 (PN10: SDR21 حتى 90 مم و SDR26 فوقها؛ PN16: SDR13.6 حتى 90 و SDR17 فوقها؛ 1.5 مم حد أدنى)
// PPR:   DIN 8077 (PN10 = SDR11، PN16 = SDR7.4، PN20 = SDR6)
const WALL = {
  pvc: { 10: [1.5, 1.5, 1.6, 1.9, 2.4, 3.0, 3.6, 4.3, 4.2], 16: [1.5, 1.9, 2.4, 3.0, 3.7, 4.7, 5.6, 6.7, 6.6] },
  ppr: { 10: [1.9, 2.3, 2.9, 3.7, 4.6, 5.8, 6.8, 8.2, 10.0], 16: [2.8, 3.5, 4.4, 5.5, 6.9, 8.6, 10.3, 12.3, 15.1], 20: [3.4, 4.2, 5.4, 6.7, 8.3, 10.5, 12.5, 15.0, 18.3] },
};
// الحديد: المقاس الاسمي المقابل وقطره الداخلي (أنابيب متوسطة EN 10255 / Sch 40)
const STEEL = [
  ['½"', 'DN15', 15.8], ['¾"', 'DN20', 20.9], ['1"', 'DN25', 26.6], ['1¼"', 'DN32', 35.1], ['1½"', 'DN40', 40.9],
  ['2"', 'DN50', 52.5], ['2½"', 'DN65', 62.7], ['3"', 'DN80', 77.9], ['4"', 'DN100', 102.3],
];

export const pnOf = pipe => {
  const m = MATERIALS[pipe.mat];
  return m.plastic ? (m.pns.includes(pipe.pn) ? pipe.pn : m.pn) : m.pn;
};

// القطر الداخلي الفعلي (مم)
export function innerD(pipe) {
  const i = Math.max(0, DIAMETERS.indexOf(pipe.d));
  if (!MATERIALS[pipe.mat]?.plastic) return STEEL[i][2];
  return +(pipe.d - 2 * WALL[pipe.mat][pnOf(pipe)][i]).toFixed(1);
}

// اسم المقاس كما يُطلب من السوق
export function sizeName(pipe) {
  const i = Math.max(0, DIAMETERS.indexOf(pipe.d));
  if (!MATERIALS[pipe.mat]?.plastic) return STEEL[i][0] + ' (' + STEEL[i][1] + ')';
  return 'Ø' + pipe.d + ' PN' + pnOf(pipe);
}

// معاملات الفقد الموضعي K
export const FITTINGS = {
  elbow90: 0.9,
  footValve: 2.5,   // صمام قدم بمصفاة
  entrance: 0.5,
  checkValve: 2.0,  // صمام عدم رجوع
  gateValve: 0.2,
  exit: 1.0,
};

// حدود السرعة الموصى بها (م/ث)
export const VELOCITY = {
  suction:   { min: 0.6, max: 1.5, hard: 2.0, design: 1.2 },
  discharge: { min: 0.6, max: 2.5, design: 1.2 },
};
