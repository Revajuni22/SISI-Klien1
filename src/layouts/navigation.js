export const adminNavigation = [
  { to: '/admin', label: 'Dashboard', icon: '▦', end: true, permission: 'dashboard:view' },
  { to: '/admin/mahasiswa', label: 'Mahasiswa', icon: '♙', permission: 'students:manage' },
  { to: '/admin/program-studi', label: 'Program Studi', icon: '▤', permission: 'programs:manage' },
  { to: '/admin/mata-kuliah', label: 'Mata Kuliah', icon: '▣', permission: 'courses:manage' },
  { to: '/admin/kelas', label: 'Kelas', icon: '▦', permissions: ['classes:manage', 'courses:manage', 'lecturers:manage', 'students:manage'] },
  { to: '/admin/dosen', label: 'Dosen', icon: '♧', permission: 'lecturers:manage' },
  { to: '/admin/pengguna', label: 'Pengguna & Hak Akses', icon: '♧', permission: 'users:manage' },
  { to: '/admin/registrasi-user', label: 'Registrasi User', icon: '＋', permission: 'users:manage' },
  { to: '/admin/pengaturan', label: 'Pengaturan', icon: '⚙', permission: 'settings:manage' },
]
