import { Outlet } from 'react-router-dom'
import { DashboardLayout } from './DashboardLayout.jsx'
import { adminNavigation } from './navigation.js'

export function AdminLayout({ user, onUserChange }) {
  const navigation = adminNavigation.filter((item) => item.permissions
    ? item.permissions.every((permission) => user.permissions?.includes(permission))
    : user.permissions?.includes(item.permission))
  return <DashboardLayout user={user} title="Administrator" items={navigation} theme="admin" onUserChange={onUserChange}><Outlet /></DashboardLayout>
}
