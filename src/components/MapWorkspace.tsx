import { useEffect, useMemo, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Crosshair,
  Info,
  Layers,
  LocateFixed,
  MapPin,
  Mountain,
  Navigation,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react'
import tokens from '../design-tokens.json'
import {
  API_BASE,
  MAPBOX_TOKEN,
  type AccessibilityOverview,
  type AuthUser,
  type DusunConcordanceItem,
  type MapConfig,
  type ParticipatoryCategory,
  type ParticipatoryFeatureItem,
  type PriorityOverview,
  type PublicReport,
  type SpatialLayer,
  type WaterSourceItem,
} from '../lib/api'
import {
  INSPECT_KEY_LABELS,
  JENIS_KONDISI_LABEL,
  JENIS_SUMBER_AIR_LABEL,
  MAP_MENU_META,
  UAV_SURVEY_FACTS,
  type ThematicMapMenuId,
} from '../lib/labels'
import { MapContextPanel } from './MapContextPanel'
import { DYNAMIC_BUILTIN_LAYERS } from '../lib/dynamicLayers'

export interface LayerState {
  visible: boolean
  opacity: number
  order: number
}

interface SearchEntry {
  id: string
  title: string
  subtitle: string
  layerSlug: string
  lng: number
  lat: number
  props: Record<string, string | number>
}

interface Props {
  menuId: ThematicMapMenuId
  /** Disembunyikan (bukan di-unmount) saat menu non-peta aktif agar tidak memicu Map Load baru */
  hidden: boolean
  mapConfig: MapConfig
  layers: SpatialLayer[]
  layerState: Record<string, LayerState>
  activePresetSlug: string | null
  focusCoord: { lng: number; lat: number; zoom?: number; seq?: number } | null
  waterSources: WaterSourceItem[]
  accessibility: AccessibilityOverview | null
  participatoryCategories: ParticipatoryCategory[]
  participatoryItems: ParticipatoryFeatureItem[]
  concordancePerDusun: DusunConcordanceItem[]
  priorityOverview: PriorityOverview | null
  reports: PublicReport[]
  user: AuthUser | null
  onToggleLayer: (slug: string) => void
  onEnsureLayerVisible: (slug: string) => void
  onOpacityChange: (slug: string, opacity: number) => void
  onMoveLayerOrder: (slug: string, direction: 'up' | 'down') => void
  onApplyPreset: (slug: string) => void
  onActivateComboOverlay: () => void
  onFlyTo: (lng: number, lat: number, zoom?: number) => void
  onOpenMenu: (menu: 'prioritas' | 'admin') => void
  onPriorityUpdated: (next: PriorityOverview) => void
}

const INDEX_LAYER_PATTERN = /ndvi|ndre/i

function slugFromSourceId(sourceId: string): string | null {
  const rasterAt = sourceId.lastIndexOf('src-raster-')
  if (rasterAt !== -1) return sourceId.slice(rasterAt + 'src-raster-'.length) || null
  const vectorAt = sourceId.lastIndexOf('src-')
  if (vectorAt !== -1) return sourceId.slice(vectorAt + 'src-'.length) || null
  return null
}

function resolveApiOrFullUrl(template: string): string {
  return template.startsWith('http://') || template.startsWith('https://')
    ? template
    : `${API_BASE}${template}`
}

function attachRasterLayer(map: mapboxgl.Map, layer: SpatialLayer, state: LayerState): void {
  if (!layer.rasterTileUrlTemplate) return
  const sourceId = `src-raster-${layer.slug}`
  const layerId = `lyr-raster-${layer.slug}`
  const tilesUrl = resolveApiOrFullUrl(layer.rasterTileUrlTemplate)

  if (!map.getSource(sourceId)) {
    map.addSource(sourceId, {
      type: 'raster',
      tiles: [tilesUrl],
      bounds: layer.bbox,
      minzoom: layer.minZoom,
      maxzoom: layer.maxZoom,
      tileSize: 256,
    })
  }

  if (!map.getLayer(layerId)) {
    const firstVectorLayerId = map
      .getStyle()
      ?.layers?.find((l) => l.id.startsWith('lyr-') && !l.id.startsWith('lyr-raster-'))?.id

    map.addLayer(
      {
        id: layerId,
        type: 'raster',
        source: sourceId,
        layout: { visibility: state.visible ? 'visible' : 'none' },
        paint: { 'raster-opacity': state.opacity },
      },
      firstVectorLayerId
    )
  }
}

function attachMvtLayer(map: mapboxgl.Map, layer: SpatialLayer, state: LayerState): void {
  if (!layer.tileUrlTemplate) return
  const sourceId = `src-${layer.slug}`
  const tilesUrl = resolveApiOrFullUrl(layer.tileUrlTemplate)

  if (!map.getSource(sourceId)) {
    map.addSource(sourceId, {
      type: 'vector',
      tiles: [tilesUrl],
      bounds: layer.bbox,
      minzoom: layer.minZoom,
      maxzoom: Math.min(layer.maxZoom, 14),
    })
  }

  const vis = state.visible ? 'visible' : 'none'

  if (layer.slug === 'sumber-air') {
    const ptId = `lyr-${layer.slug}-pt`
    if (!map.getLayer(ptId)) {
      map.addLayer({
        id: ptId,
        type: 'circle',
        source: sourceId,
        'source-layer': 'sumber-air',
        layout: { visibility: vis },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 6, 16, 11],
          'circle-color': [
            'match',
            ['get', 'kondisi_terkini'],
            'baik',
            tokens.waterCondition.baik,
            'berkurang',
            tokens.waterCondition.berkurang,
            'kering',
            tokens.waterCondition.kering,
            'rusak',
            tokens.waterCondition.rusak,
            tokens.waterCondition.baik,
          ],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff',
          'circle-opacity': state.opacity,
        },
      })
    }
    return
  }

  if (layer.slug === 'laporan') {
    const ptId = `lyr-${layer.slug}-pt`
    if (!map.getLayer(ptId)) {
      map.addLayer({
        id: ptId,
        type: 'circle',
        source: sourceId,
        'source-layer': 'laporan',
        layout: { visibility: vis },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 6, 16, 11],
          'circle-color': [
            'match',
            ['get', 'severity'],
            'awas',
            tokens.droughtSeverity.awas,
            'siaga',
            tokens.droughtSeverity.siaga,
            'waspada',
            tokens.droughtSeverity.waspada,
            tokens.droughtSeverity.normal,
          ],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
          'circle-opacity': state.opacity,
        },
      })
    }
    return
  }

  if (layer.slug === 'partisipatif') {
    const fillId = `lyr-${layer.slug}-fill`
    const lineId = `lyr-${layer.slug}-line`
    const ptId = `lyr-${layer.slug}-pt`

    const concordanceColor: mapboxgl.Expression = [
      'match',
      ['get', 'kesesuaian'],
      'tidak_sesuai_underestimated',
      '#dc2626',
      'tidak_sesuai_perlu_verifikasi',
      '#d97706',
      'sesuai',
      '#16a34a',
      ['coalesce', ['get', 'warna'], '#7c3aed'],
    ]

    if (!map.getLayer(fillId)) {
      map.addLayer({
        id: fillId,
        type: 'fill',
        source: sourceId,
        'source-layer': 'partisipatif',
        filter: ['==', ['geometry-type'], 'Polygon'],
        layout: { visibility: vis },
        paint: {
          'fill-color': concordanceColor,
          'fill-opacity': state.opacity * 0.42,
        },
      })
    }
    if (!map.getLayer(lineId)) {
      map.addLayer({
        id: lineId,
        type: 'line',
        source: sourceId,
        'source-layer': 'partisipatif',
        filter: ['in', ['geometry-type'], ['literal', ['LineString', 'Polygon']]],
        layout: { visibility: vis },
        paint: {
          'line-color': concordanceColor,
          'line-width': 3,
          'line-dasharray': [2, 1.2],
          'line-opacity': state.opacity,
        },
      })
    }
    if (!map.getLayer(ptId)) {
      map.addLayer({
        id: ptId,
        type: 'circle',
        source: sourceId,
        'source-layer': 'partisipatif',
        filter: ['==', ['geometry-type'], 'Point'],
        layout: { visibility: vis },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 6.5, 16, 11.5],
          'circle-color': concordanceColor,
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#10271b',
          'circle-opacity': state.opacity,
        },
      })
    }
    return
  }

  if (layer.slug === 'prioritas-dusun') {
    const fillId = `lyr-${layer.slug}-fill`
    const lineId = `lyr-${layer.slug}-outline`
    if (!map.getLayer(fillId)) {
      map.addLayer({
        id: fillId,
        type: 'fill',
        source: sourceId,
        'source-layer': 'prioritas-dusun',
        layout: { visibility: vis },
        paint: {
          'fill-color': [
            'match',
            ['get', 'kelas_prioritas'],
            1,
            tokens.priorityClass.p1,
            2,
            tokens.priorityClass.p2,
            3,
            tokens.priorityClass.p3,
            tokens.priorityClass.p4,
          ],
          'fill-opacity': state.opacity * 0.55,
        },
      })
    }
    if (!map.getLayer(lineId)) {
      map.addLayer({
        id: lineId,
        type: 'line',
        source: sourceId,
        'source-layer': 'prioritas-dusun',
        layout: { visibility: vis },
        paint: {
          'line-color': '#10271b',
          'line-width': 2,
          'line-opacity': state.opacity,
        },
      })
    }
    return
  }

  if (layer.slug === 'jalan-desa' || layer.geometryType === 'LineString') {
    const lineId = `lyr-${layer.slug}-line`
    if (!map.getLayer(lineId)) {
      map.addLayer({
        id: lineId,
        type: 'line',
        source: sourceId,
        'source-layer': layer.slug,
        layout: { visibility: vis },
        paint: {
          'line-color':
            layer.slug === 'jalan-desa'
              ? [
                  'match',
                  ['get', 'kelas'],
                  'aspal',
                  '#0284c7',
                  'cor',
                  '#059669',
                  'tanah',
                  '#d97706',
                  '#dc2626',
                ]
              : (layer.styleConfig?.strokeColor as string) || '#0284c7',
          'line-width': 3,
          'line-opacity': state.opacity,
        },
      })
    }
    return
  }

  if (layer.geometryType === 'Point') {
    const ptId = `lyr-${layer.slug}-pt`
    if (!map.getLayer(ptId)) {
      map.addLayer({
        id: ptId,
        type: 'circle',
        source: sourceId,
        'source-layer': layer.slug,
        layout: { visibility: vis },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 5.5, 16, 10],
          'circle-color':
            layer.slug === 'titik-kontrol-geodesi'
              ? ['match', ['get', 'type'], 'GCP', '#dc2626', '#0284c7']
              : '#055d2f',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
          'circle-opacity': state.opacity,
        },
      })
    }
    return
  }

  const fillId = `lyr-${layer.slug}-fill`
  const outlineId = `lyr-${layer.slug}-outline`
  if (!map.getLayer(fillId)) {
    map.addLayer({
      id: fillId,
      type: 'fill',
      source: sourceId,
      'source-layer': layer.slug,
      layout: { visibility: vis },
      paint: {
        'fill-color': [
          'match',
          ['coalesce', ['get', 'status_kekeringan'], ['get', 'kelas'], ''],
          'awas',
          tokens.droughtSeverity.awas,
          'tinggi',
          tokens.hazardClass.tinggi,
          'siaga',
          tokens.droughtSeverity.siaga,
          'waspada',
          tokens.droughtSeverity.waspada,
          'sedang',
          tokens.hazardClass.sedang,
          'normal',
          tokens.droughtSeverity.normal,
          'rendah',
          tokens.hazardClass.rendah,
          tokens.brand.primary,
        ],
        'fill-opacity': state.opacity * 0.5,
      },
    })
  }
  if (!map.getLayer(outlineId)) {
    map.addLayer({
      id: outlineId,
      type: 'line',
      source: sourceId,
      'source-layer': layer.slug,
      layout: { visibility: vis },
      paint: {
        'line-color': (layer.styleConfig?.strokeColor as string) || '#0f172a',
        'line-width': 2,
        'line-opacity': Math.min(1, state.opacity + 0.2),
      },
    })
  }
}

export function MapWorkspace({
  menuId,
  hidden,
  mapConfig,
  layers,
  layerState,
  activePresetSlug,
  focusCoord,
  waterSources,
  accessibility,
  participatoryCategories,
  participatoryItems,
  concordancePerDusun,
  priorityOverview,
  reports,
  user,
  onToggleLayer,
  onEnsureLayerVisible,
  onOpacityChange,
  onMoveLayerOrder,
  onApplyPreset,
  onActivateComboOverlay,
  onFlyTo,
  onOpenMenu,
  onPriorityUpdated,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const searchWrapRef = useRef<HTMLDivElement | null>(null)
  const accuracyDialogRef = useRef<HTMLDialogElement | null>(null)

  const [styleReady, setStyleReady] = useState(false)
  const [is3D, setIs3D] = useState(mapConfig.terrain.enabled)

  // Kanvas berukuran 0 selama disembunyikan; trackResize Mapbox hanya memantau window
  useEffect(() => {
    if (!hidden) mapRef.current?.resize()
  }, [hidden])
  const [basemapId, setBasemapId] = useState(
    () => mapConfig.basemaps.find((b) => b.isDefault)?.id ?? mapConfig.basemaps[0]?.id ?? ''
  )
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [contextOpen, setContextOpen] = useState(true)
  const [legendOpen, setLegendOpen] = useState(false)
  const [accuracyOpen, setAccuracyOpen] = useState(false)
  const [accuracyTab, setAccuracyTab] = useState<'big' | 'sensor'>('big')

  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [gpsStatus, setGpsStatus] = useState<string | null>(null)
  const [copiedCoord, setCopiedCoord] = useState(false)

  const [inspected, setInspected] = useState<{
    layerName: string
    props: Record<string, unknown>
    lngLat: [number, number]
  } | null>(null)
  const [tileErrorSlugs, setTileErrorSlugs] = useState<Set<string>>(() => new Set())

  const allLayers = useMemo(() => {
    const combined = [...layers, ...DYNAMIC_BUILTIN_LAYERS]
    return combined.sort((a, b) => {
      const ordA = layerState[a.slug]?.order ?? a.displayOrder
      const ordB = layerState[b.slug]?.order ?? b.displayOrder
      return ordA - ordB
    })
  }, [layers, layerState])

  const rasterLayers = useMemo(
    () => allLayers.filter((l) => l.layerType === 'raster_pmtiles'),
    [allLayers]
  )
  const vectorLayers = useMemo(
    () => allLayers.filter((l) => l.layerType === 'vector_mvt'),
    [allLayers]
  )

  const failedVisibleLayers = useMemo(
    () => allLayers.filter((l) => layerState[l.slug]?.visible && tileErrorSlugs.has(l.slug)),
    [allLayers, layerState, tileErrorSlugs]
  )

  const showIndexLegend = useMemo(
    () =>
      rasterLayers.some(
        (l) => layerState[l.slug]?.visible && INDEX_LAYER_PATTERN.test(`${l.slug} ${l.name}`)
      ),
    [rasterLayers, layerState]
  )

  // Indeks pencarian langsung dari seluruh data PostGIS yang aktif
  const searchCatalog = useMemo<SearchEntry[]>(() => {
    const items: SearchEntry[] = []

    for (const d of priorityOverview?.items ?? []) {
      items.push({
        id: `dusun-${d.adminUnitId}`,
        title: d.nama,
        subtitle: `Wilayah Dusun · P${d.kelas}`,
        layerSlug: 'prioritas-dusun',
        lng: d.centroidLng,
        lat: d.centroidLat,
        props: {
          nama: d.nama,
          kelas_prioritas: `Prioritas ${d.kelas}`,
          skor_prioritas: `${(d.skor * 100).toFixed(1)}`,
          ...(d.jumlahKk !== null ? { jumlah_kk: d.jumlahKk } : {}),
        },
      })
    }

    for (const w of waterSources) {
      items.push({
        id: `ws-${w.id}`,
        title: w.nama,
        subtitle: `${JENIS_SUMBER_AIR_LABEL[w.jenis]} · ${w.dusunNama ?? 'Kemitir'}`,
        layerSlug: 'sumber-air',
        lng: w.lng,
        lat: w.lat,
        props: {
          nama: w.nama,
          jenis: JENIS_SUMBER_AIR_LABEL[w.jenis],
          ...(w.kondisiTerkini ? { kondisi_terkini: w.kondisiTerkini } : {}),
          ...(w.debit !== null ? { debit: w.debit } : {}),
        },
      })
    }

    for (const p of participatoryItems) {
      items.push({
        id: `part-${p.id}`,
        title: p.categoryNama,
        subtitle: `${p.dusunNama ?? 'Kemitir'} · ${p.geometryType}`,
        layerSlug: 'partisipatif',
        lng: p.centroidLng,
        lat: p.centroidLat,
        props: {
          kategori: p.categoryNama,
          ...(p.dampak ? { dampak: p.dampak } : {}),
          keterangan: p.keterangan,
        },
      })
    }

    for (const r of reports.slice(0, 20)) {
      items.push({
        id: `rep-${r.id}`,
        title: JENIS_KONDISI_LABEL[r.jenisKondisi],
        subtitle: r.keterangan || 'Laporan warga terverifikasi',
        layerSlug: 'laporan',
        lng: r.lng,
        lat: r.lat,
        props: {
          jenis_kondisi: JENIS_KONDISI_LABEL[r.jenisKondisi],
          severity: r.severity,
          ...(r.keterangan ? { keterangan: r.keterangan } : {}),
        },
      })
    }

    for (const l of layers) {
      items.push({
        id: `lyr-${l.id}`,
        title: l.name,
        subtitle: `Layer Peta · ${l.featureCount} fitur`,
        layerSlug: l.slug,
        lng: (l.bbox[0] + l.bbox[2]) / 2,
        lat: (l.bbox[1] + l.bbox[3]) / 2,
        props: {
          nama: l.name,
          type: l.geometryType ?? 'Vektor',
        },
      })
    }

    return items
  }, [priorityOverview, waterSources, participatoryItems, reports, layers])

  const filteredSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return searchCatalog.slice(0, 6)
    return searchCatalog
      .filter((it) => `${it.title} ${it.subtitle}`.toLowerCase().includes(q))
      .slice(0, 8)
  }, [searchCatalog, searchQuery])

  // Dialog native untuk Uji Akurasi BIG
  useEffect(() => {
    const dlg = accuracyDialogRef.current
    if (!dlg) return
    if (accuracyOpen && !dlg.open) dlg.showModal()
    else if (!accuracyOpen && dlg.open) dlg.close()
  }, [accuracyOpen])

  useEffect(() => {
    const dlg = accuracyDialogRef.current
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

  // Tutup panel mengambang dengan tombol Escape atau klik luar kotak pencarian
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (searchOpen) setSearchOpen(false)
        else if (inspected) setInspected(null)
        else if (drawerOpen) setDrawerOpen(false)
        else if (legendOpen) setLegendOpen(false)
      }
    }
    const onPointerDown = (e: PointerEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [drawerOpen, inspected, legendOpen, searchOpen])

  const hasValidToken = Boolean(
    MAPBOX_TOKEN && MAPBOX_TOKEN.startsWith('pk.') && !MAPBOX_TOKEN.includes('ganti_dengan')
  )

  useEffect(() => {
    if (!containerRef.current || !hasValidToken || mapRef.current) return

    mapboxgl.accessToken = MAPBOX_TOKEN
    const initialBasemap =
      mapConfig.basemaps.find((b) => b.id === basemapId) ?? mapConfig.basemaps[0]

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: initialBasemap?.styleUrl ?? 'mapbox://styles/mapbox/satellite-streets-v12',
      center: mapConfig.camera.center,
      zoom: mapConfig.camera.zoom,
      pitch: mapConfig.terrain.enabled ? mapConfig.camera.pitch : 0,
      bearing: mapConfig.camera.bearing,
      antialias: true,
    })

    map.addControl(new mapboxgl.ScaleControl({ unit: 'metric' }), 'bottom-right')

    map.on('style.load', () => {
      setStyleReady(true)
    })

    map.on('error', (e) => {
      const sourceId = (e as unknown as { sourceId?: unknown }).sourceId
      if (typeof sourceId !== 'string') return
      const slug = slugFromSourceId(sourceId)
      if (!slug) return
      setTileErrorSlugs((prev) => (prev.has(slug) ? prev : new Set(prev).add(slug)))
    })

    map.on('click', (e) => {
      const clickableIds =
        map
          .getStyle()
          ?.layers?.map((l) => l.id)
          .filter((id) => id.startsWith('lyr-') && !id.startsWith('lyr-raster-')) ?? []
      if (clickableIds.length === 0) return

      const hits = map.queryRenderedFeatures(e.point, { layers: clickableIds })
      if (hits.length === 0) {
        setInspected(null)
        return
      }
      const top = hits[0] as {
        sourceLayer?: string
        layer?: { id?: string }
        properties?: Record<string, unknown> | null
      }
      setDrawerOpen(false)
      setInspected({
        layerName: top.sourceLayer || top.layer?.id || 'Objek Spasial',
        props: top.properties ?? {},
        lngLat: [Number(e.lngLat.lng.toFixed(5)), Number(e.lngLat.lat.toFixed(5))],
      })
    })

    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
      setStyleReady(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasValidToken])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !styleReady) return

    const activeBm = mapConfig.basemaps.find((b) => b.id === basemapId) ?? mapConfig.basemaps[0]
    const isSatStyle = Boolean(
      activeBm?.id.includes('satellite') || activeBm?.styleUrl?.includes('satellite')
    )
    if (isSatStyle && !map.getSource('kemitir-sat-fallback')) {
      map.addSource('kemitir-sat-fallback', {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 18,
        attribution: 'Tiles (c) Esri',
      })
      const styleLayers = map.getStyle()?.layers ?? []
      const firstOverlayOrRoadId = styleLayers.find(
        (l) => l.type !== 'background' && l.id !== 'mapbox-satellite'
      )?.id
      map.addLayer(
        {
          id: 'lyr-sat-fallback',
          type: 'raster',
          source: 'kemitir-sat-fallback',
          paint: { 'raster-opacity': 1 },
        },
        firstOverlayOrRoadId
      )
    }

    const demSourceId = 'kemitir-dem'
    const terrainCfg = mapConfig.terrain

    if (is3D && terrainCfg.mode !== 'off') {
      const hasTiles = Boolean(terrainCfg.tileUrlTemplate)
      const hasUrl = Boolean(terrainCfg.url)

      if (!map.getSource(demSourceId) && (hasTiles || hasUrl)) {
        if (hasTiles && terrainCfg.tileUrlTemplate) {
          map.addSource(demSourceId, {
            type: 'raster-dem',
            tiles: [resolveApiOrFullUrl(terrainCfg.tileUrlTemplate)],
            tileSize: terrainCfg.tileSize || 256,
            encoding: terrainCfg.encoding,
            maxzoom: 14,
          })
        } else if (terrainCfg.url) {
          map.addSource(demSourceId, {
            type: 'raster-dem',
            url: terrainCfg.url,
            tileSize: terrainCfg.tileSize || 512,
          })
        }
      }

      if (map.getSource(demSourceId)) {
        map.setTerrain({ source: demSourceId, exaggeration: terrainCfg.exaggeration })
      }
      if (map.getPitch() < 20) {
        map.easeTo({ pitch: mapConfig.camera.pitch || 45, duration: 500 })
      }
    } else {
      map.setTerrain(null)
      map.easeTo({ pitch: 0, duration: 400 })
    }

    if (mapConfig.orthophoto.enabled && mapConfig.orthophoto.tileUrlTemplate) {
      const orthoSource = 'kemitir-orthophoto'
      if (!map.getSource(orthoSource)) {
        map.addSource(orthoSource, {
          type: 'raster',
          tiles: [resolveApiOrFullUrl(mapConfig.orthophoto.tileUrlTemplate)],
          tileSize: 256,
          maxzoom: 20,
        })
        const firstVec = map.getStyle()?.layers?.find((l) => l.id.startsWith('lyr-'))?.id
        map.addLayer(
          {
            id: 'lyr-orthophoto',
            type: 'raster',
            source: orthoSource,
            paint: { 'raster-opacity': mapConfig.orthophoto.opacity },
          },
          firstVec
        )
      }
    }
  }, [styleReady, is3D, basemapId, mapConfig])

  // Sinkronisasi seluruh layer multi-overlay & Z-Order
  useEffect(() => {
    const map = mapRef.current
    if (!map || !styleReady) return

    for (const layer of allLayers) {
      const st = layerState[layer.slug] ?? {
        visible: false,
        opacity: layer.defaultOpacity,
        order: layer.displayOrder,
      }
      if (layer.layerType === 'raster_pmtiles') {
        attachRasterLayer(map, layer, st)
        const rasterId = `lyr-raster-${layer.slug}`
        if (map.getLayer(rasterId)) {
          map.setLayoutProperty(rasterId, 'visibility', st.visible ? 'visible' : 'none')
          map.setPaintProperty(rasterId, 'raster-opacity', st.opacity)
        }
      } else {
        attachMvtLayer(map, layer, st)
        const vis = st.visible ? 'visible' : 'none'
        const fillId = `lyr-${layer.slug}-fill`
        const outlineId = `lyr-${layer.slug}-outline`
        const lineId = `lyr-${layer.slug}-line`
        const ptId = `lyr-${layer.slug}-pt`

        if (map.getLayer(fillId)) {
          map.setLayoutProperty(fillId, 'visibility', vis)
          map.setPaintProperty(fillId, 'fill-opacity', st.opacity * 0.48)
        }
        if (map.getLayer(outlineId)) {
          map.setLayoutProperty(outlineId, 'visibility', vis)
          map.setPaintProperty(outlineId, 'line-opacity', Math.min(1, st.opacity + 0.2))
        }
        if (map.getLayer(lineId)) {
          map.setLayoutProperty(lineId, 'visibility', vis)
          map.setPaintProperty(lineId, 'line-opacity', st.opacity)
        }
        if (map.getLayer(ptId)) {
          map.setLayoutProperty(ptId, 'visibility', vis)
          map.setPaintProperty(ptId, 'circle-opacity', st.opacity)
        }
      }
    }

    for (const layer of allLayers) {
      for (const suffix of ['fill', 'outline', 'line', 'pt']) {
        const lid = `lyr-${layer.slug}-${suffix}`
        if (map.getLayer(lid)) map.moveLayer(lid)
      }
    }
  }, [styleReady, allLayers, layerState])

  useEffect(() => {
    if (!focusCoord || !mapRef.current) return
    mapRef.current.flyTo({
      center: [focusCoord.lng, focusCoord.lat],
      zoom: focusCoord.zoom ?? 15.5,
      pitch: is3D ? 50 : 0,
      duration: 850,
    })
  }, [focusCoord, is3D])

  const handleBasemapSwitch = (nextId: string) => {
    setBasemapId(nextId)
    const bm = mapConfig.basemaps.find((b) => b.id === nextId)
    if (!bm?.styleUrl || !mapRef.current) return
    setStyleReady(false)
    mapRef.current.setStyle(bm.styleUrl)
  }

  const handleRecenter = () => {
    const map = mapRef.current
    if (!map) return
    map.flyTo({
      center: mapConfig.camera.center,
      zoom: mapConfig.camera.zoom,
      pitch: is3D ? mapConfig.camera.pitch : 0,
      bearing: mapConfig.camera.bearing,
      duration: 800,
    })
  }

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Perangkat tidak mendukung GPS otomatis.')
      window.setTimeout(() => setGpsStatus(null), 3500)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsStatus(null)
        mapRef.current?.flyTo({
          center: [pos.coords.longitude, pos.coords.latitude],
          zoom: 16,
          duration: 850,
        })
      },
      () => {
        setGpsStatus('Izin lokasi GPS belum diaktifkan di peramban.')
        window.setTimeout(() => setGpsStatus(null), 3500)
      },
      { enableHighAccuracy: true }
    )
  }

  const handleSelectSearch = (item: SearchEntry) => {
    onEnsureLayerVisible(item.layerSlug)
    onFlyTo(item.lng, item.lat, 16)
    setInspected({
      layerName: item.title,
      props: item.props,
      lngLat: [Number(item.lng.toFixed(5)), Number(item.lat.toFixed(5))],
    })
    setSearchOpen(false)
    setDrawerOpen(false)
  }

  const handleCopyCoord = (coords: [number, number]) => {
    void navigator.clipboard.writeText(`${coords[1]}, ${coords[0]}`)
    setCopiedCoord(true)
    window.setTimeout(() => setCopiedCoord(false), 2000)
  }

  const handleToggle = (slug: string) => {
    if (!layerState[slug]?.visible) {
      setTileErrorSlugs((prev) => {
        if (!prev.has(slug)) return prev
        const next = new Set(prev)
        next.delete(slug)
        return next
      })
    }
    onToggleLayer(slug)
  }

  const activeVectorSlugs = new Set(
    allLayers.filter((l) => layerState[l.slug]?.visible).map((l) => l.slug)
  )

  if (!hasValidToken) {
    return (
      <div className="token-empty-state">
        <div className="token-empty-box">
          <h2>Token Mapbox Belum Dikonfigurasi</h2>
          <p>
            Isi <code>VITE_MAPBOX_ACCESS_TOKEN</code> di <code>apps/web/.env</code> dengan Public
            Token (<code>pk.eyJ1...</code>), lalu jalankan ulang server pengembangan.
          </p>
        </div>
      </div>
    )
  }

  const quickChips: { id: string; label: string; active: boolean; onClick: () => void }[] = [
    {
      id: 'combo',
      label: '4 Layer Utama',
      active: activePresetSlug === 'combo-4-layer',
      onClick: onActivateComboOverlay,
    },
    {
      id: 'batas',
      label: 'Batas Dusun',
      active: Boolean(layerState['batas-dusun-kemitir']?.visible),
      onClick: () => handleToggle('batas-dusun-kemitir'),
    },
    {
      id: 'air',
      label: 'Sumber Air',
      active: Boolean(layerState['sumber-air']?.visible),
      onClick: () => handleToggle('sumber-air'),
    },
    {
      id: 'partisipatif',
      label: 'Partisipatif',
      active: Boolean(layerState.partisipatif?.visible),
      onClick: () => handleToggle('partisipatif'),
    },
    {
      id: 'prioritas',
      label: 'Prioritas',
      active: Boolean(layerState['prioritas-dusun']?.visible),
      onClick: () => handleToggle('prioritas-dusun'),
    },
    {
      id: 'laporan',
      label: 'Laporan',
      active: Boolean(layerState.laporan?.visible),
      onClick: () => handleToggle('laporan'),
    },
  ]

  return (
    <div className="map-stage" hidden={hidden}>
      <div
        ref={containerRef}
        className="map-canvas"
        role="region"
        aria-label={`Peta interaktif ${MAP_MENU_META[menuId].judul}`}
      />

      {/* Judul halaman tersembunyi secara visual bagi pembaca layar (R-39: 1 h1 per layar) */}
      <h1 className="sr-only">{MAP_MENU_META[menuId].judul}</h1>

      {/* Bilah Kiri Atas: Pencarian Langsung, Chip Layer Cepat, & Kartu Data Kontekstual */}
      <div className="map-float-left">
        <div ref={searchWrapRef} className="map-search-wrap">
          <div className="map-search-box">
            <Search size={16} aria-hidden="true" className="map-search-icon" />
            <input
              type="search"
              aria-label="Cari lokasi di peta Desa Kemitir"
              placeholder="Cari dusun, sumber air, laporan..."
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setSearchOpen(true)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredSearch.length > 0) {
                  handleSelectSearch(filteredSearch[0]!)
                }
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                aria-label="Hapus pencarian"
                onClick={() => {
                  setSearchQuery('')
                  setSearchOpen(false)
                }}
              >
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </div>

          {searchOpen && (
            <div className="map-search-dropdown" role="listbox" aria-label="Hasil pencarian peta">
              {filteredSearch.length === 0 ? (
                <div className="search-empty">Tidak ditemukan untuk "{searchQuery}".</div>
              ) : (
                filteredSearch.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="search-result-btn"
                    onClick={() => handleSelectSearch(item)}
                  >
                    <MapPin size={15} aria-hidden="true" />
                    <div>
                      <strong>{item.title}</strong>
                      <span>{item.subtitle}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="map-chip-strip" role="group" aria-label="Pintasan layer peta">
          {!contextOpen && (
            <button
              type="button"
              className="map-chip map-chip-menu"
              onClick={() => setContextOpen(true)}
            >
              <PanelLeftOpen size={14} aria-hidden="true" />
              <span>{MAP_MENU_META[menuId].judul}</span>
            </button>
          )}
          {quickChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              aria-pressed={chip.active}
              className={`map-chip ${chip.active ? 'map-chip-active' : ''}`}
              onClick={chip.onClick}
            >
              <span>{chip.label}</span>
            </button>
          ))}
        </div>

        {contextOpen && (
          <MapContextPanel
            menuId={menuId}
            layers={layers}
            waterSources={waterSources}
            accessibility={accessibility}
            participatoryCategories={participatoryCategories}
            participatoryItems={participatoryItems}
            concordancePerDusun={concordancePerDusun}
            priorityOverview={priorityOverview}
            user={user}
            onFlyTo={onFlyTo}
            onOpenAccuracyModal={() => setAccuracyOpen(true)}
            onOpenMenu={onOpenMenu}
            onPriorityUpdated={onPriorityUpdated}
            onClose={() => setContextOpen(false)}
          />
        )}
      </div>

      {/* Bilah Kanan Atas: Tombol Lapisan & Kontrol Navigasi Peta */}
      <div className="map-float-right">
        <button
          type="button"
          className={`map-fab-layers ${drawerOpen ? 'map-fab-layers-active' : ''}`}
          aria-expanded={drawerOpen}
          onClick={() => {
            setDrawerOpen((v) => !v)
            setInspected(null)
          }}
        >
          <Layers size={17} aria-hidden="true" />
          <span>Lapisan</span>
          <span className="layer-count-pill mono-num">{activeVectorSlugs.size}</span>
        </button>

        <div
          className={`map-tool-stack ${drawerOpen || inspected ? 'hide-on-phone' : ''}`}
          role="group"
          aria-label="Alat navigasi peta"
        >
          <button
            type="button"
            className="map-tool-btn"
            onClick={handleRecenter}
            title="Pusatkan ke Desa Kemitir"
            aria-label="Pusatkan ke Desa Kemitir"
          >
            <Crosshair size={18} aria-hidden="true" />
          </button>

          <button
            type="button"
            className={`map-tool-btn ${is3D ? 'map-tool-btn-active' : ''}`}
            aria-pressed={is3D}
            onClick={() => setIs3D((v) => !v)}
            title="Ubah tampilan 3D atau 2D"
            aria-label="Ubah tampilan 3D atau 2D"
          >
            <Mountain size={18} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="map-tool-btn"
            onClick={handleLocateMe}
            title="Lokasi GPS Saya"
            aria-label="Lokasi GPS Saya"
          >
            <LocateFixed size={18} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="map-tool-btn"
            onClick={() => setAccuracyOpen(true)}
            title="Uji Akurasi Peta Dasar (Perka BIG)"
            aria-label="Uji Akurasi Peta Dasar"
          >
            <ShieldCheck size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      {(failedVisibleLayers.length > 0 || gpsStatus) && (
        <p className="map-status" role="status">
          {gpsStatus ??
            `Sebagian ubin peta belum tersedia (${failedVisibleLayers.map((l) => l.name).join(', ')}).`}
        </p>
      )}

      {/* Panel Lapisan Multi-Overlay Mengambang */}
      {drawerOpen && (
        <aside className="layer-drawer" aria-label="Pengatur lapisan peta">
          <div className="drawer-header">
            <strong>Lapisan Peta</strong>
            <button
              type="button"
              className="icon-btn icon-btn-ghost"
              onClick={() => setDrawerOpen(false)}
              aria-label="Tutup panel lapisan"
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>

          <div className="drawer-scroll">
            <div className="drawer-section">
              <div className="section-label">Peta Dasar</div>
              <div className="basemap-grid" role="group" aria-label="Pilihan peta dasar">
                {mapConfig.basemaps.map((bm) => (
                  <button
                    key={bm.id}
                    type="button"
                    aria-pressed={basemapId === bm.id}
                    className={`basemap-card ${basemapId === bm.id ? 'basemap-card-active' : ''}`}
                    onClick={() => handleBasemapSwitch(bm.id)}
                  >
                    <strong>{bm.name}</strong>
                  </button>
                ))}
              </div>
            </div>

            <div className="drawer-section">
              <div className="section-label">Kombinasi Cepat</div>
              <div className="preset-list">
                <button
                  type="button"
                  className={`preset-btn ${activePresetSlug === 'combo-4-layer' ? 'preset-btn-active' : ''}`}
                  onClick={onActivateComboOverlay}
                >
                  Ancaman + Keterpaparan + Air + Partisipatif
                </button>
                {mapConfig.overlayPresets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`preset-btn ${activePresetSlug === p.slug ? 'preset-btn-active' : ''}`}
                    onClick={() => onApplyPreset(p.slug)}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {rasterLayers.length > 0 && (
              <div className="drawer-section">
                <div className="section-label">Citra & Indeks Raster</div>
                {rasterLayers.map((layer) => {
                  const st = layerState[layer.slug] ?? {
                    visible: false,
                    opacity: layer.defaultOpacity,
                    order: layer.displayOrder,
                  }
                  return (
                    <div key={layer.slug} className="layer-row">
                      <div className="layer-row-head">
                        <span id={`lbl-r-${layer.slug}`} className="layer-name">
                          {layer.name}
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={st.visible}
                          aria-labelledby={`lbl-r-${layer.slug}`}
                          className={`switch-btn ${st.visible ? 'switch-btn-on' : ''}`}
                          onClick={() => handleToggle(layer.slug)}
                        >
                          <span className="switch-thumb" />
                        </button>
                      </div>
                      {st.visible && (
                        <div className="layer-opacity">
                          <label htmlFor={`op-r-${layer.slug}`}>Transparansi</label>
                          <input
                            id={`op-r-${layer.slug}`}
                            type="range"
                            min={10}
                            max={100}
                            value={Math.round(st.opacity * 100)}
                            onChange={(e) =>
                              onOpacityChange(layer.slug, Number(e.target.value) / 100)
                            }
                          />
                          <span className="mono-num">{Math.round(st.opacity * 100)}%</span>
                        </div>
                      )}
                    </div>
                  )
                })}

                {showIndexLegend && (
                  <div className="index-legend">
                    <span className="section-label">Indeks Vegetasi</span>
                    <div className="color-scale" aria-hidden="true" />
                    <div className="scale-values">
                      <span>-1 Kering</span>
                      <span>0</span>
                      <span>+1 Rapat</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="drawer-section">
              <div className="section-label">Data Tematik & Partisipatif</div>
              {vectorLayers.map((layer, idx) => {
                const st = layerState[layer.slug] ?? {
                  visible: false,
                  opacity: layer.defaultOpacity,
                  order: layer.displayOrder,
                }
                return (
                  <div key={layer.slug} className="layer-row">
                    <div className="layer-row-head">
                      <span id={`lbl-v-${layer.slug}`} className="layer-name">
                        {layer.name}
                      </span>

                      <div className="layer-row-actions">
                        {st.visible && (
                          <div className="order-btns">
                            <button
                              type="button"
                              className="order-btn"
                              disabled={idx === vectorLayers.length - 1}
                              onClick={() => onMoveLayerOrder(layer.slug, 'up')}
                              aria-label={`Naikkan layer ${layer.name}`}
                              title="Naikkan urutan"
                            >
                              <ArrowUp size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="order-btn"
                              disabled={idx === 0}
                              onClick={() => onMoveLayerOrder(layer.slug, 'down')}
                              aria-label={`Turunkan layer ${layer.name}`}
                              title="Turunkan urutan"
                            >
                              <ArrowDown size={13} aria-hidden="true" />
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          role="switch"
                          aria-checked={st.visible}
                          aria-labelledby={`lbl-v-${layer.slug}`}
                          className={`switch-btn ${st.visible ? 'switch-btn-on' : ''}`}
                          onClick={() => handleToggle(layer.slug)}
                        >
                          <span className="switch-thumb" />
                        </button>
                      </div>
                    </div>

                    {st.visible && (
                      <div className="layer-opacity">
                        <label htmlFor={`op-v-${layer.slug}`}>Transparansi</label>
                        <input
                          id={`op-v-${layer.slug}`}
                          type="range"
                          min={15}
                          max={100}
                          value={Math.round(st.opacity * 100)}
                          onChange={(e) =>
                            onOpacityChange(layer.slug, Number(e.target.value) / 100)
                          }
                        />
                        <span className="mono-num">{Math.round(st.opacity * 100)}%</span>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </aside>
      )}

      {/* Kartu Inspektor Fitur Peta */}
      {inspected && (
        <div className="inspect-card" role="region" aria-label="Rincian lokasi terpilih">
          <div className="inspect-head">
            <div>
              <strong>{inspected.layerName}</strong>
              <span className="muted-line mono-num">
                {inspected.lngLat[1]}, {inspected.lngLat[0]}
              </span>
            </div>
            <button
              type="button"
              className="icon-btn icon-btn-ghost"
              onClick={() => setInspected(null)}
              aria-label="Tutup rincian lokasi"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <dl className="inspect-dl">
            {Object.entries(inspected.props)
              .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
              .slice(0, 8)
              .map(([k, v]) => (
                <div key={k} className="inspect-row">
                  <dt>{INSPECT_KEY_LABELS[k] ?? k.replace(/_/g, ' ')}</dt>
                  <dd>{String(v)}</dd>
                </div>
              ))}
          </dl>

          <div className="inspect-actions">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${inspected.lngLat[1]},${inspected.lngLat[0]}`}
              target="_blank"
              rel="noreferrer"
              className="btn-primary btn-full"
            >
              <Navigation size={15} aria-hidden="true" />
              <span>Rute Google Maps</span>
            </a>

            <button
              type="button"
              className="ctrl-btn btn-full"
              onClick={() => handleCopyCoord(inspected.lngLat)}
            >
              {copiedCoord ? (
                <Check size={15} aria-hidden="true" />
              ) : (
                <Copy size={15} aria-hidden="true" />
              )}
              <span>{copiedCoord ? 'Koordinat Tersalin' : 'Salin Koordinat'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Tombol Legenda Kiri Bawah */}
      <div
        className={`legend-anchor ${drawerOpen || inspected || contextOpen ? 'hide-on-phone' : ''}`}
      >
        <button
          type="button"
          className="legend-pill"
          aria-expanded={legendOpen}
          onClick={() => setLegendOpen((v) => !v)}
        >
          <Info size={15} aria-hidden="true" />
          <span>Legenda</span>
        </button>

        {legendOpen && (
          <div className="legend-popover">
            <div className="legend-popover-head">
              <strong>Keterangan Warna</strong>
              <button
                type="button"
                className="search-clear-btn"
                aria-label="Tutup legenda"
                onClick={() => setLegendOpen(false)}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            <div className="legend-grid">
              <div className="legend-item">
                <i style={{ background: tokens.droughtSeverity.normal }} /> Normal / Rendah
              </div>
              <div className="legend-item">
                <i style={{ background: tokens.droughtSeverity.waspada }} /> Waspada / Sedang
              </div>
              <div className="legend-item">
                <i style={{ background: tokens.droughtSeverity.siaga }} /> Siaga / Tinggi
              </div>
              <div className="legend-item">
                <i style={{ background: tokens.droughtSeverity.awas }} /> Awas / Prioritas 1
              </div>
              <div className="legend-item">
                <i style={{ background: tokens.waterCondition.baik }} /> Sumber Air Baik
              </div>
              <div className="legend-item">
                <i style={{ background: '#7c3aed' }} /> Partisipatif Warga
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Native <dialog> untuk Metadata Survei Udara & Uji Akurasi BIG */}
      <dialog
        ref={accuracyDialogRef}
        className="article-dialog"
        aria-labelledby="accuracy-dialog-title"
        onClose={() => setAccuracyOpen(false)}
        {...({ closedby: 'any' } as Record<string, unknown>)}
      >
        <div className="article-dialog-inner">
          <div className="article-dialog-head">
            <div>
              <span className="badge badge-ok">{UAV_SURVEY_FACTS.standarUji}</span>
              <h1 id="accuracy-dialog-title">Ketelitian Peta Dasar & Survei UAV</h1>
              <span className="muted-line">
                Laporan Fotogrametri Desa Kemitir ({UAV_SURVEY_FACTS.tanggalLaporan})
              </span>
            </div>
            <form method="dialog">
              <button
                type="submit"
                className="icon-btn"
                aria-label="Tutup rincian akurasi"
                autoFocus
              >
                <X size={18} aria-hidden="true" />
              </button>
            </form>
          </div>

          <div className="segmented-bar" role="tablist" aria-label="Kategori metadata peta">
            <button
              type="button"
              role="tab"
              aria-selected={accuracyTab === 'big'}
              className={`seg-btn ${accuracyTab === 'big' ? 'seg-btn-active' : ''}`}
              onClick={() => setAccuracyTab('big')}
            >
              Uji Ketelitian GCP / ICP
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={accuracyTab === 'sensor'}
              className={`seg-btn ${accuracyTab === 'sensor' ? 'seg-btn-active' : ''}`}
              onClick={() => setAccuracyTab('sensor')}
            >
              Sensor & Model Elevasi
            </button>
          </div>

          {accuracyTab === 'big' ? (
            <dl className="kv-compact">
              <div>
                <dt>Titik Kontrol Tanah (GCP)</dt>
                <dd className="mono-num">RMSE Total {UAV_SURVEY_FACTS.akurasiGcp}</dd>
              </div>
              <div>
                <dt>Titik Uji Mandiri (ICP)</dt>
                <dd className="mono-num">RMSE Total {UAV_SURVEY_FACTS.akurasiIcp}</dd>
              </div>
              <div>
                <dt>Sistem Koordinat</dt>
                <dd>{UAV_SURVEY_FACTS.sistemKoordinat}</dd>
              </div>
              <div>
                <dt>Luas Cakupan Pemetaan</dt>
                <dd className="mono-num">{UAV_SURVEY_FACTS.luasCakupan}</dd>
              </div>
            </dl>
          ) : (
            <dl className="kv-compact">
              <div>
                <dt>Wahana & Kamera</dt>
                <dd>{UAV_SURVEY_FACTS.wahanaSensor}</dd>
              </div>
              <div>
                <dt>Jumlah Citra Udara</dt>
                <dd className="mono-num">{UAV_SURVEY_FACTS.jumlahFoto}</dd>
              </div>
              <div>
                <dt>Resolusi Tanah & Tinggi Terbang</dt>
                <dd className="mono-num">
                  {UAV_SURVEY_FACTS.resolusiTanah} pada tinggi {UAV_SURVEY_FACTS.tinggiTerbang}
                </dd>
              </div>
              <div>
                <dt>Kerapatan DEM</dt>
                <dd className="mono-num">{UAV_SURVEY_FACTS.kerapatanDem}</dd>
              </div>
            </dl>
          )}
        </div>
      </dialog>
    </div>
  )
}
