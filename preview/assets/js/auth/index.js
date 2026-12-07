// نسخة المعاينة داخل Claude فقط (لا تُنشر على النطاق): الدخول بحساب Claude والحفظ في مساحة خاصة.
// tools/build-preview.sh ينسخ هذا الملف فوق site/assets/js/auth/index.js
import { CONFIG } from '../config.js';
import { claudeAuth, claudeDesigns } from './claude.js';
import { t } from '../i18n/index.js';

const AUTO = 'pz.autologin';

// بوابة دخول تُبنى عند الحاجة، وتنتهي بإرجاع المستخدم
function gate() {
  return new Promise(resolve => {
    const box = document.createElement('section');
    box.className = 'auth gate';
    box.innerHTML = '<div class="auth-card"><a class="brand" href="#" aria-label="ZeenPumps"><span data-logo></span>ZeenPumps</a>'
      + '<h1></h1><p class="muted"></p><button class="btn primary wide"></button><p class="small muted" role="status"></p></div>';
    const [h, p, b, m] = [box.querySelector('h1'), box.querySelector('p.muted'), box.querySelector('button'), box.querySelector('[role=status]')];
    h.textContent = t('ادخل إلى المصمم');
    p.textContent = t('الدخول بحسابك في Claude. تصاميمك في مساحة خاصة لا يقرؤها غيرك.');
    b.textContent = t('تسجيل الدخول');
    document.body.prepend(box);
    const go = async () => {
      b.disabled = true; m.textContent = t('جارٍ التحقق من هويتك…');
      try { const u = await claudeAuth.signIn(); box.remove(); resolve(u); }
      catch (e) { m.textContent = e.message; } finally { b.disabled = false; }
    };
    b.addEventListener('click', go);
    let auto = false; try { auto = sessionStorage.getItem(AUTO) === '1'; sessionStorage.removeItem(AUTO); } catch {}
    if (auto) go();
  });
}

export const auth = {
  ...claudeAuth,
  designs: claudeDesigns,
  canPrint: false,
  async init() { return claudeAuth.user() || gate(); },
  beforeReload() { try { sessionStorage.setItem(AUTO, '1'); } catch {} },
  async afterSignOut() { location.reload(); },
};

export function watchIdle(onTimeout) {
  let tm;
  const reset = () => { clearTimeout(tm); tm = setTimeout(onTimeout, CONFIG.idleMinutes * 60e3); };
  ['pointerdown', 'keydown', 'pointermove', 'touchstart', 'scroll'].forEach(e => addEventListener(e, reset, { passive: true }));
  reset();
  return () => clearTimeout(tm);
}
export async function requireUser() { return auth.init(); }
