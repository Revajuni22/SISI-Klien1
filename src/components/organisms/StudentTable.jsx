import { useState } from 'react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '../atoms/StatusBadge.jsx'
import { Pagination } from '../molecules/Pagination.jsx'

const pageSize = 10

export function StudentTable({ students = [], loading, onDelete, onEdit, variant }) {
  const [currentPage, setCurrentPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(students.length / pageSize))
  const page = Math.min(currentPage, totalPages)
  const visibleStudents = students.slice((page - 1) * pageSize, page * pageSize)

  if (loading) return <p className="empty-state">Memuat data mahasiswa...</p>
  if (students.length === 0) return <p className="empty-state">Belum ada data mahasiswa.</p>

  return (
    <>
      <div className={`table-scroll ${variant === 'admin' ? 'admin-student-table' : ''}`}>
        <table>
          <thead>
            <tr>{variant === 'admin'
              ? <><th>NIM</th><th>Nama</th><th>Aksi</th></>
              : <><th>MAHASISWA</th><th>NIM</th><th>PROGRAM STUDI</th><th>STATUS</th>{onDelete && <th>AKSI</th>}</>}
            </tr>
          </thead>
          <tbody>
            {visibleStudents.map((student) => (
              <tr key={student.id}>
                {variant === 'admin'
                  ? <><td>{student.nim}</td><td>{student.name}</td><td className="table-actions">
                    <Link aria-label={`Detail ${student.name}`} className="detail-button" to={`/admin/mahasiswa/${encodeURIComponent(student.id)}`}>Detail</Link>
                    <button aria-label={`Edit ${student.name}`} className="edit-button" onClick={() => onEdit(student)} type="button">Edit</button>
                    <button aria-label={`Hapus ${student.name}`} className="delete-button" onClick={() => onDelete(student.id)} type="button">Hapus</button>
                  </td></>
                  : <><td><div className="table-person"><span className="avatar table-avatar">{student.name.charAt(0).toUpperCase()}</span><span><strong>{student.name}</strong><small>{student.email}</small></span></div></td>
                    <td>{student.nim}</td><td>{student.major}</td><td><StatusBadge>Aktif</StatusBadge></td>
                    {onDelete && <td className="table-actions"><button aria-label={`Edit ${student.name}`} className="edit-button" onClick={() => onEdit(student)} type="button">Edit</button><button aria-label={`Hapus ${student.name}`} className="delete-button" onClick={() => onDelete(student.id)} type="button">Hapus</button></td>}
                  </>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={page} onPageChange={setCurrentPage} pageSize={pageSize} totalItems={students.length} />
    </>
  )
}
