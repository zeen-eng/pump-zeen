// مزوّد المعاينة داخل Claude: الهوية من حساب Claude، والحفظ في مساحة خاصة لكل مستخدم
import { t } from '../i18n/index.js';

const MAX = 60;
const clip = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, MAX) || t('تصميم بدون اسم');
let user = null, db = null;

export const claudeAuth = {
  name: 'claude',
  configured: () => !!(window.claude && typeof window.claude.use === 'function'),
  async init() { return user; },
  user: () => user,
  async signIn() {
    const u = await window.claude.use('user');
    if (!u) throw new Error(t('تعذّر التحقق من الهوية. افتح الصفحة من claude.ai وأنت مسجّل الدخول.'));
    const id = await u.id();
    if (!id || typeof id !== 'string') throw new Error(t('تعذّر التحقق من الهوية.'));
    const me = await u.me();
    user = { id, email: '', name: (me && me.name) || t('مهندس') };
    db = await window.claude.use('db');
    return user;
  },
  async signOut() { user = null; db = null; },
  async isAdmin() { return false; },
  db: () => db,
};

export const claudeDesigns = {
  coll() { const u = user; if (!db || !u) throw new Error(t('الحفظ غير متاح في هذا العرض.')); return db.collection('data/users/' + u.id); },
  async list() {
    const q = await this.coll().orderBy('at', 'desc').limit(100).get();
    return q.docs.map(d => { const v = d.data() || {}; return { id: d.id, name: String(v.name || ''), updated: Number(v.at) || 0 }; });
  },
  async load(id) { const d = await this.coll().doc(id).get(); if (!d.exists) return null; try { return JSON.parse(String(d.data().st || '')); } catch { return null; } },
  async save(name, data, id) {
    id = id || 'd' + Date.now().toString(36);
    await this.coll().doc(id).set({ name: clip(name), at: Date.now(), st: JSON.stringify(data) });
    return id;
  },
  async remove(id) { await this.coll().doc(id).delete(); },
};


