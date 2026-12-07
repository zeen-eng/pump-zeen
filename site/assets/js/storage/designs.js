// ═══════════════════════════════════════════════════════════════
// حفظ التصاميم — نفس الواجهة للمزوّدين:
// list() → [{id, name, updated}]   load(id) → object   save(name, data, id?) → id   remove(id)
// ═══════════════════════════════════════════════════════════════
import { auth } from '../auth/index.js';
import { t } from '../i18n/index.js';

const MAX = 60;
const clip = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, MAX) || t('تصميم بدون اسم');

const supa = {
  async list() {
    const rows = await auth.rest('/rest/v1/designs?select=id,name,updated_at&order=updated_at.desc&limit=100');
    return (rows || []).map(r => ({ id: r.id, name: r.name, updated: Date.parse(r.updated_at) }));
  },
  async load(id) {
    const rows = await auth.rest('/rest/v1/designs?select=data&id=eq.' + encodeURIComponent(id));
    return rows?.[0]?.data ?? null;
  },
  async save(name, data, id) {
    if (id) {
      await auth.rest('/rest/v1/designs?id=eq.' + encodeURIComponent(id), { method: 'PATCH', body: { name: clip(name), data } });
      return id;
    }
    const r = await auth.rest('/rest/v1/designs', { method: 'POST', body: { name: clip(name), data }, prefer: 'return=representation' });
    return r?.[0]?.id;
  },
  async remove(id) { await auth.rest('/rest/v1/designs?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }); },
};

// مزوّد دخول آخر (مثل نسخة المعاينة) يستطيع تقديم مخزنه الخاص عبر auth.designs
export const designs = auth.designs || supa;
