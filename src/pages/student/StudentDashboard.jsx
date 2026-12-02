import { NavLink } from 'react-router-dom'
import { PageHeading } from '../../components/molecules/PageHeading.jsx'
import { hasPermission } from '../../../shared/access.js'

export function StudentDashboard({ user }) {
  const canViewProfile = hasPermission(user, 'student:profile')

  return (
    <>
      <PageHeading eyebrow="BERANDA MAHASISWA" title={`Halo, ${user.name.split(' ')[0]}`} description="Selamat datang kembali di portal akademik mahasiswa." />
      <section className="student-welcome"><div><span className="status-pill">SEMESTER BERJALAN</span><h2>Terus semangat menjalani perkuliahan!</h2><p>Semua informasi profil dan akademik Anda bisa diakses dari portal ini.</p></div><span className="banner-graphic" aria-hidden="true">✳</span></section>
      <section className="student-info-grid">
        {canViewProfile && (
          <article className="panel info-card"><p className="eyebrow">PROFIL SAYA</p><h2>{user.name}</h2><p>{user.email}</p><dl><div><dt>NIM</dt><dd>{user.nim}</dd></div><div><dt>Program studi</dt><dd>{user.major}</dd></div></dl><NavLink className="text-link" to="/mahasiswa/profil">Lihat profil <span>→</span></NavLink></article>
        )}
        <article className="panel info-card"><p className="eyebrow">INFORMASI</p><h2>Siap untuk semester ini?</h2><p>{canViewProfile ? 'Jaga data profil Anda tetap akurat. Jika menemukan informasi yang kurang sesuai, hubungi administrator akademik.' : 'Untuk bantuan terkait akun dan informasi akademik, hubungi administrator akademik.'}</p>{canViewProfile && <NavLink className="text-link" to="/mahasiswa/profil">Periksa data profil <span>→</span></NavLink>}</article>
      </section>
    </>
  )
}
