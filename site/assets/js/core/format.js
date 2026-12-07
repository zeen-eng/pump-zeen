// تنسيق الأرقام — أرقام لاتينية كما في المخططات الهندسية
const f = d => new Intl.NumberFormat('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const F0 = f(0), F1 = f(1), F2 = f(2);
const safe = (fmt, v) => Number.isFinite(v) ? fmt.format(v) : '—';
export const n0 = v => safe(F0, v);
export const n1 = v => safe(F1, v);
export const n2 = v => safe(F2, v);
export const pct = v => safe(F0, v * 100) + '%';
import { isEn } from '../i18n/index.js';
// التاريخ ميلادي بأرقام لاتينية؛ في العربية تُضاف علامة RLM حتى لا يقلب اتجاه النص ترتيب اليوم والسنة
export const date = t => {
  if (isEn) return new Date(t).toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' });
  const p = Object.fromEntries(new Intl.DateTimeFormat('ar-u-ca-gregory-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' }).formatToParts(new Date(t)).map(x => [x.type, x.value]));
  return '\u200F' + p.day + ' ' + p.month + ' ' + p.year;
};
