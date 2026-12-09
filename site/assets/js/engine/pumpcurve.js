// منحنى المضخة من نقاط الكتالوج
// • الضاغط H(Q): استيفاء خطي بين النقاط المنشورة، بلا استقراء خارجها
// • قدرة العمود وNPSHr: تقديريتان لأن جداول هذه الموديلات لا تنشرهما
//   قدرة العمود: خطية من ~45٪ من P2 عند Q=0 إلى P2 عند آخر نقطة (سلوك مضخات الطرد المركزي القطرية)
//   الكفاءة = القدرة الهيدروليكية ÷ قدرة العمود
import { G } from './water.js';

const RHO = 998, SHUTOFF_POWER = 0.45;
// سقف واقعي لكفاءة المضخة (بدون المحرك) حسب النوع والحجم الصغير؛ إن تجاوزه نموذج P2 تُرفع قدرة العمود
// (بعض موديلات 60 Hz تعمل فوق P2 الاسمي ضمن معامل خدمة المحرك)
const ETA_CAP = { surface: 0.6, selfprime: 0.4, sub: 0.6, peripheral: 0.35 };

export function curveOf(pump) {
  const pts = pump.curve.map(([lpm, h]) => [lpm * 0.06, h]); // لتر/دقيقة → م³/س
  const qMax = pts[pts.length - 1][0];
  const H = q => {
    if (q <= 0) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (q <= pts[i][0]) { const [q0, h0] = pts[i - 1], [q1, h1] = pts[i]; return h0 + (h1 - h0) * (q - q0) / (q1 - q0); }
    }
    return pts[pts.length - 1][1];
  };
  const P2 = pump.kw;
  const hyd = q => RHO * G * (q / 3600) * H(q) / 1000;
  const cap = ETA_CAP[pump.type] || 0.6;
  const shaftKw = q => Math.max(P2 * (SHUTOFF_POWER + (1 - SHUTOFF_POWER) * Math.min(q, qMax) / qMax), hyd(q) / cap);
  const eta = q => Math.max(0.05, Math.min(cap, hyd(q) / shaftKw(q)));
  // BEP: من بيانات الموديل إن وُجدت (pump.qBep م³/س)، وإلا قمة منحنى الكفاءة المحسوب أعلاه
  // (يُبحث عنها بين 50٪ و90٪ من آخر تدفق منشور، لأن طرفي الجدول نادراً ما يكونان BEP)
  const qBep = pump.qBep || peak(eta, 0.5 * qMax, 0.9 * qMax), etaBep = eta(qBep);
  const npshr = q => pump.type === 'sub' ? 0 : (pump.type === 'surface' ? 1.8 : 1.2) + 2.2 * (q / qMax) ** 2;
  return { pts, qMax, H, qBep, etaBep, eta, shaftKw, npshr, H0: pts[0][1] };
}

function peak(f, a, b) {
  let best = a, fb = -Infinity;
  for (let i = 0; i <= 80; i++) { const x = a + (b - a) * i / 80, v = f(x); if (v > fb + 1e-9) { fb = v; best = x; } }
  return best;
}
