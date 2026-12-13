import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, addDoc, collection, updateDoc, deleteDoc, query, where, writeBatch, Timestamp, serverTimestamp } from 'firebase/firestore';

const ADMIN = 'aboabd366@gmail.com';
let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-durusi', firestore: { rules: fs.readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
});
after(async () => { await env.cleanup(); });
const ctx = (uid, email, verified) => env.authenticatedContext(uid, { email, email_verified: verified }).firestore();
const seed = (fn) => env.withSecurityRulesDisabled(async (c) => fn(c.firestore()));

test('المدير الموثّق يولّد كوداً', async () => {
  await assertSucceeds(setDoc(doc(ctx('a1', ADMIN, true), 'codes/ABC1'), { grade: 0, usedBy: null, usedAt: null, createdAt: Timestamp.now() }));
});
test('رمز المدير القديم (email_verified=false) يُرفض: هذه هي حالة «ليست لديك صلاحية»', async () => {
  await assertFails(setDoc(doc(ctx('a1', ADMIN, false), 'codes/ABC2'), { grade: 0, usedBy: null }));
});
test('بعد تجديد الرمز (email_verified=true) تنجح نفس العملية', async () => {
  await assertSucceeds(setDoc(doc(ctx('a1', ADMIN, true), 'codes/ABC3'), { grade: 0, usedBy: null }));
});
test('بريد آخر موثّق لا يولّد كوداً', async () => {
  await assertFails(setDoc(doc(ctx('s1', 'student@example.com', true), 'codes/ABC4'), { grade: 0, usedBy: null }));
});
test('غير المسجّل لا يقرأ ولا يكتب', async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, 'content/g10_math')));
  await assertFails(setDoc(doc(db, 'codes/X'), { grade: 0 }));
});
test('الطالب لا يرقّي نفسه إلى مدير أو معلم عند إنشاء حسابه', async () => {
  const db = ctx('s2', 'st2@example.com', false);
  await assertFails(setDoc(doc(db, 'users/s2'), { name: 'x', email: 'st2@example.com', grade: 10, role: 'admin', active: false, createdAt: Timestamp.now() }));
  await assertFails(setDoc(doc(db, 'users/s2'), { name: 'x', email: 'st2@example.com', grade: 10, role: 'student', active: true, createdAt: Timestamp.now() }));
  await assertSucceeds(setDoc(doc(db, 'users/s2'), { name: 'x', email: 'st2@example.com', grade: 10, role: 'student', active: false, createdAt: Timestamp.now() }));
});
test('الطالب لا يغيّر دوره ولا يفعّل اشتراكه بدون كود', async () => {
  await seed((d) => setDoc(doc(d, 'users/s3'), { name: 's', email: 's3@example.com', grade: 10, role: 'student', active: false }));
  const db = ctx('s3', 's3@example.com', true);
  await assertFails(updateDoc(doc(db, 'users/s3'), { role: 'teacher' }));
  await assertFails(updateDoc(doc(db, 'users/s3'), { active: true }));
  await assertSucceeds(updateDoc(doc(db, 'users/s3'), { name: 'اسم جديد' }));
});
test('المعلم يكتب في مادته فقط', async () => {
  await seed((d) => setDoc(doc(d, 'users/t1'), { name: 't', email: 't@example.com', role: 'teacher', subjects: ['g10_math'] }));
  const db = ctx('t1', 't@example.com', true);
  await assertSucceeds(setDoc(doc(db, 'content/g10_math'), { grade: 10, sid: 'math', s1: [], s2: [] }));
  await assertFails(setDoc(doc(db, 'content/g10_chem'), { grade: 10, sid: 'chem', s1: [], s2: [] }));
  await assertFails(setDoc(doc(db, 'codes/T1'), { grade: 0 }));
});
test('روابط الوحدات المدفوعة: الطالب غير المفعّل مرفوض، المفعّل مقبول', async () => {
  await seed(async (d) => {
    await setDoc(doc(d, 'content/g10_math/secure/urls'), { urls: { l1: 'https://example.com/v' } });
    await setDoc(doc(d, 'users/s4'), { role: 'student', active: false, grade: 10 });
    await setDoc(doc(d, 'users/s5'), { role: 'student', active: true, grade: 10, accessGrade: 10 });
    await setDoc(doc(d, 'users/s6'), { role: 'student', active: true, grade: 9, accessGrade: 9 });
  });
  await assertFails(getDoc(doc(ctx('s4', 's4@example.com', true), 'content/g10_math/secure/urls')));
  await assertSucceeds(getDoc(doc(ctx('s5', 's5@example.com', true), 'content/g10_math/secure/urls')));
  await assertFails(getDoc(doc(ctx('s6', 's6@example.com', true), 'content/g10_math/secure/urls')));
});
test('تقدّم الطالب خاص به', async () => {
  await assertSucceeds(setDoc(doc(ctx('p1', 'p1@example.com', true), 'progress/p1'), { done: {} }));
  await assertFails(getDoc(doc(ctx('p2', 'p2@example.com', true), 'progress/p1')));
});

// ===== جدولة النشر بالقواعد (request.time) =====
const FUT = () => Timestamp.fromMillis(Date.now() + 3600e3), PAST = () => Timestamp.fromMillis(Date.now() - 3600e3);
const mkUser = (uid, extra = {}) => seed((d) => setDoc(doc(d, 'users/' + uid), { name: uid, email: uid + '@x.com', grade: 10, role: 'student', active: false, ...extra }));
test('الدرس المجدول: الطالب لا يقرأه قبل الموعد ويقرأه بعده (درس في وحدة مجانية)', async () => {
  await mkUser('p1');
  await seed((d) => setDoc(doc(d, 'content/g10_math/lessons/early'), { unit: 'u1', free: true, publishAt: FUT(), url: 'https://youtu.be/x' }));
  await seed((d) => setDoc(doc(d, 'content/g10_math/lessons/late'), { unit: 'u1', free: true, publishAt: PAST(), url: 'https://youtu.be/y' }));
  const db = ctx('p1', 'p1@x.com', true);
  await assertFails(getDoc(doc(db, 'content/g10_math/lessons/early')));
  await assertSucceeds(getDoc(doc(db, 'content/g10_math/lessons/late')));
});
test('الاستعلام الجماعي مرفوض للطالب (القواعد لا تستطيع إثبات request.time من قيد الاستعلام)؛ لذلك يقرأ العميل كل درس بـ get منفردًا', async () => {
  const db = ctx('p1', 'p1@x.com', true);
  await assertFails(getDocs(query(collection(db, 'content/g10_math/lessons'), where('publishAt', '<=', Timestamp.fromMillis(Date.now() - 86400e3)))));
  await assertFails(getDocs(collection(db, 'content/g10_math/lessons')));
  await assertSucceeds(getDocs(collection(ctx('t1', 't1@x.com', true), 'content/g10_math/lessons')));
});
test('درس مجدول في وحدة مدفوعة: غير المشترك مرفوض حتى بعد الموعد، والمشترك مقبول', async () => {
  await mkUser('p2'); await mkUser('p3', { active: true });
  await seed((d) => setDoc(doc(d, 'content/g10_math/lessons/paid'), { unit: 'u2', free: false, publishAt: PAST(), url: 'https://youtu.be/z' }));
  await assertFails(getDoc(doc(ctx('p2', 'p2@x.com', true), 'content/g10_math/lessons/paid')));
  await assertSucceeds(getDoc(doc(ctx('p3', 'p3@x.com', true), 'content/g10_math/lessons/paid')));
});
test('المعلّم صاحب المادة والمدير يقرآن المجدول قبل الموعد؛ معلّم مادة أخرى لا يكتب', async () => {
  await mkUser('t1', { role: 'teacher', subjects: ['g10_math'] }); await mkUser('t2', { role: 'teacher', subjects: ['g10_arabic'] });
  await assertSucceeds(getDoc(doc(ctx('t1', 't1@x.com', true), 'content/g10_math/lessons/early')));
  await assertSucceeds(getDoc(doc(ctx('a1', ADMIN, true), 'content/g10_math/lessons/early')));
  await assertSucceeds(setDoc(doc(ctx('t1', 't1@x.com', true), 'content/g10_math/lessons/n1'), { unit: 'u1', free: true, publishAt: FUT(), url: 'https://v.com/a.mp4' }));
  await assertFails(setDoc(doc(ctx('t2', 't2@x.com', true), 'content/g10_math/lessons/n2'), { unit: 'u1', free: true, publishAt: FUT(), url: 'x' }));
});
test('الطالب لا يكتب درسًا ولا يغيّر publishAt', async () => {
  const db = ctx('p1', 'p1@x.com', true);
  await assertFails(setDoc(doc(db, 'content/g10_math/lessons/hack'), { unit: 'u1', free: true, publishAt: PAST(), url: 'x' }));
  await assertFails(updateDoc(doc(db, 'content/g10_math/lessons/late'), { publishAt: PAST() }));
});
test('publishAt بغير نوع timestamp يُرفض عند الكتابة', async () => {
  await assertFails(setDoc(doc(ctx('t1', 't1@x.com', true), 'content/g10_math/lessons/bad'), { unit: 'u1', free: true, publishAt: 'غدًا', url: 'x' }));
});
// ===== وضع المنصة =====
test('وضع المنصة: المدير فقط يغيّره وبقيم صحيحة', async () => {
  await assertSucceeds(setDoc(doc(ctx('a1', ADMIN, true), 'settings/platform'), { mode: 'free' }));
  await assertFails(setDoc(doc(ctx('a1', ADMIN, true), 'settings/platform'), { mode: 'bogus' }));
  await assertFails(setDoc(doc(ctx('p1', 'p1@x.com', true), 'settings/platform'), { mode: 'free' }));
});
test('وضع free: غير المشترك يقرأ روابط الوحدات المدفوعة والدرس المنشور، وhybrid يمنعه', async () => {
  await seed((d) => setDoc(doc(d, 'content/g10_math/secure/urls'), { urls: { a: 'https://y' } }));
  await seed((d) => setDoc(doc(d, 'settings/platform'), { mode: 'free' }));
  await assertSucceeds(getDoc(doc(ctx('p2', 'p2@x.com', true), 'content/g10_math/secure/urls')));
  await assertSucceeds(getDoc(doc(ctx('p2', 'p2@x.com', true), 'content/g10_math/lessons/paid')));
  await assertFails(getDoc(doc(ctx('p2', 'p2@x.com', true), 'content/g10_math/lessons/early')));
  await seed((d) => setDoc(doc(d, 'settings/platform'), { mode: 'hybrid' }));
  await assertFails(getDoc(doc(ctx('p2', 'p2@x.com', true), 'content/g10_math/secure/urls')));
});
// ===== بنك الأسئلة =====
const Q = (o = {}) => ({ q: 'ما ٢+٢؟', options: ['٣', '٤'], answer: 1, difficulty: 'easy', explain: '', country: 'KW', curriculum: 'MOE', grade: 10, semester: 1, subject: 'math', unit: 'u1', lesson: 'l1', ...o });
test('بنك الأسئلة: المعلّم يضيف سؤالًا صحيحًا ويُرفض غير الصحيح', async () => {
  const db = ctx('t1', 't1@x.com', true);
  await assertSucceeds(setDoc(doc(db, 'content/g10_math/bank/q1'), Q()));
  await assertFails(setDoc(doc(db, 'content/g10_math/bank/q2'), Q({ answer: 5 })));
  await assertFails(setDoc(doc(db, 'content/g10_math/bank/q3'), Q({ difficulty: 'impossible' })));
  await assertFails(setDoc(doc(db, 'content/g10_math/bank/q4'), Q({ options: ['واحد'] })));
});
test('بنك الأسئلة: الطالب يقرأ ولا يكتب، ومعلّم مادة أخرى لا يكتب', async () => {
  await assertSucceeds(getDoc(doc(ctx('p1', 'p1@x.com', true), 'content/g10_math/bank/q1')));
  await assertFails(setDoc(doc(ctx('p1', 'p1@x.com', true), 'content/g10_math/bank/q9'), Q()));
  await assertFails(setDoc(doc(ctx('t2', 't2@x.com', true), 'content/g10_math/bank/q9'), Q()));
});
// ===== أولياء الأمور =====
const PC = (o = {}) => ({ studentUid: 'p1', used: false, usedBy: null, createdAt: Timestamp.now(), expires: Timestamp.fromMillis(Date.now() + 3600e3), ...o });
async function link(parentUid, code, student) {
  const db = ctx(parentUid, parentUid + '@x.com', true), b = writeBatch(db);
  b.update(doc(db, 'parentCodes/' + code), { used: true, usedBy: parentUid });
  b.set(doc(db, 'links/' + parentUid + '_' + student), { parent: parentUid, student, code, createdAt: Timestamp.now() });
  return b.commit();
}
test('ولي الأمر: الطالب يُنشئ كودًا لنفسه فقط', async () => {
  await mkUser('par1', { role: 'parent' }); await mkUser('par2', { role: 'parent' });
  const s = ctx('p1', 'p1@x.com', true);
  await assertSucceeds(setDoc(doc(s, 'parentCodes/p1.ABCD2345'), PC()));
  await assertFails(setDoc(doc(s, 'parentCodes/p1.ABCD2346'), PC({ studentUid: 'p2' })));
  await assertFails(setDoc(doc(s, 'parentCodes/p1.ABCD2347'), PC({ expires: Timestamp.fromMillis(Date.now() + 30 * 86400e3) })));
  await assertFails(setDoc(doc(s, 'parentCodes/ABCD2348'), PC()));            // بلا بادئة معرّف الطالب
  await assertFails(setDoc(doc(s, 'parentCodes/p2.ABCD2349'), PC()));          // بادئة طالب آخر
  await assertFails(setDoc(doc(s, 'parentCodes/p1.ABC'), PC()));               // كود قصير
});
test('ولي الأمر: الربط ناجح بكود صالح، ومرة واحدة فقط', async () => {
  await assertSucceeds(link('par1', 'p1.ABCD2345', 'p1'));
  await assertFails(link('par2', 'p1.ABCD2345', 'p1'));
});
test('ولي الأمر: كود منتهٍ أو لطالب آخر أو بدون تحديث الكود يُرفض', async () => {
  await seed((d) => setDoc(doc(d, 'parentCodes/OLD'), PC({ expires: Timestamp.fromMillis(Date.now() - 1000) })));
  await seed((d) => setDoc(doc(d, 'parentCodes/PC9'), PC({ studentUid: 'p2' })));
  await assertFails(link('par2', 'OLD', 'p1'));
  await assertFails(link('par2', 'PC9', 'p1'));
  await seed((d) => setDoc(doc(d, 'parentCodes/PC8'), PC()));
  await assertFails(setDoc(doc(ctx('par2', 'par2@x.com', true), 'links/par2_p1'), { parent: 'par2', student: 'p1', code: 'PC8', createdAt: Timestamp.now() }));
});
test('ولي الأمر المرتبط يقرأ تقدّم ابنه وبياناته فقط؛ غير المرتبط لا يقرأ', async () => {
  await seed((d) => setDoc(doc(d, 'progress/p1'), { done: { '10|l1': 1 } }));
  await seed((d) => setDoc(doc(d, 'progress/p2'), { done: {} })); await mkUser('p2');
  await assertSucceeds(getDoc(doc(ctx('par1', 'par1@x.com', true), 'progress/p1')));
  await assertSucceeds(getDoc(doc(ctx('par1', 'par1@x.com', true), 'users/p1')));
  await assertFails(getDoc(doc(ctx('par1', 'par1@x.com', true), 'progress/p2')));
  await assertFails(getDoc(doc(ctx('par2', 'par2@x.com', true), 'progress/p1')));
});
test('ولي الأمر لا يكتب في تقدّم الابن؛ والطالب يقطع الربط', async () => {
  await assertFails(setDoc(doc(ctx('par1', 'par1@x.com', true), 'progress/p1'), { done: {} }));
  await assertSucceeds(deleteDoc(doc(ctx('p1', 'p1@x.com', true), 'links/par1_p1')));
  await assertFails(getDoc(doc(ctx('par1', 'par1@x.com', true), 'progress/p1')));
});
test('الطالب لا يسجّل نفسه معلّمًا؛ ويستطيع التسجيل ولي أمر', async () => {
  const db = ctx('np', 'np@x.com', false);
  await assertFails(setDoc(doc(db, 'users/np'), { name: 'x', email: 'np@x.com', grade: 10, role: 'teacher', active: false, createdAt: Timestamp.now() }));
  await assertSucceeds(setDoc(doc(db, 'users/np'), { name: 'x', email: 'np@x.com', grade: 10, role: 'parent', active: false, createdAt: Timestamp.now() }));
});

// ===== عزل البيانات وتسريبها =====
test('الطالب لا يقرأ حساب/تقدّم طالب آخر ولا يكتب فيه', async () => {
  await mkUser('x1'); await mkUser('x2');
  await seed((d) => setDoc(doc(d, 'progress/x1'), { done: { a: 1 } }));
  const b = ctx('x2', 'x2@x.com', true);
  await assertFails(getDoc(doc(b, 'progress/x1'))); await assertFails(getDoc(doc(b, 'users/x1')));
  await assertFails(setDoc(doc(b, 'progress/x1'), { done: {} })); await assertFails(updateDoc(doc(b, 'users/x1'), { name: 'z' }));
  await assertSucceeds(setDoc(doc(b, 'progress/x2'), { done: {} }));
});
test('كودات الربط: لا يسرد الغريب كودات غيره، والروابط لا تُقرأ إلا لطرفيها', async () => {
  await seed((d) => setDoc(doc(d, 'parentCodes/ZZ1'), PC({ studentUid: 'x1' })));
  await seed((d) => setDoc(doc(d, 'links/par1_x1'), { parent: 'par1', student: 'x1', code: 'ZZ1' }));
  const x2 = ctx('x2', 'x2@x.com', true);
  await assertFails(getDocs(collection(x2, 'parentCodes')));
  await assertFails(getDocs(query(collection(x2, 'parentCodes'), where('studentUid', '==', 'x1'))));
  await assertSucceeds(getDocs(query(collection(ctx('x1', 'x1@x.com', true), 'parentCodes'), where('studentUid', '==', 'x1'))));
  await assertFails(getDoc(doc(x2, 'links/par1_x1')));
  await assertFails(getDocs(collection(x2, 'links')));
  await assertSucceeds(getDocs(query(collection(ctx('par1', 'par1@x.com', true), 'links'), where('parent', '==', 'par1'))));
  await assertFails(deleteDoc(doc(x2, 'links/par1_x1')));
});
test('ولي أمر لا ينتحل ربطًا باسم آخر ولا يعدّل الكود بعد استخدامه', async () => {
  await seed((d) => setDoc(doc(d, 'parentCodes/ZZ2'), PC({ studentUid: 'x1' })));
  const bad = ctx('par2', 'par2@x.com', true), b = writeBatch(bad);
  b.update(doc(bad, 'parentCodes/ZZ2'), { used: true, usedBy: 'par1' });
  b.set(doc(bad, 'links/par1_x1'), { parent: 'par1', student: 'x1', code: 'ZZ2' });
  await assertFails(b.commit());
  await assertFails(updateDoc(doc(ctx('par2', 'par2@x.com', true), 'parentCodes/p1.ABCD2345'), { used: false }));
});
test('الإعدادات: الطالب يقرأ ولا يكتب؛ ولا يغيّر الدور بعد الإنشاء', async () => {
  await assertSucceeds(getDoc(doc(ctx('x2', 'x2@x.com', true), 'settings/platform')));
  await assertFails(setDoc(doc(ctx('x2', 'x2@x.com', true), 'settings/plans'), { items: [] }));
  await assertFails(updateDoc(doc(ctx('x2', 'x2@x.com', true), 'users/x2'), { role: 'parent' }));
});

// ===== تدقيق مرحلة التثبيت =====
test('تقدّم الطالب: شكل البيانات والحدود وتوقيت الخادم', async () => {
  const db = ctx('p1', 'p1@x.com', true), d = (o) => doc(db, 'progress/p1');
  await assertSucceeds(setDoc(d(), { done: { a: 1 }, grade: 10, updatedAt: serverTimestamp() }));
  await assertFails(setDoc(d(), { done: {}, role: 'admin' }));                              // مفتاح غير مسموح
  await assertFails(setDoc(d(), { done: {}, grade: 99 }));
  await assertFails(setDoc(d(), { done: {}, updatedAt: Timestamp.fromMillis(Date.now() - 86400e3) })); // تزوير آخر نشاط
  await assertFails(setDoc(d(), { done: {}, practiceLog: Array.from({ length: 101 }, () => ({})) }));
  await assertFails(setDoc(d(), { done: 'x' }));
});
test('الطالب لا يعدّل اشتراكه/دوره/موادّه بأي مسار (كود غير مستخدم، كود غيره، حقول محظورة)', async () => {
  await mkUser('e1'); const db = ctx('e1', 'e1@x.com', true), u = doc(db, 'users/e1');
  await assertFails(updateDoc(u, { active: true })); await assertFails(updateDoc(u, { role: 'teacher' }));
  await assertFails(updateDoc(u, { subjects: ['g10_math'] })); await assertFails(updateDoc(u, { accessGrade: 0, activeUntil: null }));
  await seed((x) => setDoc(doc(x, 'codes/OTHER'), { grade: 0, usedBy: 'someone', expires: null }));
  await assertFails(updateDoc(u, { active: true, activeUntil: null, accessGrade: 0, code: 'OTHER' }));   // كود استخدمه غيره
  await seed((x) => setDoc(doc(x, 'codes/FREE1'), { grade: 0, usedBy: null, expires: null }));
  await assertFails(updateDoc(u, { active: true, activeUntil: null, accessGrade: 0, code: 'FREE1' }));    // كود لم يُستخدم بعد
  await assertFails(updateDoc(doc(db, 'codes/FREE1'), { usedBy: 'e2', usedAt: Timestamp.now() }));         // انتحال مستخدم آخر
});
test('التفعيل المشروع بالكود يعمل (دفعة واحدة) ولا يسمح بصف/مدة أخرى', async () => {
  const db = ctx('e1', 'e1@x.com', true);
  let b = writeBatch(db); b.update(doc(db, 'codes/FREE1'), { usedBy: 'e1', usedAt: Timestamp.now() }); b.update(doc(db, 'users/e1'), { active: true, activeUntil: null, accessGrade: 0, code: 'FREE1' });
  await assertSucceeds(b.commit());
  await seed((x) => setDoc(doc(x, 'codes/G9'), { grade: 9, usedBy: null, expires: null }));
  b = writeBatch(db); b.update(doc(db, 'codes/G9'), { usedBy: 'e1', usedAt: Timestamp.now() }); b.update(doc(db, 'users/e1'), { active: true, activeUntil: null, accessGrade: 0, code: 'G9' });
  await assertFails(b.commit());                                                                          // كود الصف ٩ لا يفتح كل الصفوف
});
test('تخمين الأكواد: get على معرّف غير موجود لا يكشف شيئًا، ولا list عام للأكواد ولا للروابط', async () => {
  const db = ctx('e1', 'e1@x.com', true);
  const s = await getDoc(doc(db, 'parentCodes/zzz.ZZZZZZZZ')); assert.equal(s.exists(), false);
  await assertFails(getDocs(collection(db, 'parentCodes'))); await assertFails(getDocs(collection(db, 'codes'))); await assertFails(getDocs(collection(db, 'links')));
});
