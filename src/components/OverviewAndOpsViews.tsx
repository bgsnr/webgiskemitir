import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  Compass,
  Droplets,
  FileText,
  Layers,
  LocateFixed,
  MapPin,
  Phone,
  Plus,
  X,
} from 'lucide-react'
import {
  api,
  storageUrl,
  type ArticleDetail,
  type ArticleSummary,
  type AuthUser,
  type DashboardOverview,
  type DroughtSeverity,
  type JenisKondisi,
  type PriorityOverview,
  type PublicReport,
  type SpatialLayer,
} from '../lib/api'
import {
  JENIS_KONDISI_LABEL,
  PRIORITY_CLASS_META,
  REPORT_STATUS_LABEL,
  SEVERITY_LABEL,
  UAV_SURVEY_FACTS,
} from '../lib/labels'

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function severityBadgeClass(severity: DroughtSeverity): string {
  if (severity === 'awas') return 'badge-danger'
  if (severity === 'siaga') return 'badge-orange'
  if (severity === 'waspada') return 'badge-warn'
  return 'badge-ok'
}

export function DashboardView({
  dashboard,
  priorityOverview,
  layers,
  reports,
  reportsLoading,
  reportsError,
  articles,
  onNavigate,
  onFocusMapCoord,
}: {
  dashboard: DashboardOverview | null
  priorityOverview: PriorityOverview | null
  layers: SpatialLayer[]
  reports: PublicReport[]
  reportsLoading: boolean
  reportsError: string | null
  articles: ArticleSummary[]
  onNavigate: (
    menu:
      | 'peta-dasar'
      | 'ancaman'
      | 'sumber-air'
      | 'partisipatif'
      | 'prioritas'
      | 'laporan'
      | 'edukasi'
      | 'admin'
  ) => void
  onFocusMapCoord: (lng: number, lat: number, layerSlug: string) => void
}) {
  const topPriorities = priorityOverview?.items.slice(0, 4) ?? []
  const pinnedArticles = articles.slice(0, 3)
  const totalLayers = (dashboard?.totalPublicLayers ?? layers.length) + 5
  const sumberAirKritis = dashboard
    ? (dashboard.sumberAirPerKondisi.berkurang ?? 0) +
      (dashboard.sumberAirPerKondisi.kering ?? 0) +
      (dashboard.sumberAirPerKondisi.rusak ?? 0)
    : 0

  return (
    <div className="page-container">
      {/* Titik fokus utama Dashboard: status desa & pintasan peta */}
      <section className="dash-hero">
        <div>
          <h1>Pantauan Kekeringan & Air Desa</h1>
          <p className="dash-sub">
            Desa Kemitir, Kec. Sumowono, Kab. Semarang · Data terpadu survei GIS & laporan warga
          </p>
        </div>

        <div className="btn-row">
          <button type="button" className="btn-primary" onClick={() => onNavigate('peta-dasar')}>
            <Compass size={17} aria-hidden="true" />
            <span>Buka Peta Desa</span>
          </button>
          <button type="button" className="ctrl-btn" onClick={() => onNavigate('prioritas')}>
            <span>Prioritas Dusun</span>
          </button>
        </div>
      </section>

      {/* 4 kartu metrik faktual yang ringkas dan dapat diklik langsung */}
      <section className="metric-grid" aria-label="Ringkasan data desa">
        <button
          type="button"
          className="metric-card metric-card-featured"
          onClick={() => onNavigate('peta-dasar')}
        >
          <div className="metric-head">
            <span>Wilayah Terpetakan</span>
            <span className="metric-icon" aria-hidden="true">
              <Compass size={17} />
            </span>
          </div>
          <div className="metric-val mono-num">{UAV_SURVEY_FACTS.luasCakupan}</div>
          <div className="metric-foot">
            {dashboard?.totalDusun ?? 3} dusun · ketelitian GCP 0,81 cm
          </div>
        </button>

        <button
          type="button"
          className="metric-card"
          onClick={() => onNavigate('sumber-air')}
        >
          <div className="metric-head">
            <span>Sumber Air Desa</span>
            <span className="metric-icon" aria-hidden="true">
              <Droplets size={17} />
            </span>
          </div>
          <div className="metric-val mono-num">{dashboard?.totalSumberAir ?? 0} Titik</div>
          <div className="metric-foot">
            {sumberAirKritis > 0
              ? `${sumberAirKritis} titik surut atau kering`
              : 'Mata air, sumur & tandon'}
          </div>
        </button>

        <button
          type="button"
          className="metric-card"
          onClick={() => onNavigate('laporan')}
        >
          <div className="metric-head">
            <span>Laporan Warga</span>
            <span className="metric-icon" aria-hidden="true">
              <FileText size={17} />
            </span>
          </div>
          <div className="metric-val mono-num">
            {dashboard?.laporanTerverifikasi ?? reports.length} Data
          </div>
          <div className="metric-foot">
            {dashboard && dashboard.laporanMenungguVerifikasi > 0
              ? `${dashboard.laporanMenungguVerifikasi} menunggu verifikasi`
              : 'Terverifikasi petugas desa'}
          </div>
        </button>

        <button
          type="button"
          className="metric-card"
          onClick={() => onNavigate('ancaman')}
        >
          <div className="metric-head">
            <span>Lapisan Peta</span>
            <span className="metric-icon" aria-hidden="true">
              <Layers size={17} />
            </span>
          </div>
          <div className="metric-val mono-num">{totalLayers} Layer</div>
          <div className="metric-foot">Siap ditumpuk (multi-layer)</div>
        </button>
      </section>

      <div className="dash-main-grid">
        {/* Kolom Kiri: Peringkat Prioritas Dusun */}
        <section className="panel">
          <div className="panel-head">
            <h2>Prioritas Penanganan Dusun</h2>
            <button type="button" className="ctrl-btn" onClick={() => onNavigate('prioritas')}>
              <span>Atur Bobot</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          {topPriorities.length === 0 ? (
            <div className="empty-callout">
              <strong>Menunggu Data Dusun</strong>
              <p>Urutan prioritas otomatis muncul setelah batas dusun dimuat dari PostGIS.</p>
            </div>
          ) : (
            <ol className="row-list">
              {topPriorities.map((d, idx) => {
                const meta = PRIORITY_CLASS_META[d.kelas]
                return (
                  <li key={d.adminUnitId} className="row-item">
                    <div className="row-item-main">
                      <div className="row-title-line">
                        <span className="rank-num mono-num">{idx + 1}</span>
                        <strong>{d.nama}</strong>
                        <span className={`badge ${meta.badgeClass}`}>P{d.kelas}</span>
                      </div>
                      <p className="row-sub">
                        Skor <span className="mono-num">{(d.skor * 100).toFixed(1)}</span>
                        {d.jumlahKk !== null ? ` · ${d.jumlahKk} KK` : ''} · {meta.ringkasan}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="ctrl-btn ctrl-btn-sm"
                      onClick={() =>
                        onFocusMapCoord(d.centroidLng, d.centroidLat, 'prioritas-dusun')
                      }
                    >
                      <MapPin size={14} aria-hidden="true" />
                      <span>Peta</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          )}
        </section>

        {/* Kolom Kanan: Laporan Terverifikasi Terkini (baris bersih tanpa tabel sempit bertumpuk) */}
        <section className="panel">
          <div className="panel-head">
            <h2>Laporan Lapangan Terkini</h2>
            <button type="button" className="ctrl-btn" onClick={() => onNavigate('laporan')}>
              <span>Semua</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          {reportsError ? (
            <div className="alert-error" role="alert">
              Gagal memuat laporan: {reportsError}
            </div>
          ) : reportsLoading ? (
            <p className="muted-line">Memuat laporan warga...</p>
          ) : reports.length === 0 ? (
            <div className="empty-callout">
              <strong>Belum Ada Laporan Terverifikasi</strong>
              <p>Laporan kondisi dari aplikasi warga akan tampil setelah disetujui petugas.</p>
            </div>
          ) : (
            <ul className="row-list">
              {reports.slice(0, 5).map((r) => (
                <li key={r.id} className="row-item">
                  <div className="row-item-main">
                    <div className="row-title-line">
                      <span className={`badge ${severityBadgeClass(r.severity)}`}>
                        {SEVERITY_LABEL[r.severity]}
                      </span>
                      <span className="muted-line mono-num">{formatShortDate(r.observedAt)}</span>
                    </div>
                    <strong className="row-heading">{JENIS_KONDISI_LABEL[r.jenisKondisi]}</strong>
                    {r.keterangan && <p className="row-sub">{r.keterangan}</p>}
                  </div>
                  <button
                    type="button"
                    className="ctrl-btn ctrl-btn-sm"
                    onClick={() => onFocusMapCoord(r.lng, r.lat, 'laporan')}
                  >
                    <MapPin size={14} aria-hidden="true" />
                    <span>Peta</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Pengumuman & Edukasi Ringkas */}
      <section className="panel" style={{ marginTop: 20 }}>
        <div className="panel-head">
          <h2>Informasi & Pengumuman Desa</h2>
          <button type="button" className="ctrl-btn" onClick={() => onNavigate('edukasi')}>
            <span>Semua Info</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>

        {pinnedArticles.length === 0 ? (
          <p className="muted-line">Belum ada pengumuman yang diterbitkan.</p>
        ) : (
          <div className="info-strip-grid">
            {pinnedArticles.map((art) => (
              <button
                key={art.id}
                type="button"
                className="info-mini-card"
                onClick={() => onNavigate('edukasi')}
              >
                <div className="compact-card-top">
                  <span className="badge badge-info">{art.kategori}</span>
                  {art.publishedAt && (
                    <span className="muted-line mono-num">{formatShortDate(art.publishedAt)}</span>
                  )}
                </div>
                <strong className="info-mini-title">{art.judul}</strong>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export function ReportsView({
  reports,
  loading,
  error,
  severityFilter,
  user,
  onFilterChange,
  onFocusReport,
  onRefresh,
  onOpenAdmin,
}: {
  reports: PublicReport[]
  loading: boolean
  error: string | null
  severityFilter: string
  user: AuthUser | null
  onFilterChange: (sev: string) => void
  onFocusReport: (r: PublicReport) => void
  onRefresh: () => void
  onOpenAdmin: () => void
}) {
  const [formOpen, setFormOpen] = useState(false)
  const [jenisKondisi, setJenisKondisi] = useState<JenisKondisi>('air_sumur_berkurang')
  const [severity, setSeverity] = useState<DroughtSeverity>('waspada')
  const [keterangan, setKeterangan] = useState('')
  const [kkTerdampak, setKkTerdampak] = useState('')
  const [lng, setLng] = useState('110.2915')
  const [lat, setLat] = useState('-7.2285')
  const [submitting, setSubmitting] = useState(false)
  const [submitMsg, setSubmitMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setSubmitMsg({ ok: false, text: 'Peramban ini tidak mendukung GPS otomatis.' })
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLng(pos.coords.longitude.toFixed(6))
        setLat(pos.coords.latitude.toFixed(6))
        setSubmitMsg({ ok: true, text: 'Titik GPS perangkat berhasil diambil.' })
      },
      () => {
        setSubmitMsg({ ok: false, text: 'Izin GPS ditolak. Isi koordinat secara manual.' })
      }
    )
  }

  const handleSubmitFieldReport = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setSubmitMsg(null)
    try {
      await api.syncReport({
        clientId: crypto.randomUUID(),
        jenisKondisi,
        severity,
        keterangan: keterangan.trim(),
        kkTerdampak: kkTerdampak ? Number(kkTerdampak) : undefined,
        observedAt: new Date().toISOString(),
        lng: Number(lng),
        lat: Number(lat),
      })
      setKeterangan('')
      setKkTerdampak('')
      setSubmitMsg({
        ok: true,
        text: 'Laporan masuk ke antrean. Verifikasi di menu Admin Desa agar tampil ke publik.',
      })
      onRefresh()
    } catch (err) {
      setSubmitMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal mengirim laporan.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Laporan Masyarakat</h1>
          <p>Laporan lapangan yang telah diverifikasi petugas desa (koordinat publik disamarkan ±50 m).</p>
        </div>

        <div className="btn-row">
          <label className="sr-only" htmlFor="report-sev-filter">
            Saring tingkat keparahan
          </label>
          <select
            id="report-sev-filter"
            className="ctrl-select"
            value={severityFilter}
            onChange={(e) => onFilterChange(e.target.value)}
          >
            <option value="all">Semua Tingkat</option>
            <option value="awas">Awas</option>
            <option value="siaga">Siaga</option>
            <option value="waspada">Waspada</option>
            <option value="normal">Normal</option>
          </select>

          <button
            type="button"
            className="btn-primary"
            aria-expanded={formOpen}
            onClick={() => setFormOpen((v) => !v)}
          >
            <Plus size={16} aria-hidden="true" />
            <span>{formOpen ? 'Tutup Formulir' : 'Catat Laporan'}</span>
          </button>
        </div>
      </header>

      {formOpen && (
        <section className="panel" style={{ marginBottom: 20 }}>
          <h2>Catat Laporan dari Posko / WebGIS</h2>
          {!user ? (
            <div className="callout-inline">
              <p className="muted-line" style={{ margin: 0 }}>
                Warga melapor lewat aplikasi Android Kemitir Tangguh Bencana. Petugas posko dapat
                mencatat laporan langsung setelah masuk akun.
              </p>
              <button type="button" className="btn-primary" onClick={onOpenAdmin}>
                Masuk Akun Petugas
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitFieldReport} className="form-grid-two">
              <label>
                <span>Jenis Kondisi</span>
                <select
                  className="ctrl-select"
                  value={jenisKondisi}
                  onChange={(e) => setJenisKondisi(e.target.value as JenisKondisi)}
                >
                  {Object.entries(JENIS_KONDISI_LABEL).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Tingkat Keparahan</span>
                <select
                  className="ctrl-select"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as DroughtSeverity)}
                >
                  <option value="waspada">Waspada</option>
                  <option value="siaga">Siaga</option>
                  <option value="awas">Awas</option>
                  <option value="normal">Normal</option>
                </select>
              </label>

              <label>
                <span>Perkiraan KK Terdampak</span>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  placeholder="Contoh: 25"
                  value={kkTerdampak}
                  onChange={(e) => setKkTerdampak(e.target.value)}
                />
              </label>

              <div className="coord-input-group">
                <label>
                  <span>Bujur (Lng)</span>
                  <input
                    type="number"
                    step="any"
                    required
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                  />
                </label>
                <label>
                  <span>Lintang (Lat)</span>
                  <input
                    type="number"
                    step="any"
                    required
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                  />
                </label>
                <button type="button" className="ctrl-btn" onClick={handleUseGps}>
                  <LocateFixed size={15} aria-hidden="true" />
                  <span>GPS</span>
                </button>
              </div>

              <label className="span-two">
                <span>Keterangan Singkat</span>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  placeholder="Contoh: Sumur RT 02 Dusun Krajan surut, butuh kiriman air ke tandon balai RT."
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                />
              </label>

              {submitMsg && (
                <div className={`span-two ${submitMsg.ok ? 'alert-ok' : 'alert-error'}`}>
                  {submitMsg.text}
                </div>
              )}

              <div className="span-two">
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting ? 'Menyimpan...' : 'Simpan Laporan'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {error ? (
        <div className="alert-error" role="alert">
          Gagal memuat laporan: {error}{' '}
          <button type="button" className="ctrl-btn" onClick={onRefresh}>
            Muat Ulang
          </button>
        </div>
      ) : loading ? (
        <div className="panel">
          <p className="muted-line">Memuat daftar laporan...</p>
        </div>
      ) : reports.length === 0 ? (
        <section className="panel">
          <div className="empty-callout">
            <strong>Tidak Ada Laporan pada Filter Ini</strong>
            <p>Ubah pilihan tingkat keparahan di atas atau periksa antrean baru di menu Admin Desa.</p>
          </div>
        </section>
      ) : (
        <section className="panel">
          <div
            tabIndex={0}
            role="region"
            aria-label="Daftar laporan masyarakat terverifikasi"
            className="table-wrapper"
          >
            <table
              className="data-table responsive-stack-table"
              style={
                {
                  '--col-1': '"Kondisi"',
                  '--col-2': '"Tingkat"',
                  '--col-3': '"Status"',
                  '--col-4': '"Terdampak"',
                  '--col-5': '"Tanggal"',
                  '--col-6': '"Lokasi"',
                } as React.CSSProperties
              }
            >
              <thead>
                <tr>
                  <th>Kondisi & Keterangan</th>
                  <th>Tingkat</th>
                  <th>Status</th>
                  <th>Terdampak</th>
                  <th>Tanggal</th>
                  <th>Lokasi</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r.id}>
                    <th>
                      <div>{JENIS_KONDISI_LABEL[r.jenisKondisi]}</div>
                      {r.keterangan && <div className="muted-line">{r.keterangan}</div>}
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
                              Lihat Foto
                            </a>
                          ))}
                        </div>
                      )}
                    </th>
                    <td>
                      <span className={`badge ${severityBadgeClass(r.severity)}`}>
                        {SEVERITY_LABEL[r.severity]}
                      </span>
                    </td>
                    <td>{REPORT_STATUS_LABEL[r.status]}</td>
                    <td className="mono-num">
                      {r.kkTerdampak !== null ? `${r.kkTerdampak} KK` : '-'}
                    </td>
                    <td className="mono-num">{formatShortDate(r.observedAt)}</td>
                    <td>
                      <button
                        type="button"
                        className="ctrl-btn ctrl-btn-sm"
                        onClick={() => onFocusReport(r)}
                      >
                        <MapPin size={14} aria-hidden="true" />
                        <span>Peta</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}

export function EducationView({
  articles,
  loading,
  error,
  onRefresh,
}: {
  articles: ArticleSummary[]
  loading: boolean
  error: string | null
  onRefresh: () => void
}) {
  const [catFilter, setCatFilter] = useState('all')
  const [activeArticle, setActiveArticle] = useState<ArticleDetail | null>(null)
  const [articleBusy, setArticleBusy] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDialogElement | null>(null)

  const categories = Array.from(new Set(articles.map((a) => a.kategori)))
  const visibleArticles = articles.filter(
    (a) => catFilter === 'all' || a.kategori === catFilter
  )

  useEffect(() => {
    const dlg = dialogRef.current
    if (!dlg) return
    if (activeArticle && !dlg.open) {
      dlg.showModal()
    } else if (!activeArticle && dlg.open) {
      dlg.close()
    }
  }, [activeArticle])

  // Fallback klik backdrop untuk peramban tanpa atribut closedby="any"
  useEffect(() => {
    const dlg = dialogRef.current
    if (!dlg || 'closedBy' in HTMLDialogElement.prototype) return
    let pressedOutside = false
    const isOutside = (e: PointerEvent) => {
      const r = dlg.getBoundingClientRect()
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e)
    }
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dlg.close()
    }
    dlg.addEventListener('pointerdown', onDown)
    dlg.addEventListener('pointerup', onUp)
    return () => {
      dlg.removeEventListener('pointerdown', onDown)
      dlg.removeEventListener('pointerup', onUp)
    }
  }, [])

  const openArticle = async (slug: string) => {
    setArticleBusy(slug)
    try {
      const res = await api.getArticleBySlug(slug)
      setActiveArticle(res.article)
    } finally {
      setArticleBusy(null)
    }
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <h1>Edukasi & Informasi Desa</h1>
          <p>Jadwal penyaluran air bersih, pengumuman posko, dan panduan hemat air.</p>
        </div>
      </header>

      {/* Kontak Resmi Bantuan Darurat */}
      <section className="hotline-grid" aria-label="Kontak darurat resmi">
        <a href="tel:112" className="hotline-card">
          <span className="metric-icon" aria-hidden="true">
            <Phone size={18} />
          </span>
          <div>
            <span className="muted-line">Layanan Darurat Nasional</span>
            <strong className="mono-num">112</strong>
          </div>
          <span className="hotline-cta">Panggil</span>
        </a>

        <a href="tel:0246921413" className="hotline-card">
          <span className="metric-icon" aria-hidden="true">
            <Droplets size={18} />
          </span>
          <div>
            <span className="muted-line">BPBD Kabupaten Semarang</span>
            <strong className="mono-num">(024) 692-1413</strong>
          </div>
          <span className="hotline-cta">Panggil</span>
        </a>
      </section>

      {/* Filter Kategori Berbentuk Segmented Buttons yang Nyaman Disentuh */}
      <div className="segmented-bar" role="group" aria-label="Filter kategori informasi">
        <button
          type="button"
          aria-pressed={catFilter === 'all'}
          className={`seg-btn ${catFilter === 'all' ? 'seg-btn-active' : ''}`}
          onClick={() => setCatFilter('all')}
        >
          Semua ({articles.length})
        </button>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={catFilter === c}
            className={`seg-btn ${catFilter === c ? 'seg-btn-active' : ''}`}
            onClick={() => setCatFilter(c)}
          >
            {c.charAt(0).toUpperCase() + c.slice(1)}
          </button>
        ))}
      </div>

      {error ? (
        <div className="alert-error" role="alert">
          Gagal memuat informasi desa: {error}{' '}
          <button type="button" className="ctrl-btn" onClick={onRefresh}>
            Coba Lagi
          </button>
        </div>
      ) : loading ? (
        <div className="panel">
          <p className="muted-line">Memuat informasi desa...</p>
        </div>
      ) : visibleArticles.length === 0 ? (
        <div className="panel">
          <p className="muted-line">Belum ada informasi pada kategori ini.</p>
        </div>
      ) : (
        <section className="article-grid" aria-label="Daftar artikel dan pengumuman">
          {visibleArticles.map((art) => (
            <article key={art.id} className="panel article-card">
              {art.coverKey && (
                <img
                  src={storageUrl(art.coverKey)}
                  alt={`Ilustrasi: ${art.judul}`}
                  width={640}
                  height={360}
                  loading="lazy"
                  className="article-cover"
                />
              )}
              <div className="article-body">
                <div className="compact-card-top">
                  <span className="badge badge-info">{art.kategori}</span>
                  {art.pinned && <span className="badge badge-warn">Utama</span>}
                </div>
                <h2>{art.judul}</h2>
                <p className="muted-line">{art.ringkasan}</p>
                <div className="article-foot">
                  <span className="muted-line mono-num">
                    {art.publishedAt ? formatShortDate(art.publishedAt) : ''}
                  </span>
                  <button
                    type="button"
                    className="ctrl-btn ctrl-btn-sm"
                    disabled={articleBusy === art.slug}
                    onClick={() => void openArticle(art.slug)}
                  >
                    {articleBusy === art.slug ? 'Memuat...' : 'Baca'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      <dialog
        ref={dialogRef}
        className="article-dialog"
        aria-labelledby="article-dialog-title"
        onClose={() => setActiveArticle(null)}
        {...({ closedby: 'any' } as Record<string, unknown>)}
      >
        {activeArticle && (
          <div className="article-dialog-inner">
            <div className="article-dialog-head">
              <div>
                <span className="badge badge-info">{activeArticle.kategori}</span>
                <h1 id="article-dialog-title">{activeArticle.judul}</h1>
                {activeArticle.publishedAt && (
                  <span className="muted-line mono-num">
                    {formatShortDate(activeArticle.publishedAt)}
                  </span>
                )}
              </div>
              <form method="dialog">
                <button type="submit" className="icon-btn" aria-label="Tutup bacaan" autoFocus>
                  <X size={18} aria-hidden="true" />
                </button>
              </form>
            </div>

            {activeArticle.coverKey && (
              <img
                src={storageUrl(activeArticle.coverKey)}
                alt={`Gambar: ${activeArticle.judul}`}
                width={720}
                height={405}
                className="article-dialog-cover"
              />
            )}

            <div className="article-markdown">
              {activeArticle.isi
                .split(/\n{2,}/)
                .map((para) => para.trim())
                .filter(Boolean)
                .map((para, idx) => (
                  <p key={idx}>{para.replace(/^#+\s*/, '')}</p>
                ))}
            </div>
          </div>
        )}
      </dialog>
    </div>
  )
}
