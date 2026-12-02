import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, test } from 'node:test'
import { createAppServer } from './index.js'

const fixtures = []

async function startServer(data = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'kampus-portal-'))
  const dataFile = join(directory, 'students.json')
  const registrationDataFile = join(directory, 'registered-users.json')
  const accessDataFile = join(directory, 'user-access.json')
  const lecturersDataFile = join(directory, 'lecturers.json')
  const coursesDataFile = join(directory, 'courses.json')
  const classesDataFile = join(directory, 'classes.json')
  writeFileSync(dataFile, JSON.stringify(data.students || [
    { id: 'student-1', name: 'Reva Juni Pratama', email: 'reva@kampus.ac.id', nim: 'A11.2024.16063', major: 'Teknik Informatika' },
  ]))
  writeFileSync(registrationDataFile, '[]')
  writeFileSync(lecturersDataFile, JSON.stringify(data.lecturers || []))
  writeFileSync(coursesDataFile, JSON.stringify(data.courses || []))
  writeFileSync(classesDataFile, JSON.stringify(data.classes || []))
  const server = createAppServer({
    dataFile,
    demoUsers: true,
    registrationDataFile,
    accessDataFile,
    lecturersDataFile,
    coursesDataFile,
    classesDataFile,
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  fixtures.push({
    server, directory, dataFile, registrationDataFile, accessDataFile,
    lecturersDataFile, coursesDataFile, classesDataFile,
  })
  return `http://127.0.0.1:${server.address().port}`
}

async function login(baseUrl, identifier, password) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password }),
  })
  return { response, cookie: response.headers.get('set-cookie')?.split(';')[0] }
}

afterEach(async () => {
  await Promise.all(fixtures.splice(0).map(async ({ server, directory }) => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
    rmSync(directory, { recursive: true, force: true })
  }))
})

test('admin and mahasiswa can log in with username or email and receive their own role', async () => {
  const baseUrl = await startServer()
  const admin = await login(baseUrl, 'ADMIN@KAMPUS.AC.ID', 'admin123')
  const student = await login(baseUrl, 'reva', 'mahasiswa123')
  assert.equal(admin.response.status, 200)
  assert.equal((await admin.response.json()).user.role, 'admin')
  assert.equal(student.response.status, 200)
  assert.equal((await student.response.json()).user.role, 'mahasiswa')
  assert.match(admin.response.headers.get('set-cookie'), /HttpOnly/)
})

test('incorrect passwords are rejected and student sessions cannot access admin data', async () => {
  const baseUrl = await startServer()
  const incorrect = await login(baseUrl, 'admin', 'salah')
  assert.equal(incorrect.response.status, 401)
  const student = await login(baseUrl, 'reva@kampus.ac.id', 'mahasiswa123')
  const adminData = await fetch(`${baseUrl}/api/students`, { headers: { Cookie: student.cookie } })
  assert.equal(adminData.status, 403)
})

test('admin can manage student records and changes persist in the data file', async () => {
  const baseUrl = await startServer()
  const admin = await login(baseUrl, 'admin', 'admin123')
  const created = await fetch(`${baseUrl}/api/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({ name: 'Sari', email: 'sari@kampus.ac.id', nim: 'NIM-100', major: 'Manajemen' }),
  })
  assert.equal(created.status, 201)
  const { student } = await created.json()
  const updated = await fetch(`${baseUrl}/api/students/${student.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({ name: 'Sari Updated', email: 'sari@kampus.ac.id', nim: 'NIM-100', major: 'Manajemen' }),
  })
  assert.equal(updated.status, 200)
  assert.equal((await updated.json()).student.name, 'Sari Updated')
  const listed = await fetch(`${baseUrl}/api/students`, { headers: { Cookie: admin.cookie } })
  assert.equal((await listed.json()).students.length, 2)
  const removed = await fetch(`${baseUrl}/api/students/${student.id}`, {
    method: 'DELETE',
    headers: { Cookie: admin.cookie },
  })
  assert.equal(removed.status, 200)
  const afterRemove = await fetch(`${baseUrl}/api/students`, { headers: { Cookie: admin.cookie } })
  assert.equal((await afterRemove.json()).students.length, 1)
})

test('logout invalidates the session and protected endpoints require a session', async () => {
  const baseUrl = await startServer()
  const admin = await login(baseUrl, 'admin', 'admin123')
  const logout = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: admin.cookie },
  })
  assert.equal(logout.status, 200)
  const protectedData = await fetch(`${baseUrl}/api/students`, { headers: { Cookie: admin.cookie } })
  assert.equal(protectedData.status, 401)
})

test('admin can update profile and change password with current-password verification', async () => {
  const baseUrl = await startServer()
  const admin = await login(baseUrl, 'admin', 'admin123')
  const profile = await fetch(`${baseUrl}/api/auth/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({ name: 'Admin Baru', email: 'admin.baru@kampus.ac.id' }),
  })
  assert.equal(profile.status, 200)
  const updatedProfile = (await profile.json()).user
  assert.deepEqual({
    id: updatedProfile.id,
    name: updatedProfile.name,
    email: updatedProfile.email,
    role: updatedProfile.role,
    nim: updatedProfile.nim,
    major: updatedProfile.major,
  }, {
    id: 'admin',
    name: 'Admin Baru',
    email: 'admin.baru@kampus.ac.id',
    role: 'admin',
    nim: '',
    major: '',
  })

  const wrongPassword = await fetch(`${baseUrl}/api/auth/password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({ currentPassword: 'salah', newPassword: 'password-baru' }),
  })
  assert.equal(wrongPassword.status, 401)

  const changedPassword = await fetch(`${baseUrl}/api/auth/password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({ currentPassword: 'admin123', newPassword: 'password-baru' }),
  })
  assert.equal(changedPassword.status, 200)
  assert.equal((await login(baseUrl, 'admin.baru@kampus.ac.id', 'password-baru')).response.status, 200)
})

test('public registration creates students and admin registration can create either role', async () => {
  const baseUrl = await startServer()
  const publicAdminAttempt = await fetch(`${baseUrl}/api/auth/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'publicadmin',
      name: 'Public Admin',
      email: 'publicadmin@kampus.ac.id',
      password: 'securepass123',
      role: 'admin',
    }),
  })
  assert.equal(publicAdminAttempt.status, 401)

  const registeredStudent = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'sari',
      name: 'Sari Mahasiswa',
      email: 'sari@kampus.ac.id',
      password: 'securepass123',
      nim: 'NIM-200',
      major: 'Manajemen',
      role: 'admin',
    }),
  })
  assert.equal(registeredStudent.status, 201)
  assert.equal((await registeredStudent.json()).user.role, 'mahasiswa')
  assert.equal((await login(baseUrl, 'sari', 'securepass123')).response.status, 200)

  const admin = await login(baseUrl, 'admin', 'admin123')
  const createdAdmin = await fetch(`${baseUrl}/api/auth/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({
      username: 'operator',
      name: 'Admin Operator',
      email: 'operator@kampus.ac.id',
      password: 'securepass123',
      role: 'admin',
    }),
  })
  assert.equal(createdAdmin.status, 201)
  assert.equal((await createdAdmin.json()).user.role, 'admin')
  assert.equal((await login(baseUrl, 'operator', 'securepass123')).response.status, 200)
  assert.doesNotMatch(readFileSync(fixtures.at(-1).registrationDataFile, 'utf8'), /securepass123/)

  const fixture = fixtures.at(-1)
  await new Promise((resolve, reject) => fixture.server.close((error) => error ? reject(error) : resolve()))
  const restartedServer = createAppServer({
    dataFile: fixture.dataFile,
    demoUsers: true,
    registrationDataFile: fixture.registrationDataFile,
    accessDataFile: fixture.accessDataFile,
    lecturersDataFile: fixture.lecturersDataFile,
    coursesDataFile: fixture.coursesDataFile,
    classesDataFile: fixture.classesDataFile,
  })
  await new Promise((resolve) => restartedServer.listen(0, '127.0.0.1', resolve))
  fixture.server = restartedServer
  const restartedUrl = `http://127.0.0.1:${restartedServer.address().port}`
  assert.equal((await login(restartedUrl, 'operator', 'securepass123')).response.status, 200)
})

test('admin can list users, update roles and permissions, and persist access restrictions', async () => {
  const baseUrl = await startServer()
  const admin = await login(baseUrl, 'admin', 'admin123')
  const listed = await fetch(`${baseUrl}/api/auth/users`, { headers: { Cookie: admin.cookie } })
  assert.equal(listed.status, 200)
  const { users } = await listed.json()
  assert.deepEqual(
    users.find((user) => user.username === 'reva') && {
      nim: users.find((user) => user.username === 'reva').nim,
      name: users.find((user) => user.username === 'reva').name,
      email: users.find((user) => user.username === 'reva').email,
      username: users.find((user) => user.username === 'reva').username,
      role: users.find((user) => user.username === 'reva').role,
    },
    {
      nim: 'A11.2024.16063',
      name: 'Reva Juni Pratama',
      email: 'reva@kampus.ac.id',
      username: 'reva',
      role: 'mahasiswa',
    },
  )

  const updated = await fetch(`${baseUrl}/api/auth/users/reva`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({ role: 'admin', permissions: ['lecturers:manage'] }),
  })
  assert.equal(updated.status, 200)
  assert.deepEqual((await updated.json()).user.permissions, ['lecturers:manage'])

  const reva = await login(baseUrl, 'reva', 'mahasiswa123')
  const allowed = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: reva.cookie } })
  assert.deepEqual((await allowed.json()).user.permissions, ['lecturers:manage'])
  const deniedUsers = await fetch(`${baseUrl}/api/auth/users`, { headers: { Cookie: reva.cookie } })
  const deniedStudents = await fetch(`${baseUrl}/api/students`, { headers: { Cookie: reva.cookie } })
  assert.equal(deniedUsers.status, 403)
  assert.equal(deniedStudents.status, 403)

  const fixture = fixtures.at(-1)
  await new Promise((resolve, reject) => fixture.server.close((error) => error ? reject(error) : resolve()))
  const restartedServer = createAppServer({
    dataFile: fixture.dataFile,
    demoUsers: true,
    registrationDataFile: fixture.registrationDataFile,
    accessDataFile: fixture.accessDataFile,
    lecturersDataFile: fixture.lecturersDataFile,
    coursesDataFile: fixture.coursesDataFile,
    classesDataFile: fixture.classesDataFile,
  })
  await new Promise((resolve) => restartedServer.listen(0, '127.0.0.1', resolve))
  fixture.server = restartedServer
  const restartedLogin = await login(`http://127.0.0.1:${restartedServer.address().port}`, 'reva', 'mahasiswa123')
  assert.equal(restartedLogin.response.status, 200)
  const restartedUrl = `http://127.0.0.1:${restartedServer.address().port}`
  const restartedUser = await fetch(`${restartedUrl}/api/auth/me`, {
    headers: { Cookie: restartedLogin.cookie },
  })
  assert.deepEqual((await restartedUser.json()).user.permissions, ['lecturers:manage'])
})

test('user management cannot remove the last account permissioned to manage users', async () => {
  const baseUrl = await startServer()
  const admin = await login(baseUrl, 'admin', 'admin123')
  const response = await fetch(`${baseUrl}/api/auth/users/admin`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({ role: 'mahasiswa', permissions: ['student:dashboard'] }),
  })
  assert.equal(response.status, 409)
})

test('admin can CRUD lecturers, courses, and classes through permission-protected APIs', async () => {
  const baseUrl = await startServer()
  const admin = await login(baseUrl, 'admin', 'admin123')
  const student = await login(baseUrl, 'reva', 'mahasiswa123')

  const denied = await fetch(`${baseUrl}/api/lecturers`, { headers: { Cookie: student.cookie } })
  assert.equal(denied.status, 403)

  const lecturerResponse = await fetch(`${baseUrl}/api/lecturers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({
      nidn: '1234567890',
      name: 'Dosen Uji',
      email: 'uji@kampus.ac.id',
      phone: '081234567890',
      program: 'Teknik Informatika',
      position: 'Lektor',
      status: 'Aktif',
    }),
  })
  assert.equal(lecturerResponse.status, 201)
  const { lecturer } = await lecturerResponse.json()
  const lecturerList = await fetch(`${baseUrl}/api/lecturers`, { headers: { Cookie: admin.cookie } })
  assert.equal((await lecturerList.json()).lecturers[0].id, lecturer.id)
  const updatedLecturer = await fetch(`${baseUrl}/api/lecturers/${lecturer.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({ ...lecturer, name: 'Dosen Uji Diperbarui' }),
  })
  assert.equal((await updatedLecturer.json()).lecturer.name, 'Dosen Uji Diperbarui')

  const courseResponse = await fetch(`${baseUrl}/api/courses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({
      code: 'IF999',
      name: 'Mata Kuliah Uji',
      sks: '3',
      semester: '2',
      program: 'Teknik Informatika',
      lecturer: 'Dosen Uji Diperbarui',
      status: 'Aktif',
    }),
  })
  assert.equal(courseResponse.status, 201)
  const { course } = await courseResponse.json()
  const updatedCourse = await fetch(`${baseUrl}/api/courses/${course.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({ ...course, name: 'Mata Kuliah Uji Diperbarui' }),
  })
  assert.equal((await updatedCourse.json()).course.name, 'Mata Kuliah Uji Diperbarui')
  const courseList = await fetch(`${baseUrl}/api/courses`, { headers: { Cookie: admin.cookie } })
  assert.equal((await courseList.json()).courses[0].id, course.id)
  const classResponse = await fetch(`${baseUrl}/api/classes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({
      code: 'IF999-A',
      course: 'Mata Kuliah Uji Diperbarui',
      lecturer: 'Dosen Uji Diperbarui',
      studentIds: ['student-1'],
      day: 'Kamis',
      time: '13:00-15:30',
      room: 'R.401',
      capacity: '30',
      status: 'Aktif',
    }),
  })
  assert.equal(classResponse.status, 201)
  const { class: classRecord } = await classResponse.json()
  assert.deepEqual(classRecord.studentIds, ['student-1'])
  const protectedStudentDelete = await fetch(`${baseUrl}/api/students/student-1`, {
    method: 'DELETE',
    headers: { Cookie: admin.cookie },
  })
  assert.equal(protectedStudentDelete.status, 409)
  const protectedCourseDelete = await fetch(`${baseUrl}/api/courses/${course.id}`, {
    method: 'DELETE',
    headers: { Cookie: admin.cookie },
  })
  assert.equal(protectedCourseDelete.status, 409)
  const protectedLecturerDelete = await fetch(`${baseUrl}/api/lecturers/${lecturer.id}`, {
    method: 'DELETE',
    headers: { Cookie: admin.cookie },
  })
  assert.equal(protectedLecturerDelete.status, 409)
  const classList = await fetch(`${baseUrl}/api/classes`, { headers: { Cookie: admin.cookie } })
  assert.equal((await classList.json()).classes[0].id, classRecord.id)
  const updatedClass = await fetch(`${baseUrl}/api/classes/${classRecord.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({ ...classRecord, room: 'R.402' }),
  })
  assert.equal((await updatedClass.json()).class.room, 'R.402')
  const invalidClass = await fetch(`${baseUrl}/api/classes/${classRecord.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
    body: JSON.stringify({ ...classRecord, day: 'Minggu' }),
  })
  assert.equal(invalidClass.status, 400)
  const removedClass = await fetch(`${baseUrl}/api/classes/${classRecord.id}`, {
    method: 'DELETE',
    headers: { Cookie: admin.cookie },
  })
  assert.equal(removedClass.status, 200)
  const removedCourse = await fetch(`${baseUrl}/api/courses/${course.id}`, {
    method: 'DELETE',
    headers: { Cookie: admin.cookie },
  })
  assert.equal(removedCourse.status, 200)
  const removedLecturer = await fetch(`${baseUrl}/api/lecturers/${lecturer.id}`, {
    method: 'DELETE',
    headers: { Cookie: admin.cookie },
  })
  assert.equal(removedLecturer.status, 200)
})

test('class enrollment enforces the 24 SKS student limit and course lecturer assignment', async () => {
  const lecturers = Array.from({ length: 5 }, (_, index) => ({
    id: `lecturer-${index + 1}`,
    name: `Dosen ${index + 1}`,
    status: 'Aktif',
  }))
  const courses = lecturers.map((lecturer, index) => ({
    id: `course-${index + 1}`,
    name: `Mata Kuliah ${index + 1}`,
    sks: 6,
    lecturer: lecturer.name,
    status: 'Aktif',
  }))
  const baseUrl = await startServer({ lecturers, courses })
  const admin = await login(baseUrl, 'admin', 'admin123')

  async function createClass(index, lecturerIndex = index) {
    return fetch(`${baseUrl}/api/classes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
      body: JSON.stringify({
        code: `KELAS-${index + 1}`,
        course: courses[index].name,
        lecturer: lecturers[lecturerIndex].name,
        studentIds: ['student-1'],
        day: 'Senin',
        time: '08:00-10:00',
        room: `R.${index + 1}`,
        capacity: 30,
        status: 'Aktif',
      }),
    })
  }

  const wrongLecturer = await createClass(0, 1)
  assert.equal(wrongLecturer.status, 409)
  assert.match((await wrongLecturer.json()).error, /dosen yang tercatat/)

  for (let index = 0; index < 4; index += 1) {
    assert.equal((await createClass(index)).status, 201)
  }

  const overLimit = await createClass(4)
  assert.equal(overLimit.status, 409)
  assert.match((await overLimit.json()).error, /maksimal mahasiswa adalah 24 SKS/)
})

test('class assignment enforces the 12 SKS lecturer limit', async () => {
  const lecturer = { id: 'lecturer-1', name: 'Dosen Tunggal', status: 'Aktif' }
  const courses = Array.from({ length: 3 }, (_, index) => ({
    id: `course-${index + 1}`,
    name: `Mata Kuliah ${index + 1}`,
    sks: 6,
    lecturer: lecturer.name,
    status: 'Aktif',
  }))
  const baseUrl = await startServer({ lecturers: [lecturer], courses })
  const admin = await login(baseUrl, 'admin', 'admin123')

  async function createClass(index) {
    return fetch(`${baseUrl}/api/classes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: admin.cookie },
      body: JSON.stringify({
        code: `KELAS-${index + 1}`,
        course: courses[index].name,
        lecturer: lecturer.name,
        studentIds: [],
        day: 'Senin',
        time: '08:00-10:00',
        room: `R.${index + 1}`,
        capacity: 30,
        status: 'Aktif',
      }),
    })
  }

  assert.equal((await createClass(0)).status, 201)
  assert.equal((await createClass(1)).status, 201)
  const overLimit = await createClass(2)
  assert.equal(overLimit.status, 409)
  assert.match((await overLimit.json()).error, /batas maksimal dosen adalah 12 SKS/)
})

