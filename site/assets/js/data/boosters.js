// مضخات الضغط المنزلي (مع خزان ضغط ومفتاح ضغط)
// PK: مضخات بدافع طرفي (peripheral) من ملف Pedrollo الرسمي 60 Hz. الملف الرسمي 60 Hz يغطي PKm 65 وPKm 80 فقط.
// المنحنى: [تدفق لتر/دقيقة، ضاغط م] عند HS = 0 م، 3450 لفة/د. maxBar: أقصى ضغط تشغيل من الملف نفسه.
import { t } from '../i18n/index.js';
import { byId } from './pumps.js';

export const PK_SOURCE = {
  title: 'Pedrollo PK — Datasheet 60 Hz',
  url: 'https://www.pedrollo.com/wp-content/uploads/schede-tecniche/EN/PK_EN-datasheet_60Hz.pdf',
  publisher: t('Pedrollo S.p.A. — الموقع الرسمي'),
};

const PK = [
  { id: 'pkm65', model: 'PKm 65', type: 'peripheral', kw: 0.55, src: 'pk60', maxLift: 8, maxBar: 6, tMax: 60, ports: '1" × 1"', amps: 5.8,
    curve: [[0,55],[5,50],[10,45.5],[15,40.5],[20,36],[25,31],[30,27],[35,22],[40,17],[50,8]] },
  { id: 'pkm80', model: 'PKm 80', type: 'peripheral', kw: 0.75, src: 'pk60', maxLift: 8, maxBar: 7, tMax: 60, ports: '1" × 1"', amps: 6.5,
    curve: [[0,70],[5,66],[10,61],[15,56],[20,51],[25,46],[30,41],[35,36.5],[40,31],[50,22]] },
];

// تُستخدم أيضاً مضخات الكتالوج الرئيسي الشائعة مع خزان الضغط
export const BOOSTERS = [...PK, ...['jswm2c', 'jswm2b', 'cpm610', 'cpm620'].map(byId).filter(Boolean)];
export const boosterById = id => BOOSTERS.find(p => p.id === id) || BOOSTERS[0];

// نقاط الاستخدام: التدفق الاسمي (لتر/دقيقة) عند ضغط 2 بار عند الحنفية، والدور (0 أرضي، 1 أول)
export const TAPS = [
  { id: 'kitchen', name: t('حنفية المطبخ'), q: 8, floor: 0 },
  { id: 'washer', name: t('الغسالة'), q: 8, floor: 0 },
  { id: 'hose', name: t('خرطوم الحديقة'), q: 16, floor: 0 },
  { id: 'shower', name: t('الدش'), q: 11, floor: 1 },
  { id: 'sink', name: t('مغسلة الدور الأول'), q: 6, floor: 1 },
];

export const TANK_SIZES = [0, 8, 24, 50, 100]; // لتر؛ 0 = بدون خزان ضغط
