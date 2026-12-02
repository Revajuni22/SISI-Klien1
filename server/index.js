import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { MAX_LECTURER_SKS, MAX_STUDENT_SKS } from '../shared/academicLimits.js'
import { defaultPermissionsForRole, permissionDefinitions, roleOptions } from '../shared/access.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sessionLifetime = 8 * 60 * 60 * 1000
const passwordBytes = 64
const dummyHash = scryptSync('invalid-password', 'portal:unknown', passwordBytes)
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

function makeUser({ username, email, password, passwordHash, name, role, nim = '', major = '', permissions }) {
  return {
    username,
    email,
    passwordHash: passwordHash
      ? Buffer.from(passwordHash, 'hex')
      : scryptSync(password, `portal:${username}`, passwordBytes),
    profile: {
      id: username,
      username,
      name,
      email,
      role,
      nim,
      major,
      permissions: Array.isArray(permissions) ? [...permissions] : defaultPermissionsForRole(role),
    },
  }
}

function createUsers(demoUsers) {
  if (demoUsers) {
    const demoAccounts = JSON.parse(readFileSync(resolve(root, 'server/data/users.json'), 'utf8'))
    return demoAccounts.map((account) => makeUser(account))
  }

  const required = ['ADMIN_USERNAME', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'STUDENT_USERNAME', 'STUDENT_EMAIL', 'STUDENT_PASSWORD']
  const missing = required.filter((key) => !process.env[key])
  if (missing.length) throw new Error(`Konfigurasi akun produksi belum lengkap: ${missing.join(', ')}`)
  if (process.env.ADMIN_PASSWORD.length < 12 || process.env.STUDENT_PASSWORD.length < 12) {
    throw new Error('Kata sandi produksi harus memiliki minimal 12 karakter.')
  }
  if (process.env.ADMIN_USERNAME.toLowerCase() === process.env.STUDENT_USERNAME.toLowerCase()
    || process.env.ADMIN_EMAIL.toLowerCase() === process.env.STUDENT_EMAIL.toLowerCase()) {
    throw new Error('Akun admin dan mahasiswa harus menggunakan username serta email yang berbeda.')
  }

  return [
    makeUser({
      username: process.env.ADMIN_USERNAME,
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
      name: process.env.ADMIN_NAME || 'Administrator',
      role: 'admin',
    }),
    makeUser({
      username: process.env.STUDENT_USERNAME,
      email: process.env.STUDENT_EMAIL,
      password: process.env.STUDENT_PASSWORD,
      name: process.env.STUDENT_NAME || 'Mahasiswa',
      role: 'mahasiswa',
      nim: process.env.STUDENT_NIM || '',
      major: process.env.STUDENT_MAJOR || '',
    }),
  ]
}

function parseCookies(header = '') {
  return Object.fromEntries(
    header.split(';').map((part) => {
      const separator = part.indexOf('=')
      return separator < 0
        ? [part.trim(), '']
        : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()]
    }).filter(([key]) => key),
  )
}

function sendJson(response, status, data, headers = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  })
  response.end(JSON.stringify(data))
}

async function readJson(request) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > 16_384) {
      const error = new Error('Ukuran permintaan terlalu besar.')
      error.status = 413
      throw error
    }
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    const error = new Error('Format permintaan tidak valid.')
    error.status = 400
    throw error
  }
}

function validStudent(data) {
  return typeof data.name === 'string'
    && data.name.trim().length > 0
    && typeof data.email === 'string'
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())
    && typeof data.nim === 'string'
    && data.nim.trim().length > 0
    && typeof data.major === 'string'
    && data.major.trim().length > 0
}

function validTimeRange(value) {
  const parts = value.split('-')
  if (parts.length !== 2) return false
  const toMinutes = (time) => {
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return null
    const [hours, minutes] = time.split(':').map(Number)
    return hours * 60 + minutes
  }
  const start = toMinutes(parts[0])
  const end = toMinutes(parts[1])
  return start !== null && end !== null && end > start
}

function normalizeCatalogRecord(type, data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  const text = (value) => typeof value === 'string' ? value.trim() : ''
  const status = text(data.status)
  if (!['Aktif', 'Tidak Aktif'].includes(status)) return null

  if (type === 'lecturers') {
    const record = {
      nidn: text(data.nidn),
      name: text(data.name),
      email: text(data.email).toLowerCase(),
      phone: text(data.phone),
      program: text(data.program),
      position: text(data.position),
      status,
    }
    return /^\d{10}$/.test(record.nidn)
      && record.name
      && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email)
      && record.phone
      && record.program
      && record.position
      ? record
      : null
  }

  if (type === 'courses') {
    const sks = Number(data.sks)
    const semester = Number(data.semester)
    const record = {
      code: text(data.code).toUpperCase(),
      name: text(data.name),
      sks,
      semester,
      program: text(data.program),
      lecturer: text(data.lecturer),
      status,
    }
    return record.code
      && record.name
      && Number.isInteger(sks) && sks >= 1 && sks <= 6
      && Number.isInteger(semester) && semester >= 1 && semester <= 14
      && record.program
      && record.lecturer
      ? record
      : null
  }

  if (type === 'classes') {
    const capacity = Number(data.capacity)
    const studentIds = data.studentIds === undefined
      ? []
      : Array.isArray(data.studentIds)
        ? data.studentIds.map(text)
        : null
    if (!studentIds || studentIds.some((id) => !id) || new Set(studentIds).size !== studentIds.length) return null
    const record = {
      code: text(data.code).toUpperCase(),
      course: text(data.course),
      lecturer: text(data.lecturer),
      studentIds,
      day: text(data.day),
      time: text(data.time),
      room: text(data.room),
      capacity,
      status,
    }
    return record.code
      && record.course
      && record.lecturer
      && ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].includes(record.day)
      && validTimeRange(record.time)
      && record.room
      && Number.isInteger(capacity) && capacity >= 1 && capacity <= 100
      ? record
      : null
  }

  return null
}

function validRegistration(data, role) {
  const minimumPasswordLength = process.env.NODE_ENV === 'production' ? 12 : 8
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false
  const commonFieldsValid = typeof data.username === 'string'
    && /^[a-zA-Z0-9._-]{3,32}$/.test(data.username.trim())
    && typeof data.name === 'string'
    && data.name.trim().length > 0
    && typeof data.email === 'string'
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())
    && typeof data.password === 'string'
    && data.password.length >= minimumPasswordLength
  if (!commonFieldsValid) return false
  if (role === 'admin') return true
  return typeof data.nim === 'string'
    && data.nim.trim().length > 0
    && typeof data.major === 'string'
    && data.major.trim().length > 0
}

export function createAppServer({
  dataFile = resolve(root, 'server/data/students.json'),
  demoUsers = process.env.NODE_ENV === 'development',
  registrationDataFile = resolve(root, 'server/data/registered-users.json'),
  accessDataFile = resolve(root, 'server/data/user-access.json'),
  lecturersDataFile = resolve(root, 'server/data/lecturers.json'),
  coursesDataFile = resolve(root, 'server/data/courses.json'),
  classesDataFile = resolve(root, 'server/data/classes.json'),
} = {}) {
  if (!existsSync(registrationDataFile)) writeFileSync(registrationDataFile, '[]\n', 'utf8')
  const registeredAccounts = JSON.parse(readFileSync(registrationDataFile, 'utf8'))
  if (!Array.isArray(registeredAccounts)) throw new Error('Format file registrasi user tidak valid.')
  if (!existsSync(accessDataFile)) writeFileSync(accessDataFile, '{}\n', 'utf8')
  const savedAccess = JSON.parse(readFileSync(accessDataFile, 'utf8'))
  if (!savedAccess || typeof savedAccess !== 'object' || Array.isArray(savedAccess)) {
    throw new Error('Format file hak akses user tidak valid.')
  }
  const validPermissionKeys = new Set(permissionDefinitions.map(({ key }) => key))
  for (const [username, access] of Object.entries(savedAccess)) {
    if (!username || !access || typeof access !== 'object' || Array.isArray(access)
      || !roleOptions.some(({ value }) => value === access.role)
      || !Array.isArray(access.permissions)
      || access.permissions.some((permission) => !validPermissionKeys.has(permission))) {
      throw new Error('Data role atau permission user tidak valid.')
    }
  }
  const users = [
    ...createUsers(demoUsers),
    ...registeredAccounts.map((account) => makeUser(account)),
  ].map((user) => {
    const access = savedAccess[user.username.toLowerCase()]
    if (access) {
      user.profile.role = access.role
      user.profile.permissions = [...new Set(access.permissions)]
    }
    return user
  })
  if (!existsSync(dataFile)) throw new Error(`File data mahasiswa tidak ditemukan: ${dataFile}`)
  let students = JSON.parse(readFileSync(dataFile, 'utf8'))
  if (!Array.isArray(students)) throw new Error('Format file data mahasiswa tidak valid.')
  const catalogFiles = { lecturers: lecturersDataFile, courses: coursesDataFile, classes: classesDataFile }
  const catalogRecords = Object.fromEntries(Object.entries(catalogFiles).map(([resource, file]) => {
    if (!existsSync(file)) writeFileSync(file, '[]\n', 'utf8')
    const records = JSON.parse(readFileSync(file, 'utf8'))
    if (!Array.isArray(records)) throw new Error(`Format file data ${resource} tidak valid.`)
    return [resource, records]
  }))
  const sessions = new Map()

  function currentUser(request) {
    const sessionId = parseCookies(request.headers.cookie).portal_session
    const session = sessionId && sessions.get(sessionId)
    if (!session) return null
    if (session.expiresAt <= Date.now()) {
      sessions.delete(sessionId)
      return null
    }
    return session.user
  }

  function requirePermission(request, response, permission) {
    const user = currentUser(request)
    if (!user) {
      sendJson(response, 401, { error: 'Silakan masuk terlebih dahulu.' })
      return null
    }
    if (!user.permissions?.includes(permission)) {
      sendJson(response, 403, { error: 'Anda tidak memiliki izin untuk mengakses data ini.' })
      return null
    }
    return user
  }

  function saveStudents(nextStudents) {
    writeFileSync(dataFile, `${JSON.stringify(nextStudents, null, 2)}\n`, 'utf8')
    students = nextStudents
  }

  function saveCatalogRecords(resource, nextRecords) {
    const file = catalogFiles[resource]
    writeFileSync(file, `${JSON.stringify(nextRecords, null, 2)}\n`, 'utf8')
    catalogRecords[resource] = nextRecords
  }

  function classAssignmentError(record, excludedClassId) {
    const sameName = (first, second) => first.trim().toLocaleLowerCase() === second.trim().toLocaleLowerCase()
    const course = catalogRecords.courses.find((item) => sameName(item.name, record.course))
    if (!course || course.status !== 'Aktif') {
      return { status: 409, error: 'Pilih mata kuliah aktif yang terdaftar.' }
    }

    const lecturer = catalogRecords.lecturers.find((item) => sameName(item.name, record.lecturer))
    if (!lecturer || lecturer.status !== 'Aktif') {
      return { status: 409, error: 'Pilih dosen aktif yang terdaftar.' }
    }
    if (!sameName(course.lecturer, lecturer.name)) {
      return { status: 409, error: 'Setiap mata kuliah hanya dapat diampu dosen yang tercatat pada data mata kuliah.' }
    }

    const otherClasses = catalogRecords.classes.filter((item) => item.id !== excludedClassId)
    if (record.studentIds.length > record.capacity) {
      return { status: 409, error: 'Jumlah mahasiswa melebihi kapasitas kelas.' }
    }

    const selectedStudents = students.filter((student) => record.studentIds.includes(student.id))
    if (selectedStudents.length !== record.studentIds.length) {
      return { status: 409, error: 'Satu atau beberapa mahasiswa yang dipilih tidak ditemukan.' }
    }

    const conflictingClass = otherClasses.find((item) =>
      sameName(item.course, record.course) && !sameName(item.lecturer, record.lecturer))
    if (conflictingClass) {
      return { status: 409, error: 'Mata kuliah ini sudah ditetapkan kepada dosen lain.' }
    }

    const courseForClass = (classRecord) => catalogRecords.courses.find((item) => sameName(item.name, classRecord.course))
    const lecturerLoad = otherClasses
      .filter((item) => sameName(item.lecturer, record.lecturer))
      .reduce((total, item) => total + (Number(courseForClass(item)?.sks) || 0), 0)
      + course.sks
    if (lecturerLoad > MAX_LECTURER_SKS) {
      return {
        status: 409,
        error: `Beban dosen akan menjadi ${lecturerLoad} SKS; batas maksimal dosen adalah ${MAX_LECTURER_SKS} SKS.`,
      }
    }

    for (const student of selectedStudents) {
      const enrolledClasses = otherClasses.filter((item) => item.studentIds?.includes(student.id))
      const enrolledCourses = new Set()
      let studentLoad = 0
      for (const item of enrolledClasses) {
        const courseKey = item.course.trim().toLocaleLowerCase()
        if (enrolledCourses.has(courseKey)) continue
        enrolledCourses.add(courseKey)
        studentLoad += Number(courseForClass(item)?.sks) || 0
      }

      const courseKey = course.name.trim().toLocaleLowerCase()
      if (enrolledCourses.has(courseKey)) {
        return {
          status: 409,
          error: `${student.name} sudah terdaftar pada kelas mata kuliah ${course.name}.`,
        }
      }
      studentLoad += course.sks
      if (studentLoad > MAX_STUDENT_SKS) {
        return {
          status: 409,
          error: `Total SKS ${student.name} akan menjadi ${studentLoad}; batas maksimal mahasiswa adalah ${MAX_STUDENT_SKS} SKS.`,
        }
      }
    }

    return null
  }

  function courseLecturerError(record) {
    const lecturer = catalogRecords.lecturers.find((item) =>
      item.status === 'Aktif' && item.name.trim().toLocaleLowerCase() === record.lecturer.trim().toLocaleLowerCase())
    return lecturer ? null : { status: 409, error: 'Pilih dosen aktif yang terdaftar.' }
  }

  function catalogUpdateError(resource, existing, record) {
    const sameName = (first, second) => first.trim().toLocaleLowerCase() === second.trim().toLocaleLowerCase()
    if (resource === 'lecturers') {
      const referenced = catalogRecords.courses.some((course) => sameName(course.lecturer, existing.name))
        || catalogRecords.classes.some((classRecord) => sameName(classRecord.lecturer, existing.name))
      if (referenced && (!sameName(record.name, existing.name) || record.status !== 'Aktif')) {
        return { status: 409, error: 'Nama atau status dosen tidak dapat diubah saat dosen masih terhubung dengan mata kuliah atau kelas.' }
      }
    }

    if (resource === 'courses') {
      const linkedClasses = catalogRecords.classes.filter((classRecord) => sameName(classRecord.course, existing.name))
      if (linkedClasses.length === 0) return null
      if (!sameName(record.name, existing.name) || !sameName(record.lecturer, existing.lecturer) || record.status !== 'Aktif') {
        return { status: 409, error: 'Nama, dosen, atau status mata kuliah tidak dapat diubah saat mata kuliah masih digunakan kelas.' }
      }

      const coursesWithUpdate = catalogRecords.courses.map((course) => course.id === existing.id ? record : course)
      const courseForClass = (classRecord) => coursesWithUpdate.find((course) => sameName(course.name, classRecord.course))
      const lecturerLoad = catalogRecords.classes
        .filter((classRecord) => sameName(classRecord.lecturer, record.lecturer))
        .reduce((total, classRecord) => total + (Number(courseForClass(classRecord)?.sks) || 0), 0)
      if (lecturerLoad > MAX_LECTURER_SKS) {
        return { status: 409, error: `Perubahan SKS akan melebihi batas dosen ${MAX_LECTURER_SKS} SKS.` }
      }

      for (const student of students) {
        const studentCourses = new Set()
        let studentLoad = 0
        for (const classRecord of catalogRecords.classes) {
          if (!classRecord.studentIds?.includes(student.id)) continue
          const courseKey = classRecord.course.trim().toLocaleLowerCase()
          if (studentCourses.has(courseKey)) continue
          studentCourses.add(courseKey)
          studentLoad += Number(courseForClass(classRecord)?.sks) || 0
        }
        if (studentLoad > MAX_STUDENT_SKS) {
          return { status: 409, error: `Perubahan SKS akan membuat total ${student.name} melebihi ${MAX_STUDENT_SKS} SKS.` }
        }
      }
    }

    return null
  }

  function catalogDeleteError(resource, record) {
    const sameName = (first, second) => first.trim().toLocaleLowerCase() === second.trim().toLocaleLowerCase()
    if (resource === 'courses' && catalogRecords.classes.some((item) => sameName(item.course, record.name))) {
      return { status: 409, error: 'Mata kuliah masih digunakan kelas. Hapus atau ubah kelas terkait terlebih dahulu.' }
    }
    if (resource === 'lecturers'
      && (catalogRecords.courses.some((item) => sameName(item.lecturer, record.name))
        || catalogRecords.classes.some((item) => sameName(item.lecturer, record.name)))) {
      return { status: 409, error: 'Dosen masih terhubung dengan mata kuliah atau kelas.' }
    }
    return null
  }

  function registerUser(body, role, response) {
    const minimumPasswordLength = process.env.NODE_ENV === 'production' ? 12 : 8
    if (!validRegistration(body, role)) {
      sendJson(response, 400, {
        error: role === 'mahasiswa'
          ? `Username, nama, email, password minimal ${minimumPasswordLength} karakter, NIM, dan program studi wajib diisi dengan benar.`
          : `Username, nama, email, dan password minimal ${minimumPasswordLength} karakter wajib diisi dengan benar.`,
      })
      return
    }

    const username = body.username.trim().toLowerCase()
    const email = body.email.trim().toLowerCase()
    const nim = role === 'mahasiswa' ? body.nim.trim() : ''
    const duplicate = users.some((user) =>
      user.username.toLowerCase() === username
      || user.email.toLowerCase() === email
      || (nim && user.profile.nim === nim),
    )
    if (duplicate) {
      sendJson(response, 409, { error: 'Username, email, atau NIM sudah digunakan.' })
      return
    }

    const account = {
      username,
      email,
      passwordHash: scryptSync(body.password, `portal:${username}`, passwordBytes).toString('hex'),
      name: body.name.trim(),
      role,
      nim,
      major: role === 'mahasiswa' ? body.major.trim() : '',
    }
    const nextAccounts = [...registeredAccounts, account]
    writeFileSync(registrationDataFile, `${JSON.stringify(nextAccounts, null, 2)}\n`, 'utf8')
    registeredAccounts.push(account)
    const user = makeUser(account)
    users.push(user)
    sendJson(response, 201, { user: user.profile })
  }

  function serveFrontend(pathname, response) {
    let requestedPath
    try {
      requestedPath = decodeURIComponent(pathname)
    } catch {
      sendJson(response, 400, { error: 'Alamat halaman tidak valid.' })
      return
    }
    const distDirectory = resolve(root, 'dist')
    let filePath = resolve(distDirectory, `.${requestedPath === '/' ? '/index.html' : requestedPath}`)
    if (filePath !== distDirectory && !filePath.startsWith(`${distDirectory}${sep}`)) {
      sendJson(response, 400, { error: 'Alamat halaman tidak valid.' })
      return
    }
    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      if (extname(requestedPath)) {
        sendJson(response, 404, { error: 'File tidak ditemukan.' })
        return
      }
      filePath = resolve(distDirectory, 'index.html')
    }
    if (!existsSync(filePath)) {
      sendJson(response, 404, { error: 'Frontend belum dibangun. Jalankan npm run build.' })
      return
    }
    const extension = extname(filePath).toLowerCase()
    const cache = requestedPath.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache'
    response.writeHead(200, {
      'Content-Type': mimeTypes[extension] || 'application/octet-stream',
      'Cache-Control': cache,
      'X-Content-Type-Options': 'nosniff',
    })
    response.end(readFileSync(filePath))
  }

  const server = createServer(async (request, response) => {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`)
    const method = request.method || 'GET'

    try {
      if (method === 'POST' && url.pathname === '/api/auth/login') {
        const body = await readJson(request)
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          sendJson(response, 400, { error: 'Email/username dan kata sandi wajib diisi.' })
          return
        }
        const identifier = typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : ''
        const password = typeof body.password === 'string' ? body.password : ''
        if (!identifier || !password) {
          sendJson(response, 400, { error: 'Email/username dan kata sandi wajib diisi.' })
          return
        }
        const user = users.find((entry) => entry.username.toLowerCase() === identifier || entry.email.toLowerCase() === identifier)
        const candidate = scryptSync(password, `portal:${user?.username || 'unknown'}`, passwordBytes)
        const passwordMatches = timingSafeEqual(candidate, user?.passwordHash || dummyHash)
        if (!user || !passwordMatches) {
          sendJson(response, 401, { error: 'Email/username atau kata sandi salah.' })
          return
        }
        const sessionId = randomBytes(32).toString('hex')
        sessions.set(sessionId, { user: user.profile, expiresAt: Date.now() + sessionLifetime })
        const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
        sendJson(response, 200, { user: user.profile }, {
          'Set-Cookie': `portal_session=${sessionId}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sessionLifetime / 1000}${secure}`,
        })
        return
      }

      if (method === 'POST' && url.pathname === '/api/auth/register') {
        registerUser(await readJson(request), 'mahasiswa', response)
        return
      }

      if (method === 'POST' && url.pathname === '/api/auth/users') {
        if (!requirePermission(request, response, 'users:manage')) return
        const body = await readJson(request)
        if (!['admin', 'mahasiswa'].includes(body?.role)) {
          sendJson(response, 400, { error: 'Pilih peran Admin atau Mahasiswa.' })
          return
        }
        registerUser(body, body.role, response)
        return
      }

      if (method === 'GET' && url.pathname === '/api/auth/users') {
        if (!requirePermission(request, response, 'users:manage')) return
        sendJson(response, 200, { users: users.map(({ profile }) => profile) })
        return
      }

      const managedUserRoute = url.pathname.match(/^\/api\/auth\/users\/([^/]+)$/)
      if (managedUserRoute && method === 'PUT') {
        if (!requirePermission(request, response, 'users:manage')) return
        const username = decodeURIComponent(managedUserRoute[1]).toLowerCase()
        const user = users.find((entry) => entry.username.toLowerCase() === username)
        if (!user) {
          sendJson(response, 404, { error: 'Pengguna tidak ditemukan.' })
          return
        }

        const body = await readJson(request)
        if (!roleOptions.some(({ value }) => value === body?.role)
          || !Array.isArray(body.permissions)
          || body.permissions.some((permission) => !validPermissionKeys.has(permission))) {
          sendJson(response, 400, { error: 'Role atau daftar permission tidak valid.' })
          return
        }
        const permissions = [...new Set(body.permissions)]
        const retainsManager = users.some((entry) =>
          entry === user
            ? permissions.includes('users:manage')
            : entry.profile.permissions.includes('users:manage'),
        )
        if (!retainsManager) {
          sendJson(response, 409, { error: 'Setidaknya satu pengguna harus memiliki izin mengelola pengguna.' })
          return
        }

        const access = { role: body.role, permissions }
        const nextSavedAccess = { ...savedAccess, [username]: access }
        writeFileSync(accessDataFile, `${JSON.stringify(nextSavedAccess, null, 2)}\n`, 'utf8')
        Object.assign(savedAccess, nextSavedAccess)
        user.profile.role = body.role
        user.profile.permissions = permissions
        sendJson(response, 200, { user: user.profile })
        return
      }

      if (method === 'GET' && url.pathname === '/api/auth/me') {
        const user = currentUser(request)
        if (!user) {
          sendJson(response, 200, { user: null })
          return
        }
        sendJson(response, 200, { user })
        return
      }

      if (method === 'PUT' && url.pathname === '/api/auth/profile') {
        const sessionUser = requirePermission(request, response, 'settings:manage')
        if (!sessionUser) return
        const body = await readJson(request)
        const name = typeof body?.name === 'string' ? body.name.trim() : ''
        const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
        if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          sendJson(response, 400, { error: 'Nama dan alamat email admin harus diisi dengan benar.' })
          return
        }
        const admin = users.find((entry) => entry.profile === sessionUser)
        if (users.some((entry) => entry !== admin && entry.email.toLowerCase() === email)) {
          sendJson(response, 409, { error: 'Email tersebut sudah digunakan akun lain.' })
          return
        }
        admin.email = email
        admin.profile.name = name
        admin.profile.email = email
        sendJson(response, 200, { user: admin.profile })
        return
      }

      if (method === 'POST' && url.pathname === '/api/auth/password') {
        const sessionUser = requirePermission(request, response, 'settings:manage')
        if (!sessionUser) return
        const body = await readJson(request)
        const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : ''
        const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : ''
        if (!currentPassword || newPassword.length < 8) {
          sendJson(response, 400, { error: 'Kata sandi saat ini wajib diisi dan kata sandi baru minimal 8 karakter.' })
          return
        }
        const admin = users.find((entry) => entry.profile === sessionUser)
        const candidate = scryptSync(currentPassword, `portal:${admin.username}`, passwordBytes)
        if (!timingSafeEqual(candidate, admin.passwordHash)) {
          sendJson(response, 401, { error: 'Kata sandi saat ini tidak sesuai.' })
          return
        }
        admin.passwordHash = scryptSync(newPassword, `portal:${admin.username}`, passwordBytes)
        sendJson(response, 200, { message: 'Kata sandi berhasil diubah.' })
        return
      }

      if (method === 'POST' && url.pathname === '/api/auth/logout') {
        const sessionId = parseCookies(request.headers.cookie).portal_session
        if (sessionId) sessions.delete(sessionId)
        const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
        sendJson(response, 200, { message: 'Anda telah keluar.' }, {
          'Set-Cookie': `portal_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`,
        })
        return
      }

      const catalogRoute = url.pathname.match(/^\/api\/(lecturers|courses|classes)(?:\/([^/]+))?$/)
      if (catalogRoute) {
        const [, resource, encodedId] = catalogRoute
        const permission = {
          lecturers: 'lecturers:manage',
          courses: 'courses:manage',
          classes: 'classes:manage',
        }[resource]
        if (!requirePermission(request, response, permission)) return

        if (method === 'GET' && !encodedId) {
          sendJson(response, 200, { [resource]: catalogRecords[resource] })
          return
        }

        const uniqueFields = {
          lecturers: ['nidn', 'email', 'name'],
          courses: ['code', 'name'],
          classes: ['code'],
        }[resource]
        const duplicateError = {
          lecturers: 'Nama, NIDN, atau email dosen sudah digunakan.',
          courses: 'Kode atau nama mata kuliah sudah digunakan.',
          classes: 'Kode kelas sudah digunakan.',
        }[resource]
        const singular = { lecturers: 'lecturer', courses: 'course', classes: 'class' }[resource]

        if (method === 'POST' && !encodedId) {
          const record = normalizeCatalogRecord(resource, await readJson(request))
          if (!record) {
            sendJson(response, 400, { error: 'Periksa kembali semua data wajib dan format yang diminta.' })
            return
          }
          if (resource === 'courses') {
            const lecturerError = courseLecturerError(record)
            if (lecturerError) {
              sendJson(response, lecturerError.status, { error: lecturerError.error })
              return
            }
          }
          if (resource === 'classes') {
            const assignmentError = classAssignmentError(record)
            if (assignmentError) {
              sendJson(response, assignmentError.status, { error: assignmentError.error })
              return
            }
          }
          const duplicate = catalogRecords[resource].some((existing) =>
            uniqueFields.some((field) => String(existing[field]).toLowerCase() === String(record[field]).toLowerCase()),
          )
          if (duplicate) {
            sendJson(response, 409, { error: duplicateError })
            return
          }
          const created = { id: randomUUID(), ...record }
          saveCatalogRecords(resource, [created, ...catalogRecords[resource]])
          sendJson(response, 201, { [singular]: created })
          return
        }

        if (encodedId && method === 'PUT') {
          const id = decodeURIComponent(encodedId)
          const existing = catalogRecords[resource].find((item) => item.id === id)
          if (!existing) {
            sendJson(response, 404, { error: 'Data tidak ditemukan.' })
            return
          }
          const record = normalizeCatalogRecord(resource, await readJson(request))
          if (!record) {
            sendJson(response, 400, { error: 'Periksa kembali semua data wajib dan format yang diminta.' })
            return
          }
          if (resource === 'courses') {
            const lecturerError = courseLecturerError(record)
            if (lecturerError) {
              sendJson(response, lecturerError.status, { error: lecturerError.error })
              return
            }
          }
          const duplicate = catalogRecords[resource].some((item) => item.id !== id
            && uniqueFields.some((field) => String(item[field]).toLowerCase() === String(record[field]).toLowerCase()))
          if (duplicate) {
            sendJson(response, 409, { error: duplicateError })
            return
          }
          const updateError = catalogUpdateError(resource, existing, record)
          if (updateError) {
            sendJson(response, updateError.status, { error: updateError.error })
            return
          }
          if (resource === 'classes') {
            const assignmentError = classAssignmentError(record, id)
            if (assignmentError) {
              sendJson(response, assignmentError.status, { error: assignmentError.error })
              return
            }
          }
          const updated = { ...existing, ...record }
          saveCatalogRecords(resource, catalogRecords[resource].map((item) => item.id === id ? updated : item))
          sendJson(response, 200, { [singular]: updated })
          return
        }

        if (encodedId && method === 'DELETE') {
          const id = decodeURIComponent(encodedId)
          const existing = catalogRecords[resource].find((item) => item.id === id)
          if (!existing) {
            sendJson(response, 404, { error: 'Data tidak ditemukan.' })
            return
          }
          const deleteError = catalogDeleteError(resource, existing)
          if (deleteError) {
            sendJson(response, deleteError.status, { error: deleteError.error })
            return
          }
          const remaining = catalogRecords[resource].filter((item) => item.id !== id)
          saveCatalogRecords(resource, remaining)
          sendJson(response, 200, { message: 'Data berhasil dihapus.' })
          return
        }
      }

      if (url.pathname === '/api/students' && method === 'GET') {
        if (!requirePermission(request, response, 'students:manage')) return
        sendJson(response, 200, { students })
        return
      }

      if (url.pathname === '/api/students' && method === 'POST') {
        if (!requirePermission(request, response, 'students:manage')) return
        const body = await readJson(request)
        if (!body || typeof body !== 'object' || !validStudent(body)) {
          sendJson(response, 400, { error: 'Nama, email, NIM, dan program studi harus diisi dengan benar.' })
          return
        }
        if (students.some((student) => student.email.toLowerCase() === body.email.trim().toLowerCase() || student.nim === body.nim.trim())) {
          sendJson(response, 409, { error: 'Email atau NIM sudah terdaftar.' })
          return
        }
        const student = {
          id: randomUUID(),
          name: body.name.trim(),
          email: body.email.trim().toLowerCase(),
          nim: body.nim.trim(),
          major: body.major.trim(),
        }
        saveStudents([student, ...students])
        sendJson(response, 201, { student })
        return
      }

      const studentRoute = url.pathname.match(/^\/api\/students\/([^/]+)$/)
      if (studentRoute && method === 'PUT') {
        if (!requirePermission(request, response, 'students:manage')) return
        const studentId = decodeURIComponent(studentRoute[1])
        const existing = students.find((student) => student.id === studentId)
        if (!existing) {
          sendJson(response, 404, { error: 'Data mahasiswa tidak ditemukan.' })
          return
        }
        const body = await readJson(request)
        if (!body || typeof body !== 'object' || !validStudent(body)) {
          sendJson(response, 400, { error: 'Nama, email, NIM, dan program studi harus diisi dengan benar.' })
          return
        }
        const duplicate = students.some((student) => student.id !== studentId
          && (student.email.toLowerCase() === body.email.trim().toLowerCase() || student.nim === body.nim.trim()))
        if (duplicate) {
          sendJson(response, 409, { error: 'Email atau NIM sudah terdaftar.' })
          return
        }
        const updated = {
          ...existing,
          name: body.name.trim(),
          email: body.email.trim().toLowerCase(),
          nim: body.nim.trim(),
          major: body.major.trim(),
        }
        saveStudents(students.map((student) => student.id === studentId ? updated : student))
        sendJson(response, 200, { student: updated })
        return
      }

      if (studentRoute && method === 'DELETE') {
        if (!requirePermission(request, response, 'students:manage')) return
        const studentId = decodeURIComponent(studentRoute[1])
        if (catalogRecords.classes.some((classRecord) => classRecord.studentIds?.includes(studentId))) {
          sendJson(response, 409, { error: 'Mahasiswa masih terdaftar pada kelas. Hapus mahasiswa dari kelas terlebih dahulu.' })
          return
        }
        const remaining = students.filter((student) => student.id !== studentId)
        if (remaining.length === students.length) {
          sendJson(response, 404, { error: 'Data mahasiswa tidak ditemukan.' })
          return
        }
        saveStudents(remaining)
        sendJson(response, 200, { message: 'Data mahasiswa berhasil dihapus.' })
        return
      }

      if (!url.pathname.startsWith('/api') && method === 'GET') {
        serveFrontend(url.pathname, response)
        return
      }
      sendJson(response, 404, { error: 'Endpoint tidak ditemukan.' })
    } catch (error) {
      if (error.status) {
        sendJson(response, error.status, { error: error.message })
        return
      }
      console.error('Kesalahan API:', error)
      sendJson(response, 500, { error: 'Terjadi kesalahan pada server.' })
    }
  })

  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const server = createAppServer()
  const port = Number(process.env.PORT || process.env.API_PORT || 3001)
  const host = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1')
  server.listen(port, host, () => {
    console.log(`API portal berjalan pada http://${host}:${port}`)
  })
}
