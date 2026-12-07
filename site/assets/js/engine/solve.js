// الحل الكامل للتصميم: نقطة التشغيل وكل المؤشرات
import { G, water, atmPressure } from './water.js';
import { pipeLoss, suctionK, dischargeK } from './hydraulics.js';
import { curveOf } from './pumpcurve.js';
import { demand, geometry } from './demand.js';
import { MATERIALS, derateOf, pnOf } from '../data/materials.js';
import { byId } from '../data/pumps.js';

// معامل خدمة المحرك
const SERVICE_FACTOR = 1.15;
// كفاءة المحرك الكهربائي التقديرية حسب القدرة (محركات أحادية الطور صغيرة، IEC 60034-30-1 تقريباً)
// المحركات الغاطسة 4" أقل كفاءة بنحو 5 نقاط
export function motorEff(pump) {
  const kw = pump.kw;
  const e = kw <= 0.37 ? 0.62 : kw <= 0.55 ? 0.66 : kw <= 0.75 ? 0.69 : kw <= 1.1 ? 0.72 : kw <= 1.5 ? 0.75 : kw <= 2.2 ? 0.78 : 0.82;
  return pump.type === 'sub' ? e - 0.05 : e;
}

export function solve(s, pumpId) {
  const pump = byId(pumpId || s.pump.id);
  const C = curveOf(pump);
  const w = water(s.env.waterTempC), pa = atmPressure(s.env.altitudeM);
  const g = geometry(s, pump.type), sub = g.sub;
  const Ks = suctionK(s.suction, pump.type === 'selfprime'), Kd = dischargeK(s.discharge);

  const losses = q => {
    const Q = Math.max(q, 1e-7) / 3600;
    const d = pipeLoss(Q, s.discharge, Kd, w);
    const su = sub ? null : pipeLoss(Q, s.suction, Ks, w);
    return { d, s: su, h: d.h + (su ? su.h : 0) };
  };
  const Hsys = q => g.Hs + losses(q).h;

  // نقطة التشغيل بالتنصيف على مجال المنحنى المنشور
  const noLift = C.H(0) <= g.Hs;
  let q = 0, runout = false;
  if (!noLift) {
    if (C.H(C.qMax) > Hsys(C.qMax)) { q = C.qMax; runout = true; }
    else {
      let a = 0, b = C.qMax;
      for (let i = 0; i < 60; i++) { const m = (a + b) / 2; (C.H(m) > Hsys(m)) ? a = m : b = m; }
      q = (a + b) / 2;
    }
  }
  const h = C.H(q), L = losses(q), eta = C.eta(q), r = q / C.qBep;
  const shaftKw = q > 0 ? C.shaftKw(q) : 0;

  // NPSH
  const hAtm = (pa - w.pv) / (w.rho * G);
  const npsha = sub ? hAtm + 0.6 : hAtm - g.lift - (L.s ? L.s.h : 0);
  const npshr = C.npshr(q);

  // المواسير القصيرة
  const suctionShort = !sub && s.suction.L < g.suctionReq - 0.05;
  const dischargeShort = s.discharge.L < g.dischargeReq - 0.05;

  // الطرق المائي (جوكوفسكي) وضغط الماسورة
  const mat = MATERIALS[s.discharge.mat];
  const derate = derateOf(s.discharge.mat, s.env.waterTempC);
  const surge = mat.a * L.d.V / G;
  const pMaxBar = w.rho * G * Math.max(C.H0, h + (q > 0 ? surge : 0)) / 1e5;
  const pnBar = pnOf(s.discharge) * derate;
  // ضغط جسم المضخة عند الإغلاق: ضاغط الإغلاق + ضغط الماء الداخل (سحب مغمور) — للسطحية فقط
  const inletBar = sub ? 0 : Math.max(0, -g.lift) * w.rho * G / 1e5;
  const casingBar = w.rho * G * C.H0 / 1e5 + inletBar;

  // قراءة مقياس الضغط على مخرج المضخة (قبل صمام الخنق):
  // سطحية: الضاغط الكلي ناقص رفع السحب وفقده (الضغط عند الدخول تحت الجوي)
  // غاطسة: المقياس على رأس الماسورة فوق الأرض، فيُطرح العمق من المضخة إلى المقياس وفقد ذلك الجزء
  const gaugeM = q <= 0 ? 0 : sub
    ? Math.max(0, h - (g.d + 0.6) - L.d.hf * Math.min(1, (g.d + 0.6) / Math.max(s.discharge.L, 0.1)))
    : Math.max(0, h - g.lift - (L.s ? L.s.h : 0));
  const gaugeBar = gaugeM * w.rho * G / 1e5;

  // الطاقة
  const D = demand(s);
  const runH = q > 0 ? D.daily / q : Infinity;
  const etaM = motorEff(pump);
  const kwhDay = shaftKw / etaM * Math.min(runH, 24);
  const costYear = kwhDay * 365 * s.env.tariff;

  return {
    pump, C, w, pa, g, sub, q, h, L, eta, r, shaftKw, runout, noLift,
    hAtm, npsha, npshr, margin: npsha - npshr,
    maxLift: hAtm - (L.s ? L.s.h : 0) - npshr - 0.5,
    suctionShort, dischargeShort,
    air: suctionShort,
    leak: dischargeShort && q > 0 && !suctionShort,
    cavitation: !sub && q > 0 && !suctionShort && npsha < npshr,
    flows: q > 0 && !suctionShort && !dischargeShort,
    surge, pMaxBar, pnBar, derate, casingBar, inletBar, etaM, gaugeM, gaugeBar,
    load: shaftKw / pump.kw,
    D, runH, kwhDay, costYear,
    serviceKw: shaftKw * SERVICE_FACTOR,
    fillMin: s.roof ? s.roof.vol / Math.max(q, 1e-6) * 60 : 0,
    Hsys, Ks, Kd, tempC: s.env.waterTempC, s,
  };
}
