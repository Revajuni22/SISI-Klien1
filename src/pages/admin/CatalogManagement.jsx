import { useMemo, useState } from 'react'
import { ActionButton } from '../../components/atoms/ActionButton.jsx'
import { StatusBadge } from '../../components/atoms/StatusBadge.jsx'
import { PageHeading } from '../../components/molecules/PageHeading.jsx'
import { Pagination } from '../../components/molecules/Pagination.jsx'
import {
  useAcademicRecords,
  useCreateAcademicRecord,
  useDeleteAcademicRecord,
  useUpdateAcademicRecord,
} from '../../utils/academicQueries.js'

const emptyRecords = []
const pageSize = 10

const programs = [
  { id: 'if', code: 'IF-S1', name: 'Teknik Informatika', faculty: 'Fakultas Ilmu Komputer', degree: 'S1', head: 'Dr. Budi Santoso, M.Kom.', status: 'Aktif' },
  { id: 'si', code: 'SI-S1', name: 'Sistem Informasi', faculty: 'Fakultas Ilmu Komputer', degree: 'S1', head: 'Nina Kurniawati, M.Kom.', status: 'Aktif' },
  { id: 'manajemen', code: 'MN-S1', name: 'Manajemen', faculty: 'Fakultas Ekonomi dan Bisnis', degree: 'S1', head: 'Dr. Arif Wibowo, S.E., M.M.', status: 'Aktif' },
  { id: 'sipil', code: 'TS-S1', name: 'Teknik Sipil', faculty: 'Fakultas Teknik', degree: 'S1', head: 'Ir. Rina Puspita, M.T.', status: 'Aktif' },
]

const catalogConfig = {
  programs: {
    title: 'Data Program Studi',
    singular: 'Program Studi',
    storageKey: 'kampus-programs',
    seed: programs,
    searchLabel: 'Cari kode atau nama program studi',
    searchFields: ['code', 'name'],
    fields: [
      { key: 'code', label: 'Kode Program Studi', required: true },
      { key: 'name', label: 'Nama Program Studi', required: true },
      { key: 'faculty', label: 'Fakultas', required: true },
      { key: 'degree', label: 'Jenjang Pendidikan', type: 'select', options: ['D3', 'S1', 'S2', 'S3'] },
      { key: 'head', label: 'Ketua Program Studi', required: true },
      { key: 'status', label: 'Status Program Studi', type: 'select', options: ['Aktif', 'Tidak Aktif'] },
    ],
    columns: [
      ['code', 'Kode'], ['name', 'Nama Program Studi'], ['faculty', 'Fakultas'],
      ['degree', 'Jenjang'], ['head', 'Ketua Program Studi'], ['status', 'Status'],
    ],
    filters: [{ key: 'status', label: 'Semua status' }, { key: 'degree', label: 'Semua jenjang' }],
  },
  courses: {
    title: 'Data Mata Kuliah',
    singular: 'Mata Kuliah',
    searchLabel: 'Cari kode atau nama mata kuliah',
    searchFields: ['code', 'name'],
    fields: [
      { key: 'code', label: 'Kode Mata Kuliah', required: true },
      { key: 'name', label: 'Nama Mata Kuliah', required: true },
      { key: 'sks', label: 'Jumlah SKS', type: 'number', min: 1, max: 6 },
      { key: 'semester', label: 'Semester', type: 'number', min: 1, max: 14 },
      { key: 'program', label: 'Program Studi', required: true, options: programs.map((item) => item.name) },
      { key: 'lecturer', label: 'Dosen Pengampu', required: true },
      { key: 'status', label: 'Status Mata Kuliah', type: 'select', options: ['Aktif', 'Tidak Aktif'] },
    ],
    columns: [
      ['code', 'Kode'], ['name', 'Nama Mata Kuliah'], ['sks', 'SKS'], ['semester', 'Semester'],
      ['program', 'Program Studi'], ['lecturer', 'Dosen Pengampu'], ['status', 'Status'],
    ],
    filters: [{ key: 'program', label: 'Semua program studi' }, { key: 'semester', label: 'Semua semester' }, { key: 'status', label: 'Semua status' }],
  },
  lecturers: {
    title: 'Data Dosen',
    singular: 'Dosen',
    searchLabel: 'Cari nama atau NIDN dosen',
    searchFields: ['name', 'nidn'],
    fields: [
      { key: 'nidn', label: 'NIDN', required: true },
      { key: 'name', label: 'Nama Dosen', required: true },
      { key: 'email', label: 'Email', type: 'email', required: true },
      { key: 'phone', label: 'Nomor Telepon', type: 'tel', required: true },
      { key: 'program', label: 'Program Studi', required: true, options: programs.map((item) => item.name) },
      { key: 'position', label: 'Jabatan Akademik', type: 'select', options: ['Asisten Ahli', 'Lektor', 'Lektor Kepala', 'Profesor'] },
      { key: 'status', label: 'Status Dosen', type: 'select', options: ['Aktif', 'Tidak Aktif'] },
    ],
    columns: [
      ['nidn', 'NIDN'], ['name', 'Nama Dosen'], ['email', 'Email'], ['phone', 'Nomor Telepon'],
      ['program', 'Program Studi'], ['position', 'Jabatan Akademik'], ['status', 'Status'],
    ],
    filters: [{ key: 'program', label: 'Semua program studi' }, { key: 'status', label: 'Semua status' }],
  },
  classes: {
    title: 'Data Kelas',
    singular: 'Kelas',
    searchLabel: 'Cari kode, mata kuliah, atau dosen',
    searchFields: ['code', 'course', 'lecturer'],
    fields: [
      { key: 'code', label: 'Kode Kelas', required: true },
      { key: 'course', label: 'Mata Kuliah', required: true },
      { key: 'lecturer', label: 'Dosen Pengampu', required: true },
      { key: 'day', label: 'Hari', type: 'select', options: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] },
      { key: 'time', label: 'Waktu (HH:MM-HH:MM)', required: true },
      { key: 'room', label: 'Ruang', required: true },
      { key: 'capacity', label: 'Kapasitas', type: 'number', min: 1, max: 100 },
      { key: 'status', label: 'Status Kelas', type: 'select', options: ['Aktif', 'Tidak Aktif'] },
    ],
    columns: [
      ['code', 'Kode Kelas'], ['course', 'Mata Kuliah'], ['lecturer', 'Dosen'],
      ['day', 'Hari'], ['time', 'Waktu'], ['room', 'Ruang'], ['capacity', 'Kapasitas'], ['status', 'Status'],
    ],
    filters: [{ key: 'day', label: 'Semua hari' }, { key: 'status', label: 'Semua status' }],
  },
}

function useLocalRecords(storageKey, seed) {
  const [records, setRecords] = useState(() => {
    if (!storageKey) return seed
    const saved = window.localStorage.getItem(storageKey)
    return saved ? JSON.parse(saved) : seed
  })
  const [error, setError] = useState('')

  function saveRecords(nextRecords) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nextRecords))
      setRecords(nextRecords)
      setError('')
      return true
    } catch {
      setError('Data tidak dapat disimpan di browser ini. Periksa ruang penyimpanan browser Anda.')
      return false
    }
  }

  return { records, saveRecords, error }
}

export function CatalogManagement({ type }) {
  const config = catalogConfig[type]
  const localRecords = useLocalRecords(config.storageKey, config.seed || [])
  const query = useAcademicRecords(type, type !== 'programs')
  const createRecord = useCreateAcademicRecord(type)
  const updateRecord = useUpdateAcademicRecord(type)
  const deleteRecordMutation = useDeleteAcademicRecord(type)
  const records = type === 'programs' ? localRecords.records : query.data || emptyRecords
  const isPending = type !== 'programs' && query.isPending
  const queryError = type !== 'programs' ? query.error : null
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({})
  const [currentPage, setCurrentPage] = useState(1)
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState('')
  const [mutationError, setMutationError] = useState('')
  const isMutating = createRecord.isPending || updateRecord.isPending || deleteRecordMutation.isPending
  const uniqueFilterValues = useMemo(() => Object.fromEntries(
    config.filters.map(({ key }) => [key, [...new Set(records.map((record) => record[key]).filter(Boolean))].sort()]),
  ), [config.filters, records])
  const filteredRecords = records.filter((record) => {
    const matchesSearch = config.searchFields.some((key) => String(record[key] || '').toLocaleLowerCase().includes(search.toLocaleLowerCase()))
    const matchesFilters = config.filters.every(({ key }) => !filters[key] || record[key] === filters[key])
    return matchesSearch && matchesFilters
  })
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize))
  const page = Math.min(currentPage, totalPages)
  const visibleRecords = filteredRecords.slice((page - 1) * pageSize, page * pageSize)

  async function saveRecord(values) {
    setMutationError('')
    if (type === 'programs') {
      const nextRecords = modal.mode === 'edit'
        ? records.map((record) => record.id === modal.record.id ? { ...record, ...values } : record)
        : [{ ...values, id: `${type}-${Date.now()}` }, ...records]
      if (!localRecords.saveRecords(nextRecords)) return false
    } else {
      try {
        if (modal.mode === 'edit') {
          await updateRecord.mutateAsync({ id: modal.record.id, values })
        } else {
          await createRecord.mutateAsync(values)
        }
      } catch (requestError) {
        setMutationError(requestError.message)
        return false
      }
    }
    setNotice(`${config.singular} berhasil ${modal.mode === 'edit' ? 'diperbarui' : 'ditambahkan'}.`)
    setModal(null)
    return true
  }

  async function deleteRecord() {
    setMutationError('')
    if (type === 'programs') {
      if (!localRecords.saveRecords(records.filter((record) => record.id !== modal.record.id))) return false
    } else {
      try {
        await deleteRecordMutation.mutateAsync(modal.record.id)
      } catch (requestError) {
        setMutationError(requestError.message)
        return false
      }
    }
    setNotice(`${config.singular} berhasil dihapus.`)
    setModal(null)
    return true
  }

  return (
    <div className="admin-student-page catalog-page">
      <PageHeading
        action={<ActionButton onClick={() => { setMutationError(''); setModal({ mode: 'add' }) }}>+ Tambah {config.singular}</ActionButton>}
        description={`Kelola informasi ${config.singular.toLocaleLowerCase()} yang terdaftar di kampus.`}
        eyebrow="DATA AKADEMIK"
        title={config.title}
      />
      {localRecords.error && <p className="form-error" role="alert">{localRecords.error}</p>}
      {queryError && <p className="form-error" role="alert">{queryError.message}</p>}
      {notice && <p className="success-message" role="status">{notice}<button aria-label="Tutup notifikasi" onClick={() => setNotice('')} type="button">×</button></p>}
      <section className="panel catalog-panel">
        <div className="catalog-toolbar">
          <label className="catalog-search"><span className="sr-only">Pencarian</span><input onChange={(event) => { setSearch(event.target.value); setCurrentPage(1) }} placeholder={config.searchLabel} value={search} /></label>
          {config.filters.map(({ key, label }) => <label className="filter-control" key={key}><span className="sr-only">{label}</span><select onChange={(event) => { setFilters((current) => ({ ...current, [key]: event.target.value })); setCurrentPage(1) }} value={filters[key] || ''}><option value="">{label}</option>{uniqueFilterValues[key].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>)}
        </div>
        {isPending && <p className="empty-state" role="status">Memuat data {config.singular.toLocaleLowerCase()}...</p>}
        <div className="table-scroll admin-student-table catalog-table"><table>
          <thead><tr>{config.columns.map(([, label]) => <th key={label}>{label}</th>)}<th>Aksi</th></tr></thead>
          <tbody>{visibleRecords.map((record) => <tr key={record.id}>
            {config.columns.map(([key]) => <td key={key}>{key === 'status' ? <StatusBadge inactive={record.status === 'Tidak Aktif'}>{record[key]}</StatusBadge> : record[key]}</td>)}
            <td className="table-actions"><button className="detail-button" onClick={() => setModal({ mode: 'detail', record })} type="button">Detail</button><button className="edit-button" onClick={() => setModal({ mode: 'edit', record })} type="button">Edit</button><button className="delete-button" onClick={() => setModal({ mode: 'delete', record })} type="button">Hapus</button></td>
          </tr>)}</tbody>
        </table>{!isPending && !queryError && filteredRecords.length === 0 && <p className="empty-state">Tidak ada data yang sesuai dengan pencarian atau filter.</p>}</div>
        {!isPending && !queryError && <Pagination currentPage={page} onPageChange={setCurrentPage} pageSize={pageSize} totalItems={filteredRecords.length} />}
      </section>
      {modal && <CatalogModal config={config} error={mutationError} isMutating={isMutating} modal={modal} onClose={() => setModal(null)} onDelete={deleteRecord} onSave={saveRecord} />}
    </div>
  )
}

function CatalogModal({ config, error, isMutating, modal, onClose, onDelete, onSave }) {
  const [values, setValues] = useState(modal.record || Object.fromEntries(config.fields.map(({ key }) => [key, ''])))
  const readOnly = modal.mode === 'detail'
  const title = modal.mode === 'delete'
    ? `Hapus ${config.singular.toLocaleLowerCase()}?`
    : modal.mode === 'detail' ? `Detail ${config.singular}` : `${modal.mode === 'edit' ? 'Edit' : 'Tambah'} ${config.singular}`

  async function submit(event) {
    event.preventDefault()
    await onSave(Object.fromEntries(config.fields.map(({ key }) => [key, String(values[key] ?? '').trim()])))
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <section aria-labelledby="catalog-modal-title" aria-modal="true" className="detail-modal catalog-modal" onClick={(event) => event.stopPropagation()} role="dialog">
        <div className="panel-heading"><div><p className="eyebrow">KELOLA DATA</p><h2 id="catalog-modal-title">{title}</h2></div><button aria-label="Tutup dialog" className="modal-close" onClick={onClose} type="button">×</button></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {modal.mode === 'delete' ? <><p className="muted">Data ini akan dihapus dari daftar. Tindakan ini tidak dapat dibatalkan.</p><div className="modal-actions"><button className="secondary-button" disabled={isMutating} onClick={onClose} type="button">Batal</button><button className="danger-button" disabled={isMutating} onClick={onDelete} type="button">{isMutating ? 'Menghapus...' : 'Hapus data'}</button></div></> : readOnly
          ? <dl className="profile-details">{config.fields.map(({ key, label }) => <div key={key}><dt>{label}</dt><dd>{modal.record[key]}</dd></div>)}</dl>
          : <form className="student-form" onSubmit={submit}><div className="form-grid">{config.fields.map((field) => <label key={field.key}>{field.label}{field.options
            ? <select onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} required value={values[field.key] || ''}><option disabled value="">Pilih {field.label.toLocaleLowerCase()}</option>{field.options.map((option) => <option key={option} value={option}>{option}</option>)}</select>
            : <input max={field.max} min={field.min} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} required={field.required !== false} type={field.type || 'text'} value={values[field.key] || ''} />}</label>)}</div><div className="modal-actions"><button className="secondary-button" disabled={isMutating} onClick={onClose} type="button">Batal</button><ActionButton disabled={isMutating} type="submit">{isMutating ? 'Menyimpan...' : 'Simpan'}</ActionButton></div></form>}
      </section>
    </div>
  )
}
