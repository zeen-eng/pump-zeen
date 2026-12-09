// محاكاة مضخة الضغط المنزلية: خزان أرضي → مضخة → صمام عدم رجوع → خزان ضغط بغشاء + مفتاح ضغط → حنفيات
// الوحدات داخل هذا الملف: الضغط بار (مقياس)، التدفق لتر/دقيقة، الحجم لتر، الزمن ثانية، الارتفاع متر.
import { G, water, atmPressure } from './water.js';
import { curveOf } from './pumpcurve.js';
import { motorEff } from './solve.js';
import { boosterById, TAPS } from '../data/boosters.js';

const PIPE_COMPLIANCE = 0.3;   // لتر: مرونة المواسير والهواء المحبوس عند عدم وجود خزان ضغط
const SUCTION = { L: 3, D: 0.0266, K: 2.5 + 0.5 + 0.9, f: 0.03 }; // ماسورة سحب 1" بصمام قدم وكوع
const MAINS_LPM = 10;          // تغذية البلدية عبر العوامة
const T_AMB = 35, T_TRIP = 90, T_RESET = 60;

export function defaults() {
  return {
    pump: 'pkm65', breaker: false, auto: true, speed: 4,
    cutIn: 2.0, cutOut: 3.5, precharge: 1.8, tankL: 24,
    lift: 2.0, floorH: 3.2, waterT: 30, altitude: 600, tariff: 0.18,
    groundL: 5000, suctionOpen: true, mainsOpen: true,
    taps: Object.fromEntries(TAPS.map(x => [x.id, false])),
  };
}

// الثوابت المشتقة من الإعدادات
export function model(s) {
  const pump = boosterById(s.pump), C = curveOf(pump), w = water(s.waterT);
  const barToM = 1e5 / (w.rho * G), lpm = q => q / 60000; // لتر/دقيقة → م³/ث
  const A = Math.PI * SUCTION.D ** 2 / 4;
  const hs = q => { const V = lpm(q) / A; return (SUCTION.f * SUCTION.L / SUCTION.D + SUCTION.K) * V * V / (2 * G); };
  const H = q => C.H(q * 0.06);
  const qMax = C.qMax / 0.06;
  // التدفق الذي تعطيه المضخة إذا كان ضغط الطرد p ورفع السحب lift
  const pumpQ = (p, lift) => {
    const need = q => p * barToM + lift + hs(q);
    if (H(0) <= need(0)) return 0;
    if (H(qMax) >= need(qMax)) return qMax;
    let a = 0, b = qMax;
    for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (H(m) > need(m)) a = m; else b = m; }
    return (a + b) / 2;
  };
  // تدفق الحنفيات المفتوحة عند ضغط p عند المضخة: q = q2bar × √(ضغط الحنفية ÷ 2)
  const tapQ = (p, taps) => TAPS.reduce((sum, x) => {
    if (!taps[x.id]) return sum;
    const pt = p - x.floor * s.floorH / barToM;
    return sum + (pt > 0 ? x.q * Math.sqrt(pt / 2) : 0);
  }, 0);
  const tank = { V: s.tankL > 0 ? s.tankL : PIPE_COMPLIANCE, P0: s.tankL > 0 ? s.precharge : 0 };
  // حجم الماء في الخزان عند ضغط p (قانون بويل، حرارة ثابتة، ضغوط مطلقة)
  const waterAt = p => p <= tank.P0 ? 0 : tank.V * (1 - (tank.P0 + 1) / (p + 1));
  const pressureAt = v => v <= 0 ? 0 : (tank.P0 + 1) / (1 - Math.min(v / tank.V, 0.98)) - 1;
  const npsha = (q, lift) => (atmPressure(s.altitude) - w.pv) / (w.rho * G) - lift - hs(q);
  return { pump, C, w, barToM, H, qMax, hs, pumpQ, tapQ, tank, waterAt, pressureAt, npsha, etaM: motorEff(pump) };
}

export function initState(s) {
  return { t: 0, Vw: 0, p: 0, on: false, tripped: false, motorT: T_AMB, starts: [], ground: 0.7,
    used: 0, kwh: 0, qPump: 0, qHouse: 0, log: [], dry: false };
}

// خطوة زمنية واحدة (dt ثانية زمن محاكاة)
export function step(s, M, S, dt) {
  const lift = s.lift + (1 - S.ground) * 1.5;       // رفع السحب يزيد كلما نزل الماء في الخزان الأرضي (عمق 1.5 م)
  const canPump = s.breaker && !S.tripped && s.suctionOpen && S.ground > 0.01;
  // المفتاح: تشغيل عند ضغط التشغيل وإيقاف عند ضغط الإيقاف (أو يدوي)
  const want = s.auto ? (S.on ? S.p < s.cutOut : S.p <= s.cutIn) : true;
  const on = s.breaker && !S.tripped && want;
  if (on && !S.on) S.starts.push(S.t);
  S.on = on;

  S.dry = on && !canPump && s.breaker && !S.tripped;
  const running = on && canPump;
  // الضغط: من حجم الماء في الخزان (بويل)، وإذا كان الخزان فارغاً فمن توازن المضخة مع الحنفيات لحظياً
  if (S.Vw > 1e-6) S.p = M.pressureAt(S.Vw);
  else if (running) {
    let a = 0, b = Math.max(0.01, (M.H(0) - lift) / M.barToM);
    for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (M.pumpQ(m, lift) > M.tapQ(m, s.taps)) a = m; else b = m; }
    S.p = Math.min((a + b) / 2, M.tank.P0 + 1e-4);   // فوق ضغط الهواء يبدأ الماء يدخل الخزان
  } else S.p = 0;
  const qp = running ? M.pumpQ(S.p, lift) : 0;
  const qh = M.tapQ(S.p, s.taps);
  const vMax = M.waterAt(Math.max(s.cutOut + 0.5, (M.H(0) - lift) / M.barToM));
  S.Vw = Math.max(0, Math.min(vMax, S.Vw + (qp - qh) / 60 * dt));

  // الطاقة والحرارة
  const shaft = qp > 0 || on ? M.C.shaftKw(qp * 0.06) : 0;
  const load = on && !S.tripped ? shaft / M.pump.kw : 0;
  const target = on && !S.tripped ? T_AMB + 40 * Math.min(load, 1.6) + (S.dry ? 25 : 0) : T_AMB;
  S.motorT += (target - S.motorT) * dt / (on ? 300 : 600);
  if (on && S.starts.at(-1) === S.t) S.motorT += 0.8;   // تيار البدء
  if (S.motorT >= T_TRIP) S.tripped = true;
  if (S.tripped && S.motorT <= T_RESET) S.tripped = false;
  const pe = on && !S.tripped ? shaft / M.etaM : 0;       // ك.واط
  S.kwh += pe * dt / 3600;
  S.pe = pe; S.amps = pe * 1000 / (230 * 0.9); S.load = load;

  // الخزان الأرضي: يسحب منه الضخ وتملؤه البلدية عبر العوامة
  S.ground = Math.max(0, Math.min(1, S.ground + ((s.mainsOpen && S.ground < 0.95 ? MAINS_LPM : 0) - qp) / 60 * dt / s.groundL));
  S.used += qh / 60 * dt;
  S.qPump = qp; S.qHouse = qh; S.lift = lift;
  S.t += dt;
  S.starts = S.starts.filter(x => S.t - x <= 600);
  return S;
}

// عدد مرات التشغيل في الساعة (معدّل آخر 10 دقائق)
export const startsPerHour = S => S.starts.length * 3600 / Math.max(300, Math.min(600, S.t));

// فحوصات ثابتة على الإعدادات (لا تعتمد على اللحظة)
export function checks(s, M) {
  const out = [], f2 = v => v.toFixed(1), add = (level, title, detail) => out.push({ level, title, detail });
  const T = (x) => x; // النصوص تُترجم في الواجهة
  const lift = s.lift + 0.3 * 1.5;
  const pMax = Math.max(0, (M.H(0) - lift) / M.barToM);   // أعلى ضغط تصل له المضخة (تدفق صفر)
  const qIn = M.pumpQ(s.cutIn, lift), qOut = M.pumpQ(s.cutOut, lift), qMid = (qIn + qOut) / 2;
  const allTaps = Object.fromEntries(Object.keys(s.taps).map(k => [k, true]));
  const peak = M.tapQ(s.cutIn, allTaps);
  const hasTank = s.tankL > 0;
  const P0 = hasTank ? s.precharge : 0;
  const frac = hasTank ? Math.max(0, Math.min(1 - (P0 + 1) / (s.cutOut + 1), (P0 + 1) * (1 / (Math.max(s.cutIn, P0) + 1) - 1 / (s.cutOut + 1)))) : 0;
  const useful = hasTank ? s.tankL * frac : 0;
  const needUseful = 15 * qMid / 20;    // سحب مفيد لازم كي لا تتجاوز 20 تشغيلاً بالساعة في أسوأ حالة (طلب = نصف تدفق المضخة)
  const idealFrac = (s.cutIn - 0.2 + 1) * (1 / (s.cutIn + 1) - 1 / (s.cutOut + 1));
  const tankNeed = idealFrac > 0 ? needUseful / idealFrac : Infinity;

  if (s.cutOut <= s.cutIn) add('bad', T('ضغط الإيقاف أقل من ضغط التشغيل'), [T('اجعل ضغط الإيقاف أعلى من التشغيل بـ 1–1.5 بار.')]);
  if (s.cutOut > pMax - 0.2) add('bad', T('المضخة لا تصل إلى ضغط الإيقاف'), [T('أقصى ضغط تعطيه {0} مع رفع سحب {1} م هو {2} بار، وضغط الإيقاف {3} بار: ستبقى تعمل بلا توقف. اخفض ضغط الإيقاف إلى {4} بار أو أقل، أو اختر مضخة أعلى.'), M.pump.model, f2(lift), f2(pMax), f2(s.cutOut), f2(pMax - 0.3)]);
  else add('ok', T('ضغط الإيقاف ممكن'), [T('أقصى ضغط للمضخة {0} بار، وضغط الإيقاف {1} بار.'), f2(pMax), f2(s.cutOut)]);
  if (M.pump.maxBar && s.cutOut > M.pump.maxBar) add('bad', T('ضغط الإيقاف فوق حد جسم المضخة'), [T('حد الكتالوج {0} بار.'), M.pump.maxBar]);

  if (hasTank) {
    const ideal = s.cutIn - 0.2;
    if (s.precharge >= s.cutIn) add('bad', T('ضغط هواء خزان الضغط أعلى من اللازم'), [T('ضغط الهواء {0} بار ≥ ضغط التشغيل {1} بار: الغشاء يبقى ملتصقاً بالأعلى عند التشغيل فلا يُخزَّن ماء مفيد، وتشتغل المضخة مع كل حنفية. اضبطه على {2} بار (التشغيل − 0.2) والخزان فارغ من الماء.'), f2(s.precharge), f2(s.cutIn), f2(ideal)]);
    else if (s.precharge < s.cutIn - 0.5) add('warn', T('ضغط هواء خزان الضغط منخفض'), [T('الهواء {0} بار والأفضل {1} بار: يقل الماء المفيد ويُجهد الغشاء.'), f2(s.precharge), f2(ideal)]);
    else add('ok', T('ضغط هواء خزان الضغط مضبوط'), [T('{0} بار ≈ ضغط التشغيل − 0.2.'), f2(s.precharge)]);
    add(useful >= needUseful ? 'ok' : 'warn', T('الماء المفيد في خزان الضغط'), [T('يعطي الخزان {0} لتر بين {1} و{2} بار (قانون بويل). لكي لا تتجاوز المضخة 20 تشغيلاً في الساعة يلزم {3} لتر تقريباً، أي خزان بسعة {4} لتر أو أكبر.'), f2(useful), f2(s.cutIn), f2(s.cutOut), f2(needUseful), Number.isFinite(tankNeed) ? Math.ceil(tankNeed) : '—']);
  } else add('warn', T('بدون خزان ضغط'), [T('المضخة تشتغل وتطفّي مع كل فتح وإغلاق للحنفيات، وقد يتجاوز التشغيل 20 مرة في الساعة بكثير. يُنصح بخزان ضغط بسعة {0} لتر تقريباً.'), Number.isFinite(tankNeed) ? Math.ceil(tankNeed) : '—']);

  if (s.cutOut - s.cutIn < 0.8) add('warn', T('فرق ضغط صغير بين التشغيل والإيقاف'), [T('الفرق {0} بار فقط؛ الشائع 1–1.5 بار. الفرق الصغير يزيد عدد مرات التشغيل.'), f2(s.cutOut - s.cutIn)]);
  const pTop = s.cutIn - s.floorH / M.barToM;
  add(pTop >= 1 ? 'ok' : 'warn', T('الضغط عند حنفيات الدور الأول'), [T('عند ضغط التشغيل يصل الدور الأول {0} بار؛ الدش يحتاج 1 بار تقريباً.'), f2(pTop)]);
  add(peak <= qIn ? 'ok' : 'warn', T('الطلب الأقصى'), [T('كل الحنفيات معاً تطلب {0} لتر/د عند ضغط التشغيل، والمضخة تعطي {1} لتر/د عنده. إذا زاد الطلب ينزل الضغط تحت التشغيل وتبقى المضخة تعمل حتى يقل الاستهلاك.'), f2(peak), f2(qIn)]);
  const na = M.npsha(qIn, lift), nr = M.C.npshr(qIn * 0.06);
  if (lift > M.pump.maxLift) add('bad', T('رفع السحب فوق حد الكتالوج'), [T('{0} م والحد {1} م.'), f2(lift), M.pump.maxLift]);
  add(na - nr >= 1 ? 'ok' : na > nr ? 'warn' : 'bad', T('التكهّف (NPSH)'), [T('المتاح {0} م والمطلوب (تقديري) {1} م.'), f2(na), f2(nr)]);
  if (s.waterT > M.pump.tMax) add('bad', T('حرارة الماء فوق حد المضخة'), [T('{0}°م والحد {1}°م.'), s.waterT, M.pump.tMax]);
  return { list: out, pMax, qIn, qOut, peak, useful, needUseful, tankNeed };
}
