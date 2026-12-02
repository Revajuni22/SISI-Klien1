import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import { AuthLayout } from './layouts/AuthLayout.jsx'
import { api } from './services/api.js'
import { AdminLayout } from './layouts/AdminLayout.jsx'
import { StudentLayout } from './layouts/StudentLayout.jsx'
import { Login } from './pages/Login/Login.jsx'
import { AdminDashboard } from './pages/admin/AdminDashboard.jsx'
import { CatalogManagement } from './pages/admin/CatalogManagement.jsx'
import { ClassManagement } from './pages/admin/ClassManagement.jsx'
import { Settings } from './pages/admin/Settings.jsx'
import { StudentDetail } from './pages/admin/StudentDetail.jsx'
import { Mahasiswa } from './pages/admin/Mahasiswa.jsx'
import { UserRegistration } from './pages/auth/UserRegistration.jsx'
import { StudentDashboard } from './pages/student/StudentDashboard.jsx'
import { StudentProfile } from './pages/student/StudentProfile.jsx'
import { UserManagement } from './pages/admin/UserManagement.jsx'
import { hasPermission } from '../shared/access.js'

const sessionStorageKey = 'kampus-user'

function readStoredUser() {
  try {
    const user = JSON.parse(window.localStorage.getItem(sessionStorageKey) || 'null')
    return user && typeof user === 'object' && ['admin', 'mahasiswa'].includes(user.role)
      ? user
      : null
  } catch {
    return null
  }
}

function useSession() {
  const [user, setUserState] = useState(readStoredUser)
  const [loading, setLoading] = useState(true)

  function setUser(nextUser) {
    if (nextUser) {
      window.localStorage.setItem(sessionStorageKey, JSON.stringify(nextUser))
    } else {
      window.localStorage.removeItem(sessionStorageKey)
    }
    setUserState(nextUser)
  }

  useEffect(() => {
    let active = true
    api('/auth/me')
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser)
      })
      .catch(() => {
        if (active) {
          window.localStorage.removeItem(sessionStorageKey)
          setUserState(null)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return { user, setUser, loading }
}

function App() {
  const session = useSession()

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home session={session} />} />
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login session={session} api={api} dashboardFor={dashboardFor} />} />
          <Route path="/register" element={<UserRegistration api={api} />} />
        </Route>
        <Route element={<ProtectedRoute session={session} />}>
          <Route path="/admin" element={<AdminLayout user={session.user} onUserChange={session.setUser} />}>
            <Route index element={<ProtectedRoute permission="dashboard:view" session={session}><AdminDashboard /></ProtectedRoute>} />
            <Route path="mahasiswa" element={<ProtectedRoute permission="students:manage" session={session}><Mahasiswa /></ProtectedRoute>} />
            <Route path="mahasiswa/:id" element={<ProtectedRoute permission="students:manage" session={session}><StudentDetail api={api} /></ProtectedRoute>} />
            <Route path="program-studi" element={<ProtectedRoute permission="programs:manage" session={session}><CatalogManagement type="programs" /></ProtectedRoute>} />
            <Route path="mata-kuliah" element={<ProtectedRoute permission="courses:manage" session={session}><CatalogManagement type="courses" /></ProtectedRoute>} />
            <Route path="kelas" element={<ProtectedRoute permissions={['classes:manage', 'courses:manage', 'lecturers:manage', 'students:manage']} session={session}><ClassManagement /></ProtectedRoute>} />
            <Route path="dosen" element={<ProtectedRoute permission="lecturers:manage" session={session}><CatalogManagement type="lecturers" /></ProtectedRoute>} />
            <Route path="pengguna" element={<ProtectedRoute permission="users:manage" session={session}><UserManagement api={api} onUserChange={session.setUser} user={session.user} /></ProtectedRoute>} />
            <Route path="registrasi-user" element={<ProtectedRoute permission="users:manage" session={session}><UserRegistration adminMode api={api} /></ProtectedRoute>} />
            <Route path="pengaturan" element={<ProtectedRoute permission="settings:manage" session={session}><Settings api={api} user={session.user} onUserChange={session.setUser} /></ProtectedRoute>} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute session={session} />}>
          <Route path="/mahasiswa" element={<StudentLayout user={session.user} onUserChange={session.setUser} />}>
            <Route index element={<ProtectedRoute permission="student:dashboard" session={session}><StudentDashboard user={session.user} /></ProtectedRoute>} />
            <Route path="profil" element={<ProtectedRoute permission="student:profile" session={session}><StudentProfile user={session.user} /></ProtectedRoute>} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  )
}

function Home({ session }) {
  if (session.loading) return <Loading />
  return <Navigate to={session.user ? dashboardFor(session.user.role) : '/login'} replace />
}

function dashboardFor(role) {
  return role === 'admin' ? '/admin' : '/mahasiswa'
}

function ProtectedRoute({ session, permission, permissions, children }) {
  const location = useLocation()
  if (session.loading) return <Loading />
  if (!session.user) return <Navigate to="/login" state={{ from: location }} replace />
  if (permission && !hasPermission(session.user, permission)) return <AccessDenied />
  if (permissions && !permissions.every((requiredPermission) => hasPermission(session.user, requiredPermission))) {
    return <AccessDenied />
  }
  return children || <Outlet />
}

function AccessDenied() {
  return (
    <section className="access-denied" role="alert">
      <h1>Akses tidak diizinkan</h1>
      <p>Akun Anda tidak memiliki permission untuk membuka halaman ini.</p>
    </section>
  )
}
function Loading() {
  return <main className="loading-screen" role="status">Memuat portal...</main>
}

function NotFound() {
  return <main className="loading-screen"><div><h1>Halaman tidak ditemukan</h1><NavLink className="text-link" to="/">Kembali ke portal</NavLink></div></main>
}

export default App
