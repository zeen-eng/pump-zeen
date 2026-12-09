// صفحة محاكاة مضخة الضغط المنزلية
import { $, $$, el } from '../core/dom.js';
import { LOGO } from '../ui/common.js';
import { t, langButton } from '../i18n/index.js';
import { BOOSTERS, TAPS, TANK_SIZES, PK_SOURCE } from '../data/boosters.js';
import { SOURCES } from '../data/pumps.js';
import { defaults, model, initState, step, checks, startsPerHour } from '../engine/booster.js';
import { buildScene, updateScene } from '../ui/booster-scene.js';

$$('[data-logo]').forEach(n => n.innerHTML = LOGO);
$('#langSlot').append(langButton());

const s = defaults();
let M = model(s), S = initState(s), C = checks(s, M);
const V = buildScene($('#bzScene'), id => { s.taps[id] = !s.taps[id]; syncTaps(); });
const LOG_SECS = 60, f = (v, d = 1) => Number.isFinite(v) ? v.toFixed(d) : '—';

// ── عناصر التحكم ──
$('#breaker').addEventListener('change', e => { s.breaker = e.target.checked; });
$$('[data-auto]').forEach(b => b.addEventListener('click', () => { s.auto = b.dataset.auto === '1'; syncSeg(); }));
$$('[data-speed]').forEach(b => b.addEventListener('click', () => { s.speed = +b.dataset.speed; syncSeg(); }));
$('#reset').addEventListener('click', () => { S = initState(s); log.length = 0; });
const pumpSel = $('#pump');
for (const p of BOOSTERS) pumpSel.append(el('option', { value: p.id, text: p.model + ' · ' + p.kw + ' kW' }));
pumpSel.value = s.pump;
pumpSel.addEventListener('change', () => { s.pump = pumpSel.value; rebuild(); });

function syncSeg() {
  $$('[data-auto]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.auto === '1') === s.auto)));
  $$('[data-speed]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.speed === s.speed)));
}

const tapBox = $('#taps');
for (const x of TAPS) {
  const input = el('input', { type: 'checkbox', 'data-tap': x.id });
  input.addEventListener('change', () => { s.taps[x.id] = input.checked; syncTaps(); });
  tapBox.append(el('label', { class: 'bz-sw' }, input, el('span', { text: t('{0} · {1} لتر/د', [x.name, x.q]) })));
}
function syncTaps() { $$('[data-tap]').forEach(i => { i.checked = !!s.taps[i.dataset.tap]; }); }

function range(box, key, label, min, max, stepV, unit, hint, onChange) {
  const out = el('output', { text: s[key] + ' ' + unit });
  const input = el('input', { type: 'range', min, max, step: stepV, value: s[key], 'aria-label': label, lang: 'en' });
  input.addEventListener('input', () => { s[key] = +input.value; out.textContent = s[key] + ' ' + unit; onChange ? onChange() : rebuild(); });
  box.append(el('label', { class: 'bz-range' }, el('span', { text: label }), out, input, hint ? el('small', { text: hint }) : null));
  return input;
}
const pc = $('#pressureCtl');
range(pc, 'cutIn', t('ضغط التشغيل'), 1, 4, 0.1, t('بار'));
range(pc, 'cutOut', t('ضغط الإيقاف'), 1.5, 6, 0.1, t('بار'));
range(pc, 'precharge', t('ضغط هواء خزان الضغط'), 0.5, 4, 0.1, t('بار'), t('القاعدة: أقل من ضغط التشغيل بـ 0.2 بار، ويُضبط والخزان فارغ من الماء.'));
const tankSel = el('select', {});
for (const v of TANK_SIZES) tankSel.append(el('option', { value: v, text: v ? v + ' ' + t('لتر') : t('بدون خزان ضغط') }));
tankSel.value = s.tankL;
tankSel.addEventListener('change', () => { s.tankL = +tankSel.value; rebuild(); });
pc.append(el('label', { class: 'bz-field' }, el('span', { text: t('سعة خزان الضغط') }), tankSel));

const sc = $('#suctionCtl');
const suct = el('input', { type: 'checkbox', checked: true }); suct.addEventListener('change', () => { s.suctionOpen = suct.checked; });
const mains = el('input', { type: 'checkbox', checked: true }); mains.addEventListener('change', () => { s.mainsOpen = mains.checked; });
sc.append(el('label', { class: 'bz-sw' }, suct, el('span', { text: t('محبس السحب مفتوح') })), el('label', { class: 'bz-sw' }, mains, el('span', { text: t('تغذية البلدية للخزان الأرضي') })));
range(sc, 'lift', t('ارتفاع المضخة فوق الماء'), 0, 8, 0.5, t('م'), t('كل متر إضافي يقلل ضغط وتدفق المضخة ويقرّبها من التكهّف.'));
range(sc, 'waterT', t('حرارة الماء'), 15, 60, 1, '°C');
const lvlOut = el('output', {});
const lvl = el('input', { type: 'range', min: 0, max: 100, step: 1, value: 70, 'aria-label': t('منسوب الخزان الأرضي') });
lvl.addEventListener('input', () => { S.ground = +lvl.value / 100; });
sc.append(el('label', { class: 'bz-range' }, el('span', { text: t('منسوب الخزان الأرضي') }), lvlOut, lvl));

function rebuild() {
  M = model(s); C = checks(s, M);
  if (S.Vw > M.tank.V) S.Vw = M.tank.V * 0.9;
  renderChecks();
}

// ── المؤشرات ──
const KPI = [
  ['p', t('ضغط النظام'), t('بار')], ['qh', t('تدفق المنزل'), t('لتر/د')], ['qp', t('تدفق المضخة'), t('لتر/د')],
  ['state', t('حالة المضخة'), ''], ['temp', t('حرارة المحرك'), t('°م · الحد 90')], ['sph', t('مرات التشغيل بالساعة'), t('المسموح أقل من 20')],
  ['useful', t('الماء في خزان الضغط'), t('لتر')], ['kwh', t('الطاقة المستهلكة'), ''], ['used', t('ماء مستخدم'), t('لتر')],
];
const kpiEls = {};
for (const [k, name, unit] of KPI) {
  const b = el('b'), i = el('i', { text: unit }), box = el('div', { class: 'bz-kpi' }, el('small', { text: name }), b, i);
  kpiEls[k] = { box, b, i }; $('#bzKpis').append(box);
}
function setKpi(k, val, level, unit) {
  const e = kpiEls[k]; e.b.textContent = val; e.box.className = 'bz-kpi' + (level ? ' ' + level : ''); if (unit != null) e.i.textContent = unit;
}

function renderKpis() {
  const sph = startsPerHour(S);
  setKpi('p', f(S.p, 2), S.p < s.cutIn - 0.3 && S.on ? 'warn' : '');
  setKpi('qh', f(S.qHouse));
  setKpi('qp', f(S.qPump));
  const state = !s.breaker ? t('بلا كهرباء') : S.tripped ? t('فصل حراري') : S.dry ? t('تعمل على الناشف') : S.on ? t('تعمل') : t('متوقفة');
  setKpi('state', state, S.tripped || S.dry ? 'bad' : S.on ? 'ok' : '', S.on && !S.tripped ? f(S.amps) + ' A' : '');
  setKpi('temp', f(S.motorT, 0), S.motorT > 80 ? 'bad' : S.motorT > 70 ? 'warn' : '');
  setKpi('sph', f(sph, 0), sph > 30 ? 'bad' : sph > 20 ? 'warn' : '');
  setKpi('useful', f(S.Vw), '', s.tankL ? t('من {0} لتر', [s.tankL]) : t('بدون خزان'));
  setKpi('kwh', f(S.kwh, 3), '', f(S.kwh * s.tariff, 2) + ' ' + t('ريال') + ' · kWh');
  setKpi('used', f(S.used, 0));
  lvl.value = Math.round(S.ground * 100); lvlOut.textContent = Math.round(S.ground * 100) + '%';

  // التنبيه الأهم الآن
  const a = $('#bzAlert'), bad = C.list.find(x => x.level === 'bad');
  let lv = 'ok', title = t('لا توجد ملاحظات'), body = t('المنظومة تعمل ضمن الإعدادات.');
  if (!s.breaker) { title = t('القاطع مفصول'); body = t('شغّل القاطع الكهربائي لبدء المحاكاة، ثم افتح الحنفيات.'); }
  else if (S.dry) { lv = 'bad'; title = t('المضخة تعمل على الناشف'); body = !s.suctionOpen ? t('محبس السحب مغلق. افتحه فوراً، فالتشغيل بلا ماء يحرق مانع التسرب.') : t('الخزان الأرضي فارغ. افتح تغذية البلدية وانتظر حتى يرتفع المنسوب.'); }
  else if (S.tripped) { lv = 'bad'; title = t('الحماية الحرارية فصلت المحرك'); body = t('سخن المحرك فوق 90°م من كثرة التشغيل أو الحمل. يعود تلقائياً عند 60°م.'); }
  else if (bad) { lv = 'bad'; title = t(bad.title); body = fill(bad.detail); }
  else if (startsPerHour(S) > 20 && S.t > 120) { lv = 'warn'; title = t('تشغيل متكرر'); body = t('{0} مرة في الساعة. كبّر خزان الضغط أو وسّع الفرق بين ضغط التشغيل والإيقاف.', [f(startsPerHour(S), 0)]); }
  else if (S.on && S.p < s.cutIn - 0.2) { lv = 'warn'; title = t('الطلب أكبر من المضخة'); body = t('الحنفيات المفتوحة تسحب {0} لتر/د والضغط نزل إلى {1} بار. المضخة ستبقى تعمل حتى يقل الاستهلاك.', [f(S.qHouse), f(S.p, 2)]); }
  a.className = 'bz-alert' + (lv === 'ok' ? '' : ' ' + lv);
  a.replaceChildren(el('b', { text: title }), document.createTextNode(body));
}

const fill = d => t(d[0], d.slice(1));
function renderChecks() {
  $('#bzChecks').replaceChildren(...C.list.map(x => el('li', { class: x.level }, el('b', { text: t(x.title) }), document.createTextNode(fill(x.detail)))));
  const src = M.pump.src === 'pk60' ? PK_SOURCE : SOURCES[M.pump.src];
  const p = $('#bzSource');
  p.replaceChildren(document.createTextNode(t('منحنى {0} من: ', [M.pump.model])), el('a', { href: src.url, target: '_blank', rel: 'noopener noreferrer', text: src.title }),
    document.createTextNode(' · ' + t('كفاءة المضخة وNPSHr وحرارة المحرك تقديرية.')));
}

// ── الرسوم البيانية ──
const log = [];
function svgEl(tag, attrs) { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; }
function drawLog() {
  const svg = $('#bzLog'), L = 40, R = 610, T = 26, B = 196;
  const pTop = Math.max(5, Math.ceil(s.cutOut + 1));
  const X = tt => L + (R - L) * (1 - (S.t - tt) / LOG_SECS), Y = p => B - (B - T) * Math.min(p, pTop) / pTop;
  const kids = [];
  for (let p = 0; p <= pTop; p++) kids.push(svgEl('line', { x1: L, x2: R, y1: Y(p), y2: Y(p), stroke: 'var(--rule-soft)' }), Object.assign(svgEl('text', { x: L - 8, y: Y(p) + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--ink-3)', direction: 'ltr' }), { textContent: p }));
  // فترات دوران المضخة
  let start = null;
  for (const pt of log) {
    if (pt.on && start == null) start = pt.t;
    if ((!pt.on || pt === log.at(-1)) && start != null) { kids.push(svgEl('rect', { x: X(start), y: T, width: Math.max(1, X(pt.t) - X(start)), height: B - T, fill: 'var(--water-bg)', opacity: .6 })); start = null; }
  }
  for (const [p, name] of [[s.cutIn, t('تشغيل')], [s.cutOut, t('إيقاف')]]) {
    kids.push(svgEl('line', { x1: L, x2: R, y1: Y(p), y2: Y(p), stroke: 'var(--ink-2)', 'stroke-dasharray': '6 5' }));
    kids.push(Object.assign(svgEl('text', { x: R - 4, y: Y(p) - 5, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--ink-2)' }), { textContent: name + ' ' + p.toFixed(1) }));
  }
  if (log.length > 1) kids.push(svgEl('polyline', { points: log.map(pt => X(pt.t).toFixed(1) + ',' + Y(pt.p).toFixed(1)).join(' '), fill: 'none', stroke: 'var(--water)', 'stroke-width': 2 }));
  kids.push(svgEl('line', { x1: L, x2: R, y1: B, y2: B, stroke: 'var(--ink)' }));
  kids.push(Object.assign(svgEl('text', { x: L, y: B + 20, 'font-size': 11, fill: 'var(--ink-3)' }), { textContent: t('قبل 60 ثانية') }));
  kids.push(Object.assign(svgEl('text', { x: R, y: B + 20, 'font-size': 11, fill: 'var(--ink-3)', 'text-anchor': 'end' }), { textContent: t('الآن') }));
  kids.push(Object.assign(svgEl('text', { x: L, y: 12, 'font-size': 11, fill: 'var(--ink-3)' }), { textContent: t('بار') }));
  svg.replaceChildren(...kids);
}
function drawCurve() {
  const svg = $('#bzCurve'), L = 44, R = 610, T = 26, B = 196;
  const qTop = Math.ceil(M.qMax * 1.05 / 10) * 10, hTop = Math.ceil(M.H(0) * 1.1 / 10) * 10;
  const X = q => L + (R - L) * q / qTop, Y = h => B - (B - T) * Math.min(h, hTop) / hTop;
  const lift = S.lift || s.lift, kids = [];
  for (let h = 0; h <= hTop; h += 10) kids.push(svgEl('line', { x1: L, x2: R, y1: Y(h), y2: Y(h), stroke: 'var(--rule-soft)' }), Object.assign(svgEl('text', { x: L - 8, y: Y(h) + 4, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--ink-3)', direction: 'ltr' }), { textContent: h }));
  for (let q = 0; q <= qTop; q += 10) kids.push(Object.assign(svgEl('text', { x: X(q), y: B + 16, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--ink-3)', direction: 'ltr' }), { textContent: q }));
  const line = (fn, attrs) => { const pts = []; for (let i = 0; i <= 60; i++) { const q = M.qMax * i / 60; pts.push(X(q).toFixed(1) + ',' + Y(fn(q)).toFixed(1)); } kids.push(svgEl('polyline', { points: pts.join(' '), fill: 'none', ...attrs })); };
  line(M.H, { stroke: 'var(--ink)', 'stroke-width': 2 });
  for (const [p, dash] of [[s.cutIn, '6 5'], [s.cutOut, '2 4']]) line(q => p * M.barToM + lift + M.hs(q), { stroke: 'var(--water)', 'stroke-width': 1.5, 'stroke-dasharray': dash });
  if (S.qPump > 0) kids.push(svgEl('circle', { cx: X(S.qPump), cy: Y(M.H(S.qPump)), r: 6, fill: 'var(--fault)', stroke: 'var(--sheet)', 'stroke-width': 2 }));
  kids.push(svgEl('line', { x1: L, x2: R, y1: B, y2: B, stroke: 'var(--ink)' }));
  kids.push(Object.assign(svgEl('text', { x: R, y: B + 32, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--ink-3)' }), { textContent: t('التدفق (لتر/د)') }));
  kids.push(Object.assign(svgEl('text', { x: L, y: 12, 'font-size': 11, fill: 'var(--ink-3)' }), { textContent: t('الضاغط (م)') }));
  kids.push(Object.assign(svgEl('text', { x: X(M.qMax * 0.05), y: Y(M.H(0)) - 8, 'font-size': 11, fill: 'var(--ink)' }), { textContent: M.pump.model }));
  kids.push(Object.assign(svgEl('text', { x: R - 4, y: Y(s.cutOut * M.barToM + lift) - 6, 'text-anchor': 'end', 'font-size': 11, fill: 'var(--water)' }), { textContent: t('منحنى النظام عند التشغيل والإيقاف') }));
  svg.replaceChildren(...kids);
}

// ── الحلقة ──
let last = performance.now(), logAcc = 0, drawAcc = 0;
function frame(now) {
  const real = Math.min(0.1, (now - last) / 1000); last = now;
  let simDt = real * s.speed;
  while (simDt > 1e-9) { const d = Math.min(0.02, simDt); step(s, M, S, d); simDt -= d; logAcc += d;
    if (logAcc >= 0.25) { logAcc = 0; log.push({ t: S.t, p: S.p, on: S.on && !S.tripped }); while (log.length && S.t - log[0].t > LOG_SECS) log.shift(); } }
  updateScene(V, s, M, S, real);
  drawAcc += real;
  if (drawAcc > 0.2) { drawAcc = 0; renderKpis(); drawLog(); drawCurve(); }
  requestAnimationFrame(frame);
}
syncSeg(); syncTaps(); renderChecks(); renderKpis();
requestAnimationFrame(frame);

// على الجوال: ابدأ والمضخة في منتصف الشاشة
requestAnimationFrame(() => { const sc = document.querySelector('.scene-scroll'), svg = document.getElementById('bzScene');
  if (!sc || !svg || sc.scrollWidth <= sc.clientWidth) return;
  const r = svg.getBoundingClientRect(), c = sc.getBoundingClientRect();
  const pumpX = r.left + r.width * 0.56;               // المضخة عند x≈560 من 1000
  sc.scrollLeft += pumpX - (c.left + c.width / 2); });
