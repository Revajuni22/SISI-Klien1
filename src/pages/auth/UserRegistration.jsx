import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ActionButton } from '../../components/atoms/ActionButton.jsx'
import { PageHeading } from '../../components/molecules/PageHeading.jsx'
import { toastError, toastSuccess } from '../../utils/toastHelper.js'

const initialForm = {
  username: '',
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  role: 'mahasiswa',
  nim: '',
  major: '',
}

export function UserRegistration({ api, adminMode = false }) {
  const navigate = useNavigate()
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const role = adminMode ? form.role : 'mahasiswa'

  function handleChange(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const requiredFields = ['username', 'name', 'email', 'password', 'confirmPassword']
    if (role === 'mahasiswa') requiredFields.push('nim', 'major')
    if (requiredFields.some((field) => !String(form[field]).trim())) {
      const message = 'Semua kolom wajib diisi.'
      setError(message)
      toastError(message)
      return
    }
    if (form.password !== form.confirmPassword) {
      const message = 'Konfirmasi kata sandi tidak sama.'
      setError(message)
      toastError(message)
      return
    }

    const payload = {
      username: form.username.trim(),
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      role,
      ...(role === 'mahasiswa' ? { nim: form.nim.trim(), major: form.major.trim() } : {}),
    }

    setSubmitting(true)
    try {
      await api(adminMode ? '/auth/users' : '/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      toastSuccess(adminMode ? 'Akun berhasil dibuat.' : 'Registrasi berhasil. Silakan masuk.')
      if (adminMode) {
        setForm(initialForm)
      } else {
        navigate('/login', { replace: true })
      }
    } catch (requestError) {
      setError(requestError.message)
      toastError(`Registrasi gagal: ${requestError.message}`)
    } finally {
      setSubmitting(false)
    }
  }

  const fields = (
    <>
      {adminMode && (
        <label htmlFor="registration-role">Peran akun
          <select id="registration-role" name="role" onChange={handleChange} value={form.role}>
            <option value="mahasiswa">Mahasiswa</option>
            <option value="admin">Admin</option>
          </select>
        </label>
      )}
      <label htmlFor="registration-username">Username
        <input autoComplete="username" id="registration-username" name="username" onChange={handleChange} value={form.username} />
      </label>
      <label htmlFor="registration-name">Nama lengkap
        <input autoComplete="name" id="registration-name" name="name" onChange={handleChange} value={form.name} />
      </label>
      <label htmlFor="registration-email">Email
        <input autoComplete="email" id="registration-email" name="email" onChange={handleChange} type="email" value={form.email} />
      </label>
      {role === 'mahasiswa' && (
        <>
          <label htmlFor="registration-nim">NIM
            <input id="registration-nim" name="nim" onChange={handleChange} value={form.nim} />
          </label>
          <label htmlFor="registration-major">Program studi
            <input id="registration-major" name="major" onChange={handleChange} value={form.major} />
          </label>
        </>
      )}
      <label htmlFor="registration-password">Kata sandi
        <input autoComplete="new-password" id="registration-password" name="password" onChange={handleChange} type="password" value={form.password} />
      </label>
      <label htmlFor="registration-confirm-password">Konfirmasi kata sandi
        <input autoComplete="new-password" id="registration-confirm-password" name="confirmPassword" onChange={handleChange} type="password" value={form.confirmPassword} />
      </label>
    </>
  )

  if (adminMode) {
    return (
      <div className="admin-student-page">
        <PageHeading
          description="Buat akun Admin atau Mahasiswa untuk portal kampus."
          eyebrow="MANAJEMEN AKUN"
          title="Registrasi User"
        />
        <form className="student-form" noValidate onSubmit={handleSubmit}>
          <div className="form-grid">{fields}</div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <ActionButton disabled={submitting} type="submit">{submitting ? 'Mendaftarkan...' : 'Buat akun'}</ActionButton>
        </form>
      </div>
    )
  }

  return (
    <section className="login-card">
      <div className="brand-mark">K</div>
      <p className="eyebrow">PORTAL AKADEMIK</p>
      <h1>Registrasi Mahasiswa</h1>
      <p className="muted">Buat akun untuk masuk ke portal kampus.</p>
      <form className="login-form" noValidate onSubmit={handleSubmit}>
        {fields}
        {error && <p className="form-error" role="alert">{error}</p>}
        <ActionButton className="primary-button login-submit" disabled={submitting} type="submit">
          {submitting ? 'Mendaftarkan...' : 'Daftar'}
        </ActionButton>
      </form>
      <p className="login-footnote">Sudah punya akun? <Link className="text-link" to="/login">Masuk</Link></p>
    </section>
  )
}
