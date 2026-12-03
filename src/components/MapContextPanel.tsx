import { useState, type FormEvent } from 'react'
import {
  Compass,
  Droplets,
  MapPin,
  Navigation,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react'
import {
  api,
  type AccessibilityOverview,
  type AuthUser,
  type DusunConcordanceItem,
  type KesesuaianAncaman,
  type ParticipatoryCategory,
  type ParticipatoryFeatureItem,
  type PriorityOverview,
  type PriorityWeights,
  type SpatialLayer,
  type WaterSourceItem,
} from '../lib/api'
import {
  JENIS_SUMBER_AIR_LABEL,
  KESESUAIAN_LABEL,
  KONDISI_AIR_LABEL,
  MAP_MENU_META,
  PRIORITY_CLASS_META,
  UAV_SURVEY_FACTS,
  type ThematicMapMenuId,
} from '../lib/labels'

interface Props {
  menuId: ThematicMapMenuId
  layers: SpatialLayer[]
  waterSources: WaterSourceItem[]
  accessibility: AccessibilityOverview | null
  participatoryCategories: ParticipatoryCategory[]
  participatoryItems: ParticipatoryFeatureItem[]
  concordancePerDusun: DusunConcordanceItem[]
  priorityOverview: PriorityOverview | null
  user: AuthUser | null
  onFlyTo: (lng: number, lat: number, zoom?: number) => void
  onOpenAccuracyModal: () => void
  onOpenMenu: (menu: 'prioritas' | 'admin') => void
  onPriorityUpdated: (next: PriorityOverview) => void
  onClose: () => void
}

export function MapContextPanel({
  menuId,
  layers,
  waterSources,
  accessibility,
  participatoryCategories,
  participatoryItems,
  concordancePerDusun,
  priorityOverview,
  user,
  onFlyTo,
  onOpenAccuracyModal,
  onOpenMenu,
  onPriorityUpdated,
  onClose,
}: Props) {
  const meta = MAP_MENU_META[menuId]

  const [waterCondFilter, setWaterCondFilter] = useState('all')
  const [partCatFilter, setPartCatFilter] = useState('all')
  const [partConcFilter, setPartConcFilter] = useState('all')

  const baseWeights: PriorityWeights = priorityOverview?.bobot ?? {
    risiko: 0.35,
    kondisi_sumber_air: 0.25,
    aksesibilitas: 0.2,
    partisipatif: 0.2,
  }
  const [simRisiko, setSimRisiko] = useState(() => Math.round(baseWeights.risiko * 100))
  const [simAir, setSimAir] = useState(() => Math.round(baseWeights.kondisi_sumber_air * 100))
  const [simAkses, setSimAkses] = useState(() => Math.round(baseWeights.aksesibilitas * 100))
  const [simPart, setSimPart] = useState(() => Math.round(baseWeights.partisipatif * 100))
  const [simBusy, setSimBusy] = useState(false)
  const [simMsg, setSimMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const hazardLayers = layers.filter(
    (l) =>
      l.groupCode === 'ancaman' ||
      /ancaman|hazard|ndvi|ndre|kekeringan/i.test(`${l.slug} ${l.name}`)
  )
  const gcpLayer = layers.find((l) => l.slug === 'titik-kontrol-geodesi')

  const filteredWater = waterSources.filter(
    (w) => waterCondFilter === 'all' || w.kondisiTerkini === waterCondFilter
  )

  const filteredParticipatory = participatoryItems.filter((p) => {
    if (partCatFilter !== 'all' && p.categoryKode !== partCatFilter) return false
    if (partConcFilter !== 'all' && p.kesesuaian !== partConcFilter) return false
    return true
  })

  const runPriorityCalc = async (mode: 'simulasi' | 'terbit', e?: FormEvent) => {
    if (e) e.preventDefault()
    setSimMsg(null)
    const total = simRisiko + simAir + simAkses + simPart
    if (total <= 0) {
      setSimMsg({ ok: false, text: 'Total bobot minimal harus lebih dari 0%.' })
      return
    }
    setSimBusy(true)
    try {
      const res = await api.calculatePriorities({
        bobot: {
          risiko: simRisiko,
          kondisi_sumber_air: simAir,
          aksesibilitas: simAkses,
          partisipatif: simPart,
        },
        mode,
        catatan:
          mode === 'terbit'
            ? 'Diterbitkan bersama oleh Perangkat Desa Kemitir & Tim KKN.'
            : 'Simulasi bobot WebGIS.',
      })
      onPriorityUpdated(res)
      setSimMsg({
        ok: true,
        text: mode === 'terbit' ? 'Urutan resmi disimpan.' : 'Simulasi diperbarui.',
      })
    } catch (err) {
      setSimMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal menghitung prioritas.',
      })
    } finally {
      setSimBusy(false)
    }
  }

  return (
    <aside className="context-card" aria-label={meta.judul}>
      <div className="context-card-head">
        <div>
          <h2>{meta.judul}</h2>
          <p className="muted-line">{meta.ringkas}</p>
        </div>
        <button
          type="button"
          className="icon-btn icon-btn-ghost"
          onClick={onClose}
          aria-label="Sembunyikan kartu data"
        >
          <X size={17} aria-hidden="true" />
        </button>
      </div>

      <div className="context-card-body">
        {menuId === 'peta-dasar' && (
          <>
            <div className="mini-stat-grid">
              <div className="mini-stat">
                <span>Cakupan</span>
                <strong className="mono-num">{UAV_SURVEY_FACTS.luasCakupan}</strong>
              </div>
              <div className="mini-stat">
                <span>Resolusi</span>
                <strong className="mono-num">{UAV_SURVEY_FACTS.resolusiTanah}</strong>
              </div>
              <div className="mini-stat">
                <span>Uji 6 GCP</span>
                <strong className="mono-num">0,81 cm</strong>
              </div>
              <div className="mini-stat">
                <span>Uji 12 ICP</span>
                <strong className="mono-num">8,68 cm</strong>
              </div>
            </div>

            <div className="btn-stack">
              <button type="button" className="ctrl-btn btn-full" onClick={onOpenAccuracyModal}>
                <ShieldCheck size={15} aria-hidden="true" />
                <span>Rincian Uji Akurasi BIG & Sensor</span>
              </button>
              {gcpLayer && (
                <button
                  type="button"
                  className="ctrl-btn btn-full"
                  onClick={() =>
                    onFlyTo(
                      (gcpLayer.bbox[0] + gcpLayer.bbox[2]) / 2,
                      (gcpLayer.bbox[1] + gcpLayer.bbox[3]) / 2,
                      14.5
                    )
                  }
                >
                  <MapPin size={15} aria-hidden="true" />
                  <span>Lihat {gcpLayer.featureCount} Titik GCP/ICP</span>
                </button>
              )}
            </div>

            <ul className="compact-list">
              {layers.map((l) => (
                <li key={l.id} className="compact-list-item">
                  <div>
                    <strong>{l.name}</strong>
                    <div className="muted-line mono-num">{l.featureCount} fitur</div>
                  </div>
                  <button
                    type="button"
                    className="ctrl-btn ctrl-btn-sm"
                    onClick={() =>
                      onFlyTo((l.bbox[0] + l.bbox[2]) / 2, (l.bbox[1] + l.bbox[3]) / 2, 14.3)
                    }
                  >
                    Fokus
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {menuId === 'ancaman' && (
          <>
            <div className="legend-chips">
              <span className="badge badge-ok">Rendah · Stabil</span>
              <span className="badge badge-warn">Sedang · Rawan Surut</span>
              <span className="badge badge-danger">Tinggi · Kritis</span>
            </div>

            {hazardLayers.length === 0 ? (
              <div className="empty-callout">
                <strong>Peta Ancaman Belum Diunggah</strong>
                <p>Tim survei sedang mengolah poligon ancaman kekeringan.</p>
                <button
                  type="button"
                  className="ctrl-btn ctrl-btn-sm"
                  onClick={() => onOpenMenu('admin')}
                >
                  <Upload size={14} aria-hidden="true" />
                  <span>Unggah GeoJSON</span>
                </button>
              </div>
            ) : (
              <ul className="compact-list">
                {hazardLayers.map((l) => (
                  <li key={l.id} className="compact-list-item">
                    <div>
                      <strong>{l.name}</strong>
                      <div className="muted-line">{l.featureCount} area</div>
                    </div>
                    <button
                      type="button"
                      className="ctrl-btn ctrl-btn-sm"
                      onClick={() =>
                        onFlyTo((l.bbox[0] + l.bbox[2]) / 2, (l.bbox[1] + l.bbox[3]) / 2, 14.2)
                      }
                    >
                      Fokus
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {menuId === 'risiko' && (
          <>
            <div className="formula-banner">
              <strong>Risiko</strong> = Ancaman × Warga Terpapar ÷ Kapasitas Air
            </div>

            {priorityOverview && priorityOverview.items.length > 0 ? (
              <ul className="compact-list">
                {priorityOverview.items.map((d) => (
                  <li key={d.adminUnitId} className="compact-list-item">
                    <div>
                      <strong>{d.nama}</strong>
                      <div className="muted-line">
                        {d.jumlahKk !== null ? `${d.jumlahKk} KK · ` : ''}
                        {(d.statusKekeringanDusun ?? 'Terpantau').toUpperCase()}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="ctrl-btn ctrl-btn-sm"
                      onClick={() => onFlyTo(d.centroidLng, d.centroidLat, 15.2)}
                    >
                      Lihat
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted-line">Belum ada batas dusun terdaftar.</p>
            )}
          </>
        )}

        {menuId === 'sumber-air' && (
          <>
            <label className="sr-only" htmlFor="filter-water-cond">
              Saring kondisi sumber air
            </label>
            <select
              id="filter-water-cond"
              className="ctrl-select"
              value={waterCondFilter}
              onChange={(e) => setWaterCondFilter(e.target.value)}
            >
              <option value="all">Semua Kondisi ({waterSources.length})</option>
              <option value="baik">Mengalir Baik</option>
              <option value="berkurang">Debit Turun</option>
              <option value="kering">Kering</option>
              <option value="rusak">Rusak</option>
            </select>

            {filteredWater.length === 0 ? (
              <div className="empty-callout">
                <Droplets size={18} aria-hidden="true" />
                <strong>Belum Ada Titik Sumber Air</strong>
                <p>Data mata air, sumur, dan tandon dapat ditambahkan melalui Admin Desa.</p>
                <button
                  type="button"
                  className="ctrl-btn ctrl-btn-sm"
                  onClick={() => onOpenMenu('admin')}
                >
                  Tambah di Admin
                </button>
              </div>
            ) : (
              <ul className="compact-list">
                {filteredWater.map((w) => (
                  <li key={w.id} className="compact-list-card">
                    <div className="compact-card-top">
                      <div>
                        <strong>{w.nama}</strong>
                        <div className="muted-line">
                          {JENIS_SUMBER_AIR_LABEL[w.jenis]} · {w.dusunNama ?? 'Kemitir'}
                        </div>
                      </div>
                      <span
                        className={`badge ${
                          w.kondisiTerkini === 'baik'
                            ? 'badge-info'
                            : w.kondisiTerkini === 'berkurang'
                              ? 'badge-warn'
                              : 'badge-danger'
                        }`}
                      >
                        {w.kondisiTerkini ? KONDISI_AIR_LABEL[w.kondisiTerkini] : 'Terdata'}
                      </span>
                    </div>
                    <div className="metric-pills">
                      {w.debit !== null && <span className="mono-num">{w.debit} L/dtk</span>}
                      {w.kkPengguna !== null && <span className="mono-num">{w.kkPengguna} KK</span>}
                    </div>
                    <div className="btn-row">
                      <button
                        type="button"
                        className="ctrl-btn ctrl-btn-sm"
                        onClick={() => onFlyTo(w.lng, w.lat, 16.5)}
                      >
                        <MapPin size={13} aria-hidden="true" />
                        <span>Lihat</span>
                      </button>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${w.lat},${w.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="ctrl-btn ctrl-btn-sm"
                      >
                        <Navigation size={13} aria-hidden="true" />
                        <span>Rute</span>
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {menuId === 'aksesibilitas' && (
          <>
            {!accessibility || accessibility.totalSegmenJalan === 0 ? (
              <div className="empty-callout">
                <Compass size={18} aria-hidden="true" />
                <strong>Jaringan Jalan Belum Diimpor</strong>
                <p>Panjang ruas jalan dihitung otomatis setelah file jalan diunggah.</p>
              </div>
            ) : (
              <div className="mini-stat-grid">
                <div className="mini-stat">
                  <span>Total Jalan</span>
                  <strong className="mono-num">{accessibility.totalPanjangKm} km</strong>
                </div>
                <div className="mini-stat">
                  <span>Akses Kendaraan</span>
                  <strong className="mono-num">{accessibility.bisaMotorPersen ?? 0}%</strong>
                </div>
              </div>
            )}

            {accessibility && accessibility.jangkauanSumberAirPerDusun.length > 0 && (
              <ul className="compact-list">
                {accessibility.jangkauanSumberAirPerDusun.map((d) => (
                  <li key={d.adminUnitId} className="compact-list-item">
                    <div>
                      <strong>{d.nama}</strong>
                      <div className="muted-line">
                        {d.jarakMeter !== null && d.nearestSourceNama
                          ? `${d.jarakMeter} m ke ${d.nearestSourceNama}`
                          : 'Menunggu titik sumber air'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="ctrl-btn ctrl-btn-sm"
                      onClick={() => onFlyTo(d.centroidLng, d.centroidLat, 15.2)}
                    >
                      Lihat
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {menuId === 'partisipatif' && (
          <>
            {!concordancePerDusun.every((c) => c.totalDinilai === 0) && (
              <ul className="compact-list">
                {concordancePerDusun.map((c) => (
                  <li key={c.adminUnitId} className="compact-list-card">
                    <div className="compact-card-top">
                      <strong>{c.nama}</strong>
                      <span className="mono-num">
                        {c.persenSesuai !== null ? `${c.persenSesuai}% sesuai` : '0 dinilai'}
                      </span>
                    </div>
                    <div className="metric-pills">
                      <span>Sesuai: {c.jumlahSesuai}</span>
                      <span>Warga lebih terdampak: {c.jumlahUnderestimated}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="filter-stack">
              <label>
                <span className="sr-only">Filter kategori partisipatif</span>
                <select
                  className="ctrl-select"
                  value={partCatFilter}
                  onChange={(e) => setPartCatFilter(e.target.value)}
                >
                  <option value="all">Semua Kategori ({participatoryCategories.length})</option>
                  {participatoryCategories.map((cat) => (
                    <option key={cat.kode} value={cat.kode}>
                      {cat.nama}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="sr-only">Filter status perbandingan</span>
                <select
                  className="ctrl-select"
                  value={partConcFilter}
                  onChange={(e) => setPartConcFilter(e.target.value)}
                >
                  <option value="all">Semua Perbandingan</option>
                  <option value="sesuai">Sesuai Ancaman</option>
                  <option value="tidak_sesuai_underestimated">Warga Lebih Terdampak</option>
                  <option value="tidak_sesuai_perlu_verifikasi">Perlu Cek Lapangan</option>
                </select>
              </label>
            </div>

            {filteredParticipatory.length === 0 ? (
              <div className="empty-callout">
                <strong>Belum Ada Data Partisipatif</strong>
                <p>Titik, pipa, dan lahan terdampak tampil setelah divalidasi Admin.</p>
                <button
                  type="button"
                  className="ctrl-btn ctrl-btn-sm"
                  onClick={() => onOpenMenu('admin')}
                >
                  Input di Admin
                </button>
              </div>
            ) : (
              <ul className="compact-list">
                {filteredParticipatory.map((item) => {
                  const conc = item.kesesuaian
                    ? KESESUAIAN_LABEL[item.kesesuaian as KesesuaianAncaman]
                    : null
                  return (
                    <li key={item.id} className="compact-list-card">
                      <div className="compact-card-top">
                        <div>
                          <strong>{item.categoryNama}</strong>
                          <div className="muted-line">
                            {item.geometryType} · {item.dusunNama ?? 'Kemitir'}
                          </div>
                        </div>
                        {conc && <span className={`badge ${conc.badgeClass}`}>{conc.short}</span>}
                      </div>
                      <p className="row-sub">{item.keterangan}</p>
                      <button
                        type="button"
                        className="ctrl-btn ctrl-btn-sm"
                        onClick={() => onFlyTo(item.centroidLng, item.centroidLat, 16)}
                      >
                        <MapPin size={13} aria-hidden="true" />
                        <span>Lihat</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}

        {menuId === 'prioritas' && (
          <>
            {!priorityOverview || priorityOverview.items.length === 0 ? (
              <p className="muted-line">Belum ada data dusun.</p>
            ) : (
              <ul className="compact-list">
                {priorityOverview.items.map((item) => {
                  const pMeta = PRIORITY_CLASS_META[item.kelas]
                  return (
                    <li key={item.adminUnitId} className="compact-list-card">
                      <div className="compact-card-top">
                        <div>
                          <strong>{item.nama}</strong>
                          <div className="muted-line">
                            Skor{' '}
                            <strong className="mono-num">{(item.skor * 100).toFixed(1)}</strong>
                            {item.jumlahKk !== null ? ` · ${item.jumlahKk} KK` : ''}
                          </div>
                        </div>
                        <span className={`badge ${pMeta.badgeClass}`}>P{item.kelas}</span>
                      </div>
                      <p className="row-sub">{item.rekomendasi}</p>
                      <button
                        type="button"
                        className="ctrl-btn ctrl-btn-sm"
                        onClick={() => onFlyTo(item.centroidLng, item.centroidLat, 15.2)}
                      >
                        <MapPin size={13} aria-hidden="true" />
                        <span>Sorot Dusun</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}

            <details className="sim-details">
              <summary className="sim-summary">
                <SlidersHorizontal size={15} aria-hidden="true" />
                <span>Simulasi Bobot Penilaian</span>
              </summary>
              <form
                className="form-stack sim-form"
                onSubmit={(e) => void runPriorityCalc('simulasi', e)}
              >
                <label>
                  <span>Risiko & Laporan ({simRisiko}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={simRisiko}
                    onChange={(e) => setSimRisiko(Number(e.target.value))}
                  />
                </label>
                <label>
                  <span>Kondisi Sumber Air ({simAir}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={simAir}
                    onChange={(e) => setSimAir(Number(e.target.value))}
                  />
                </label>
                <label>
                  <span>Aksesibilitas ({simAkses}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={simAkses}
                    onChange={(e) => setSimAkses(Number(e.target.value))}
                  />
                </label>
                <label>
                  <span>Peta Partisipatif ({simPart}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={simPart}
                    onChange={(e) => setSimPart(Number(e.target.value))}
                  />
                </label>

                {simMsg && (
                  <div className={simMsg.ok ? 'alert-ok' : 'alert-error'}>{simMsg.text}</div>
                )}

                <div className="btn-row">
                  <button type="submit" className="ctrl-btn ctrl-btn-sm" disabled={simBusy}>
                    Simulasi
                  </button>
                  {user?.role === 'admin' && (
                    <button
                      type="button"
                      className="btn-primary ctrl-btn-sm"
                      disabled={simBusy}
                      onClick={() => void runPriorityCalc('terbit')}
                    >
                      Simpan Resmi
                    </button>
                  )}
                </div>
              </form>
            </details>
          </>
        )}
      </div>
    </aside>
  )
}
