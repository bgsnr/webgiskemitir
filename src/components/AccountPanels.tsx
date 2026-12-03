import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, type AuthUser } from '../lib/api'

const errorText = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback

/** Profil admin sendiri: ubah nama & ganti kata sandi (FR-AUTH-03). */
export function MyAccountPanel({
  user,
  onAuthChange,
}: {
  user: AuthUser
  onAuthChange: (user: AuthUser | null) => void
}) {
  const [name, setName] = useState(user.name)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const run = async (action: () => Promise<string>) => {
    setMsg(null)
    setBusy(true)
    try {
      setMsg({ ok: true, text: await action() })
    } catch (err) {
      setMsg({ ok: false, text: errorText(err, 'Gagal menyimpan.') })
    } finally {
      setBusy(false)
    }
  }

  const handleSaveName = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      onAuthChange((await api.updateMe({ name: name.trim() })).user)
      return 'Nama tersimpan.'
    })
  }

  const handleChangePassword = (e: FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirmPassword) {
      setMsg({ ok: false, text: 'Konfirmasi kata sandi baru tidak sama.' })
      return
    }
    void run(async () => {
      await api.changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      return 'Kata sandi diganti. Perangkat lain yang memakai akun ini sudah dikeluarkan.'
    })
  }

  return (
    <section className="panel">
      <h2>Akun Saya</h2>
      <form onSubmit={handleSaveName} className="form-stack">
        <label>
          <span>Nama</span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <button type="submit" className="btn-primary" disabled={busy || name.trim() === user.name}>
          Simpan Nama
        </button>
      </form>

      <form onSubmit={handleChangePassword} className="form-stack">
        <label>
          <span>Kata Sandi Lama</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </label>
        <label>
          <span>Kata Sandi Baru (min. 8 karakter)</span>
          <input
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </label>
        <label>
          <span>Ulangi Kata Sandi Baru</span>
          <input
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </label>
        <button type="submit" className="btn-primary" disabled={busy}>
          Ganti Kata Sandi
        </button>
      </form>
      {msg && <div className={msg.ok ? 'alert-ok' : 'alert-error'}>{msg.text}</div>}
    </section>
  )
}

/** Kelola pengguna: cari, aktifkan/nonaktifkan, dan buat akun admin baru (FR-AUTH-04). */
export function UsersPanel({ currentUserId }: { currentUserId: string }) {
  const [query, setQuery] = useState('')
  const [users, setUsers] = useState<AuthUser[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [newAdmin, setNewAdmin] = useState({ name: '', username: '', password: '' })

  const load = useCallback((q: string) => {
    api
      .listUsers(q)
      .then((res) => setUsers(res.items))
      .catch((err: unknown) =>
        setMsg({ ok: false, text: errorText(err, 'Gagal memuat pengguna.') })
      )
  }, [])

  useEffect(() => {
    load('')
  }, [load])

  const run = async (action: () => Promise<string>) => {
    setMsg(null)
    setBusy(true)
    try {
      setMsg({ ok: true, text: await action() })
      load(query.trim())
    } catch (err) {
      setMsg({ ok: false, text: errorText(err, 'Gagal menyimpan.') })
    } finally {
      setBusy(false)
    }
  }

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    load(query.trim())
  }

  const handleCreateAdmin = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const res = await api.createAdmin({ ...newAdmin, username: newAdmin.username.trim() })
      setNewAdmin({ name: '', username: '', password: '' })
      return `Akun admin "${res.user.username}" dibuat.`
    })
  }

  return (
    <section className="panel">
      <h2>Pengguna</h2>
      <p className="muted-line">
        Warga mendaftar sendiri di aplikasi Android (Google + data diri). Menonaktifkan akun
        langsung mengeluarkannya dari semua perangkat.
      </p>
      <form onSubmit={handleSearch} className="form-stack">
        <label>
          <span>Cari nama / email / username / nomor HP</span>
          <input
            type="text"
            maxLength={100}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </form>

      <table className="data-table">
        <thead>
          <tr>
            <th>Nama</th>
            <th>Kontak</th>
            <th>Peran</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => {
            const isSelf = u.id === currentUserId
            return (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>
                  <code>{u.username ?? u.email}</code>
                  {u.phone && <div className="muted-line">{u.phone}</div>}
                </td>
                <td>{u.role}</td>
                <td>
                  <button
                    type="button"
                    className="ctrl-btn"
                    disabled={busy || isSelf}
                    title={isSelf ? 'Tidak bisa menonaktifkan akun sendiri' : undefined}
                    onClick={() =>
                      void run(async () => {
                        await api.setUserActive(u.id, !u.isActive)
                        return `${u.name} ${u.isActive ? 'dinonaktifkan' : 'diaktifkan kembali'}.`
                      })
                    }
                  >
                    {u.isActive ? 'Aktif (Nonaktifkan)' : 'Nonaktif (Aktifkan)'}
                  </button>
                </td>
              </tr>
            )
          })}
          {users.length === 0 && (
            <tr>
              <td colSpan={4} className="muted-line">
                Tidak ada pengguna yang cocok.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {msg && <div className={msg.ok ? 'alert-ok' : 'alert-error'}>{msg.text}</div>}

      <h2 style={{ marginTop: 20 }}>Buat Akun Admin</h2>
      <form onSubmit={handleCreateAdmin} className="form-stack">
        <label>
          <span>Nama</span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={120}
            value={newAdmin.name}
            onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })}
          />
        </label>
        <label>
          <span>Username (huruf kecil, angka, titik, garis bawah, tanda hubung)</span>
          <input
            type="text"
            required
            pattern="[a-zA-Z0-9._\-]{3,32}"
            title="3 sampai 32 karakter: huruf, angka, titik, garis bawah, atau tanda hubung"
            autoCapitalize="none"
            value={newAdmin.username}
            onChange={(e) => setNewAdmin({ ...newAdmin, username: e.target.value })}
          />
        </label>
        <label>
          <span>Kata Sandi Awal (min. 8 karakter)</span>
          <input
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            value={newAdmin.password}
            onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
          />
        </label>
        <button type="submit" className="btn-primary" disabled={busy}>
          Buat Admin
        </button>
      </form>
    </section>
  )
}
