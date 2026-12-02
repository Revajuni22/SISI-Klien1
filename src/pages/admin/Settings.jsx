import { useState } from 'react'
import { ActionButton } from '../../components/atoms/ActionButton.jsx'
import { PageHeading } from '../../components/molecules/PageHeading.jsx'

const defaultCampus = { name: 'Universitas Kampusku', address: 'Jl. Pendidikan No. 10, Semarang', email: 'akademik@kampus.ac.id', phone: '(024) 555-0101' }

function readCampusSettings() {
  const saved = window.localStorage.getItem('kampus-campus-settings')
  return saved ? { ...defaultCampus, ...JSON.parse(saved) } : defaultCampus
}

export function Settings({ api, user, onUserChange }) {
  const [profile, setProfile] = useState({ name: user.name, email: user.email })
  const [campus, setCampus] = useState(readCampusSettings)
  const [appearance, setAppearance] = useState(() => window.localStorage.getItem('kampus-appearance') || 'comfortable')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  async function saveProfile(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)
    try {
      const { user: updatedUser } = await api('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(profile),
      })
      onUserChange(updatedUser)
      setProfile({ name: updatedUser.name, email: updatedUser.email })
      setNotice('Profil administrator berhasil disimpan.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function updatePassword(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi baru tidak sama.')
      return
    }
    setSaving(true)
    try {
      await api('/auth/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setNotice('Kata sandi berhasil diubah.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  function saveCampus(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      window.localStorage.setItem('kampus-campus-settings', JSON.stringify(campus))
      window.localStorage.setItem('kampus-appearance', appearance)
      window.dispatchEvent(new Event('kampus-appearance-change'))
      setNotice('Informasi kampus dan tampilan berhasil disimpan.')
    } catch {
      setError('Pengaturan tidak dapat disimpan di browser ini. Periksa ruang penyimpanan browser Anda.')
    }
  }

  return (
    <div className="admin-student-page settings-page">
      <PageHeading description="Kelola profil admin, informasi kampus, dan preferensi tampilan portal." eyebrow="KONFIGURASI SISTEM" title="Pengaturan" />
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="success-message" role="status">{notice}</p>}
      <section className="settings-grid">
        <form className="panel settings-card" onSubmit={saveProfile}>
          <div className="settings-card-heading"><span className="settings-icon">♙</span><div><h2>Profil Admin</h2><p>Perbarui nama dan email akun administrator.</p></div></div>
          <div className="settings-fields"><label>Nama admin<input onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} required value={profile.name} /></label><label>Email admin<input onChange={(event) => setProfile((current) => ({ ...current, email: event.target.value }))} required type="email" value={profile.email} /></label></div>
          <ActionButton disabled={saving} type="submit">{saving ? 'Menyimpan...' : 'Simpan profil'}</ActionButton>
        </form>
        <form className="panel settings-card" onSubmit={updatePassword}>
          <div className="settings-card-heading"><span className="settings-icon">⌑</span><div><h2>Keamanan Akun</h2><p>Gunakan kata sandi minimal 8 karakter.</p></div></div>
          <div className="settings-fields"><label>Kata sandi saat ini<input autoComplete="current-password" onChange={(event) => setCurrentPassword(event.target.value)} required type="password" value={currentPassword} /></label><label>Kata sandi baru<input autoComplete="new-password" minLength={8} onChange={(event) => setNewPassword(event.target.value)} required type="password" value={newPassword} /></label><label>Konfirmasi kata sandi baru<input autoComplete="new-password" minLength={8} onChange={(event) => setConfirmPassword(event.target.value)} required type="password" value={confirmPassword} /></label></div>
          <ActionButton disabled={saving} type="submit">{saving ? 'Menyimpan...' : 'Ubah kata sandi'}</ActionButton>
        </form>
        <form className="panel settings-card settings-campus" onSubmit={saveCampus}>
          <div className="settings-card-heading"><span className="settings-icon">⌂</span><div><h2>Informasi Kampus & Tampilan</h2><p>Informasi ini tersimpan untuk browser yang sedang digunakan.</p></div></div>
          <div className="settings-fields settings-campus-fields"><label>Nama kampus<input onChange={(event) => setCampus((current) => ({ ...current, name: event.target.value }))} required value={campus.name} /></label><label>Email kampus<input onChange={(event) => setCampus((current) => ({ ...current, email: event.target.value }))} required type="email" value={campus.email} /></label><label>Alamat kampus<input onChange={(event) => setCampus((current) => ({ ...current, address: event.target.value }))} required value={campus.address} /></label><label>Nomor telepon<input onChange={(event) => setCampus((current) => ({ ...current, phone: event.target.value }))} required type="tel" value={campus.phone} /></label><label>Tampilan website<select onChange={(event) => setAppearance(event.target.value)} value={appearance}><option value="comfortable">Nyaman</option><option value="compact">Ringkas</option></select></label></div>
          <ActionButton type="submit">Simpan perubahan</ActionButton>
        </form>
      </section>
    </div>
  )
}
