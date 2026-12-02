import { Outlet } from 'react-router-dom'

export function AuthLayout() {
  return (
    <main className="login-page">
      <Outlet />
      <aside className="login-aside">
        <div className="aside-content">
          <p className="eyebrow">SATU PORTAL, DUA PERAN</p>
          <h2>Ruang belajar dan pengelolaan akademik dalam satu tempat.</h2>
          <p>Portal Kampus membantu mahasiswa dan administrator mengakses informasi akademik dengan aman.</p>
          <div className="aside-stat"><span>01</span> Akses sesuai peran</div>
          <div className="aside-stat"><span>02</span> Informasi tersusun rapi</div>
        </div>
        <span className="aside-decoration" aria-hidden="true">K</span>
      </aside>
    </main>
  )
}
