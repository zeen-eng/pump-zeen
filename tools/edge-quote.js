
// ── طلب عرض سعر: POST /api/quote → بريد إلى مالك الموقع عبر Brevo، ونسخة تأكيد للعميل ──
// المفتاح سري في إعدادات الـ Worker باسم BREVO_API_KEY (لا يظهر في الكود ولا في المتصفح)
// اختياري: QUOTE_TO (المستلم) و QUOTE_FROM (مرسل موثّق في Brevo)
const QUOTE_TO = 'zeen.sa@outlook.com', QUOTE_FROM = 'no-reply@zeenpumps.com';
const LIMIT_PER_HOUR = 5;
const html = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n);
const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[a-z]{2,}$/i;
const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

async function overLimit(req) {
  const ip = req.headers.get('CF-Connecting-IP') || 'x';
  const key = new Request('https://rate.zeenpumps.internal/quote/' + encodeURIComponent(ip));
  const hit = await caches.default.match(key);
  const n = hit ? Number(await hit.text()) || 0 : 0;
  if (n >= LIMIT_PER_HOUR) return true;
  await caches.default.put(key, new Response(String(n + 1), { headers: { 'Cache-Control': 'max-age=3600' } }));
  return false;
}

async function sendMail(env, msg) {
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(msg),
  });
  if (!r.ok) throw new Error('brevo ' + r.status + ' ' + (await r.text()).slice(0, 200));
}

async function handleQuote(req, env) {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const origin = req.headers.get('Origin');
  if (origin && origin !== 'https://' + CANONICAL) return json({ error: 'origin' }, 403);
  if (!env.BREVO_API_KEY) return json({ error: 'not_configured' }, 503);
  const raw = await req.text();
  if (raw.length > 12000) return json({ error: 'too_large' }, 413);
  let b; try { b = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400); }
  if (b.website) return json({ ok: true });                      // حقل فخ للبرامج الآلية
  if (!(Number(b.elapsed) >= 3000)) return json({ error: 'too_fast' }, 400);
  const f = { name: clip(b.name, 80), email: clip(b.email, 200), phone: clip(b.phone, 30), city: clip(b.city, 60), notes: clip(b.notes, 1500), lang: b.lang === 'ar' ? 'ar' : 'en' };
  const summary = clip(b.summary, 6000);
  if (!f.name || !EMAIL.test(f.email)) return json({ error: 'invalid' }, 400);
  if (await overLimit(req)) return json({ error: 'rate' }, 429);

  const to = env.QUOTE_TO || QUOTE_TO, from = env.QUOTE_FROM || QUOTE_FROM;
  const rows = [['الاسم / Name', f.name], ['البريد / Email', f.email], ['الجوال / Phone', f.phone || '—'], ['المدينة / City', f.city || '—'], ['ملاحظات / Notes', f.notes || '—']]
    .map(r => '<tr><td style="padding:6px 10px;color:#555;white-space:nowrap">' + html(r[0]) + '</td><td style="padding:6px 10px">' + html(r[1]).replace(/\n/g, '<br>') + '</td></tr>').join('');
  const body = '<div style="font-family:Arial,sans-serif;color:#101b25"><h2 style="margin:0 0 12px">طلب عرض سعر جديد — New quote request</h2>'
    + '<table style="border-collapse:collapse;border:1px solid #d9e0e6">' + rows + '</table>'
    + '<h3 style="margin:20px 0 8px">ملخص التصميم / Design summary</h3><pre style="white-space:pre-wrap;background:#f5f7f9;padding:12px;border:1px solid #d9e0e6;font-size:13px">' + html(summary) + '</pre>'
    + '<p style="color:#6b7a87;font-size:12px">رد على هذه الرسالة ليصل ردك إلى العميل مباشرة. Reply to this email to answer the customer.</p></div>';
  const ack = f.lang === 'ar'
    ? '<div dir="rtl" style="font-family:Arial,sans-serif;color:#101b25;text-align:right"><h2>وصلنا طلبك</h2><p>شكراً ' + html(f.name) + '، استلمنا طلب عرض السعر لتصميمك وسنرد عليك على هذا البريد قريباً.</p><pre style="white-space:pre-wrap;background:#f5f7f9;padding:12px;font-size:13px;text-align:left" dir="auto">' + html(summary) + '</pre><p style="color:#6b7a87;font-size:12px">ZeenPumps · zeenpumps.com</p></div>'
    : '<div style="font-family:Arial,sans-serif;color:#101b25"><h2>We received your request</h2><p>Thanks ' + html(f.name) + ', we have your quote request and will reply to this email soon.</p><pre style="white-space:pre-wrap;background:#f5f7f9;padding:12px;font-size:13px" dir="auto">' + html(summary) + '</pre><p style="color:#6b7a87;font-size:12px">ZeenPumps · zeenpumps.com</p></div>';
  try {
    await sendMail(env, { sender: { name: 'ZeenPumps', email: from }, to: [{ email: to }], replyTo: { email: f.email, name: f.name },
      subject: 'طلب عرض سعر — ' + f.name + (f.city ? ' — ' + f.city : ''), htmlContent: body });
    await sendMail(env, { sender: { name: 'ZeenPumps', email: from }, to: [{ email: f.email, name: f.name }], replyTo: { email: to },
      subject: f.lang === 'ar' ? 'استلمنا طلب عرض السعر — ZeenPumps' : 'We received your quote request — ZeenPumps', htmlContent: ack }).catch(() => {});
  } catch (e) {
    console.log('quote mail failed', String(e));
    return json({ error: 'send_failed' }, 502);
  }
  return json({ ok: true });
}
