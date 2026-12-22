import { createClient } from 'npm:@supabase/supabase-js@2'
import { defaultPermissionsForRole, permissionDefinitions } from '../../../shared/access.js'
import { MAX_LECTURER_SKS, MAX_STUDENT_SKS } from '../../../shared/academicLimits.js'

type UserProfile = {
  id: string
  username: string
  name: string
  email: string
  role: 'admin' | 'mahasiswa'
  nim: string
  major: string
  permissions: string[]
}

type StoredUser = {
  username: string
  email: string
  passwordHash: string
  profile: UserProfile
}

type PortalState = {
  initialized: boolean
  users: StoredUser[]
  students: Record<string, unknown>[]
  lecturers: Record<string, unknown>[]
  courses: Record<string, unknown>[]
  classes: Record<string, unknown>[]
  sessions: Record<string, { userId: string; expiresAt: number }>
}

const sessionLifetime = 8 * 60 * 60 * 1000
const cookieName = 'portal_session'
const allowedPermissions = new Set(permissionDefinitions.map(({ key }) => key))
class StateConflictError extends Error {}
const supabaseUrl = Deno.env.get('SUPABASE_URL')
const supabaseKey = Deno.env.get('SUPABASE_SECRET_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } })
  : null

const initialStudents = [
  { id: '42742f6b-3232-4732-820e-5ebe97dfcfbb', name: 'Alesya Humaria Rinjani', email: 'alesya@gmail.com', nim: 'K11.2040.2725', major: 'Kedokteran' },
  { id: 'a11-2024-16063', name: 'Reva Juni Pratama', email: 'revajunipratama@gmail.com', nim: 'A11.2024.16063', major: 'Teknik Informatika' },
  { id: 'a11-2024-16064', name: 'Nadia Putri', email: 'nadia@kampus.ac.id', nim: 'A11.2024.16064', major: 'Sistem Informasi' },
  { id: 'a11-2024-16065', name: 'Bima Saputra', email: 'bima@kampus.ac.id', nim: 'A11.2024.16065', major: 'Teknik Sipil' },
]

const initialLecturers = [
  { id: 'dosen-1', nidn: '0612047801', name: 'Dr. Budi Santoso, M.Kom.', email: 'budi.santoso@kampus.ac.id', phone: '0812-3456-7801', program: 'Teknik Informatika', position: 'Lektor Kepala', status: 'Aktif' },
  { id: 'dosen-2', nidn: '0621098502', name: 'Nina Kurniawati, M.Kom.', email: 'nina.kurniawati@kampus.ac.id', phone: '0813-4567-8502', program: 'Sistem Informasi', position: 'Lektor', status: 'Aktif' },
  { id: 'dosen-3', nidn: '0605038003', name: 'Dr. Arif Wibowo, S.E., M.M.', email: 'arif.wibowo@kampus.ac.id', phone: '0815-5678-8003', program: 'Manajemen', position: 'Lektor Kepala', status: 'Aktif' },
  { id: 'dosen-4', nidn: '0614078204', name: 'Ir. Rina Puspita, M.T.', email: 'rina.puspita@kampus.ac.id', phone: '0817-6789-8204', program: 'Teknik Sipil', position: 'Asisten Ahli', status: 'Aktif' },
]

const initialCourses = [
  { id: 'mk-1', code: 'IF101', name: 'Algoritma dan Pemrograman', sks: 3, semester: 1, program: 'Teknik Informatika', lecturer: 'Dr. Budi Santoso, M.Kom.', status: 'Aktif' },
  { id: 'mk-2', code: 'IF204', name: 'Struktur Data', sks: 3, semester: 3, program: 'Teknik Informatika', lecturer: 'Dr. Budi Santoso, M.Kom.', status: 'Aktif' },
  { id: 'mk-3', code: 'SI203', name: 'Analisis dan Perancangan Sistem', sks: 3, semester: 4, program: 'Sistem Informasi', lecturer: 'Nina Kurniawati, M.Kom.', status: 'Aktif' },
  { id: 'mk-4', code: 'MN102', name: 'Pengantar Manajemen', sks: 2, semester: 1, program: 'Manajemen', lecturer: 'Dr. Arif Wibowo, S.E., M.M.', status: 'Aktif' },
  { id: 'mk-5', code: 'TS301', name: 'Mekanika Tanah', sks: 3, semester: 5, program: 'Teknik Sipil', lecturer: 'Ir. Rina Puspita, M.T.', status: 'Aktif' },
]

const initialClasses = [
  { id: 'kelas-if101-a', code: 'IF101-A', course: 'Algoritma dan Pemrograman', lecturer: 'Dr. Budi Santoso, M.Kom.', day: 'Senin', time: '08:00-10:30', room: 'R.201', capacity: 35, status: 'Aktif', studentIds: ['42742f6b-3232-4732-820e-5ebe97dfcfbb'] },
  { id: 'kelas-si203-a', code: 'SI203-A', course: 'Analisis dan Perancangan Sistem', lecturer: 'Nina Kurniawati, M.Kom.', day: 'Rabu', time: '10:00-12:30', room: 'R.105', capacity: 35, status: 'Aktif', studentIds: [] },
]

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  })

function readCookie(request: Request, name: string) {
  return (request.headers.get('cookie') || '').split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`))
    ?.slice(name.length + 1) || ''
}

function hex(bytes: Uint8Array) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function fromHex(value: string) {
  return new Uint8Array(value.match(/.{2}/g)?.map((part) => Number.parseInt(part, 16)) || [])
}

async function derivePasswordHash(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const hash = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    key,
    256,
  ))
  return hash
}

async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await derivePasswordHash(password, salt, 120000)
  return `pbkdf2$120000$${hex(salt)}$${hex(hash)}`
}

async function verifyPassword(password: string, stored: string) {
  const [algorithm, iterations, saltHex, hashHex] = stored.split('$')
  const iterationCount = Number(iterations)
  if (algorithm !== 'pbkdf2' || iterationCount !== 120000 || !saltHex || !hashHex) return false
  const actual = await derivePasswordHash(password, fromHex(saltHex), iterationCount)
  const expected = fromHex(hashHex)
  if (actual.length !== expected.length) return false
  let mismatch = 0
  for (let index = 0; index < actual.length; index += 1) mismatch |= actual[index] ^ expected[index]
  return mismatch === 0
}

function newUser(username: string, email: string, name: string, role: 'admin' | 'mahasiswa', nim = '', major = '') {
  const profile: UserProfile = {
    id: username,
    username,
    name,
    email,
    role,
    nim,
    major,
    permissions: defaultPermissionsForRole(role),
  }
  return { profile, username, email, passwordHash: '' } satisfies StoredUser
}

async function initialState(): Promise<PortalState> {
  const names = ['ADMIN_USERNAME', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'STUDENT_USERNAME', 'STUDENT_EMAIL', 'STUDENT_PASSWORD']
  const missing = names.filter((name) => !Deno.env.get(name))
  if (missing.length) throw new Error(`Konfigurasi akun belum lengkap: ${missing.join(', ')}`)

  const adminPassword = Deno.env.get('ADMIN_PASSWORD')!
  const studentPassword = Deno.env.get('STUDENT_PASSWORD')!
  if (adminPassword.length < 12 || studentPassword.length < 12) {
    throw new Error('Kata sandi produksi harus minimal 12 karakter.')
  }
  if (Deno.env.get('ADMIN_USERNAME')!.trim().toLowerCase() === Deno.env.get('STUDENT_USERNAME')!.trim().toLowerCase()
    || Deno.env.get('ADMIN_EMAIL')!.trim().toLowerCase() === Deno.env.get('STUDENT_EMAIL')!.trim().toLowerCase()) {
    throw new Error('Akun admin dan mahasiswa harus menggunakan username serta email yang berbeda.')
  }

  const admin = newUser(
    Deno.env.get('ADMIN_USERNAME')!.trim().toLowerCase(),
    Deno.env.get('ADMIN_EMAIL')!.trim().toLowerCase(),
    Deno.env.get('ADMIN_NAME') || 'Administrator',
    'admin',
  )
  const student = newUser(
    Deno.env.get('STUDENT_USERNAME')!.trim().toLowerCase(),
    Deno.env.get('STUDENT_EMAIL')!.trim().toLowerCase(),
    Deno.env.get('STUDENT_NAME') || 'Mahasiswa',
    'mahasiswa',
    Deno.env.get('STUDENT_NIM') || '',
    Deno.env.get('STUDENT_MAJOR') || '',
  )
  admin.passwordHash = await hashPassword(adminPassword)
  student.passwordHash = await hashPassword(studentPassword)

  return {
    initialized: true,
    users: [admin, student],
    students: structuredClone(initialStudents),
    lecturers: structuredClone(initialLecturers),
    courses: structuredClone(initialCourses),
    classes: structuredClone(initialClasses),
    sessions: {},
  }
}

async function loadState() {
  if (!supabase) throw new Error('SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi.')
  const { data, error } = await supabase.from('portal_state').select('revision,state').eq('id', 1).maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Tabel portal_state belum dibuat. Jalankan migration Supabase terlebih dahulu.')
  if (data.state?.initialized) return { state: data.state as PortalState, revision: data.revision as number }

  const state = await initialState()
  const { data: saved, error: saveError } = await supabase.rpc('save_portal_state', {
    p_state: state,
    p_expected_revision: data.revision,
  })
  if (saveError) throw saveError
  if (!saved) throw new Error('Inisialisasi database sedang berlangsung; coba ulangi permintaan.')
  return { state, revision: (data.revision as number) + 1 }
}

async function saveState(state: PortalState, revision: number) {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.')
  const { data, error } = await supabase.rpc('save_portal_state', {
    p_state: state,
    p_expected_revision: revision,
  })
  if (error) throw error
  if (!data) throw new StateConflictError('Data berubah bersamaan. Silakan ulangi permintaan.')
}

function publicUser(user: StoredUser) {
  return user.profile
}

function currentUser(state: PortalState, request: Request) {
  const token = readCookie(request, cookieName)
  const session = token && state.sessions[token]
  if (!session || session.expiresAt <= Date.now()) return null
  return state.users.find((user) => user.username === session.userId)?.profile || null
}

function forbidden(user: UserProfile | null, permission?: string) {
  if (!user) return json({ error: 'Silakan masuk terlebih dahulu.' }, 401)
  if (permission && !user.permissions.includes(permission)) {
    return json({ error: 'Anda tidak memiliki izin untuk mengakses data ini.' }, 403)
  }
  return null
}

function normalizeStudent(value: Record<string, unknown>): Record<string, unknown> | null {
  const name = typeof value.name === 'string' ? value.name.trim() : ''
  const email = typeof value.email === 'string' ? value.email.trim().toLowerCase() : ''
  const nim = typeof value.nim === 'string' ? value.nim.trim() : ''
  const major = typeof value.major === 'string' ? value.major.trim() : ''
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !nim || !major) return null
  return { name, email, nim, major }
}

function normalizeCatalog(type: 'lecturers' | 'courses' | 'classes', value: Record<string, unknown>): Record<string, unknown> | null {
  const text = (key: string) => typeof value[key] === 'string' ? (value[key] as string).trim() : ''
  const status = text('status')
  if (!['Aktif', 'Tidak Aktif'].includes(status)) return null
  if (type === 'lecturers') {
    const record = { nidn: text('nidn'), name: text('name'), email: text('email').toLowerCase(), phone: text('phone'), program: text('program'), position: text('position'), status }
    return /^\d{10}$/.test(record.nidn) && record.name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email) && record.phone && record.program && record.position ? record : null
  }
  if (type === 'courses') {
    const sks = Number(value.sks)
    const semester = Number(value.semester)
    const record = { code: text('code').toUpperCase(), name: text('name'), sks, semester, program: text('program'), lecturer: text('lecturer'), status }
    return record.code && record.name && Number.isInteger(sks) && sks >= 1 && sks <= 6 && Number.isInteger(semester) && semester >= 1 && semester <= 14 && record.program && record.lecturer ? record : null
  }
  const capacity = Number(value.capacity)
  if (value.studentIds !== undefined && (!Array.isArray(value.studentIds) || value.studentIds.some((id) => typeof id !== 'string'))) return null
  const studentIds = Array.isArray(value.studentIds) ? value.studentIds as string[] : []
  const time = text('time')
  const record = { code: text('code').toUpperCase(), course: text('course'), lecturer: text('lecturer'), studentIds, day: text('day'), time, room: text('room'), capacity, status }
  return record.code && record.course && record.lecturer && ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].includes(record.day)
    && /^(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
    && record.room && Number.isInteger(capacity) && capacity >= 1 && capacity <= 100
    && studentIds.length <= capacity
    && new Set(studentIds).size === studentIds.length
    ? record
    : null
}

function validateClassAssignment(state: PortalState, record: Record<string, unknown>, excludedId?: string) {
  const sameName = (first: unknown, second: unknown) =>
    String(first).trim().toLocaleLowerCase() === String(second).trim().toLocaleLowerCase()
  const course = state.courses.find((item) => sameName(item.name, record.course))
  const lecturer = state.lecturers.find((item) => sameName(item.name, record.lecturer))
  if (!course || course.status !== 'Aktif') return 'Pilih mata kuliah aktif yang terdaftar.'
  if (!lecturer || lecturer.status !== 'Aktif') return 'Pilih dosen aktif yang terdaftar.'
  if (!sameName(course.lecturer, lecturer.name)) return 'Dosen harus sesuai dengan dosen yang tercatat pada mata kuliah.'

  const otherClasses = state.classes.filter((item) => item.id !== excludedId)
  const studentIds = record.studentIds as string[]
  const selectedStudents = state.students.filter((student) => studentIds.includes(String(student.id)))
  if (selectedStudents.length !== studentIds.length) return 'Satu atau beberapa mahasiswa yang dipilih tidak ditemukan.'
  if (otherClasses.some((item) => sameName(item.course, record.course) && !sameName(item.lecturer, record.lecturer))) {
    return 'Mata kuliah ini sudah ditetapkan kepada dosen lain.'
  }

  const courseForClass = (classRecord: Record<string, unknown>) =>
    state.courses.find((item) => sameName(item.name, classRecord.course))
  const lecturerLoad = otherClasses
    .filter((item) => sameName(item.lecturer, record.lecturer))
    .reduce((total, item) => total + (Number(courseForClass(item)?.sks) || 0), 0)
    + (Number(course.sks) || 0)
  if (lecturerLoad > MAX_LECTURER_SKS) return `Beban dosen akan melebihi batas ${MAX_LECTURER_SKS} SKS.`

  for (const student of selectedStudents) {
    const enrolledCourses = new Set<string>()
    let studentLoad = 0
    for (const item of otherClasses) {
      if (!Array.isArray(item.studentIds) || !item.studentIds.includes(student.id)) continue
      const key = String(item.course).trim().toLocaleLowerCase()
      if (enrolledCourses.has(key)) continue
      enrolledCourses.add(key)
      studentLoad += Number(courseForClass(item)?.sks) || 0
    }
    const courseKey = String(course.name).trim().toLocaleLowerCase()
    if (enrolledCourses.has(courseKey)) return `${student.name} sudah terdaftar pada kelas mata kuliah ${course.name}.`
    studentLoad += Number(course.sks) || 0
    if (studentLoad > MAX_STUDENT_SKS) return `Total SKS ${student.name} akan melebihi batas ${MAX_STUDENT_SKS} SKS.`
  }
  return null
}

async function dispatch(request: Request, state: PortalState) {
  const url = new URL(request.url)
  const path = url.pathname.replace(/^\/functions\/v1\/portal-api/, '').replace(/\/+$/, '') || '/'
  const method = request.method.toUpperCase()
  const body = ['GET', 'HEAD'].includes(method) || path === '/api/auth/logout'
    ? {}
    : await request.json().catch(() => null)
  if (!['GET', 'HEAD'].includes(method) && (!body || typeof body !== 'object' || Array.isArray(body))) {
    return { response: json({ error: 'Format permintaan tidak valid.' }, 400), dirty: false }
  }

  if (method === 'GET' && path === '/api/auth/me') {
    const user = currentUser(state, request)
    return { response: json({ user }), dirty: false }
  }

  if (method === 'POST' && path === '/api/auth/login') {
    const identifier = typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const user = state.users.find((entry) => entry.username.toLowerCase() === identifier || entry.email.toLowerCase() === identifier)
    if (!user || !await verifyPassword(password, user.passwordHash)) {
      return { response: json({ error: 'Email/username atau kata sandi salah.' }, 401), dirty: false }
    }
    const token = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '')
    state.sessions[token] = { userId: user.username, expiresAt: Date.now() + sessionLifetime }
    return {
      response: json({ user: publicUser(user) }, 200, {
        'set-cookie': `${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sessionLifetime / 1000}; Secure`,
      }),
      dirty: true,
    }
  }

  if (method === 'POST' && path === '/api/auth/logout') {
    const token = readCookie(request, cookieName)
    if (token) delete state.sessions[token]
    return {
      response: json({ message: 'Anda telah keluar.' }, 200, {
        'set-cookie': `${cookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0; Secure`,
      }),
      dirty: Boolean(token),
    }
  }

  if (method === 'POST' && path === '/api/auth/register') {
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : ''
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const nim = typeof body.nim === 'string' ? body.nim.trim() : ''
    const major = typeof body.major === 'string' ? body.major.trim() : ''
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username) || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || !nim || !major) {
      return { response: json({ error: 'Username, nama, email, password minimal 12 karakter, NIM, dan program studi wajib diisi dengan benar.' }, 400), dirty: false }
    }
    if (state.users.some((user) => user.username === username || user.email === email || user.profile.nim === nim)) {
      return { response: json({ error: 'Username, email, atau NIM sudah digunakan.' }, 409), dirty: false }
    }
    const user = newUser(username, email, name, 'mahasiswa', nim, major)
    user.passwordHash = await hashPassword(password)
    state.users.push(user)
    return { response: json({ user: publicUser(user) }, 201), dirty: true }
  }

  const user = currentUser(state, request)
  if (method === 'POST' && path === '/api/auth/users') {
    const denied = forbidden(user, 'users:manage')
    if (denied) return { response: denied, dirty: false }
    if (!['admin', 'mahasiswa'].includes(body.role)) return { response: json({ error: 'Pilih peran Admin atau Mahasiswa.' }, 400), dirty: false }
    const role = body.role as 'admin' | 'mahasiswa'
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : ''
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const nim = role === 'mahasiswa' && typeof body.nim === 'string' ? body.nim.trim() : ''
    const major = role === 'mahasiswa' && typeof body.major === 'string' ? body.major.trim() : ''
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username) || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || password.length < 12 || (role === 'mahasiswa' && (!nim || !major))) {
      return { response: json({ error: 'Periksa kembali data pengguna dan pastikan password minimal 12 karakter.' }, 400), dirty: false }
    }
    if (state.users.some((entry) => entry.username === username || entry.email === email || (nim && entry.profile.nim === nim))) {
      return { response: json({ error: 'Username, email, atau NIM sudah digunakan.' }, 409), dirty: false }
    }
    const created = newUser(username, email, name, role, nim, major)
    created.passwordHash = await hashPassword(password)
    state.users.push(created)
    return { response: json({ user: publicUser(created) }, 201), dirty: true }
  }

  if (method === 'GET' && path === '/api/auth/users') {
    const denied = forbidden(user, 'users:manage')
    return denied ? { response: denied, dirty: false } : { response: json({ users: state.users.map(publicUser) }), dirty: false }
  }

  const managedUser = path.match(/^\/api\/auth\/users\/([^/]+)$/)
  if (method === 'PUT' && managedUser) {
    const denied = forbidden(user, 'users:manage')
    if (denied) return { response: denied, dirty: false }
    const target = state.users.find((entry) => entry.username === decodeURIComponent(managedUser[1]).toLowerCase())
    if (!target) return { response: json({ error: 'Pengguna tidak ditemukan.' }, 404), dirty: false }
    if (!['admin', 'mahasiswa'].includes(body.role) || !Array.isArray(body.permissions) || body.permissions.some((item: string) => !allowedPermissions.has(item))) {
      return { response: json({ error: 'Role atau daftar permission tidak valid.' }, 400), dirty: false }
    }
    if (!state.users.some((entry) => entry !== target && entry.profile.permissions.includes('users:manage'))
      && !body.permissions.includes('users:manage')) {
      return { response: json({ error: 'Setidaknya satu pengguna harus memiliki izin mengelola pengguna.' }, 409), dirty: false }
    }
    target.profile.role = body.role
    target.profile.permissions = [...new Set(body.permissions)]
    return { response: json({ user: publicUser(target) }), dirty: true }
  }

  if (method === 'PUT' && path === '/api/auth/profile') {
    const denied = forbidden(user, 'settings:manage')
    if (denied) return { response: denied, dirty: false }
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { response: json({ error: 'Nama dan alamat email admin harus diisi dengan benar.' }, 400), dirty: false }
    const target = state.users.find((entry) => entry.username === user.username)!
    if (state.users.some((entry) => entry !== target && entry.email === email)) return { response: json({ error: 'Email tersebut sudah digunakan akun lain.' }, 409), dirty: false }
    target.email = email
    target.profile.name = name
    target.profile.email = email
    return { response: json({ user: publicUser(target) }), dirty: true }
  }

  if (method === 'POST' && path === '/api/auth/password') {
    const denied = forbidden(user, 'settings:manage')
    if (denied) return { response: denied, dirty: false }
    const target = state.users.find((entry) => entry.username === user.username)!
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : ''
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
    if (!currentPassword || newPassword.length < 8) return { response: json({ error: 'Kata sandi saat ini wajib diisi dan kata sandi baru minimal 8 karakter.' }, 400), dirty: false }
    if (!await verifyPassword(currentPassword, target.passwordHash)) return { response: json({ error: 'Kata sandi saat ini tidak sesuai.' }, 401), dirty: false }
    target.passwordHash = await hashPassword(newPassword)
    return { response: json({ message: 'Kata sandi berhasil diubah.' }), dirty: true }
  }

  const catalogMatch = path.match(/^\/api\/(lecturers|courses|classes)(?:\/([^/]+))?$/)
  const studentsMatch = path.match(/^\/api\/students(?:\/([^/]+))?$/)
  if (catalogMatch || studentsMatch) {
    const resource = catalogMatch ? catalogMatch[1] as 'lecturers' | 'courses' | 'classes' : 'students'
    const id = catalogMatch?.[2] || studentsMatch?.[1]
    const permission = { students: 'students:manage', lecturers: 'lecturers:manage', courses: 'courses:manage', classes: 'classes:manage' }[resource]
    const denied = forbidden(user, permission)
    if (denied) return { response: denied, dirty: false }
    const records = state[resource] as Record<string, unknown>[]
    const singular = { students: 'student', lecturers: 'lecturer', courses: 'course', classes: 'class' }[resource]
    if (method === 'GET' && !id) return { response: json({ [resource]: records }), dirty: false }
    if (method === 'POST' && !id) {
      const record = resource === 'students'
        ? normalizeStudent(body)
        : normalizeCatalog(resource, body)
      if (!record) return { response: json({ error: 'Periksa kembali semua data wajib dan format yang diminta.' }, 400), dirty: false }
      if (resource === 'courses') {
        const lecturer = state.lecturers.find((item) => item.status === 'Aktif'
          && String(item.name).trim().toLocaleLowerCase() === String(record.lecturer).trim().toLocaleLowerCase())
        if (!lecturer) return { response: json({ error: 'Pilih dosen aktif yang terdaftar.' }, 409), dirty: false }
      }
      if (resource === 'classes') {
        const assignmentError = validateClassAssignment(state, record)
        if (assignmentError) return { response: json({ error: assignmentError }, 409), dirty: false }
      }
      if (resource === 'students') {
        const duplicate = records.some((item) => item.email === record.email || item.nim === record.nim)
        if (duplicate) return { response: json({ error: 'Email atau NIM sudah terdaftar.' }, 409), dirty: false }
      } else {
        const uniqueFields = resource === 'lecturers' ? ['nidn', 'email', 'name'] : resource === 'courses' ? ['code', 'name'] : ['code']
        const duplicate = records.some((item) => uniqueFields.some((field) =>
          String(item[field]).toLowerCase() === String(record[field as keyof typeof record]).toLowerCase()))
        if (duplicate) return { response: json({ error: 'Data dengan nama atau kode tersebut sudah ada.' }, 409), dirty: false }
      }
      const created = { id: crypto.randomUUID(), ...record }
      records.unshift(created)
      return { response: json({ [singular]: created }, 201), dirty: true }
    }
    const index = records.findIndex((entry) => entry.id === decodeURIComponent(id || ''))
    if (index < 0) return { response: json({ error: 'Data tidak ditemukan.' }, 404), dirty: false }
    if (method === 'PUT') {
      const record = resource === 'students' ? normalizeStudent(body) : normalizeCatalog(resource, body)
      if (!record) return { response: json({ error: 'Periksa kembali semua data wajib dan format yang diminta.' }, 400), dirty: false }
      if (resource === 'courses') {
        const lecturer = state.lecturers.find((item) => item.status === 'Aktif'
          && String(item.name).trim().toLocaleLowerCase() === String(record.lecturer).trim().toLocaleLowerCase())
        if (!lecturer) return { response: json({ error: 'Pilih dosen aktif yang terdaftar.' }, 409), dirty: false }
        const existing = records[index]
        const sameName = (first: unknown, second: unknown) =>
          String(first).trim().toLocaleLowerCase() === String(second).trim().toLocaleLowerCase()
        const linkedClasses = state.classes.filter((item) => sameName(item.course, existing.name))
        if (linkedClasses.length && (!sameName(record.name, existing.name) || !sameName(record.lecturer, existing.lecturer) || record.status !== 'Aktif')) {
          return { response: json({ error: 'Nama, dosen, atau status mata kuliah tidak dapat diubah saat digunakan kelas.' }, 409), dirty: false }
        }
        const coursesAfterUpdate = state.courses.map((course) => course.id === existing.id ? { ...course, ...record } : course)
        const courseForClass = (classRecord: Record<string, unknown>) =>
          coursesAfterUpdate.find((course) => sameName(course.name, classRecord.course))
        const lecturerLoad = state.classes
          .filter((classRecord) => sameName(classRecord.lecturer, record.lecturer))
          .reduce((total, classRecord) => total + (Number(courseForClass(classRecord)?.sks) || 0), 0)
        if (lecturerLoad > MAX_LECTURER_SKS) {
          return { response: json({ error: `Perubahan SKS akan melebihi batas dosen ${MAX_LECTURER_SKS} SKS.` }, 409), dirty: false }
        }
        for (const student of state.students) {
          const enrolledCourses = new Set<string>()
          let studentLoad = 0
          for (const classRecord of state.classes) {
            if (!Array.isArray(classRecord.studentIds) || !classRecord.studentIds.includes(String(student.id))) continue
            const courseKey = String(classRecord.course).trim().toLocaleLowerCase()
            if (enrolledCourses.has(courseKey)) continue
            enrolledCourses.add(courseKey)
            studentLoad += Number(courseForClass(classRecord)?.sks) || 0
          }
          if (studentLoad > MAX_STUDENT_SKS) {
            return { response: json({ error: `Perubahan SKS akan membuat total ${student.name} melebihi ${MAX_STUDENT_SKS} SKS.` }, 409), dirty: false }
          }
        }
      }
      if (resource === 'lecturers') {
        const existing = records[index]
        const sameName = (first: unknown, second: unknown) =>
          String(first).trim().toLocaleLowerCase() === String(second).trim().toLocaleLowerCase()
        const linked = state.courses.some((course) => sameName(course.lecturer, existing.name))
          || state.classes.some((classRecord) => sameName(classRecord.lecturer, existing.name))
        if (linked && (!sameName(record.name, existing.name) || record.status !== 'Aktif')) {
          return { response: json({ error: 'Nama atau status dosen tidak dapat diubah saat masih digunakan mata kuliah atau kelas.' }, 409), dirty: false }
        }
      }
      if (resource === 'classes') {
        const assignmentError = validateClassAssignment(state, record, String(records[index].id))
        if (assignmentError) return { response: json({ error: assignmentError }, 409), dirty: false }
      }
      if (resource === 'students') {
        const duplicate = records.some((item, itemIndex) => itemIndex !== index
          && (item.email === record.email || item.nim === record.nim))
        if (duplicate) return { response: json({ error: 'Email atau NIM sudah terdaftar.' }, 409), dirty: false }
      } else {
        const uniqueFields = resource === 'lecturers' ? ['nidn', 'email', 'name'] : resource === 'courses' ? ['code', 'name'] : ['code']
        const duplicate = records.some((item, itemIndex) => itemIndex !== index && uniqueFields.some((field) =>
          String(item[field]).toLowerCase() === String(record[field as keyof typeof record]).toLowerCase()))
        if (duplicate) return { response: json({ error: 'Data dengan nama atau kode tersebut sudah ada.' }, 409), dirty: false }
      }
      const updated = { ...records[index], ...record }
      records[index] = updated
      return { response: json({ [singular]: updated }), dirty: true }
    }
    if (method === 'DELETE') {
      const existing = records[index]
      if (resource === 'students' && state.classes.some((item) => Array.isArray(item.studentIds) && item.studentIds.includes(String(existing.id)))) {
        return { response: json({ error: 'Mahasiswa masih terdaftar pada kelas. Hapus mahasiswa dari kelas terlebih dahulu.' }, 409), dirty: false }
      }
      if (resource === 'courses' && state.classes.some((item) => String(item.course).trim().toLocaleLowerCase() === String(existing.name).trim().toLocaleLowerCase())) {
        return { response: json({ error: 'Mata kuliah masih digunakan kelas.' }, 409), dirty: false }
      }
      if (resource === 'lecturers' && (state.courses.some((item) => item.lecturer === existing.name)
        || state.classes.some((item) => item.lecturer === existing.name))) {
        return { response: json({ error: 'Dosen masih terhubung dengan mata kuliah atau kelas.' }, 409), dirty: false }
      }
      records.splice(index, 1)
      return { response: json({ message: 'Data berhasil dihapus.' }), dirty: true }
    }
  }

  return { response: json({ error: 'Endpoint tidak ditemukan.' }, 404), dirty: false }
}

Deno.serve(async (request) => {
  if (!supabase) return json({ error: 'Supabase belum dikonfigurasi pada Edge Function.' }, 503)
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 })

  try {
    const { state, revision } = await loadState()
    const result = await dispatch(request, state)
    if (result.dirty) await saveState(state, revision)
    return result.response
  } catch (error) {
    console.error('Supabase portal API error:', error)
    if (error instanceof StateConflictError) return json({ error: error.message }, 409)
    const message = error instanceof Error ? error.message : 'Kesalahan server.'
    return json({ error: message }, 500)
  }
})
