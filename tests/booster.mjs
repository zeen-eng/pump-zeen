// اختبارات محاكاة مضخة الضغط: node tests/booster.mjs
import * as B from '../site/assets/js/engine/booster.js';
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
function run(over, secs, taps = []) {
  const s = Object.assign(B.defaults(), over); s.breaker = true; taps.forEach(k => { s.taps[k] = true; });
  const M = B.model(s), S = B.initState(s);
  for (let i = 0; i < secs / 0.02; i++) B.step(s, M, S, 0.02);
  return { s, M, S };
}
// بويل: الماء المفيد
{ const s = Object.assign(B.defaults(), { tankL: 24, precharge: 3.0, cutIn: 2.4, cutOut: 4.0 }); const c = B.checks(s, B.model(s));
  ok(near(c.useful, 4.8, 0.05), 'useful water with pre-charge above cut-in = 4.8 L (got ' + c.useful.toFixed(2) + ')');
  ok(c.list.some(x => x.level === 'bad' && x.title.includes('هواء')), 'pre-charge above cut-in is flagged'); }
{ const s = Object.assign(B.defaults(), { tankL: 24, precharge: 2.2, cutIn: 2.4, cutOut: 4.0 }); const c = B.checks(s, B.model(s));
  ok(near(c.useful, 7.23, 0.05), 'useful water with correct pre-charge ≈ 7.2 L (got ' + c.useful.toFixed(2) + ')'); }
// بلا استهلاك: تصل لضغط الإيقاف وتقف
{ const { s, S } = run({}, 120); ok(!S.on && near(S.p, s.cutOut, 0.1), 'idle: stops at cut-out (' + S.p.toFixed(2) + ' bar)'); }
// مع حنفية: الضغط يدور بين التشغيل والإيقاف
{ const { s, S } = run({}, 300, ['kitchen']); ok(S.p >= s.cutIn - 0.15 && S.p <= s.cutOut + 0.1, 'kitchen: pressure stays within the band'); ok(S.starts.length >= 2, 'kitchen: pump cycles'); }
// المضخة لا تصل لضغط الإيقاف
{ const s = Object.assign(B.defaults(), { pump: 'pkm65', cutOut: 5.8, cutIn: 4.5 }); const c = B.checks(s, B.model(s));
  ok(c.list.some(x => x.level === 'bad' && x.title.includes('لا تصل')), 'unreachable cut-out is flagged'); }
// محبس السحب مغلق → تشغيل على الناشف
{ const { S } = run({ suctionOpen: false }, 5); ok(S.dry, 'closed suction valve = running dry'); }
// بدون خزان: تشغيل متكرر جداً
{ const { S } = run({ tankL: 0 }, 300, ['kitchen']); ok(B.startsPerHour(S) > 100, 'no tank: very frequent starts (' + B.startsPerHour(S).toFixed(0) + '/h)'); }
console.log(fail ? fail + ' FAILED' : 'ALL BOOSTER TESTS PASSED'); process.exit(fail ? 1 : 0);
