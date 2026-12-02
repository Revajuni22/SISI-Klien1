export const permissionDefinitions = [
  { key: 'dashboard:view', label: 'Dashboard admin' },
  { key: 'students:manage', label: 'Kelola mahasiswa' },
  { key: 'programs:manage', label: 'Kelola program studi' },
  { key: 'courses:manage', label: 'Kelola mata kuliah' },
  { key: 'classes:manage', label: 'Kelola kelas' },
  { key: 'lecturers:manage', label: 'Kelola dosen' },
  { key: 'users:manage', label: 'Kelola pengguna dan hak akses' },
  { key: 'settings:manage', label: 'Kelola pengaturan' },
  { key: 'student:dashboard', label: 'Dashboard mahasiswa' },
  { key: 'student:profile', label: 'Profil mahasiswa' },
]

export const roleOptions = [
  { value: 'mahasiswa', label: 'Mahasiswa' },
  { value: 'admin', label: 'Admin' },
]

const adminPermissions = permissionDefinitions.map(({ key }) => key)

export function defaultPermissionsForRole(role) {
  return role === 'admin'
    ? [...adminPermissions]
    : ['student:dashboard', 'student:profile']
}

export function hasPermission(user, permission) {
  return Array.isArray(user?.permissions) && user.permissions.includes(permission)
}
