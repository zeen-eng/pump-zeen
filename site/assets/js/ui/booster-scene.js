// رسم مقطع منظومة مضخة الضغط (يُبنى مرة، ثم update كل إطار)
import { t } from '../i18n/index.js';
import { TAPS } from '../data/boosters.js';

const NS = 'http://www.w3.org/2000/svg';
const GY = 400;                                   // منسوب الأرض
const FLOOR_Y = [300, 180];                       // ماسورة الأدوار: أرضي، أول
const TAP_X = { kitchen: 96, washer: 186, hose: 290, shower: 120, sink: 240 };

function node(tag, attrs = {}, text) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
}

export function buildScene(svg, onTap) {
  svg.replaceChildren();
  const g = (attrs = {}) => svg.appendChild(node('g', attrs));
  const add = (parent, tag, attrs, text) => parent.appendChild(node(tag, attrs, text));
  const label = (parent, x, y, text, extra = {}) => add(parent, 'text', { x, y, 'font-size': 12, fill: 'var(--ink-2)', 'text-anchor': 'middle', ...extra }, text);
  const num = (parent, x, y, extra = {}) => add(parent, 'text', { x, y, 'font-size': 12, fill: 'var(--ink)', 'text-anchor': 'middle', direction: 'ltr', ...extra }, '');

  // الأرض والتربة
  const ground = g();
  add(ground, 'rect', { x: 0, y: GY, width: 1000, height: 140, fill: 'var(--sheet-2)' });
  add(ground, 'line', { x1: 0, x2: 1000, y1: GY, y2: GY, stroke: 'var(--ink)', 'stroke-width': 1.5 });

  // البيت: دوران
  const house = g();
  add(house, 'rect', { x: 30, y: 160, width: 330, height: GY - 160, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.5 });
  add(house, 'line', { x1: 30, x2: 360, y1: 280, y2: 280, stroke: 'var(--ink)', 'stroke-width': 4 });
  add(house, 'line', { x1: 30, x2: 360, y1: 160, y2: 160, stroke: 'var(--ink)', 'stroke-width': 5 });
  label(house, 195, 272, t('الدور الأول'), { fill: 'var(--ink-3)' });
  label(house, 195, 392, t('الدور الأرضي'), { fill: 'var(--ink-3)' });

  // المواسير: الصاعد، فرعا الدورين، الخط الرئيسي، السحب، تغذية البلدية
  const pipes = g();
  const P = {
    riser: 'M370 330 V180', f0: 'M370 300 H70', f1: 'M370 180 H90',
    main: 'M618 343 V330 H370', suction: 'M640 365 H800 V505', mains: 'M1000 360 H880 V425',
  };
  for (const d of Object.values(P)) add(pipes, 'path', { d, class: 'bz-pipe' });
  const flows = {};
  for (const [k, d] of Object.entries(P)) flows[k] = add(pipes, 'path', { d, class: 'bz-flow' });

  // الحنفيات
  const taps = {};
  for (const x of TAPS) {
    const y = FLOOR_Y[x.floor], cx = TAP_X[x.id];
    const tg = add(svg, 'g', { class: 'bz-tap', tabindex: 0, role: 'button', 'aria-label': x.name });
    add(tg, 'line', { x1: cx, x2: cx, y1: y, y2: y + 14, stroke: 'var(--ink-2)', 'stroke-width': 4 });
    add(tg, 'rect', { x: cx - 12, y: y + 12, width: 24, height: 9, rx: 2, fill: 'var(--sheet)', stroke: 'var(--ink)' });
    add(tg, 'line', { x1: cx + 8, x2: cx + 8, y1: y + 22, y2: y + 46, class: 'bz-stream' });
    label(tg, cx, y + 60, x.name, { 'font-size': 11 });
    add(tg, 'rect', { x: cx - 30, y: y - 6, width: 60, height: 74, fill: 'transparent' });
    tg.addEventListener('click', () => onTap(x.id));
    tg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(x.id); } });
    taps[x.id] = tg;
  }

  // خزان الضغط بالغشاء
  const tk = g();
  add(tk, 'line', { x1: 440, x2: 440, y1: 318, y2: 330, stroke: 'var(--ink-2)', 'stroke-width': 4 });
  add(tk, 'rect', { x: 410, y: 214, width: 60, height: 104, rx: 22, fill: 'var(--sheet)', stroke: 'var(--ink)', 'stroke-width': 1.5 });
  const tankWater = add(tk, 'rect', { x: 412, y: 316, width: 56, height: 0, fill: 'var(--water-bg)' });
  const membrane = add(tk, 'line', { x1: 414, x2: 466, y1: 316, y2: 316, stroke: 'var(--water)', 'stroke-width': 2 });
  label(tk, 440, 206, t('خزان الضغط'));
  const tankTxt = num(tk, 440, 250, { 'font-size': 11 });

  // صمام عدم رجوع
  const cv = g();
  add(cv, 'circle', { cx: 590, cy: 330, r: 9, fill: 'var(--sheet)', stroke: 'var(--ink)' });
  add(cv, 'path', { d: 'M584 336 L596 324', stroke: 'var(--ink)' });
  label(cv, 590, 316, t('عدم رجوع'), { 'font-size': 10 });

  // مقياس الضغط
  const ga = g();
  add(ga, 'line', { x1: 530, x2: 530, y1: 330, y2: 300, stroke: 'var(--ink-2)', 'stroke-width': 3 });
  add(ga, 'circle', { cx: 530, cy: 280, r: 22, fill: 'var(--sheet)', stroke: 'var(--ink)', 'stroke-width': 1.5 });
  const needle = add(ga, 'line', { x1: 530, y1: 280, x2: 530, y2: 262, stroke: 'var(--fault)', 'stroke-width': 2 });
  const gaTxt = num(ga, 530, 296, { 'font-size': 9 });
  label(ga, 530, 250, t('مقياس الضغط'), { 'font-size': 10 });

  // مفتاح الضغط ولوحة الكهرباء
  const sw = g();
  add(sw, 'line', { x1: 490, x2: 490, y1: 330, y2: 300, stroke: 'var(--ink-2)', 'stroke-width': 3 });
  add(sw, 'rect', { x: 470, y: 276, width: 40, height: 24, fill: 'var(--sheet)', stroke: 'var(--ink)' });
  const swTxt = num(sw, 490, 292, { 'font-size': 10, 'font-weight': 600 });
  label(sw, 470, 362, t('مفتاح الضغط'), { 'font-size': 10 });
  const panel = g();
  add(panel, 'rect', { x: 700, y: 200, width: 86, height: 56, fill: 'var(--sheet)', stroke: 'var(--ink)' });
  const led = add(panel, 'circle', { cx: 720, cy: 228, r: 6, fill: 'var(--ink-3)' });
  label(panel, 755, 232, '220 V', { direction: 'ltr', 'font-size': 11 });
  label(panel, 743, 192, t('لوحة الكهرباء'), { 'font-size': 11 });
  add(panel, 'path', { d: 'M700 240 H600 V276 M600 276 H510 M743 256 V350', fill: 'none', stroke: 'var(--ink-3)', 'stroke-dasharray': '4 4' });

  // المضخة
  const pump = add(svg, 'g', { class: 'bz-motor' });
  add(pump, 'rect', { x: 500, y: 388, width: 170, height: 8, fill: 'var(--hatch)' });
  add(pump, 'rect', { x: 520, y: 346, width: 78, height: 40, rx: 6, fill: 'var(--sheet)', stroke: 'var(--ink)', 'stroke-width': 1.5 });
  add(pump, 'circle', { cx: 618, cy: 365, r: 21, fill: 'var(--sheet)', stroke: 'var(--ink)', 'stroke-width': 1.5 });
  const imp = add(pump, 'path', { d: 'M618 349 V381 M602 365 H634 M607 354 L629 376 M629 354 L607 376', stroke: 'var(--ink-2)' });
  const pumpTxt = label(pump, 580, 420, '', { 'font-size': 12, fill: 'var(--ink)' });

  // الخزان الأرضي والعوامة
  const gt = g();
  add(gt, 'rect', { x: 740, y: 410, width: 180, height: 112, fill: 'var(--sheet)', stroke: 'var(--ink)', 'stroke-width': 1.5 });
  const gWater = add(gt, 'rect', { x: 742, y: 520, width: 176, height: 0, fill: 'var(--water-bg)' });
  add(gt, 'path', { d: 'M792 505 h16 l-8 10 z', fill: 'var(--ink-2)' });
  add(gt, 'circle', { cx: 880, cy: 432, r: 7, fill: 'var(--sheet)', stroke: 'var(--ink)' });
  label(gt, 830, 536, t('الخزان الأرضي'), { 'font-size': 11 });
  label(gt, 960, 350, t('تغذية البلدية'), { 'font-size': 11 });
  const gTxt = num(gt, 860, 470);
  const liftTxt = label(gt, 690, 470, '', { direction: 'ltr', 'font-size': 11 });

  return { flows, taps, tankWater, membrane, tankTxt, needle, gaTxt, swTxt, led, pump, imp, pumpTxt, gWater, gTxt, liftTxt, dash: 0 };
}

export function updateScene(V, s, M, S, dtReal) {
  const fmt = (v, d = 1) => v.toFixed(d);
  // الحنفيات
  for (const [id, gEl] of Object.entries(V.taps)) gEl.classList.toggle('open', !!s.taps[id]), gEl.setAttribute('aria-pressed', String(!!s.taps[id]));
  // جريان الماء: يتحرك الخط المتقطع بسرعة تناسب التدفق
  V.dash -= dtReal * 40;
  const flowing = { main: S.qPump > 0.2, suction: S.qPump > 0.2, riser: S.qHouse > 0.2, f1: Object.entries(s.taps).some(([k, v]) => v && (k === 'shower' || k === 'sink')) && S.qHouse > 0.2,
    f0: Object.entries(s.taps).some(([k, v]) => v && !(k === 'shower' || k === 'sink')) && S.qHouse > 0.2, mains: s.mainsOpen && S.ground < 0.95 };
  for (const [k, el] of Object.entries(V.flows)) { el.classList.toggle('on', !!flowing[k]); el.style.strokeDashoffset = V.dash; }
  // خزان الضغط
  const frac = Math.min(1, S.Vw / M.tank.V), h = 100 * frac;
  V.tankWater.setAttribute('y', 316 - h); V.tankWater.setAttribute('height', h);
  V.membrane.setAttribute('y1', 316 - h); V.membrane.setAttribute('y2', 316 - h);
  V.tankTxt.textContent = s.tankL > 0 ? fmt(S.Vw) + ' / ' + s.tankL + ' L' : t('بدون خزان');
  // المقياس: 0–6 بار على 240°
  const a = (-120 + 240 * Math.min(S.p, 6) / 6) * Math.PI / 180;
  V.needle.setAttribute('x2', 530 + 18 * Math.sin(a)); V.needle.setAttribute('y2', 280 - 18 * Math.cos(a));
  V.gaTxt.textContent = fmt(S.p, 1);
  V.swTxt.textContent = S.on ? 'ON' : 'OFF';
  V.led.setAttribute('fill', S.tripped || S.dry ? 'var(--fault)' : S.on ? 'var(--ok)' : 'var(--ink-3)');
  V.pump.classList.toggle('run', S.on && !S.tripped);
  V.pumpTxt.textContent = M.pump.model + ' · ' + M.pump.kw + ' kW';
  const lvl = Math.max(0, Math.min(1, S.ground)) * 108;
  V.gWater.setAttribute('y', 520 - lvl); V.gWater.setAttribute('height', lvl);
  V.gTxt.textContent = Math.round(S.ground * 100) + '%';
  V.liftTxt.textContent = t('رفع السحب {0} م', [fmt(S.lift || s.lift)]);
}
