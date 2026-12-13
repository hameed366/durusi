// تعيين المدير الأول بصلاحية خادمية (Custom Claim) عبر Firebase Admin SDK.
// يُشغَّل من بيئة موثوقة يملكها المالك فقط (جهازه أو Cloud Shell). لا يوضع مفتاح حساب الخدمة في المستودع أبداً.
// الاستخدام:  GOOGLE_APPLICATION_CREDENTIALS=/path/key.json node scripts/set-admin-claim.mjs aboabd366@gmail.com
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
const email = process.argv[2];
if (!email) { console.error('اكتب البريد: node scripts/set-admin-claim.mjs email'); process.exit(1); }
initializeApp({ credential: applicationDefault(), projectId: 'durusi-8ad89' });
const u = await getAuth().getUserByEmail(email);
if (!u.emailVerified) { console.error('البريد غير موثّق، لن يُمنح صلاحية.'); process.exit(2); }
await getAuth().setCustomUserClaims(u.uid, { admin: true });
console.log('تم منح claim admin للمستخدم', u.uid, '— يحتاج المستخدم تسجيل خروج ودخول (أو تجديد الرمز).');
