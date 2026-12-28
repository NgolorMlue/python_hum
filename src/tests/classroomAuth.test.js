import test from 'node:test';
import assert from 'node:assert/strict';
import { assertCourseOwner, verifyClassroomSync } from '../../functions/verifyClassroom.js';

const request = { googleId: 'google-teacher', courseId: 'course-123', accessToken: 'classroom-token' };

function googleFetch({ subject = request.googleId, courses = [{ id: request.courseId }], students = [{ userId: 'student-1' }] } = {}) {
  const urls = [];
  const fetcher = async (input, options) => {
    const url = String(input);
    urls.push(url);
    assert.equal(options.headers.Authorization, `Bearer ${request.accessToken}`);
    const body = url.includes('/userinfo') ? { sub: subject }
      : url.includes('/students') ? { students }
        : { courses };
    return { ok: true, json: async () => body };
  };
  return { fetcher, urls };
}

test('sync verifies the signed-in Google identity, teacher course, and roster', async () => {
  const { fetcher, urls } = googleFetch();
  const result = await verifyClassroomSync(request, fetcher);
  assert.equal(result.course.id, request.courseId);
  assert.deepEqual(result.students.map((student) => student.userId), ['student-1']);
  assert.match(urls[0], /userinfo/);
  assert.match(urls[1], /teacherId=me/);
  assert.match(urls[2], /courses\/course-123\/students/);
});

test('sync rejects a token from another Google account before reading Classroom', async () => {
  const { fetcher, urls } = googleFetch({ subject: 'someone-else' });
  await assert.rejects(verifyClassroomSync(request, fetcher), /does not match/);
  assert.equal(urls.length, 1);
});

test('sync rejects a course the Google account does not teach', async () => {
  const { fetcher, urls } = googleFetch({ courses: [{ id: 'different-course' }] });
  await assert.rejects(verifyClassroomSync(request, fetcher), /does not teach/);
  assert.equal(urls.length, 2);
});

test('sync finds a teacher course beyond the first Google API page', async () => {
  const { fetcher: baseFetch } = googleFetch();
  const fetcher = (url, options) => {
    if (String(url).includes('/courses?') && !String(url).includes('pageToken=')) {
      return Promise.resolve({ ok: true, json: async () => ({ courses: [{ id: 'another-course' }], nextPageToken: 'next' }) });
    }
    return baseFetch(url, options);
  };
  const result = await verifyClassroomSync(request, fetcher);
  assert.equal(result.course.id, request.courseId);
});

test('sync rejects invalid Firestore document IDs', async () => {
  const { fetcher, urls } = googleFetch();
  await assert.rejects(verifyClassroomSync({ ...request, courseId: '../other' }, fetcher), /Invalid Classroom/);
  assert.equal(urls.length, 0);
});

test('an existing course cannot be claimed by another teacher', () => {
  assert.doesNotThrow(() => assertCourseOwner(null, 'teacher-1'));
  assert.doesNotThrow(() => assertCourseOwner({ teacherUid: 'teacher-1' }, 'teacher-1'));
  assert.throws(() => assertCourseOwner({ teacherUid: 'teacher-1' }, 'teacher-2'), /belongs to another/);
  assert.throws(() => assertCourseOwner({}, 'teacher-2'), /belongs to another/);
});
