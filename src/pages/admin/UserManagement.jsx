import { useEffect, useState } from 'react'
import { ActionButton } from '../../components/atoms/ActionButton.jsx'
import { PageHeading } from '../../components/molecules/PageHeading.jsx'
import { Pagination } from '../../components/molecules/Pagination.jsx'
import { defaultPermissionsForRole, permissionDefinitions, roleOptions } from '../../../shared/access.js'

const pageSize = 10

export function UserManagement({ api, user: currentUser, onUserChange }) {
  const [users, setUsers] = useState([])
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedUser, setSelectedUser] = useState(null)
  const [role, setRole] = useState('mahasiswa')
  const [permissions, setPermissions] = useState(defaultPermissionsForRole('mahasiswa'))
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const totalPages = Math.max(1, Math.ceil(users.length / pageSize))
  const page = Math.min(currentPage, totalPages)
  const visibleUsers = users.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => {
    let active = true
    api('/auth/users')
      .then(({ users: registeredUsers }) => {
        if (active) setUsers(registeredUsers)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [api])

  function editUser(user) {
    setSelectedUser(user)
    setRole(user.role)
    setPermissions([...user.permissions])
    setError('')
  }

  function changeRole(nextRole) {
    setRole(nextRole)
    setPermissions(defaultPermissionsForRole(nextRole))
  }

  function togglePermission(permission) {
    setPermissions((current) => current.includes(permission)
      ? current.filter((entry) => entry !== permission)
      : [...current, permission])
  }

  async function saveUser(event) {
    event.preventDefault()
    if (!selectedUser) return
    setError('')
    setSaving(true)
    try {
      const { user: updatedUser } = await api(`/auth/users/${encodeURIComponent(selectedUser.username)}`, {
        method: 'PUT',
        body: JSON.stringify({ role, permissions }),
      })
      setUsers((current) => current.map((user) => user.username === updatedUser.username ? updatedUser : user))
      if (updatedUser.username === currentUser.username) onUserChange(updatedUser)
      setSelectedUser(null)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="admin-student-page user-management-page">
      <PageHeading
        description="Lihat akun pengguna dan atur role serta izin akses setiap akun."
        eyebrow="MANAJEMEN AKUN"
        title="Pengguna & Hak Akses"
      />
      {error && !selectedUser && <p className="form-error" role="alert">{error}</p>}
      <section className="panel">
        <div className="table-scroll admin-student-table catalog-table">
          <table>
            <thead>
              <tr><th>NIM</th><th>Nama</th><th>Email</th><th>Username</th><th>Role</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {visibleUsers.map((user) => (
                <tr key={user.username}>
                  <td>{user.nim || '—'}</td>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td>{user.username}</td>
                  <td>{roleOptions.find((option) => option.value === user.role)?.label || user.role}</td>
                  <td className="table-actions">
                    <button className="edit-button" onClick={() => editUser(user)} type="button">Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && <p className="empty-state">Memuat daftar pengguna...</p>}
          {!loading && users.length === 0 && <p className="empty-state">Belum ada pengguna terdaftar.</p>}
        </div>
        {!loading && <Pagination currentPage={page} onPageChange={setCurrentPage} pageSize={pageSize} totalItems={users.length} />}
      </section>

      {selectedUser && (
        <section aria-labelledby="user-access-heading" className="panel user-access-panel">
          <div className="user-access-heading">
            <div>
              <h2 id="user-access-heading">Edit akses: {selectedUser.name}</h2>
              <p className="muted">{selectedUser.username} · {selectedUser.email}</p>
            </div>
            <button aria-label="Tutup form edit" className="detail-button" onClick={() => setSelectedUser(null)} type="button">Tutup</button>
          </div>
          <form className="student-form" onSubmit={saveUser}>
            <label htmlFor="managed-user-role">Role
              <select id="managed-user-role" onChange={(event) => changeRole(event.target.value)} value={role}>
                {roleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <fieldset className="permission-list">
              <legend>Permission yang diizinkan</legend>
              {permissionDefinitions.map(({ key, label }) => (
                <label className="permission-option" key={key}>
                  <input checked={permissions.includes(key)} onChange={() => togglePermission(key)} type="checkbox" />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="user-access-actions">
              <ActionButton disabled={saving} type="submit">{saving ? 'Menyimpan...' : 'Simpan akses'}</ActionButton>
              <ActionButton className="secondary-button" disabled={saving} onClick={() => setSelectedUser(null)}>Batal</ActionButton>
            </div>
          </form>
        </section>
      )}
    </div>
  )
}
