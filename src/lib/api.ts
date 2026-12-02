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

export interface Observation {
  id: string
  category: string
  severity: 'normal' | 'waspada' | 'siaga' | 'awas'
  title: string
  notes: string
  properties: Record<string, unknown>
  observedAt: string
  lng: number
  lat: number
}

export interface DroughtSummary {
  totalObservations: number
  bySeverity: { normal: number; waspada: number; siaga: number; awas: number }
  latestObservedAt: string | null
  totalPublicLayers: number
}

/** UserProfile dari openapi.json bekemitir. */
export interface AuthUser {
  id: string
  /** Login admin di web; null untuk warga. */
  username: string | null
  email: string | null
  phone: string | null
  name: string
  role: 'warga' | 'admin'
  isActive: boolean
  adminUnitId: string | null
}

// Endpoint yang tidak boleh memicu refresh otomatis (sudah urusan sesi itu sendiri)
const NO_REFRESH_PATHS = ['/api/v1/auth/login', '/api/v1/auth/refresh', '/api/v1/auth/logout']

async function apiRequest<T>(path: string, init: RequestInit = {}, allowRefresh = true): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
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
  getSummary: () => apiRequest<DroughtSummary>('/api/v1/summaries/drought'),
  getObservations: (severity?: string) => {
    const qs = new URLSearchParams({ limit: '50' })
    if (severity && severity !== 'all') qs.set('severity', severity)
    return apiRequest<{ items: Observation[] }>(`/api/v1/observations?${qs.toString()}`)
  },
  getMe: () => apiRequest<{ user: AuthUser }>('/api/v1/auth/me'),
  /** Khusus admin: username + kata sandi → cookie httpOnly. */
  login: (username: string, password: string) =>
    apiRequest<{ user: AuthUser }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => apiRequest<{ loggedOut: boolean }>('/api/v1/auth/logout', { method: 'POST' }),
  updateMe: (patch: { name: string }) =>
    apiRequest<{ user: AuthUser }>('/api/v1/auth/me', { method: 'PATCH', body: JSON.stringify(patch) }),
  /** Sesi web diperbarui lewat cookie baru; perangkat lain keluar. */
  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<{ user: AuthUser }>('/api/v1/auth/me/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  listUsers: (q: string) =>
    apiRequest<{ items: AuthUser[] }>(`/api/v1/auth/users?${new URLSearchParams(q ? { q } : {})}`),
  createAdmin: (payload: { username: string; password: string; name: string }) =>
    apiRequest<{ user: AuthUser }>('/api/v1/auth/users', { method: 'POST', body: JSON.stringify(payload) }),
  setUserActive: (id: string, isActive: boolean) =>
    apiRequest<{ user: AuthUser }>(`/api/v1/auth/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),
  importGeoJsonLayer: (payload: { slug: string; name: string; geojson: unknown }) =>
    apiRequest<{ layer: SpatialLayer }>('/api/v1/layers/import-geojson', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
}
