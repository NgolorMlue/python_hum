const CLASSROOM_API = 'https://classroom.googleapis.com/v1';

async function googleJson(url, token, fetcher) {
  const response = await fetcher(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`Google rejected Classroom access (${response.status}).`);
  return response.json();
}

async function pages(path, key, token, fetcher) {
  const items = [];
  let pageToken = '';
  do {
    const url = new URL(`${CLASSROOM_API}/${path}`);
    url.searchParams.set('pageSize', '100');
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    const page = await googleJson(url, token, fetcher);
    items.push(...(page[key] || []));
    pageToken = page.nextPageToken || '';
  } while (pageToken);
  return items;
}

export async function verifyClassroomSync({ googleId, courseId, accessToken }, fetcher = fetch) {
  if (!googleId || !/^[a-zA-Z0-9_-]{1,128}$/.test(courseId || '') || !accessToken) {
    throw new Error('Invalid Classroom sync request.');
  }
  const identity = await googleJson('https://www.googleapis.com/oauth2/v3/userinfo', accessToken, fetcher);
  if (identity.sub !== googleId) throw new Error('Google account does not match the signed-in user.');
  const courses = await pages('courses?teacherId=me&courseStates=ACTIVE', 'courses', accessToken, fetcher);
  const course = courses.find((item) => item.id === courseId);
  if (!course) throw new Error('This Google account does not teach that active Classroom course.');
  const students = await pages(`courses/${encodeURIComponent(courseId)}/students`, 'students', accessToken, fetcher);
  if (students.some((student) => !/^[a-zA-Z0-9_-]{1,128}$/.test(student.userId || ''))) {
    throw new Error('Google returned an invalid student ID.');
  }
  return { course, students };
}

export function rosterChanges(students, previousIds) {
  const current = new Set(students.map((student) => student.userId));
  return [
    ...students.map((student) => ({ id: student.userId, data: {
      googleId: student.userId,
      name: student.profile?.name?.fullName || student.profile?.emailAddress || 'Student',
    } })),
    ...previousIds.filter((id) => !current.has(id)).map((id) => ({ id, remove: true })),
  ];
}

export function assertCourseOwner(existingCourse, uid) {
  if (existingCourse && existingCourse.teacherUid !== uid) {
    throw new Error('This course belongs to another PyFarm teacher.');
  }
}
