import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../services/api.js'
import { confirmAction } from '../utils/swalHelper.js'
import { toastError, toastSuccess } from '../utils/toastHelper.js'

function dashboardFor(role) {
  return role === 'admin' ? '/admin' : '/mahasiswa'
}

export function DashboardLayout({ children, user, title, items, theme, onUserChange }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [appearance, setAppearance] = useState(() => window.localStorage.getItem('kampus-appearance') || 'comfortable')

  useEffect(() => {
    function syncAppearance() {
      setAppearance(window.localStorage.getItem('kampus-appearance') || 'comfortable')
    }
    window.addEventListener('kampus-appearance-change', syncAppearance)
    return () => window.removeEventListener('kampus-appearance-change', syncAppearance)
  }, [])

  async function logout() {
    const confirmed = await confirmAction({
      title: 'Logout dari portal?',
      text: 'Anda perlu login kembali untuk mengakses portal.',
      confirmButtonText: 'Ya, logout',
      icon: 'question',
    })
    if (!confirmed) return

    try {
      await api('/auth/logout', { method: 'POST' })
      onUserChange(null)
    } catch (requestError) {
      toastError(`Logout gagal: ${requestError.message}`)
      return
    }
    toastSuccess('Anda berhasil logout.')
    navigate('/login', { replace: true, state: { loggedOut: true } })
  }

  const current = items.find((item) => item.end ? location.pathname === item.to : location.pathname.startsWith(item.to))

  return (
    <div className={`dashboard-shell ${theme} ${appearance === 'compact' ? 'density-compact' : ''}`}>
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <NavLink className="sidebar-brand" to={items[0]?.to || dashboardFor(user.role)}>
          {theme === 'admin' ? 'Admin' : <><span className="brand-mark small">K</span><span>Kampus<span className="brand-light">ku</span></span></>}
        </NavLink>
        <div className="sidebar-label">MENU UTAMA</div>
        <nav className="sidebar-nav" aria-label="Navigasi utama">
          {items.map((item) => (
            <NavLink className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} end={item.end} key={item.to} onClick={() => setMenuOpen(false)} to={item.to}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-icon">?</span><strong>Butuh bantuan?</strong><p>Hubungi bagian akademik untuk informasi lebih lanjut.</p></div>
          <button className="logout-button" onClick={logout} type="button"><span aria-hidden="true">↪</span> Logout</button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button aria-label="Buka menu" className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} type="button">☰</button>
          <div><span className="topbar-title">{theme === 'admin' ? current?.label || title : title}</span><span className="breadcrumb">Portal / {current?.label || title}</span></div>
          <div className="topbar-user">
            <div className="user-copy"><strong>{user.name}</strong><span>{user.role === 'admin' ? 'Administrator' : 'Mahasiswa'}</span></div>
            <div className="avatar">{user.name?.charAt(0).toUpperCase()}</div>
          </div>
        </header>
        <main className="content-area">{children}</main>
      </div>
    </div>
  )
}
