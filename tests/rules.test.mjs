import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, addDoc, collection, updateDoc, Timestamp } from 'firebase/firestore';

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
