// يبني حزمة ملفات لبيئة معينة: node scripts/build-env.mjs preview  → dist/ و dist-rules/firestore.rules
// قواعد المعاينة تأخذ بريد المدير الاختباري فقط؛ لا تلمس firestore.rules الخاصة بالإنتاج.
import fs from 'node:fs'; import path from 'node:path';
const env = process.argv[2];
const ADMINS = { prod: 'aboabd366@gmail.com', preview: 'aboabd366+preview@gmail.com', dev: 'admin@dev.test' };
if (!ADMINS[env]) { console.error('البيئة: prod | preview | dev'); process.exit(1); }
const files = ['index.html','styles.css','env.js','i18n.js','data.js','app.js','modules.js','pdfimport.js','sw.js','manifest.json','player.html','privacy.html','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png','favicon-32.png','favicon.ico'];
fs.rmSync('dist', { recursive: true, force: true }); fs.mkdirSync('dist', { recursive: true });
for (const f of files) if (fs.existsSync(f)) fs.copyFileSync(f, path.join('dist', f));
for (const d of ['vendor','assets']) if (fs.existsSync(d)) fs.cpSync(d, path.join('dist', d), { recursive: true });
let rules = fs.readFileSync('firestore.rules', 'utf8');
if (!rules.includes("'aboabd366@gmail.com'")) { console.error('لم أجد بريد المدير في القواعد'); process.exit(2); }
rules = rules.replaceAll("'aboabd366@gmail.com'", `'${ADMINS[env]}'`);
fs.mkdirSync('dist-rules', { recursive: true }); fs.writeFileSync('dist-rules/firestore.rules', rules);
console.log(`بُنيت بيئة ${env}: dist/ و dist-rules/firestore.rules (مدير: ${ADMINS[env]})`);
