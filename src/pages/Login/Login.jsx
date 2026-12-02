import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ActionButton } from '../../components/atoms/ActionButton.jsx'
import { toastError, toastSuccess } from '../../utils/toastHelper.js'

export function Login({ session, api, dashboardFor }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!session.loading && session.user) {
      navigate(dashboardFor(session.user.role), { replace: true })
    }
  }, [dashboardFor, navigate, session.loading, session.user])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    if (!identifier.trim() || !password) {
      const message = 'Email/username dan kata sandi wajib diisi.'
      setError(message)
      toastError(message)
      return
    }

    setSubmitting(true)
    try {
      const result = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      })
      session.setUser(result.user)
      toastSuccess(`Login berhasil. Selamat datang, ${result.user.name}.`)
      const requestedPath = location.state?.from?.pathname
      navigate(requestedPath || dashboardFor(result.user.role), { replace: true })
    } catch (requestError) {
      setError(requestError.message)
      toastError(`Login gagal: ${requestError.message}`)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="login-card">
        <div className="brand-mark">K</div>
        <p className="eyebrow">PORTAL AKADEMIK</p>
        <h1>Selamat datang</h1>
        <p className="muted">Masuk untuk melanjutkan ke portal kampus Anda.</p>
        <form className="login-form" noValidate onSubmit={handleSubmit}>
          <label htmlFor="identifier">Email atau username</label>
          <input autoComplete="username" id="identifier" onChange={(event) => setIdentifier(event.target.value)} placeholder="nama@kampus.ac.id" value={identifier} />
          <label htmlFor="password">Kata sandi</label>
          <input autoComplete="current-password" id="password" onChange={(event) => setPassword(event.target.value)} placeholder="Masukkan kata sandi" type="password" value={password} />
          {error && <p className="form-error" role="alert">{error}</p>}
          <ActionButton className="primary-button login-submit" disabled={submitting} type="submit">{submitting ? 'Memeriksa...' : 'Masuk ke portal'}</ActionButton>
        </form>
        <p className="login-footnote">Belum punya akun? <Link className="text-link" to="/register">Registrasi Mahasiswa</Link></p>
    </section>
  )
}
