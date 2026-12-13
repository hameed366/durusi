// اختبارات منطق نقيّة (بدون متصفح): بنك الأسئلة، التقارير، الاستيراد، المشغّل، مزوّدو الفيديو
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const mod = fs.readFileSync('modules.js', 'utf8');
const app = fs.readFileSync('app.js', 'utf8');
const embed = app.slice(app.indexOf('function embedOf'), app.indexOf('const esc='));
const ctx = vm.createContext({
  window: { addEventListener() {}, vAccount: () => '' }, document: { addEventListener() {} },
  subjectsFor: g => ['math', 'arabic'], accessOf: u => (u && u.active ? 'on' : 'off'), teacherGrades: () => [10], parseCk: ck => ({ g: +ck.split('_')[0].slice(1), sid: ck.split('_')[1] }),
  ME: { subjects: ['g10_math'] }, isAdmin: () => false, SUBJ: {}, GRADES: [10], PL: null, V: {}, ADM: {}, console, URL,
});
vm.runInContext(embed + '\n' + mod.replace(/^const _vAccountBase.*$/m, ''), ctx);
const pdfsrc = fs.readFileSync('pdfimport.js', 'utf8');
ctx.siteLink = x => x; ctx.BKI = {}; ctx.render = () => {}; ctx.esc = s => s; ctx.sheet = () => {};
vm.runInContext(pdfsrc, ctx);
const f = n => ctx[n] || vm.runInContext(n, ctx);

test('embedOf: يتعرّف على صيغ يوتيوب وVimeo وDrive وmp4 ويرفض غيرها', () => {
  const e = f('embedOf');
  assert.equal(e('https://youtu.be/abcdefghijk').k, 'yt');
  assert.equal(e('https://www.youtube.com/watch?v=abcdefghijk&t=5').id, 'abcdefghijk');
  assert.equal(e('https://youtube.com/shorts/abcdefghijk').k, 'yt');
  assert.equal(e('https://m.youtube.com/embed/abcdefghijk').k, 'yt');
  assert.ok(/enablejsapi=1/.test(e('https://youtu.be/abcdefghijk').src));
  assert.equal(e('https://vimeo.com/123456789').k, 'vm');
  assert.equal(e('https://player.vimeo.com/video/123456789').src.startsWith('https://player.vimeo.com/video/123456789'), true);
  assert.equal(e('https://drive.google.com/file/d/1AbC_dEf/view?usp=sharing').k, 'drive');
  assert.equal(e('https://cdn.example.com/v/lesson.mp4?token=1').k, 'file');
  assert.equal(e('https://example.com/page'), null);
  assert.equal(e('javascript:alert(1)'), null);
  assert.equal(e('not a url'), null);
});
test('قدرات المزوّدين: لا ندّعي ترجمة/جودة إلا لـ mp4، ولا تحكّم في Drive', () => {
  const C = f('PCAPS');
  assert.equal(C.file.cc && C.file.quality, 1);
  assert.equal(C.yt.cc, 0); assert.equal(C.yt.quality, 0); assert.equal(C.vm.cc, 0);
  assert.ok(Object.values(C.drive).every(v => v === 0));
});
test('الفصول الزمنية: أرقام هندية، ساعات، ترتيب، وتجاهل السطور الخاطئة', () => {
  const r = f('parseChapters')('١:٣٠ الفكرة\n٠:٠٠ مقدمة\nخطأ\n1:02:03 ختام');
  assert.deepEqual(JSON.parse(JSON.stringify(r)), [{ sec: 0, title: 'مقدمة' }, { sec: 90, title: 'الفكرة' }, { sec: 3723, title: 'ختام' }]);
});
test('جودات mp4: روابط http(s) فقط', () => {
  const r = f('parseQuals')('720p=https://a/b.mp4\nbad\n480p=ftp://x\n360p=javascript:1');
  assert.equal(r.length, 1); assert.equal(r[0].label, '720p');
});
test('Vimeo postMessage: تسجيل الأحداث، الاستئناف، الوقت، الانتهاء', () => {
  const sent = [], got = []; const P = { post: m => sent.push(m), resume: 42, onTime: (t, d) => got.push([t, d]), onEnd: () => got.push('end') };
  const h = f('vimeoHandle');
  h(P, { event: 'ready' }); h(P, { event: 'timeupdate', data: { seconds: 5.5, duration: 60 } }); h(P, { event: 'ended' });
  assert.ok(sent.some(m => m.method === 'setCurrentTime' && m.value === 42));
  assert.ok(sent.some(m => m.method === 'addEventListener' && m.value === 'timeupdate'));
  assert.deepEqual(got, [[5.5, 60], 'end']);
});
const Q = (o = {}) => ({ q: 'س', options: ['أ', 'ب'], answer: 0, difficulty: 'easy', ...o });
test('validQuestion يطابق قواعد Firestore', () => {
  const v = f('validQuestion');
  assert.equal(v(Q()), '');
  assert.notEqual(v(Q({ answer: 2 })), ''); assert.notEqual(v(Q({ options: ['أ'] })), '');
  assert.notEqual(v(Q({ difficulty: 'x' })), ''); assert.notEqual(v(Q({ q: ' ' })), ''); assert.notEqual(v(Q({ options: ['أ', ''] })), '');
  assert.notEqual(v(Q({ options: Array(7).fill('a') })), '');
});
test('الاستيراد الجماعي: سطور صالحة وأخطاء مُبلَّغ عنها برقم السطر', () => {
  const r = f('parseBulk')('ما ٢+٢؟ | ٣ | ٤ | ٥ | 2 | سهل | جمع\nخطأ\nس | أ | ب | ٢ | hard\nس | أ | ب | 5 | easy');
  assert.equal(r.ok.length, 2); assert.equal(r.ok[0].answer, 1); assert.equal(r.ok[0].difficulty, 'easy'); assert.equal(r.ok[1].answer, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(r.errors.map(e => e.line))), [2, 4]);
});
test('تصنيف بنك الأسئلة: فصل/وحدة/درس/صعوبة/دولة/منهج/بحث', () => {
  const L = [{ semester: 1, unit: 'u1', lesson: 'l1', difficulty: 'easy', country: 'KW', curriculum: 'MOE', q: 'جمع' }, { semester: 2, unit: 'u2', lesson: 'l2', difficulty: 'hard', country: 'KW', curriculum: 'MOE', q: 'طرح' }];
  const F = f('filterBank');
  assert.equal(F(L, {}).length, 2); assert.equal(F(L, { sem: 2 }).length, 1); assert.equal(F(L, { unit: 'u1' }).length, 1);
  assert.equal(F(L, { lesson: 'l2' })[0].q, 'طرح'); assert.equal(F(L, { diff: 'easy' }).length, 1); assert.equal(F(L, { country: 'SA' }).length, 0);
  assert.equal(F(L, { curriculum: 'MOE', q: 'جمع' }).length, 1);
});
test('التصحيح التلقائي والتغذية الراجعة والدروس الضعيفة', () => {
  const g = f('gradeAnswer'); assert.equal(g({ answer: 1 }, 1), true); assert.equal(g({ answer: 1 }, 0), false); assert.equal(g({ answer: 0 }, null), false);
  assert.match(f('feedbackFor')(4, 4), /ممتاز/); assert.match(f('feedbackFor')(1, 4), /مراجعة/);
  const w = f('weakLessons')([{ grade: 10, subject: 'math', wrongLessons: ['a', 'b'] }, { grade: 10, subject: 'math', wrongLessons: ['a'] }, { grade: 9, subject: 'math', wrongLessons: ['z'] }], 10);
  assert.equal(w[0].lesson, 'a'); assert.equal(w[0].n, 2); assert.ok(!w.some(x => x.lesson === 'z'));
});
test('pickQuestions: عدد صحيح بلا تكرار', () => {
  const r = f('pickQuestions')([1, 2, 3, 4, 5], 3); assert.equal(r.length, 3); assert.equal(new Set(r).size, 3);
});
test('تقرير ولي الأمر: يعدّ الصف المطلوب فقط ويحسب النسب', () => {
  const r = f('childReport')(10, { done: { '10|math-1': 1, '10|math-2': 1, '9|math-9': 1 }, pos: { '10|math-3': 5, '10|math-1': 7 }, practiceLog: [{ grade: 10, score: 1, total: 2 }, { grade: 9, score: 2, total: 2 }] }, { math: 4 });
  assert.equal(r.doneCount, 2); assert.equal(r.startedCount, 1); assert.equal(r.avg, 50); assert.equal(r.pct.math, 50);
});
test('الإحصائيات: نطاق المعلم يستبعد الصفوف والمواد الأخرى، ولا يدخل غير الطلاب', () => {
  const users = [{ uid: 'a', role: 'student', grade: 10, name: 'أ', email: 'a@x', active: true }, { uid: 'b', role: 'student', grade: 9 }, { uid: 't', role: 'teacher', grade: 10 }];
  const prog = { a: { done: { '10|math-1': 1, '10|arabic-1': 1 }, pos: {}, practiceLog: [{ grade: 10, subject: 'arabic', score: 1, total: 1 }] }, b: { done: { '9|math-1': 1 } } };
  const all = f('buildStats')(users, prog, {});
  assert.equal(all.total, 2); assert.equal(all.rows.find(r => r.uid === 'a').done, 2);
  const sc = f('buildStats')(users, prog, { grades: new Set([10]), subjects: new Set(['math']) });
  assert.equal(sc.total, 1); assert.equal(sc.rows[0].done, 1); assert.equal(sc.rows[0].attempts, 0);
});
test('CSV: حماية من حقن الصيغ وتهريب الفواصل والاقتباس', () => {
  const c = f('csvCell'); assert.equal(c('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"'); assert.equal(c('a,b'), '"a,b"'); assert.equal(c('عادي'), 'عادي'); assert.equal(c('-1'), "'-1");
});
test('استيراد الكتب: وحدات/دروس/فقرات من علامات # أو كلمات الوحدة/الدرس', () => {
  const u = f('parseBook')('# الوحدة الأولى\n## الدرس الأول\nسطر أ\nسطر ب\n\nفقرة ثانية\nالدرس الثاني\nنص\nالوحدة الثانية\nمقدمة بلا درس');
  assert.equal(u.length, 2); assert.equal(u[0].lessons.length, 2); assert.deepEqual(JSON.parse(JSON.stringify(u[0].lessons[0].paras)), ['سطر أ سطر ب', 'فقرة ثانية']);
  assert.equal(u[1].lessons[0].title, 'مقدمة');
  assert.equal(f('parseBook')('').length, 0);
});
test('كود الربط: ٨ خانات من أبجدية بلا حروف ملتبسة', () => {
  const c = ctx.newParentCode ? ctx : null; // crypto غير متاح في vm → نمرّره
  ctx.crypto = globalThis.crypto; const code = f('newParentCode')('uid123abcdef');
  assert.match(code, /^uid123abcdef[.][A-HJ-KM-NP-Z2-9]{8}$/); assert.notEqual(code, f('newParentCode')('uid123abcdef'));
  const n = f('normPCode'); assert.equal(n(' ' + code + ' '), code); assert.equal(n('https://x.io/?pc=' + code), code); assert.equal(n('ABCDEFGH'), ''); assert.equal(n('a.b'), '');
});

const IT = (s, x, y, h, w = 40) => ({ str: s, transform: [h, 0, 0, h, x, y], height: h, width: w });
test('PDF: صفوف عربية تُرتَّب يمين→يسار وتُدمج الكلمات في سطر واحد', () => {
  const r = f('pdfRows')([IT('الأولى', 300, 700, 12), IT('الوحدة', 400, 700, 12), IT('نص', 300, 650, 12)], 800);
  assert.equal(r.length, 2); assert.equal(r[0].text, 'الوحدة الأولى'); assert.equal(r[0].ar, true);
});
test('PDF: صفوف لاتينية تُرتَّب يسار→يمين', () => {
  const r = f('pdfRows')([IT('World', 100, 700, 12, 30), IT('Hello', 40, 700, 12, 30)], 800);
  assert.equal(r[0].text, 'Hello World');
});
test('PDF: العناوين بحجم الخط (# وحدة، ## درس) وفقرات بالفراغ، وحذف رقم الصفحة', () => {
  const rows = [{ y: 750, h: 30, text: 'الوحدة الأولى' }, { y: 700, h: 20, text: 'الدرس الأول' }, { y: 660, h: 12, text: 'فقرة أولى سطر 1.' }, { y: 646, h: 12, text: 'سطر 2.' }, { y: 600, h: 12, text: 'فقرة ثانية.' }, { y: 20, h: 10, text: '٢٣' }];
  const md = f('rowsToMarkup')([{ rows, H: 800 }]);
  assert.equal(md.split('\n').filter(Boolean).join('|'), '# الوحدة الأولى|## الدرس الأول|فقرة أولى سطر 1.|سطر 2.|فقرة ثانية.');
});
test('PDF: كشف الصفحات المصوّرة/المفككة', () => {
  const q = f('pdfTextQuality'); assert.equal(q(''), 'empty'); assert.equal(q('عدد قليل'), 'empty');
  assert.equal(q('هذا نص عربي طويل بما يكفي ليعدّ نصًا صالحًا للاستخراج من الكتاب'), 'ok');
  assert.equal(q('ﻻﻷﻹﺎﺑﺎﺑﺎﺑﺎﺑﺎﺑﺎﺑﺎﺑﺎﺑﺎﺑﺎﺑﺎﺑﺎﺑﺎﺑﺎﺑ'), 'visual');
});
test('PDF: تطبيع أشكال العرض وإلصاق التشكيل', () => {
  assert.equal(f('normPdfText')('ﺍﻟﻮﺣﺪﺓ'), 'الوحدة'); assert.equal(f('normPdfText')('صي ًفا'), 'صيًفا');
});
test('PDF: الحدود الأمنية الثابتة', () => {
  assert.ok(pdfsrc.includes('isEvalSupported:false')); assert.ok(f('PDFLIM').bytes <= 100e6 && f('PDFLIM').pages <= 600);
});
