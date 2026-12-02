import { PageHeading } from '../../components/molecules/PageHeading.jsx'

export function StudentProfile({ user }) {
  return (
    <>
      <PageHeading eyebrow="AKUN SAYA" title="Profil Mahasiswa" description="Informasi identitas dan akademik yang terdaftar pada portal." />
      <section className="panel profile-panel">
        <div className="profile-cover"><span className="avatar profile-avatar">{user.name.charAt(0).toUpperCase()}</span></div>
        <div className="profile-body"><h2>{user.name}</h2><p>{user.email}</p><dl className="profile-details"><div><dt>NIM</dt><dd>{user.nim}</dd></div><div><dt>Program studi</dt><dd>{user.major}</dd></div><div><dt>Peran</dt><dd>Mahasiswa</dd></div></dl></div>
      </section>
    </>
  )
}
