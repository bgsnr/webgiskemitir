import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import {
  api,
  storageUrl,
  type ArticleDetail,
  type AuthUser,
  type JenisSumberAir,
  type KesesuaianAncaman,
  type KondisiAir,
  type MapConfig,
  type ParticipatoryCategory,
  type ParticipatoryFeatureItem,
  type ReportDetail,
  type ReportStatus,
  type SpatialLayer,
  type WaterSourceItem,
} from '../lib/api'
import {
  JENIS_KONDISI_LABEL,
  JENIS_SUMBER_AIR_LABEL,
  KESESUAIAN_LABEL,
  KONDISI_AIR_LABEL,
  REPORT_STATUS_LABEL,
  SEVERITY_LABEL,
  VALIDASI_PARTISIPATIF_LABEL,
} from '../lib/labels'
import { MyAccountPanel, UsersPanel } from './AccountPanels'

type AdminTabId = 'laporan' | 'partisipatif' | 'sumber-air' | 'artikel' | 'layer' | 'akun'

export function AdminWorkspace({
  user,
  mapConfig,
  layers,
  waterSources,
  participatoryCategories,
  onAuthChange,
  onConfigUpdated,
  onRefreshAll,
}: {
  user: AuthUser | null
  mapConfig: MapConfig
  layers: SpatialLayer[]
  waterSources: WaterSourceItem[]
  participatoryCategories: ParticipatoryCategory[]
  onAuthChange: (user: AuthUser | null) => void
  onConfigUpdated: (next: MapConfig) => void
  onRefreshAll: () => void
}) {
  const [activeTab, setActiveTab] = useState<AdminTabId>('laporan')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null)

  // Antrean Laporan Warga
  const [reportQueue, setReportQueue] = useState<ReportDetail[]>([])
  const [reportStatusFilter, setReportStatusFilter] = useState('terkirim')
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({})

  // Antrean & Input Peta Partisipatif
  const [partQueue, setPartQueue] = useState<ParticipatoryFeatureItem[]>([])
  const [partStatusFilter, setPartStatusFilter] = useState('semua')
  const [partNotes, setPartNotes] = useState<Record<string, string>>({})
  const [newPartCat, setNewPartCat] = useState('kekurangan_air')
  const [newPartGeomType, setNewPartGeomType] = useState<'Point' | 'LineString' | 'Polygon'>(
    'Point'
  )
  const [newPartCoords, setNewPartCoords] = useState('[110.292, -7.228]')
  const [newPartDampak, setNewPartDampak] = useState<'rendah' | 'sedang' | 'tinggi'>('tinggi')
  const [newPartKet, setNewPartKet] = useState('')

  // Sumber Air baru
  const [wsForm, setWsForm] = useState({
    kode: '',
    nama: '',
    jenis: 'mata_air' as JenisSumberAir,
    akses: 'umum' as 'umum' | 'pribadi',
    kondisiTerkini: 'baik' as KondisiAir,
    kondisiKemarau: 'berkurang' as KondisiAir,
    debit: '',
    kkPengguna: '',
    lng: '110.291',
    lat: '-7.226',
    catatan: '',
  })

  // Artikel Desa
  const [adminArticles, setAdminArticles] = useState<ArticleDetail[]>([])
  const [artForm, setArtForm] = useState({
    id: '',
    slug: '',
    judul: '',
    ringkasan: '',
    isi: '',
    kategori: 'pengumuman',
    coverKey: '',
    status: 'terbit' as 'draf' | 'terbit',
    pinned: false,
  })

  // Layer GIS & Peta 3D
  const [exaggeration, setExaggeration] = useState(mapConfig.terrain.exaggeration)
  const [gjFile, setGjFile] = useState<File | null>(null)
  const [gjSlug, setGjSlug] = useState('')
  const [gjName, setGjName] = useState('')

  const loadQueues = useCallback(() => {
    if (!user || user.role !== 'admin') return
    api
      .getReportQueue(reportStatusFilter)
      .then((res) => setReportQueue(res.items))
      .catch(() => setReportQueue([]))
    api
      .getParticipatoryQueue(partStatusFilter)
      .then((res) => setPartQueue(res.items))
      .catch(() => setPartQueue([]))
    api
      .getAdminArticles()
      .then((res) => setAdminArticles(res.items))
      .catch(() => setAdminArticles([]))
  }, [user, reportStatusFilter, partStatusFilter])

  useEffect(() => {
    loadQueues()
  }, [loadQueues])

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    setBusy(true)
    try {
      const res = await api.login(username.trim(), password)
      onAuthChange(res.user)
      setPassword('')
      onRefreshAll()
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk.')
    } finally {
      setBusy(false)
    }
  }

  if (!user) {
    return (
      <div className="page-container">
        <div className="login-box panel">
          <div className="login-head">
            <ShieldCheck size={20} aria-hidden="true" />
            <h1>Masuk Admin Desa</h1>
          </div>
          <p className="muted-line">
            Verifikasi laporan warga, kelola sumber air, pengumuman, dan peta GIS.
          </p>
          <form onSubmit={handleLogin} className="form-stack">
            <label>
              <span>Username Admin</span>
              <input
                type="text"
                required
                autoComplete="username"
                autoCapitalize="none"
                placeholder="admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </label>
            <label>
              <span>Kata Sandi</span>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {authError && (
              <div className="alert-error" role="alert">
                {authError}
              </div>
            )}
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Memeriksa akun...' : 'Masuk ke Panel Admin'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  const runAction = async (fn: () => Promise<string>) => {
    setBanner(null)
    setBusy(true)
    try {
      const msg = await fn()
      setBanner({ ok: true, text: msg })
      loadQueues()
      onRefreshAll()
    } catch (err) {
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Operasi gagal dijalankan.',
      })
    } finally {
      setBusy(false)
    }
  }

  const handlePickGeoJson = (file: File | null) => {
    setGjFile(file)
    if (!file) return
    const base = file.name.replace(/\.(geo)?json$/i, '')
    if (!gjSlug) {
      setGjSlug(
        base
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
      )
    }
    if (!gjName) setGjName(base.replace(/[_-]+/g, ' '))
  }

  const tabs: { id: AdminTabId; label: string }[] = [
    { id: 'laporan', label: 'Verifikasi Laporan' },
    { id: 'partisipatif', label: 'Peta Partisipatif' },
    { id: 'sumber-air', label: 'Sumber Air' },
    { id: 'artikel', label: 'Artikel & Info' },
    { id: 'layer', label: 'Layer GIS & 3D' },
    { id: 'akun', label: 'Akun' },
  ]

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Admin Desa · {user.name}</h1>
          <p>
            Akun: <code>{user.username ?? user.email}</code> ({user.role})
          </p>
        </div>
        <div className="btn-row">
          <button
            type="button"
            className="ctrl-btn"
            onClick={() => {
              loadQueues()
              onRefreshAll()
            }}
          >
            <RefreshCw size={15} aria-hidden="true" />
            <span>Segarkan Data</span>
          </button>
          <button
            type="button"
            className="ctrl-btn"
            onClick={async () => {
              await api.logout()
              onAuthChange(null)
            }}
          >
            Keluar
          </button>
        </div>
      </header>

      <div className="admin-tabs" role="tablist" aria-label="Kategori pengelolaan admin">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            className={`tab-btn ${activeTab === t.id ? 'tab-btn-active' : ''}`}
            onClick={() => {
              setBanner(null)
              setActiveTab(t.id)
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {banner && (
        <div
          className={banner.ok ? 'alert-ok' : 'alert-error'}
          role="status"
          style={{ marginBottom: 16 }}
        >
          {banner.text}
        </div>
      )}

      {activeTab === 'laporan' && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Antrean Verifikasi Laporan Kekeringan Warga</h2>
              <p className="muted-line">
                Setujui laporan yang benar agar tampil pada peta publik dan masuk perhitungan
                prioritas dusun.
              </p>
            </div>
            <label>
              <span className="sr-only">Filter status antrean laporan</span>
              <select
                className="ctrl-select"
                value={reportStatusFilter}
                onChange={(e) => setReportStatusFilter(e.target.value)}
              >
                <option value="terkirim">Menunggu Verifikasi</option>
                <option value="diverifikasi">Sudah Diverifikasi</option>
                <option value="ditindaklanjuti">Sedang Ditindaklanjuti</option>
                <option value="selesai">Selesai</option>
                <option value="ditolak">Ditolak</option>
                <option value="semua">Semua Status</option>
              </select>
            </label>
          </div>

          {reportQueue.length === 0 ? (
            <div className="empty-callout">
              <strong>Tidak Ada Laporan pada Status Ini</strong>
              <p>Pilih filter status lain di kanan atas untuk meninjau riwayat laporan warga.</p>
            </div>
          ) : (
            <ul className="compact-list">
              {reportQueue.map((r) => {
                const transitions: Record<ReportStatus, ReportStatus[]> = {
                  terkirim: ['diverifikasi', 'ditolak'],
                  diverifikasi: ['ditindaklanjuti', 'ditolak'],
                  ditindaklanjuti: ['selesai'],
                  selesai: [],
                  ditolak: [],
                }
                const nextAllowed = transitions[r.status] ?? []
                return (
                  <li key={r.id} className="compact-list-card">
                    <div className="compact-card-top">
                      <div>
                        <strong>{JENIS_KONDISI_LABEL[r.jenisKondisi]}</strong>
                        <div className="muted-line">
                          Pelapor: {r.reporter?.name ?? 'Warga'} ·{' '}
                          {r.dusun ? r.dusun.nama : 'Luar poligon dusun'} ·{' '}
                          <span className="mono-num">
                            {r.lat.toFixed(5)}, {r.lng.toFixed(5)}
                          </span>
                        </div>
                      </div>
                      <span className="badge badge-warn">
                        {SEVERITY_LABEL[r.severity]} · {REPORT_STATUS_LABEL[r.status]}
                      </span>
                    </div>
                    {r.keterangan && <p style={{ margin: '6px 0' }}>{r.keterangan}</p>}
                    {r.photoKeys.length > 0 && (
                      <div className="photo-thumb-row">
                        {r.photoKeys.map((pk) => (
                          <a
                            key={pk}
                            href={storageUrl(pk)}
                            target="_blank"
                            rel="noreferrer"
                            className="photo-link"
                          >
                            Buka Foto Lapangan
                          </a>
                        ))}
                      </div>
                    )}
                    {nextAllowed.length > 0 && (
                      <div className="moderation-bar">
                        <label className="sr-only" htmlFor={`note-rep-${r.id}`}>
                          Catatan tindak lanjut atau alasan penolakan
                        </label>
                        <input
                          id={`note-rep-${r.id}`}
                          type="text"
                          placeholder="Catatan tindak lanjut / alasan tolak (wajib bila ditolak)"
                          value={reportNotes[r.id] ?? ''}
                          onChange={(e) =>
                            setReportNotes((prev) => ({ ...prev, [r.id]: e.target.value }))
                          }
                        />
                        <div className="btn-row">
                          {nextAllowed.map((st) => (
                            <button
                              key={st}
                              type="button"
                              className={st === 'ditolak' ? 'ctrl-btn' : 'btn-primary'}
                              disabled={busy}
                              onClick={() =>
                                void runAction(async () => {
                                  await api.updateReportStatus(
                                    r.id,
                                    st,
                                    (reportNotes[r.id] ?? '').trim()
                                  )
                                  return `Status laporan diperbarui ke "${REPORT_STATUS_LABEL[st]}".`
                                })
                              }
                            >
                              Ubah ke: {REPORT_STATUS_LABEL[st]}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {activeTab === 'partisipatif' && (
        <div className="two-col">
          <section className="panel">
            <div className="panel-head">
              <h2>Validasi Peta Partisipatif ({partQueue.length})</h2>
              <label>
                <span className="sr-only">Filter status validasi partisipatif</span>
                <select
                  className="ctrl-select"
                  value={partStatusFilter}
                  onChange={(e) => setPartStatusFilter(e.target.value)}
                >
                  <option value="semua">Semua Status</option>
                  <option value="menunggu_validasi">Menunggu Validasi</option>
                  <option value="valid">Valid</option>
                  <option value="perlu_revisi">Perlu Revisi</option>
                  <option value="ditolak">Ditolak</option>
                </select>
              </label>
            </div>

            {partQueue.length === 0 ? (
              <p className="muted-line">Belum ada kiriman peta partisipatif pada filter ini.</p>
            ) : (
              <ul className="compact-list">
                {partQueue.map((p) => {
                  const conc = p.kesesuaian
                    ? KESESUAIAN_LABEL[p.kesesuaian as KesesuaianAncaman]
                    : null
                  return (
                    <li key={p.id} className="compact-list-card">
                      <div className="compact-card-top">
                        <div>
                          <strong>{p.categoryNama}</strong>
                          <div className="muted-line">
                            {p.geometryType} · {p.dusunNama ?? 'Desa Kemitir'} · Oleh:{' '}
                            {p.reporterName ?? 'Tim/Warga'}
                          </div>
                        </div>
                        <span className="badge badge-info">
                          {VALIDASI_PARTISIPATIF_LABEL[p.statusValidasi]}
                        </span>
                      </div>
                      <p style={{ margin: '6px 0' }}>{p.keterangan}</p>
                      {conc && (
                        <p className="muted-line">
                          Pencocokan Peta Ancaman: <strong>{conc.short}</strong>
                        </p>
                      )}
                      <div className="moderation-bar">
                        <label className="sr-only" htmlFor={`note-part-${p.id}`}>
                          Catatan validator
                        </label>
                        <input
                          id={`note-part-${p.id}`}
                          type="text"
                          placeholder="Catatan validator (wajib diisi untuk Revisi / Tolak)"
                          value={partNotes[p.id] ?? ''}
                          onChange={(e) =>
                            setPartNotes((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                        />
                        <div className="btn-row">
                          <button
                            type="button"
                            className="btn-primary"
                            disabled={busy}
                            onClick={() =>
                              void runAction(async () => {
                                await api.validateParticipatory(
                                  p.id,
                                  'valid',
                                  (partNotes[p.id] ?? '').trim()
                                )
                                return 'Fitur partisipatif divalidasi dan tampil di peta publik.'
                              })
                            }
                          >
                            Setujui (Valid)
                          </button>
                          <button
                            type="button"
                            className="ctrl-btn"
                            disabled={busy}
                            onClick={() =>
                              void runAction(async () => {
                                await api.validateParticipatory(
                                  p.id,
                                  'perlu_revisi',
                                  (partNotes[p.id] ?? '').trim()
                                )
                                return 'Status diubah menjadi Perlu Revisi.'
                              })
                            }
                          >
                            Minta Revisi
                          </button>
                          <button
                            type="button"
                            className="ctrl-btn"
                            disabled={busy}
                            onClick={() =>
                              void runAction(async () => {
                                await api.validateParticipatory(
                                  p.id,
                                  'ditolak',
                                  (partNotes[p.id] ?? '').trim()
                                )
                                return 'Fitur partisipatif ditolak.'
                              })
                            }
                          >
                            Tolak
                          </button>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="panel">
            <h2>Input Data Partisipatif oleh Tim KKN</h2>
            <p className="muted-line">
              Tambahkan titik, garis saluran/pipa, atau poligon area terdampak hasil FGD bersama
              perangkat desa & warga.
            </p>
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault()
                void runAction(async () => {
                  const coords = JSON.parse(newPartCoords) as unknown
                  await api.createParticipatory({
                    categoryKode: newPartCat,
                    keterangan: newPartKet.trim(),
                    dampak: newPartDampak,
                    statusValidasi: 'valid',
                    geometry: { type: newPartGeomType, coordinates: coords },
                  })
                  setNewPartKet('')
                  return 'Data partisipatif berhasil disimpan dan dicocokkan dengan Peta Ancaman.'
                })
              }}
            >
              <label>
                <span>Kategori Partisipatif</span>
                <select
                  className="ctrl-select"
                  value={newPartCat}
                  onChange={(e) => {
                    const kode = e.target.value
                    setNewPartCat(kode)
                    const cat = participatoryCategories.find((c) => c.kode === kode)
                    if (cat && cat.geometriDiizinkan[0]) {
                      const gt = cat.geometriDiizinkan[0]
                      setNewPartGeomType(gt)
                      if (gt === 'Point') setNewPartCoords('[110.292, -7.228]')
                      else if (gt === 'LineString') {
                        setNewPartCoords('[[110.290, -7.228], [110.295, -7.226]]')
                      } else {
                        setNewPartCoords(
                          '[[[110.290, -7.229], [110.294, -7.229], [110.294, -7.226], [110.290, -7.226], [110.290, -7.229]]]'
                        )
                      }
                    }
                  }}
                >
                  {participatoryCategories.map((c) => (
                    <option key={c.kode} value={c.kode}>
                      {c.nama} (Geometri: {c.geometriDiizinkan.join(', ')})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Bentuk Geometri</span>
                <select
                  className="ctrl-select"
                  value={newPartGeomType}
                  onChange={(e) =>
                    setNewPartGeomType(e.target.value as 'Point' | 'LineString' | 'Polygon')
                  }
                >
                  <option value="Point">Titik (Point)</option>
                  <option value="LineString">Garis / Jalur Pipa (LineString)</option>
                  <option value="Polygon">Area / Lahan (Polygon)</option>
                </select>
              </label>

              <label>
                <span>Tingkat Dampak Menurut Warga</span>
                <select
                  className="ctrl-select"
                  value={newPartDampak}
                  onChange={(e) =>
                    setNewPartDampak(e.target.value as 'rendah' | 'sedang' | 'tinggi')
                  }
                >
                  <option value="tinggi">Tinggi</option>
                  <option value="sedang">Sedang</option>
                  <option value="rendah">Rendah</option>
                </select>
              </label>

              <label>
                <span>Koordinat GeoJSON (WGS 84: [lng, lat])</span>
                <textarea
                  rows={3}
                  required
                  value={newPartCoords}
                  onChange={(e) => setNewPartCoords(e.target.value)}
                />
              </label>

              <label>
                <span>Keterangan Temuan Masyarakat</span>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  placeholder="Contoh: Saluran pipa dari mata air Dusun Krajan bocor sepanjang 250 m saat kemarau."
                  value={newPartKet}
                  onChange={(e) => setNewPartKet(e.target.value)}
                />
              </label>

              <button type="submit" className="btn-primary" disabled={busy}>
                Simpan & Validasi Fitur Partisipatif
              </button>
            </form>
          </section>
        </div>
      )}

      {activeTab === 'sumber-air' && (
        <div className="two-col">
          <section className="panel">
            <h2>Tambah Titik Sumber Air Desa</h2>
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault()
                void runAction(async () => {
                  await api.createWaterSource({
                    kode: wsForm.kode.trim(),
                    nama: wsForm.nama.trim(),
                    jenis: wsForm.jenis,
                    akses: wsForm.akses,
                    kondisiTerkini: wsForm.kondisiTerkini,
                    kondisiKemarau: wsForm.kondisiKemarau,
                    debit: wsForm.debit ? Number(wsForm.debit) : null,
                    kkPengguna: wsForm.kkPengguna ? Number(wsForm.kkPengguna) : null,
                    lng: Number(wsForm.lng),
                    lat: Number(wsForm.lat),
                    catatan: wsForm.catatan.trim(),
                  })
                  setWsForm((prev) => ({ ...prev, kode: '', nama: '', debit: '', catatan: '' }))
                  return 'Titik sumber air baru berhasil disimpan ke database.'
                })
              }}
            >
              <label>
                <span>Kode Unik (contoh: MA-KMT-01)</span>
                <input
                  type="text"
                  required
                  pattern="[A-Za-z0-9_-]{1,32}"
                  placeholder="MA-KMT-01"
                  value={wsForm.kode}
                  onChange={(e) => setWsForm({ ...wsForm, kode: e.target.value })}
                />
              </label>
              <label>
                <span>Nama Sumber Air</span>
                <input
                  type="text"
                  required
                  placeholder="Mata Air Tuk Songo Dusun Krajan"
                  value={wsForm.nama}
                  onChange={(e) => setWsForm({ ...wsForm, nama: e.target.value })}
                />
              </label>
              <div className="form-grid-two">
                <label>
                  <span>Jenis</span>
                  <select
                    className="ctrl-select"
                    value={wsForm.jenis}
                    onChange={(e) =>
                      setWsForm({ ...wsForm, jenis: e.target.value as JenisSumberAir })
                    }
                  >
                    {Object.entries(JENIS_SUMBER_AIR_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Kondisi Terkini</span>
                  <select
                    className="ctrl-select"
                    value={wsForm.kondisiTerkini}
                    onChange={(e) =>
                      setWsForm({ ...wsForm, kondisiTerkini: e.target.value as KondisiAir })
                    }
                  >
                    {Object.entries(KONDISI_AIR_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Debit (Liter/detik)</span>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    placeholder="1.5"
                    value={wsForm.debit}
                    onChange={(e) => setWsForm({ ...wsForm, debit: e.target.value })}
                  />
                </label>
                <label>
                  <span>Jumlah KK Pengguna</span>
                  <input
                    type="number"
                    min={0}
                    placeholder="60"
                    value={wsForm.kkPengguna}
                    onChange={(e) => setWsForm({ ...wsForm, kkPengguna: e.target.value })}
                  />
                </label>
                <label>
                  <span>Longitude (Bujur)</span>
                  <input
                    type="number"
                    step="any"
                    required
                    value={wsForm.lng}
                    onChange={(e) => setWsForm({ ...wsForm, lng: e.target.value })}
                  />
                </label>
                <label>
                  <span>Latitude (Lintang)</span>
                  <input
                    type="number"
                    step="any"
                    required
                    value={wsForm.lat}
                    onChange={(e) => setWsForm({ ...wsForm, lat: e.target.value })}
                  />
                </label>
              </div>
              <label>
                <span>Catatan Lapangan</span>
                <textarea
                  rows={2}
                  value={wsForm.catatan}
                  onChange={(e) => setWsForm({ ...wsForm, catatan: e.target.value })}
                />
              </label>
              <button type="submit" className="btn-primary" disabled={busy}>
                Simpan Sumber Air
              </button>
            </form>
          </section>

          <section className="panel">
            <h2>Daftar Sumber Air Terdata ({waterSources.length})</h2>
            {waterSources.length === 0 ? (
              <p className="muted-line">Belum ada sumber air tercatat.</p>
            ) : (
              <ul className="compact-list">
                {waterSources.map((w) => (
                  <li key={w.id} className="compact-list-card">
                    <div className="compact-card-top">
                      <div>
                        <strong>
                          {w.kode} : {w.nama}
                        </strong>
                        <div className="muted-line">{JENIS_SUMBER_AIR_LABEL[w.jenis]}</div>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Hapus sumber air ${w.nama}`}
                        onClick={() =>
                          void runAction(async () => {
                            await api.deleteWaterSource(w.id)
                            return `Sumber air "${w.nama}" dihapus.`
                          })
                        }
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="btn-row" style={{ marginTop: 8 }}>
                      {(['baik', 'berkurang', 'kering', 'rusak'] as KondisiAir[]).map((kond) => (
                        <button
                          key={kond}
                          type="button"
                          className={`ctrl-btn ${w.kondisiTerkini === kond ? 'ctrl-btn-active' : ''}`}
                          disabled={busy}
                          onClick={() =>
                            void runAction(async () => {
                              await api.updateWaterSource(w.id, { kondisiTerkini: kond })
                              return `Kondisi "${w.nama}" diperbarui ke ${KONDISI_AIR_LABEL[kond]}.`
                            })
                          }
                        >
                          {KONDISI_AIR_LABEL[kond]}
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {activeTab === 'artikel' && (
        <div className="two-col">
          <section className="panel">
            <h2>{artForm.id ? 'Edit Artikel / Pengumuman' : 'Tulis Artikel / Pengumuman Baru'}</h2>
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault()
                void runAction(async () => {
                  const payload = {
                    slug: artForm.slug.trim(),
                    judul: artForm.judul.trim(),
                    ringkasan: artForm.ringkasan.trim(),
                    isi: artForm.isi.trim(),
                    kategori: artForm.kategori.trim(),
                    coverKey: artForm.coverKey || null,
                    status: artForm.status,
                    pinned: artForm.pinned,
                  }
                  if (artForm.id) {
                    await api.updateArticle(artForm.id, payload)
                  } else {
                    await api.createArticle(payload)
                  }
                  setArtForm({
                    id: '',
                    slug: '',
                    judul: '',
                    ringkasan: '',
                    isi: '',
                    kategori: 'pengumuman',
                    coverKey: '',
                    status: 'terbit',
                    pinned: false,
                  })
                  return 'Artikel berhasil disimpan dan langsung tersinkron ke WebGIS & Android.'
                })
              }}
            >
              <label>
                <span>Judul Artikel / Pengumuman</span>
                <input
                  type="text"
                  required
                  value={artForm.judul}
                  onChange={(e) => {
                    const judul = e.target.value
                    const autoSlug = judul
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-+|-+$/g, '')
                      .slice(0, 80)
                    setArtForm((prev) => ({
                      ...prev,
                      judul,
                      slug: prev.id ? prev.slug : autoSlug,
                    }))
                  }}
                />
              </label>
              <div className="form-grid-two">
                <label>
                  <span>Slug URL</span>
                  <input
                    type="text"
                    required
                    pattern="[a-z0-9-]{2,120}"
                    value={artForm.slug}
                    onChange={(e) => setArtForm({ ...artForm, slug: e.target.value })}
                  />
                </label>
                <label>
                  <span>Kategori</span>
                  <select
                    className="ctrl-select"
                    value={artForm.kategori}
                    onChange={(e) => setArtForm({ ...artForm, kategori: e.target.value })}
                  >
                    <option value="pengumuman">pengumuman</option>
                    <option value="edukasi">edukasi</option>
                    <option value="kegiatan">kegiatan</option>
                    <option value="umum">umum</option>
                  </select>
                </label>
              </div>
              <label>
                <span>Foto Sampul (JPEG/PNG/WebP ke RustFS)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    void runAction(async () => {
                      const up = await api.uploadArticleCover(f)
                      setArtForm((prev) => ({ ...prev, coverKey: up.coverKey }))
                      return `Foto sampul terunggah (${up.coverKey}).`
                    })
                  }}
                />
              </label>
              {artForm.coverKey && (
                <p className="muted-line">
                  Sampul aktif: <code>{artForm.coverKey}</code>
                </p>
              )}
              <label>
                <span>Ringkasan Singkat</span>
                <textarea
                  rows={2}
                  required
                  value={artForm.ringkasan}
                  onChange={(e) => setArtForm({ ...artForm, ringkasan: e.target.value })}
                />
              </label>
              <label>
                <span>Isi Lengkap Artikel</span>
                <textarea
                  rows={6}
                  required
                  value={artForm.isi}
                  onChange={(e) => setArtForm({ ...artForm, isi: e.target.value })}
                />
              </label>
              <div className="form-grid-two">
                <label>
                  <span>Status Publikasi</span>
                  <select
                    className="ctrl-select"
                    value={artForm.status}
                    onChange={(e) =>
                      setArtForm({ ...artForm, status: e.target.value as 'draf' | 'terbit' })
                    }
                  >
                    <option value="terbit">Terbitkan Sekarang</option>
                    <option value="draf">Simpan sebagai Draf</option>
                  </select>
                </label>
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    checked={artForm.pinned}
                    onChange={(e) => setArtForm({ ...artForm, pinned: e.target.checked })}
                  />
                  <span>Sematkan di atas Dashboard & Beranda Android</span>
                </label>
              </div>
              <div className="btn-row">
                <button type="submit" className="btn-primary" disabled={busy}>
                  {artForm.id ? 'Simpan Perubahan' : 'Terbitkan Artikel'}
                </button>
                {artForm.id && (
                  <button
                    type="button"
                    className="ctrl-btn"
                    onClick={() =>
                      setArtForm({
                        id: '',
                        slug: '',
                        judul: '',
                        ringkasan: '',
                        isi: '',
                        kategori: 'pengumuman',
                        coverKey: '',
                        status: 'terbit',
                        pinned: false,
                      })
                    }
                  >
                    Batal Edit
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="panel">
            <h2>Daftar Semua Artikel ({adminArticles.length})</h2>
            <ul className="compact-list">
              {adminArticles.map((a) => (
                <li key={a.id} className="compact-list-card">
                  <div className="compact-card-top">
                    <div>
                      <strong>{a.judul}</strong>
                      <div className="muted-line">
                        <code>{a.slug}</code> · {a.kategori}
                      </div>
                    </div>
                    <span className={`badge ${a.status === 'terbit' ? 'badge-ok' : 'badge-warn'}`}>
                      {a.status ?? 'terbit'}
                    </span>
                  </div>
                  <div className="btn-row" style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="ctrl-btn"
                      onClick={() =>
                        setArtForm({
                          id: a.id,
                          slug: a.slug,
                          judul: a.judul,
                          ringkasan: a.ringkasan,
                          isi: a.isi,
                          kategori: a.kategori,
                          coverKey: a.coverKey ?? '',
                          status: a.status ?? 'terbit',
                          pinned: a.pinned,
                        })
                      }
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="ctrl-btn"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          await api.deleteArticle(a.id)
                          return `Artikel "${a.judul}" dihapus.`
                        })
                      }
                    >
                      Hapus
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {activeTab === 'layer' && (
        <div className="two-col">
          <section className="panel">
            <h2>Unggah / Perbarui Layer GeoJSON dari QGIS</h2>
            <p className="muted-line">
              Ekspor dari QGIS dalam format <code>GeoJSON</code> dengan CRS{' '}
              <code>EPSG:4326 (WGS 84)</code> (maksimal 10 MB). Koordinat 3D (Z) otomatis
              disesuaikan ke PostGIS.
            </p>
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault()
                const form = e.currentTarget
                if (!gjFile) return
                void runAction(async () => {
                  const geojson = JSON.parse(await gjFile.text()) as unknown
                  const res = await api.importGeoJsonLayer({
                    slug: gjSlug.trim(),
                    name: gjName.trim(),
                    geojson,
                  })
                  form.reset()
                  setGjFile(null)
                  setGjSlug('')
                  setGjName('')
                  return `Layer "${res.layer.name}" tersimpan (${res.layer.featureCount} fitur).`
                })
              }}
            >
              <label>
                <span>File GeoJSON</span>
                <input
                  type="file"
                  required
                  accept=".geojson,.json,application/geo+json,application/json"
                  onChange={(e) => handlePickGeoJson(e.target.files?.[0] ?? null)}
                />
              </label>
              <label>
                <span>Slug Layer (contoh: peta-ancaman-kekeringan)</span>
                <input
                  type="text"
                  required
                  pattern="[a-z0-9-]{2,64}"
                  placeholder="peta-ancaman-kekeringan"
                  value={gjSlug}
                  onChange={(e) => setGjSlug(e.target.value)}
                />
              </label>
              <label>
                <span>Nama Tampil di Peta</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  placeholder="Peta Ancaman Kekeringan Desa Kemitir"
                  value={gjName}
                  onChange={(e) => setGjName(e.target.value)}
                />
              </label>
              <button type="submit" className="btn-primary" disabled={busy || !gjFile}>
                Unggah GeoJSON ke PostGIS
              </button>
            </form>
          </section>

          <section className="panel">
            <h2>Katalog Layer Spasial ({layers.length}) & Ketinggian 3D</h2>
            <ul className="compact-list" style={{ marginBottom: 16 }}>
              {layers.map((l) => (
                <li key={l.id} className="compact-list-item">
                  <div>
                    <strong>{l.name}</strong>
                    <div className="muted-line">
                      <code>{l.slug}</code> · {l.geometryType}
                    </div>
                  </div>
                  <span className="mono-num">{l.featureCount} fitur</span>
                </li>
              ))}
            </ul>

            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault()
                void runAction(async () => {
                  const updated = await api.patchMapConfig({
                    terrainExaggeration: Number(exaggeration),
                  })
                  onConfigUpdated(updated)
                  return `Skala ketinggian lereng 3D disimpan (${exaggeration}x).`
                })
              }}
            >
              <label>
                <span>Skala Ketinggian 3D Terrain ({exaggeration}x)</span>
                <input
                  type="range"
                  min={0.5}
                  max={3}
                  step={0.1}
                  value={exaggeration}
                  onChange={(e) => setExaggeration(Number(e.target.value))}
                />
              </label>
              <button type="submit" className="btn-primary" disabled={busy}>
                Simpan Skala Ketinggian
              </button>
            </form>
          </section>
        </div>
      )}

      {activeTab === 'akun' && (
        <div className="two-col">
          <MyAccountPanel user={user} onAuthChange={onAuthChange} />
          <UsersPanel currentUserId={user.id} />
        </div>
      )}
    </div>
  )
}
