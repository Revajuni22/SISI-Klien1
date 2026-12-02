import { useEffect, useState } from 'react'
import { toastError } from '../../utils/toastHelper.js'

const formKosong = {
  nim: '',
  name: '',
  email: '',
  major: '',
}

export function MahasiswaModal({
  isModalOpen,
  selectedMahasiswa,
  isSubmitting = false,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(formKosong)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isModalOpen) return
    const timeoutId = window.setTimeout(() => {
      setForm(selectedMahasiswa
        ? {
            nim: selectedMahasiswa.nim,
            name: selectedMahasiswa.name,
            email: selectedMahasiswa.email,
            major: selectedMahasiswa.major,
          }
        : formKosong)
      setError('')
    }, 0)
    return () => window.clearTimeout(timeoutId)
  }, [isModalOpen, selectedMahasiswa])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const nim = form.nim.trim()
    const name = form.name.trim()
    const email = form.email.trim()
    const major = form.major.trim()

    if (!nim || !name || !email || !major) {
      setError('NIM, nama, email, dan program studi wajib diisi.')
      return
    }

    try {
      const submitted = await onSubmit({ nim, name, email, major })
      if (submitted === 'duplicate') {
        setError('NIM tidak boleh duplikat.')
      } else if (submitted === false) {
        setError('Data tidak berhasil disimpan. Silakan coba kembali.')
      }
    } catch (submitError) {
      setError('Data tidak berhasil disimpan. Silakan coba kembali.')
      toastError(`Gagal menyimpan data mahasiswa: ${submitError.message}`)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/45 p-4"
      onMouseDown={onClose}
      role="presentation"
    >
      <section
        aria-labelledby="form-mahasiswa-title"
        aria-modal="true"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-widest text-blue-700">
              Data Mahasiswa
            </p>
            <h2 className="text-xl font-bold text-slate-900" id="form-mahasiswa-title">
              {selectedMahasiswa ? 'Edit Mahasiswa' : 'Tambah Mahasiswa'}
            </h2>
          </div>
          <button
            aria-label="Tutup form"
            className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-xl text-slate-500 hover:bg-slate-100"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            NIM
            <input
              className="h-11 rounded-lg border border-slate-300 px-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              name="nim"
              onChange={handleChange}
              required
              value={form.nim}
            />
          </label>

          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Nama
            <input
              className="h-11 rounded-lg border border-slate-300 px-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              name="name"
              onChange={handleChange}
              required
              value={form.name}
            />
          </label>

          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Email
            <input
              className="h-11 rounded-lg border border-slate-300 px-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              name="email"
              onChange={handleChange}
              required
              type="email"
              value={form.email}
            />
          </label>

          <label className="grid gap-2 text-sm font-semibold text-slate-700">
            Program studi
            <input
              className="h-11 rounded-lg border border-slate-300 px-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              name="major"
              onChange={handleChange}
              required
              value={form.major}
            />
          </label>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}

          <button
            className="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:bg-blue-700"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? 'Menyimpan...' : selectedMahasiswa ? 'Update Mahasiswa' : 'Simpan Mahasiswa'}
          </button>
        </form>
      </section>
    </div>
  )
}
