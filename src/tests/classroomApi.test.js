import test from 'node:test';
import assert from 'node:assert/strict';
import { classroomPages, studentCourses, teacherCourses } from '../classroom/classroomApi.js';
import { rosterChanges } from '../../functions/verifyClassroom.js';

test('Classroom course lists follow every page and filter by role', async () => {
  const urls = [];
  const fetcher = async (url, options) => {
    urls.push(url.toString());
    assert.equal(options.headers.Authorization, 'Bearer access-token');
    return { ok: true, json: async () => url.searchParams.has('pageToken')
      ? { courses: [{ id: 'second' }] }
      : { courses: [{ id: 'first' }], nextPageToken: 'next' } };
  };
  assert.deepEqual((await teacherCourses('access-token', fetcher)).map((course) => course.id), ['first', 'second']);
  assert.match(urls[0], /teacherId=me/);
  urls.length = 0;
  await studentCourses('access-token', fetcher);
  assert.match(urls[0], /studentId=me/);
});

test('Classroom API errors explain why sync failed', async () => {
  await assert.rejects(
    classroomPages('courses', 'token', 'courses', async () => ({
      ok: false, status: 403, json: async () => ({ error: { message: 'Permission denied' } }),
    })),
    /Permission denied/
  );
});

test('roster sync removes students no longer enrolled', () => {
  const changes = rosterChanges([{ userId: 'google-1', profile: { name: { fullName: 'Pip' } } }], ['google-1', 'google-2']);
  assert.deepEqual(changes, [
    { id: 'google-1', data: { googleId: 'google-1', name: 'Pip' } },
    { id: 'google-2', remove: true },
  ]);
});
