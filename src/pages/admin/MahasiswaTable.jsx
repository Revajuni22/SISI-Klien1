import { useState } from 'react'
import { Link } from 'react-router-dom'
import { StatusBadge } from '../../components/atoms/StatusBadge.jsx'
import { Pagination } from '../../components/molecules/Pagination.jsx'

const pageSize = 10

export function MahasiswaTable({ mahasiswa, openEditModal, onDelete }) {
  const [currentPage, setCurrentPage] = useState(1)
  const totalPages = Math.max(1, Math.ceil(mahasiswa.length / pageSize))
  const page = Math.min(currentPage, totalPages)
  const visibleMahasiswa = mahasiswa.slice((page - 1) * pageSize, page * pageSize)

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {mahasiswa.length === 0 ? (
        <p className="px-6 py-10 text-center text-sm text-slate-500">
          Belum ada data mahasiswa.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left">
            <thead className="bg-blue-900 text-white">
              <tr>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide">NIM</th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide">Nama</th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide">Status</th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleMahasiswa.map((data) => (
                <tr className="transition-colors hover:bg-slate-50" key={data.nim}>
                  <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-700">{data.nim}</td>
                  <td className="px-5 py-4 text-sm font-medium">
                    <Link
                      className="text-blue-700 hover:text-blue-900 hover:underline"
                      to={`/admin/mahasiswa/${encodeURIComponent(data.nim)}`}
                    >
                      {data.nama}
                    </Link>
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge inactive={!data.status}>
                      {String(data.status)}
                    </StatusBadge>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap gap-2">
                      <Link
                        className="rounded-md bg-sky-700 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-800"
                        to={`/admin/mahasiswa/${encodeURIComponent(data.nim)}`}
                      >
                        Detail
                      </Link>
                      <button
                        className="rounded-md bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                        onClick={() => openEditModal(data)}
                        type="button"
                      >
                        Edit
                      </button>
                      <button
                        className="rounded-md bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700"
                        onClick={() => onDelete(data.nim)}
                        type="button"
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="px-5">
        <Pagination currentPage={page} onPageChange={setCurrentPage} pageSize={pageSize} totalItems={mahasiswa.length} />
      </div>
    </section>
  )
}
