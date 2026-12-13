// تعيين المدير بصلاحية خادمية (Custom Claim) عبر Firebase Admin SDK.
// أمان: لا يوجد مشروع افتراضي، ويجب تحديد البيئة صراحة. الإنتاج يتطلب علامة تأكيد إضافية.
// لا يقرأ المفاتيح من المستودع: الاعتماد من بيئة المالك فقط (ADC أو GOOGLE_APPLICATION_CREDENTIALS خارج المستودع).
//   معاينة:  node scripts/set-admin-claim.mjs --env=preview --email=aboabd366+preview@gmail.com
//   إنتاج:   node scripts/set-admin-claim.mjs --env=prod --email=aboabd366@gmail.com --confirm-prod=durusi-8ad89
import fs from 'node:fs';
const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=').slice(1).join('=');
const PROJECTS = { prod: 'durusi-8ad89', preview: process.env.DUROSI_PREVIEW_PROJECT || '' };
const env = arg('env'), email = arg('email').toLowerCase();
const fail = (m, c = 1) => { console.error('✖ ' + m); process.exit(c); };
if (!PROJECTS.hasOwnProperty(env)) fail('حدّد --env=preview أو --env=prod');
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail('بريد غير صالح');
const projectId = PROJECTS[env];
if (!projectId) fail('معرّف مشروع المعاينة غير مضبوط: صدّر DUROSI_PREVIEW_PROJECT=<project-id>');
if (env === 'preview' && projectId === PROJECTS.prod) fail('مشروع المعاينة لا يجوز أن يساوي الإنتاج');
if (env === 'prod' && arg('confirm-prod') !== PROJECTS.prod) fail(`الإنتاج يتطلب --confirm-prod=${PROJECTS.prod}`);
const cred = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (cred) { try { const k = JSON.parse(fs.readFileSync(cred, 'utf8')); if (k.project_id && k.project_id !== projectId) fail(`المفتاح لمشروع ${k.project_id} لا ${projectId}`); } catch (e) { fail('تعذّرت قراءة ملف الاعتماد'); } }
const { initializeApp, applicationDefault } = await import('firebase-admin/app');
const { getAuth } = await import('firebase-admin/auth');
initializeApp({ credential: applicationDefault(), projectId });
const u = await getAuth().getUserByEmail(email).catch(() => fail('المستخدم غير موجود في ' + projectId));
if (!u.emailVerified) fail('البريد غير موثّق، لن تُمنح الصلاحية', 2);
await getAuth().setCustomUserClaims(u.uid, { ...(u.customClaims || {}), admin: true });
console.log(`✔ admin=true للمستخدم ${u.uid} في ${projectId}. يلزم تسجيل خروج ودخول لتجديد الرمز.`);
