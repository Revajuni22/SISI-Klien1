import { Link, useParams } from 'react-router-dom'
import { PageHeading } from '../../components/molecules/PageHeading.jsx'
import { useStudents } from '../../utils/academicQueries.js'

export function StudentDetail() {
  const { id } = useParams()
  const { data: students = [], error, isPending } = useStudents()
  const student = students.find((item) => item.id === id)

  return (
    <section className="admin-student-page">
      <PageHeading
        description="Informasi lengkap mahasiswa yang dipilih."
        eyebrow="PROFIL MAHASISWA"
        title="Detail Mahasiswa"
      />
      {isPending && <p className="empty-state">Memuat data mahasiswa...</p>}
      {error && <p className="form-error" role="alert">{error.message}</p>}
      {!isPending && !error && !student && <p className="empty-state">Data mahasiswa tidak ditemukan.</p>}
      {student && (
        <section className="panel">
          <dl className="profile-details">
            <div><dt>NIM</dt><dd>{student.nim}</dd></div>
            <div><dt>Nama</dt><dd>{student.name}</dd></div>
            <div><dt>Email</dt><dd>{student.email}</dd></div>
            <div><dt>Program Studi</dt><dd>{student.major}</dd></div>
          </dl>
          <Link className="text-link" to="/admin/mahasiswa">← Kembali ke daftar mahasiswa</Link>
        </section>
      )}
      {!isPending && <Link className="text-link" to="/admin/mahasiswa">Kembali ke daftar mahasiswa</Link>}
    </section>
  )
}
