# إجراءات البناء (مُجهَّزة فقط — لم يُنفَّذ أي بناء نهائي)

> لا يُشغَّل أي بناء نهائي قبل موافقة المالك. لا تُوضع مفاتيح توقيع أو أسرار في المستودع. لا تغيير لمعرّفات التطبيقات (Bundle ID / applicationId) ولا لمفاتيح التوقيع الحالية، ولا للأيقونة الملكية المعتمدة، ولا كلمة PRO في الاسم أو الأيقونة.

## 1) الويب / PWA
1. `node scripts/build-env.mjs preview` (أو `prod`) ينتج `dist/` مع `env.js` للبيئة المطلوبة.
2. المعاينة: Firebase Hosting للمشروع `durusi-preview` (workflow `preview-deploy`، يدوي، بعد توفّر `firebaseConfig` وسرّ الخدمة في بيئة GitHub `preview`).
3. الإنتاج (GitHub Pages) **لا يُنشر** إلا بعد موافقة المالك ودمج صريح.
4. تحقق قبل النشر: `npm run test:logic` + `npm run test:rules` + workflow `e2e` أخضر + رفع رقم `CACHE` في `sw.js`.

## 2) Android APK (Capacitor)
- المتطلبات: Node 22، JDK 17، Android SDK، `@capacitor/core/cli/android`.
- الخطوات: `node scripts/build-env.mjs prod` ← `npx cap add android` (مرة واحدة، **بمعرّف التطبيق الحالي نفسه**) ← `npx cap sync android` ← `cd android && ./gradlew assembleRelease`.
- التوقيع: ملف keystore الحالي للمالك يُمرَّر عبر أسرار GitHub (`ANDROID_KEYSTORE_B64`, `ANDROID_KEY_ALIAS`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`) ولا يدخل المستودع. بدون المفتاح يُنتَج APK debug للتجربة فقط.
- مرجع: سير عمل gpt الموجود (`docs/FEATURE_PARITY_MATRIX.md`) يُدمج بدل إنشاء مستودع جديد.

## 3) iPhone — IPA غير موقّع للتثبيت عبر ESign
- يُبنى على `macos-latest` فقط (Xcode لا يعمل على لينكس).
- الخطوات: `node scripts/build-env.mjs prod` ← `npx cap add ios` (بمعرّف الحزمة الحالي) ← `npx cap sync ios` ← `xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release -sdk iphoneos CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" -archivePath build/App.xcarchive archive` ← نسخ `App.app` إلى `Payload/` وضغطه `zip -r durusi-unsigned.ipa Payload`.
- يوقّعه المالك على جهازه بـ ESign بشهادته؛ لا شهادات ولا ملفات provisioning في المستودع.
- يتطلب اختبارًا فعليًا على iPhone: ملء الشاشة، YouTube/Vimeo، تشغيل صوت/فيديو، OCR (ذاكرة).

## ما لم يتحقق بعد
لا يوجد `capacitor.config` ولا مجلدا android/ios في هذا الفرع؛ تُنشأ عند أول بناء بموافقة المالك. لم يُجرَّب أي من المسارين أعلاه فعليًا.
