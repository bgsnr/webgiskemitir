export const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  ''
)
export const MAPBOX_TOKEN = (import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || '').trim()

export interface ApiEnvelope<T> {
  success: boolean
  data?: T
  error?: { code: string; message: string; details?: { field: string; message: string }[] }
  meta?: { nextCursor?: string | null; limit?: number }
}

export type DroughtSeverity = 'normal' | 'waspada' | 'siaga' | 'awas'
export type JenisKondisi =
  | 'air_sumur_berkurang'
  | 'air_sumur_habis'
  | 'sumber_air_kering'
  | 'gagal_panen'
  | 'butuh_air_bersih'
  | 'lainnya'
export type ReportStatus = 'terkirim' | 'diverifikasi' | 'ditindaklanjuti' | 'selesai' | 'ditolak'

export interface BasemapItem {
  id: string
  name: string
  type: 'raster' | 'vector'
  tiles?: string[]
  styleUrl?: string
  tileSize?: number
  attribution: string
  isDefault: boolean
}

export interface LayerGroup {
  code: string
  name: string
  description: string
  displayOrder: number
}

export interface OverlayPreset {
  id: string
  slug: string
  name: string
  description: string
  layersConfig: { layerSlug: string; opacity: number; order: number }[]
  isPublic: boolean
}

export interface MapConfig {
  camera: { center: [number, number]; zoom: number; pitch: number; bearing: number }
  terrain: {
    enabled: boolean
    mode: 'external_dem' | 'pmtiles_dtm' | 'off'
    type: 'raster-dem'
    url: string | null
    tileUrlTemplate: string | null
    encoding: 'terrarium' | 'mapbox'
    tileSize: number
    exaggeration: number
  }
  orthophoto: {
    enabled: boolean
    pmtilesKey: string | null
    pmtilesUrl: string | null
    tileUrlTemplate: string | null
    opacity: number
  }
  basemaps: BasemapItem[]
  layerGroups: LayerGroup[]
  overlayPresets: OverlayPreset[]
  updatedAt: string
}

export interface SpatialLayer {
  id: string
  slug: string
  name: string
  description: string
  groupCode: string | null
  layerCode: string | null
  displayOrder: number
  defaultOpacity: number
  metadata: Record<string, unknown>
  layerType: 'vector_mvt' | 'raster_pmtiles'
  geometryType: 'Point' | 'LineString' | 'Polygon' | 'MultiPolygon' | 'Geometry' | 'Raster'
  tileUrlTemplate: string | null
  rasterTileUrlTemplate: string | null
  pmtilesUrl: string | null
  minZoom: number
  maxZoom: number
  bbox: [number, number, number, number]
  styleConfig: Record<string, unknown>
  isPublic: boolean
  featureCount: number
  updatedAt: string
}

export interface PublicReport {
  id: string
  jenisKondisi: JenisKondisi
  severity: DroughtSeverity
  keterangan: string
  kkTerdampak: number | null
  status: ReportStatus
  observedAt: string
  lng: number
  lat: number
  photoKeys: string[]
}

export interface ReportDetail extends PublicReport {
  clientId: string
  createdAt: string
  updatedAt: string
  catatanStatus: string | null
  riwayat: { dari: ReportStatus | null; ke: ReportStatus; catatan: string; waktu: string }[]
  dusun: { id: string; kode: string; nama: string } | null
  reporter: { id: string; name: string } | null
}

export interface DroughtSummary {
  totalReports: number
  bySeverity: Record<DroughtSeverity, number>
  latestObservedAt: string | null
  totalPublicLayers: number
}

export interface DashboardOverview {
  totalDusun: number
  totalPublicLayers: number
  totalSumberAir: number
  sumberAirPerKondisi: Record<string, number>
  laporanTerverifikasi: number
  laporanMenungguVerifikasi: number
  laporanPerKeparahan: Record<DroughtSeverity, number>
  partisipatifValid: number
  partisipatifMenungguValidasi: number
  wilayahPerKelasPrioritas: Record<string, number>
  priorityRunId: string | null
  dihitungPada: string
}

export type JenisSumberAir =
  'sumur_gali' | 'sumur_bor' | 'mata_air' | 'embung' | 'sungai' | 'tandon_pah' | 'pdam_pamsimas'
export type KondisiAir = 'baik' | 'berkurang' | 'kering' | 'rusak'
export type KualitasAir = 'jernih' | 'keruh' | 'berbau' | 'berasa'
export type AksesAir = 'umum' | 'pribadi'

export interface WaterSourceItem {
  id: string
  kode: string
  nama: string
  jenis: JenisSumberAir
  akses: AksesAir
  pengelola: string | null
  adminUnitId: string | null
  dusunNama: string | null
  kondisiHujan: KondisiAir | null
  kondisiKemarau: KondisiAir | null
  kondisiTerkini: KondisiAir | null
  debit: number | null
  kapasitas: number | null
  kualitas: KualitasAir | null
  kkPengguna: number | null
  jamAkses: string | null
  catatan: string
  surveiTerakhir: string | null
  lng: number
  lat: number
  updatedAt: string
}

export type DampakPartisipatif = 'rendah' | 'sedang' | 'tinggi'
export type StatusValidasiPartisipatif =
  'draf' | 'menunggu_validasi' | 'valid' | 'perlu_revisi' | 'ditolak'
export type KesesuaianAncaman =
  'sesuai' | 'tidak_sesuai_underestimated' | 'tidak_sesuai_perlu_verifikasi'

export interface ParticipatoryCategory {
  kode: string
  nama: string
  geometriDiizinkan: ('Point' | 'LineString' | 'Polygon')[]
  terkaitDampak: boolean
  ikon: string
  warna: string
  displayOrder: number
}

export interface ParticipatoryFeatureItem {
  id: string
  clientId: string
  categoryKode: string
  categoryNama: string
  categoryWarna: string
  keterangan: string
  dampak: DampakPartisipatif | null
  kkTerdampak: number | null
  statusValidasi: StatusValidasiPartisipatif
  catatanValidator: string | null
  hazardClass: 'rendah' | 'sedang' | 'tinggi' | null
  kesesuaian: KesesuaianAncaman | null
  adminUnitId: string | null
  dusunNama: string | null
  geometryType: 'Point' | 'LineString' | 'Polygon'
  geometry: { type: 'Point' | 'LineString' | 'Polygon'; coordinates: unknown }
  centroidLng: number
  centroidLat: number
  photoKeys: string[]
  observedAt: string
  updatedAt: string
  reporterName: string | null
}

export interface DusunConcordanceItem {
  adminUnitId: string
  kode: string
  nama: string
  totalDinilai: number
  jumlahSesuai: number
  jumlahUnderestimated: number
  jumlahPerluVerifikasi: number
  persenSesuai: number | null
}

export interface PriorityWeights {
  risiko: number
  kondisi_sumber_air: number
  aksesibilitas: number
  partisipatif: number
}

export interface PriorityScoreItem {
  adminUnitId: string
  kode: string
  nama: string
  jumlahKk: number | null
  statusKekeringanDusun: string | null
  komponen: PriorityWeights
  skor: number
  kelas: 1 | 2 | 3 | 4
  rekomendasi: string
  centroidLng: number
  centroidLat: number
}

export interface PriorityOverview {
  runId: string | null
  status: 'terbit' | 'simulasi' | 'baseline_otomatis'
  bobot: PriorityWeights
  defaultBobot: PriorityWeights
  metodeKlasifikasi: 'natural_breaks' | 'kuantil'
  catatan: string
  publishedAt: string | null
  items: PriorityScoreItem[]
}

export interface AccessibilityOverview {
  totalSegmenJalan: number
  totalPanjangKm: number
  bisaMotorPersen: number | null
  byKelas: {
    kelas: string
    segmenCount: number
    totalPanjangM: number
    bisaMotorCount: number
  }[]
  jangkauanSumberAirPerDusun: {
    adminUnitId: string
    kode: string
    nama: string
    nearestSourceNama: string | null
    nearestSourceJenis: string | null
    nearestSourceKondisi: string | null
    jarakMeter: number | null
    centroidLng: number
    centroidLat: number
  }[]
}

export interface ArticleSummary {
  id: string
  slug: string
  judul: string
  ringkasan: string
  kategori: string
  coverKey: string | null
  pinned: boolean
  publishedAt: string | null
}

export interface ArticleDetail extends ArticleSummary {
  isi: string
  updatedAt: string
  status?: 'draf' | 'terbit'
}

export interface AuthUser {
  id: string
  username: string | null
  email: string | null
  phone: string | null
  name: string
  role: 'warga' | 'admin'
  isActive: boolean
  adminUnitId: string | null
}

export function storageUrl(key: string): string {
  return `${API_BASE}/api/v1/storage/${key.replace(/^\/+/, '')}`
}

const NO_REFRESH_PATHS = ['/api/v1/auth/login', '/api/v1/auth/refresh', '/api/v1/auth/logout']

async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  allowRefresh = true
): Promise<T> {
  const isRawBody =
    init.body instanceof Uint8Array || init.body instanceof ArrayBuffer || init.body instanceof Blob
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init.body && !isRawBody ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  })

  if (res.status === 401 && allowRefresh && !NO_REFRESH_PATHS.includes(path)) {
    const refresh = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
    if (refresh.ok) return apiRequest<T>(path, init, false)
  }

  const json = (await res.json()) as ApiEnvelope<T>
  if (!res.ok || !json.success || json.data === undefined) {
    const detail = json.error?.details?.[0]
    const message = json.error?.message || `HTTP ${res.status}`
    throw new Error(detail ? `${message} (${detail.field}: ${detail.message})` : message)
  }
  return json.data
}

export const api = {
  getMapConfig: () => apiRequest<MapConfig>('/api/v1/map-config'),
  patchMapConfig: (patch: Record<string, unknown>) =>
    apiRequest<MapConfig>('/api/v1/map-config', { method: 'PATCH', body: JSON.stringify(patch) }),
  getLayers: () => apiRequest<{ items: SpatialLayer[] }>('/api/v1/layers'),
  importGeoJsonLayer: (payload: { slug: string; name: string; geojson: unknown }) =>
    apiRequest<{ layer: SpatialLayer }>('/api/v1/layers/import-geojson', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSummary: () => apiRequest<DroughtSummary>('/api/v1/summaries/drought'),
  getDashboard: () => apiRequest<DashboardOverview>('/api/v1/summaries/dashboard'),

  getPublicReports: (severity?: string) => {
    const qs = new URLSearchParams({ limit: '50' })
    if (severity && severity !== 'all') qs.set('severity', severity)
    return apiRequest<{ items: PublicReport[] }>(`/api/v1/reports?${qs.toString()}`)
  },
  getReportQueue: (status = 'semua') =>
    apiRequest<{ items: ReportDetail[] }>(
      `/api/v1/reports/queue?${new URLSearchParams({ limit: '50', status })}`
    ),
  syncReport: (item: {
    clientId: string
    jenisKondisi: JenisKondisi
    severity: DroughtSeverity
    keterangan: string
    kkTerdampak?: number
    observedAt: string
    lng: number
    lat: number
  }) =>
    apiRequest<{ syncedCount: number }>('/api/v1/reports/sync', {
      method: 'POST',
      body: JSON.stringify({ items: [item] }),
    }),
  updateReportStatus: (id: string, status: ReportStatus, catatan: string) =>
    apiRequest<{ report: ReportDetail }>(`/api/v1/reports/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, catatan }),
    }),

  getWaterSources: (kondisi?: string, jenis?: string) => {
    const qs = new URLSearchParams()
    if (kondisi && kondisi !== 'all') qs.set('kondisi', kondisi)
    if (jenis && jenis !== 'all') qs.set('jenis', jenis)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return apiRequest<{ items: WaterSourceItem[] }>(`/api/v1/water-sources${suffix}`)
  },
  createWaterSource: (payload: Record<string, unknown>) =>
    apiRequest<{ item: WaterSourceItem }>('/api/v1/water-sources', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateWaterSource: (id: string, patch: Record<string, unknown>) =>
    apiRequest<{ item: WaterSourceItem }>(`/api/v1/water-sources/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteWaterSource: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/v1/water-sources/${id}`, { method: 'DELETE' }),

  getParticipatoryCategories: () =>
    apiRequest<{ items: ParticipatoryCategory[] }>('/api/v1/participatory/categories'),
  getPublicParticipatory: (category?: string, kesesuaian?: string) => {
    const qs = new URLSearchParams()
    if (category && category !== 'all') qs.set('category', category)
    if (kesesuaian && kesesuaian !== 'all') qs.set('kesesuaian', kesesuaian)
    const suffix = qs.toString() ? `?${qs.toString()}` : ''
    return apiRequest<{
      items: ParticipatoryFeatureItem[]
      concordancePerDusun: DusunConcordanceItem[]
    }>(`/api/v1/participatory${suffix}`)
  },
  getParticipatoryQueue: (status = 'semua') =>
    apiRequest<{ items: ParticipatoryFeatureItem[] }>(
      `/api/v1/participatory/queue?${new URLSearchParams({ status })}`
    ),
  createParticipatory: (payload: Record<string, unknown>) =>
    apiRequest<{ item: ParticipatoryFeatureItem }>('/api/v1/participatory', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  validateParticipatory: (
    id: string,
    statusValidasi: 'valid' | 'perlu_revisi' | 'ditolak',
    catatanValidator: string
  ) =>
    apiRequest<{ item: ParticipatoryFeatureItem }>(`/api/v1/participatory/${id}/validate`, {
      method: 'PATCH',
      body: JSON.stringify({ statusValidasi, catatanValidator }),
    }),

  getPriorities: () => apiRequest<PriorityOverview>('/api/v1/priorities'),
  calculatePriorities: (payload: {
    bobot: PriorityWeights
    mode: 'simulasi' | 'terbit'
    catatan?: string
  }) =>
    apiRequest<PriorityOverview>('/api/v1/priorities/calculate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAccessibility: () => apiRequest<AccessibilityOverview>('/api/v1/accessibility'),

  getArticles: (kategori?: string) => {
    const qs = new URLSearchParams({ limit: '30' })
    if (kategori && kategori !== 'all') qs.set('kategori', kategori)
    return apiRequest<{ items: ArticleSummary[] }>(`/api/v1/articles?${qs.toString()}`)
  },
  getArticleBySlug: (slug: string) =>
    apiRequest<{ article: ArticleDetail }>(`/api/v1/articles/${encodeURIComponent(slug)}`),
  getAdminArticles: () => apiRequest<{ items: ArticleDetail[] }>('/api/v1/articles/admin/all'),
  createArticle: (payload: Record<string, unknown>) =>
    apiRequest<{ article: ArticleDetail }>('/api/v1/articles', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateArticle: (id: string, patch: Record<string, unknown>) =>
    apiRequest<{ article: ArticleDetail }>(`/api/v1/articles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteArticle: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/v1/articles/${id}`, { method: 'DELETE' }),
  uploadArticleCover: async (file: File) => {
    const bytes = new Uint8Array(await file.arrayBuffer())
    return apiRequest<{ coverKey: string; uploadedBytes: number }>(
      '/api/v1/articles/cover-upload',
      {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: bytes,
      }
    )
  },

  getMe: () => apiRequest<{ user: AuthUser }>('/api/v1/auth/me', {}, false),
  login: (username: string, password: string) =>
    apiRequest<{ user: AuthUser }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => apiRequest<{ loggedOut: boolean }>('/api/v1/auth/logout', { method: 'POST' }),
  updateMe: (patch: { name: string }) =>
    apiRequest<{ user: AuthUser }>('/api/v1/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<{ user: AuthUser }>('/api/v1/auth/me/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  listUsers: (q: string) =>
    apiRequest<{ items: AuthUser[] }>(`/api/v1/auth/users?${new URLSearchParams(q ? { q } : {})}`),
  createAdmin: (payload: { username: string; password: string; name: string }) =>
    apiRequest<{ user: AuthUser }>('/api/v1/auth/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  setUserActive: (id: string, isActive: boolean) =>
    apiRequest<{ user: AuthUser }>(`/api/v1/auth/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
}
