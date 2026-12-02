import { Outlet } from 'react-router-dom'
import { adminNavigation } from './navigation.js'
import { DashboardLayout } from './DashboardLayout.jsx'

const studentNavigation = [
  { to: '/mahasiswa', label: 'Beranda', icon: '▦', end: true, permission: 'student:dashboard' },
  { to: '/mahasiswa/profil', label: 'Profil Saya', icon: '♙', permission: 'student:profile' },
]

export function StudentLayout({ user, onUserChange }) {
  const navigation = [
    ...studentNavigation,
    ...adminNavigation,
  ].filter((item) => user.permissions?.includes(item.permission))
  return <DashboardLayout user={user} title="Portal Mahasiswa" items={navigation} theme="student" onUserChange={onUserChange}><Outlet /></DashboardLayout>
}
