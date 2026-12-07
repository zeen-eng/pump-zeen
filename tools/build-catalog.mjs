// يكتب نسخة HTML ثابتة من الكتالوج داخل site/catalog.html (بين علامتي static)
// لتقرأها محركات البحث بلا جافاسكربت؛ catalog.js يستبدلها عند التحميل بالنسخة التفاعلية.
// شغّله بعد أي تعديل على data/pumps.js:  node tools/build-catalog.mjs
import { readFileSync, writeFileSync } from 'node:fs';
Object.defineProperty(globalThis, 'navigator', { value: { language: 'en' }, configurable: true });
const { PUMPS, PUMP_TYPES, SOURCES } = await import('../site/assets/js/data/pumps.js');

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r = (v, d) => +v.toFixed(d);
let out = '';
for (const [type, T] of Object.entries(PUMP_TYPES)) {
  const pumps = PUMPS.filter(p => p.type === type), src = SOURCES[pumps[0].src];
  out += `<section class="cat-sec" id="t-${type}"><h2>${esc(T.name)}</h2><p class="muted">${esc(T.note)}</p>\n`;
  out += `<p class="small">Source: <a href="${esc(src.url)}" rel="noopener noreferrer">${esc(src.title)}</a> — ${esc(src.publisher)} · ${src.hz} Hz · ${src.rpm} rpm</p>\n`;
  for (const p of pumps) {
    out += `<article class="pump-card" id="${p.id}"><h3>${esc(p.model)}</h3><p class="small muted">${p.kw} kW · ports ${esc(p.ports)} · up to ${p.tMax} °C${p.maxBar ? ' · casing ' + p.maxBar + ' bar' : ''}</p>`;
    out += `<table class="table"><tr><th>Q (m³/h)</th>${p.curve.map(c => `<td>${r(c[0] * 0.06, 2)}</td>`).join('')}</tr><tr><th>H (m)</th>${p.curve.map(c => `<td>${c[1]}</td>`).join('')}</tr></table></article>\n`;
  }
  out += '</section>\n';
}
const file = new URL('../site/catalog.html', import.meta.url);
const html = readFileSync(file, 'utf8');
const A = '<!-- static:start -->', B = '<!-- static:end -->';
const next = html.includes(A)
  ? html.slice(0, html.indexOf(A) + A.length) + '\n' + out + html.slice(html.indexOf(B))
  : html.replace('<div id="list"></div>', `<div id="list">${A}\n${out}${B}</div>`);
writeFileSync(file, next);
console.log('catalog.html: static tables for', PUMPS.length, 'pumps');
