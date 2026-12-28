import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { assertCourseOwner, rosterChanges, verifyClassroomSync } from './verifyClassroom.js';

initializeApp();

export const syncClassroom = onCall(async (request) => {
  const uid = request.auth?.uid;
  const googleId = request.auth?.token.firebase?.identities?.['google.com']?.[0];
  if (!uid || !googleId) throw new HttpsError('unauthenticated', 'Sign in with Google first.');

  let course;
  let students;
  try {
    ({ course, students } = await verifyClassroomSync({
      googleId, courseId: request.data?.courseId, accessToken: request.data?.accessToken,
    }));
  } catch (error) {
    throw new HttpsError('permission-denied', error.message);
  }

  const db = getFirestore();
  const classRef = db.doc(`classrooms/${course.id}`);
  await db.runTransaction(async (transaction) => {
    const existing = await transaction.get(classRef);
    try { assertCourseOwner(existing.exists ? existing.data() : null, uid); }
    catch (error) { throw new HttpsError('permission-denied', error.message); }
    transaction.set(classRef, {
      googleCourseId: course.id, teacherUid: uid,
      name: course.name, section: course.section || '', studentCount: students.length,
      syncedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
  });

  const rosterRef = classRef.collection('students');
  const previous = await rosterRef.get();
  const changes = rosterChanges(students, previous.docs.map((entry) => entry.id));
  for (let offset = 0; offset < changes.length; offset += 400) {
    const batch = db.batch();
    for (const item of changes.slice(offset, offset + 400)) {
      const ref = rosterRef.doc(item.id);
      if (item.remove) batch.delete(ref);
      else batch.set(ref, item.data);
    }
    await batch.commit();
  }
  return { studentCount: students.length };
});
