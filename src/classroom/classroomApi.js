const API = 'https://classroom.googleapis.com/v1';

export async function classroomPages(path, token, key, fetcher = fetch) {
  const items = [];
  let pageToken = '';
  do {
    const url = new URL(`${API}/${path}`);
    url.searchParams.set('pageSize', '100');
    if (pageToken) url.searchParams.set('pageToken', pageToken);
    const response = await fetcher(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      throw new Error(detail.error?.message || `Google Classroom returned ${response.status}.`);
    }
    const page = await response.json();
    items.push(...(page[key] || []));
    pageToken = page.nextPageToken || '';
  } while (pageToken);
  return items;
}

export const teacherCourses = (token, fetcher) => classroomPages('courses?teacherId=me&courseStates=ACTIVE', token, 'courses', fetcher);
export const studentCourses = (token, fetcher) => classroomPages('courses?studentId=me&courseStates=ACTIVE', token, 'courses', fetcher);
export const courseStudents = (courseId, token, fetcher) => classroomPages(`courses/${encodeURIComponent(courseId)}/students`, token, 'students', fetcher);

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
