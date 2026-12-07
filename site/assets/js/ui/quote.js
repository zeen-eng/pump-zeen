// طلب عرض سعر: نموذج قصير يُرسل ملخص التصميم إلى مالك الموقع بالبريد (عبر /api/quote في الـ Worker)
import { el } from '../core/dom.js';
import { openDialog, closeDialog, toast } from './common.js';
import { reportText } from './analysis.js';
import { t, lang } from '../i18n/index.js';

const CONTACT = 'zeen.sa@outlook.com';
const ERR = {
  not_configured: () => t('خدمة الطلبات غير مفعّلة بعد. راسلنا مباشرة على {0}.', [CONTACT]),
  rate: () => t('أرسلت عدة طلبات خلال ساعة. انتظر قليلاً أو راسلنا على {0}.', [CONTACT]),
  invalid: () => t('اكتب اسمك وبريداً إلكترونياً صحيحاً.'),
  too_fast: () => t('انتظر ثانيتين ثم أرسل.'),
};

export function openQuote(s, R, { email = '', name = '' } = {}) {
  const opened = Date.now();
  const field = (label, input) => el('div', { class: 'field' }, el('label', { for: input.id, text: label }), input);
  const nameI = el('input', { class: 'input', id: 'q-name', maxlength: 80, autocomplete: 'name', value: name, required: true });
  const emailI = el('input', { class: 'input', id: 'q-email', type: 'email', maxlength: 200, autocomplete: 'email', dir: 'ltr', value: email, required: true });
  const phoneI = el('input', { class: 'input', id: 'q-phone', type: 'tel', maxlength: 30, autocomplete: 'tel', dir: 'ltr', lang: 'en' });
  const cityI = el('input', { class: 'input', id: 'q-city', maxlength: 60, autocomplete: 'address-level2' });
  const notesI = el('textarea', { class: 'input', id: 'q-notes', maxlength: 1500, rows: 3 });
  const trap = el('input', { name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', class: 'hp' });
  const msg = el('p', { class: 'small', role: 'status' });
  const send = el('button', { class: 'btn primary wide', type: 'submit', text: t('أرسل الطلب') });
  const summary = reportText(s, R);

  const form = el('form', { novalidate: true },
    el('p', { class: 'muted small', text: t('نرسل ملخص تصميمك (المضخة والمواسير ونقطة التشغيل) مع بياناتك، ونرد عليك بالبريد بعرض سعر للمضخة والمواسير والقطع.') }),
    field(t('الاسم'), nameI), field(t('البريد الإلكتروني'), emailI), field(t('الجوال (اختياري)'), phoneI),
    field(t('المدينة'), cityI), field(t('ملاحظات (اختياري)'), notesI), trap,
    el('details', { class: 'small' }, el('summary', { text: t('ما سيُرسل من التصميم') }), el('pre', { class: 'quote-sum', dir: 'auto', text: summary })),
    send, msg,
    el('p', { class: 'muted small' }, el('span', { text: t('بإرسال الطلب توافق على ') }), el('a', { href: 'privacy.html', target: '_blank', text: t('سياسة الخصوصية') })));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!nameI.value.trim() || !emailI.validity.valid || !emailI.value) { msg.className = 'small bad'; msg.textContent = ERR.invalid(); return; }
    send.disabled = true; msg.className = 'small'; msg.textContent = t('جارٍ الإرسال…');
    try {
      const r = await fetch('/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        name: nameI.value, email: emailI.value, phone: phoneI.value, city: cityI.value, notes: notesI.value,
        website: trap.value, elapsed: Date.now() - opened, lang, summary }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((ERR[d.error] || (() => t('تعذّر الإرسال الآن. راسلنا مباشرة على {0}.', [CONTACT])))());
      closeDialog(); toast(t('وصل طلبك. أرسلنا نسخة إلى بريدك وسنرد عليك قريباً.'));
    } catch (err) {
      msg.className = 'small bad'; msg.textContent = err.message || t('تعذّر الإرسال الآن. راسلنا مباشرة على {0}.', [CONTACT]);
    } finally { send.disabled = false; }
  });
  openDialog({ title: t('اطلب عرض سعر'), sub: R.pump.model, body: form });
  nameI.focus();
}
