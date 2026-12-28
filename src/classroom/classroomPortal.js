import { initializeApp } from 'firebase/app';
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup,
  signInWithPopup, signOut,
} from 'firebase/auth';
import {
  collection, doc, getDoc, getDocs, getFirestore, query, serverTimestamp,
  setDoc, where, writeBatch,
} from 'firebase/firestore';
import { courseStudents, rosterChanges, studentCourses, teacherCourses } from './classroomApi.js';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function googleProvider(role) {
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/classroom.courses.readonly');
  if (role === 'teacher') provider.addScope('https://www.googleapis.com/auth/classroom.rosters.readonly');
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export function createClassroomPortal({ root, button, status, onEnter, onLeave, onSaveNow }) {
  if (!Object.values(config).every(Boolean) || import.meta.env.VITE_CLASSROOM_READY !== 'true') {
    button.addEventListener('click', () => {
      root.hidden = false;
      root.innerHTML = '<div class="classroom-card"><h2>Classroom setup needed</h2><p>Google sign-in will appear after the Firebase project is configured.</p><button class="btn" id="classroom-close">Back to farm</button></div>';
      root.querySelector('#classroom-close').onclick = () => { root.hidden = true; };
    });
    return { enabled: false, activeClassId: null, saveProgress: () => {} };
  }

  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  let user = null;
  let role = null;
  let accessToken = null;
  let tokenSetAt = 0;
  let googleId = null;
  let writeQueue = Promise.resolve();
  let courses = [];
  let selectedRole = null;
  let roleError = '';
  let signingIn = false;
  const portal = {
    enabled: true,
    activeClassId: null,
    saveProgress(payload) {
      if (!portal.activeClassId || !googleId) return;
      const classId = portal.activeClassId;
      const studentId = googleId;
      status.textContent = 'Saving…';
      writeQueue = writeQueue.catch(() => {}).then(() => setDoc(
        doc(db, 'classrooms', classId, 'progress', studentId),
        { ...payload, ownerGoogleId: studentId, updatedAt: serverTimestamp() }
      ));
      writeQueue.then(() => { status.textContent = 'Saved'; }, () => { status.textContent = 'Save failed'; });
      return writeQueue;
    },
  };

  const show = (html) => {
    root.innerHTML = `<div class="classroom-card">${html}</div>`;
    root.hidden = false;
    document.querySelector('.workbench').inert = true;
    document.querySelector('.topbar').inert = true;
  };
  const hide = () => {
    root.hidden = true;
    document.querySelector('.workbench').inert = false;
    document.querySelector('.topbar').inert = false;
  };
  const message = (error) => {
    const el = root.querySelector('.classroom-error');
    if (el) el.textContent = error.message || String(error);
  };
  const tryAction = (fn) => async (event) => {
    const button = event?.currentTarget;
    if (button) button.disabled = true;
    const notice = root.querySelector('.classroom-error');
    if (notice) notice.textContent = 'Working…';
    try { await fn(); } catch (error) { message(error); }
    finally {
      if (button) button.disabled = false;
      if (notice?.textContent === 'Working…') notice.textContent = '';
    }
  };
  const header = () => `<div class="classroom-head"><div><span class="classroom-kicker">PYFARM CLASSROOM</span><h2>${role === 'teacher' ? 'Teacher dashboard' : 'Student dashboard'}</h2><p>${esc(user?.displayName || user?.email)}</p></div><button class="btn btn-sm" id="classroom-signout">Sign out</button></div><p class="classroom-error" role="alert"></p>`;
  const wireSignout = () => {
    root.querySelector('#classroom-signout').onclick = tryAction(async () => {
      if (portal.activeClassId) await onSaveNow();
      await writeQueue;
      portal.activeClassId = null;
      accessToken = null;
      onLeave();
      if (user) localStorage.removeItem(`pyfarm_role_${user.uid}`);
      role = null;
      selectedRole = null;
      roleError = '';
      await signOut(auth);
    });
  };

  async function tokenForClassroom() {
    if (accessToken && Date.now() - tokenSetAt < 45 * 60 * 1000) return accessToken;
    const result = await reauthenticateWithPopup(user, googleProvider(role));
    accessToken = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
    if (!accessToken) throw new Error('Google did not grant Classroom access. Try again.');
    tokenSetAt = Date.now();
    return accessToken;
  }

  async function teacherHome() {
    const snapshot = await getDocs(query(collection(db, 'classrooms'), where('teacherUid', '==', user.uid)));
    const savedClasses = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    show(`${header()}<div class="classroom-actions"><button class="btn btn-primary" id="classroom-find">Choose from Google Classroom</button></div>
      <h3>My PyFarm classes</h3><div class="classroom-list">${savedClasses.length ? savedClasses.map((course) => `<button class="classroom-row" data-class="${esc(course.id)}"><strong>${esc(course.name)}</strong><span>${esc(course.section || '')} · ${Number(course.studentCount) || 0} students</span></button>`).join('') : '<p>No classes yet. Choose a Google Classroom course to add one.</p>'}</div>`);
    wireSignout();
    root.querySelector('#classroom-find').onclick = tryAction(async () => {
      courses = await teacherCourses(await tokenForClassroom());
      show(`${header()}<button class="btn" id="classroom-back">Back</button><h3>Choose a course</h3><div class="classroom-list">${courses.length ? courses.map((course) => `<button class="classroom-row" data-course="${esc(course.id)}"><strong>${esc(course.name)}</strong><span>${esc(course.section || '')}</span></button>`).join('') : '<p>No active teacher courses found.</p>'}</div>`);
      wireSignout();
      root.querySelector('#classroom-back').onclick = tryAction(teacherHome);
      root.querySelectorAll('[data-course]').forEach((row) => { row.onclick = tryAction(async () => {
        const course = courses.find((item) => item.id === row.dataset.course);
        await syncCourse(course);
        await teacherClass(course.id);
      }); });
    });
    root.querySelectorAll('[data-class]').forEach((row) => { row.onclick = tryAction(() => teacherClass(row.dataset.class)); });
  }

  async function syncCourse(course) {
    const students = await courseStudents(course.id, await tokenForClassroom());
    const classRef = doc(db, 'classrooms', course.id);
    const existing = await getDoc(classRef).catch(() => null);
    if (existing?.exists() && existing.data().teacherUid !== user.uid) throw new Error('This course belongs to another PyFarm teacher.');
    await setDoc(classRef, {
      googleCourseId: course.id, teacherUid: user.uid,
      name: course.name, section: course.section || '', studentCount: students.length,
      syncedAt: serverTimestamp(),
    });
    const rosterRef = collection(db, 'classrooms', course.id, 'students');
    const previous = await getDocs(rosterRef);
    const changes = rosterChanges(students, previous.docs.map((entry) => entry.id));
    for (let offset = 0; offset < changes.length; offset += 400) {
      const batch = writeBatch(db);
      for (const item of changes.slice(offset, offset + 400)) {
        const ref = doc(rosterRef, item.id);
        if (item.remove) batch.delete(ref);
        else batch.set(ref, item.data);
      }
      await batch.commit();
    }
  }

  async function teacherClass(classId) {
    const classRef = doc(db, 'classrooms', classId);
    const course = (await getDoc(classRef)).data();
    const [roster, progress] = await Promise.all([
      getDocs(collection(classRef, 'students')),
      getDocs(collection(classRef, 'progress')),
    ]);
    const progressById = new Map(progress.docs.map((item) => [item.id, item.data()]));
    show(`${header()}<button class="btn" id="classroom-back">All classes</button><h3>${esc(course.name)}</h3><p>${roster.size} students · Last sync: ${course.syncedAt?.toDate?.().toLocaleDateString() || 'today'}</p>
      <button class="btn btn-primary" id="classroom-sync">Sync students from Google Classroom</button>
      <div class="classroom-list">${roster.docs.map((entry) => {
        const student = entry.data();
        const saved = progressById.get(entry.id);
        return `<div class="classroom-row"><strong>${esc(student.name)}</strong><span>${saved?.completedActivities?.length || 0}/160 stages · ${saved ? `Continue at ${Math.floor((saved.activeTopicIndex || 0) + 1)}.${Math.floor((saved.activeActivityIndex || 0) + 1)}` : 'Not started'}</span></div>`;
      }).join('') || '<p>No students in this course.</p>'}</div>`);
    wireSignout();
    root.querySelector('#classroom-back').onclick = tryAction(teacherHome);
    root.querySelector('#classroom-sync').onclick = tryAction(async () => {
      courses = await teacherCourses(await tokenForClassroom());
      const liveCourse = courses.find((item) => item.id === classId);
      if (!liveCourse) throw new Error('This course is no longer in your active Google Classroom courses.');
      await syncCourse(liveCourse);
      await teacherClass(classId);
    });
  }

  async function returnToRoles(reason) {
    roleError = reason;
    selectedRole = null;
    role = null;
    if (user) localStorage.removeItem(`pyfarm_role_${user.uid}`);
    await signOut(auth);
  }

  async function studentHome() {
    show(`${header()}<button class="btn btn-primary" id="classroom-find">Find my classes</button><div class="classroom-list" id="classroom-list"><p>Choose a class to see your progress and continue.</p></div>`);
    wireSignout();
    root.querySelector('#classroom-find').onclick = tryAction(async () => {
      const enrolled = await studentCourses(await tokenForClassroom());
      if (!enrolled.length) {
        await returnToRoles('This Google account has no joined Classroom class as a student. Choose a role and try again.');
        return;
      }
      const classes = (await Promise.all(enrolled.map(async (course) => {
        const saved = await getDoc(doc(db, 'classrooms', course.id));
        return saved.exists() ? { id: course.id, ...saved.data() } : null;
      }))).filter(Boolean);
      if (!classes.length) {
        await returnToRoles('Your Classroom classes are not synced with PyFarm yet. Ask your teacher to sync a class, then try again.');
        return;
      }
      const list = root.querySelector('#classroom-list');
      list.innerHTML = classes.map((course) => `<button class="classroom-row" data-class="${esc(course.id)}"><strong>${esc(course.name)}</strong><span>${esc(course.section || '')} · Open dashboard</span></button>`).join('');
      list.querySelectorAll('[data-class]').forEach((row) => { row.onclick = tryAction(() => studentClass(row.dataset.class)); });
    });
    if (accessToken) root.querySelector('#classroom-find').click();
  }

  async function studentClass(classId) {
    const course = (await getDoc(doc(db, 'classrooms', classId))).data();
    const progress = (await getDoc(doc(db, 'classrooms', classId, 'progress', googleId))).data();
    show(`${header()}<button class="btn" id="classroom-back">My classes</button><h3>${esc(course.name)}</h3>
      <div class="classroom-progress"><strong>${progress?.completedActivities?.length || 0} / 160</strong><span>stages complete</span></div>
      <p>${progress ? `Next stage: ${Number(progress.activeTopicIndex || 0) + 1}.${Number(progress.activeActivityIndex || 0) + 1}` : 'Your farm is ready to begin.'}</p>
      <button class="btn btn-primary" id="classroom-continue">${progress ? 'Continue learning' : 'Start learning'}</button>`);
    wireSignout();
    root.querySelector('#classroom-back').onclick = tryAction(studentHome);
    root.querySelector('#classroom-continue').onclick = () => {
      portal.activeClassId = classId;
      onEnter(progress, course);
      status.textContent = `Class: ${course.name}`;
      hide();
    };
  }

  async function renderHome() {
    if (!role) {
      show(`<span class="classroom-kicker">PYFARM CLASSROOM</span><h2>Welcome to PyFarm</h2><p>Choose how you will join, then sign in with Google.</p>
        <div class="classroom-actions"><button class="btn btn-primary" data-role="student">Student</button><button class="btn btn-meadow" data-role="teacher">Teacher</button></div>
        ${selectedRole ? `<p>Joining as ${esc(selectedRole)}.</p><button class="btn btn-primary" id="classroom-google">Continue with Google</button> <button class="btn" id="classroom-role-back">Back</button>` : ''}
        <p class="classroom-error" role="alert">${esc(roleError)}</p>`);
      root.querySelectorAll('[data-role]').forEach((button) => { button.onclick = () => {
        selectedRole = button.dataset.role;
        roleError = '';
        renderHome();
      }; });
      const back = root.querySelector('#classroom-role-back');
      if (back) back.onclick = () => { selectedRole = null; renderHome(); };
      const google = root.querySelector('#classroom-google');
      if (google) google.onclick = tryAction(async () => {
        signingIn = true;
        try {
          const result = await signInWithPopup(auth, googleProvider(selectedRole));
          user = result.user;
          googleId = user.providerData.find((entry) => entry.providerId === 'google.com')?.uid;
          if (!googleId) throw new Error('Sign in with a Google account to use Classroom.');
          accessToken = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
          tokenSetAt = Date.now();
          role = selectedRole;
          localStorage.setItem(`pyfarm_role_${user.uid}`, role);
          await (role === 'teacher' ? teacherHome() : studentHome());
        } finally { signingIn = false; }
      });
      return;
    }
    await (role === 'teacher' ? teacherHome() : studentHome());
  }

  button.addEventListener('click', async () => {
    try {
      if (portal.activeClassId) await onSaveNow();
      await writeQueue;
      portal.activeClassId = null;
      status.textContent = '';
      await renderHome();
    } catch (error) {
      status.textContent = `Save failed: ${error.message}`;
    }
  });
  onAuthStateChanged(auth, (current) => {
    if (!current && portal.activeClassId) {
      portal.activeClassId = null;
      onLeave();
    }
    user = current;
    if (signingIn) return;
    googleId = current?.providerData.find((entry) => entry.providerId === 'google.com')?.uid || null;
    role = current ? localStorage.getItem(`pyfarm_role_${current.uid}`) : null;
    if (!current) accessToken = null;
    if (portal.activeClassId && current) return;
    renderHome().catch((error) => { show(`<h2>Classroom unavailable</h2><p class="classroom-error" role="alert">${esc(error.message)}</p>`); });
  });
  show('<h2>Loading classroom…</h2>');
  return portal;
}
