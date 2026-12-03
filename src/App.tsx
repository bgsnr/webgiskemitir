import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Compass,
  Droplets,
  FileText,
  Flame,
  LayoutDashboard,
  ListOrdered,
  Map as MapIcon,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react'
import tokens from './design-tokens.json'
import { AdminWorkspace } from './components/AdminWorkspace'
import { MapWorkspace, type LayerState } from './components/MapWorkspace'
import { DYNAMIC_BUILTIN_LAYERS } from './lib/dynamicLayers'
import { DashboardView, EducationView, ReportsView } from './components/OverviewAndOpsViews'
import {
  api,
  type AccessibilityOverview,
  type ArticleSummary,
  type AuthUser,
  type DashboardOverview,
  type DusunConcordanceItem,
  type MapConfig,
  type ParticipatoryCategory,
  type ParticipatoryFeatureItem,
  type PriorityOverview,
  type PublicReport,
  type SpatialLayer,
  type WaterSourceItem,
} from './lib/api'
import type { ThematicMapMenuId } from './lib/labels'

export type MenuId = 'dashboard' | ThematicMapMenuId | 'laporan' | 'edukasi' | 'admin'

interface MenuItem {
  id: MenuId
  label: string
  section: 'Utama' | 'Peta Desa' | 'Layanan'
  isMap: boolean
  icon: typeof MapIcon
}

const MENUS: readonly MenuItem[] = [
  { id: 'dashboard', label: 'Dashboard', section: 'Utama', isMap: false, icon: LayoutDashboard },
  { id: 'peta-dasar', label: 'Peta Dasar', section: 'Peta Desa', isMap: true, icon: MapIcon },
  {
    id: 'ancaman',
    label: 'Ancaman Kekeringan',
    section: 'Peta Desa',
    isMap: true,
    icon: Flame,
  },
  {
    id: 'risiko',
    label: 'Risiko Kekeringan',
    section: 'Peta Desa',
    isMap: true,
    icon: AlertTriangle,
  },
  {
    id: 'sumber-air',
    label: 'Sumber Air',
    section: 'Peta Desa',
    isMap: true,
    icon: Droplets,
  },
  {
    id: 'aksesibilitas',
    label: 'Aksesibilitas',
    section: 'Peta Desa',
    isMap: true,
    icon: Compass,
  },
  {
    id: 'partisipatif',
    label: 'Peta Partisipatif',
    section: 'Peta Desa',
    isMap: true,
    icon: Users,
  },
  {
    id: 'prioritas',
    label: 'Prioritas Penanganan',
    section: 'Peta Desa',
    isMap: true,
    icon: ListOrdered,
  },
  { id: 'laporan', label: 'Laporan Masyarakat', section: 'Layanan', isMap: false, icon: FileText },
  { id: 'edukasi', label: 'Edukasi & Informasi', section: 'Layanan', isMap: false, icon: BookOpen },
  { id: 'admin', label: 'Admin Desa', section: 'Layanan', isMap: false, icon: Settings },
]

function getRenderedScheme(): 'light' | 'dark' {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  if (meta?.content === 'dark') return 'dark'
  if (meta?.content === 'light') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function App() {
  const [activeMenu, setActiveMenu] = useState<MenuId>('dashboard')
  // Menu peta terakhir; MapWorkspace tetap terpasang setelah dibuka sekali (1 Map Load per sesi)
  const [lastMapMenu, setLastMapMenu] = useState<ThematicMapMenuId | null>(null)
  const [scheme, setScheme] = useState<'light' | 'dark'>(() =>
    typeof window !== 'undefined' ? getRenderedScheme() : 'light'
  )
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const mobileDialogRef = useRef<HTMLDialogElement | null>(null)

  const [mapConfig, setMapConfig] = useState<MapConfig | null>(null)
  const [layers, setLayers] = useState<SpatialLayer[]>([])
  const [dashboard, setDashboard] = useState<DashboardOverview | null>(null)
  const [reports, setReports] = useState<PublicReport[]>([])
  const [reportsLoading, setReportsLoading] = useState(true)
  const [reportsError, setReportsError] = useState<string | null>(null)
  const [severityFilter, setSeverityFilter] = useState('all')

  const [waterSources, setWaterSources] = useState<WaterSourceItem[]>([])
  const [accessibility, setAccessibility] = useState<AccessibilityOverview | null>(null)
  const [participatoryCategories, setParticipatoryCategories] = useState<ParticipatoryCategory[]>(
    []
  )
  const [participatoryItems, setParticipatoryItems] = useState<ParticipatoryFeatureItem[]>([])
  const [concordancePerDusun, setConcordancePerDusun] = useState<DusunConcordanceItem[]>([])
  const [priorityOverview, setPriorityOverview] = useState<PriorityOverview | null>(null)

  const [articles, setArticles] = useState<ArticleSummary[]>([])
  const [articlesLoading, setArticlesLoading] = useState(true)
  const [articlesError, setArticlesError] = useState<string | null>(null)

  const [user, setUser] = useState<AuthUser | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [layerState, setLayerState] = useState<Record<string, LayerState>>({
    'prioritas-dusun': { visible: false, opacity: 0.55, order: 20 },
    'jalan-desa': { visible: false, opacity: 0.9, order: 50 },
    partisipatif: { visible: true, opacity: 0.9, order: 75 },
    'sumber-air': { visible: true, opacity: 1, order: 85 },
    laporan: { visible: true, opacity: 1, order: 95 },
  })
  const [activePresetSlug, setActivePresetSlug] = useState<string | null>(null)
  const [focusCoord, setFocusCoord] = useState<{
    lng: number
    lat: number
    zoom?: number
    seq?: number
  } | null>(null)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setScheme(getRenderedScheme())
    mq.addEventListener('change', onChange)
    window.addEventListener('storage', onChange)
    return () => {
      mq.removeEventListener('change', onChange)
      window.removeEventListener('storage', onChange)
    }
  }, [])

  const toggleColorScheme = () => {
    const current = getRenderedScheme()
    const target: 'light' | 'dark' = current === 'light' ? 'dark' : 'light'
    const sysPref: 'light' | 'dark' = window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
    try {
      if (target === sysPref) {
        localStorage.removeItem('color-scheme')
        if (meta) meta.content = 'light dark'
      } else {
        localStorage.setItem('color-scheme', target)
        if (meta) meta.content = target
      }
    } catch {
      if (meta) meta.content = target
    }
    setScheme(target)
  }

  useEffect(() => {
    const dlg = mobileDialogRef.current
    if (!dlg) return
    if (mobileNavOpen && !dlg.open) dlg.showModal()
    else if (!mobileNavOpen && dlg.open) dlg.close()
  }, [mobileNavOpen])

  useEffect(() => {
    const dlg = mobileDialogRef.current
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

  const loadCoreData = useCallback(() => {
    Promise.all([
      api.getMapConfig(),
      api.getLayers(),
      api.getDashboard(),
      api.getPublicReports(),
      api.getWaterSources(),
      api.getAccessibility(),
      api.getParticipatoryCategories(),
      api.getPublicParticipatory(),
      api.getPriorities(),
      api.getArticles(),
    ])
      .then(([cfg, layerRes, dash, repRes, wsRes, accRes, catRes, partRes, prioRes, artRes]) => {
        setLoadError(null)
        setMapConfig(cfg)
        setLayers(layerRes.items)
        setDashboard(dash)
        setReports(repRes.items)
        setReportsError(null)
        setReportsLoading(false)
        setWaterSources(wsRes.items)
        setAccessibility(accRes)
        setParticipatoryCategories(catRes.items)
        setParticipatoryItems(partRes.items)
        setConcordancePerDusun(partRes.concordancePerDusun)
        setPriorityOverview(prioRes)
        setArticles(artRes.items)
        setArticlesError(null)
        setArticlesLoading(false)

        setLayerState((prev) => {
          const next: Record<string, LayerState> = { ...prev }
          for (const b of DYNAMIC_BUILTIN_LAYERS) {
            next[b.slug] = prev[b.slug] ?? {
              visible: b.slug !== 'prioritas-dusun' && b.slug !== 'jalan-desa',
              opacity: b.defaultOpacity,
              order: b.displayOrder,
            }
          }
          layerRes.items.forEach((l, idx) => {
            next[l.slug] = prev[l.slug] ?? {
              visible: true,
              opacity: l.defaultOpacity,
              order: l.displayOrder || 30 + idx * 5,
            }
          })
          return next
        })
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : 'Gagal terhubung ke server.'
        setLoadError(message)
        setReportsError(message)
        setArticlesError(message)
        setReportsLoading(false)
        setArticlesLoading(false)
      })
  }, [])

  useEffect(() => {
    loadCoreData()
    api
      .getMe()
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
  }, [loadCoreData])

  const handleSeverityFilter = async (sev: string) => {
    setSeverityFilter(sev)
    setReportsLoading(true)
    try {
      const res = await api.getPublicReports(sev)
      setReports(res.items)
      setReportsError(null)
    } catch (err) {
      setReportsError(err instanceof Error ? err.message : 'Gagal menyaring laporan.')
    } finally {
      setReportsLoading(false)
    }
  }

  const handleApplyPreset = (presetSlug: string) => {
    if (!mapConfig) return
    const preset = mapConfig.overlayPresets.find((p) => p.slug === presetSlug)
    if (!preset) return
    setActivePresetSlug(presetSlug)

    const presetSlugs = new Map(preset.layersConfig.map((c) => [c.layerSlug, c.opacity]))
    setLayerState((prev) => {
      const next: Record<string, LayerState> = { ...prev }
      const knownSlugs = Object.keys(next)
      const anyMatched = knownSlugs.some((s) => presetSlugs.has(s))

      for (const slug of knownSlugs) {
        if (presetSlugs.has(slug)) {
          next[slug] = {
            ...next[slug],
            visible: true,
            opacity: presetSlugs.get(slug) ?? 0.8,
          }
        } else if (anyMatched) {
          next[slug] = { ...next[slug], visible: false }
        }
      }
      return next
    })
  }

  const handleActivateComboOverlay = () => {
    setActivePresetSlug('combo-4-layer')
    setLayerState((prev) => {
      const next: Record<string, LayerState> = { ...prev }
      for (const slug of Object.keys(next)) {
        const isCoreCombo =
          slug === 'batas-dusun-kemitir' ||
          slug === 'sumber-air' ||
          slug === 'partisipatif' ||
          slug === 'laporan' ||
          /ancaman|keterpaparan|risiko/i.test(slug)
        next[slug] = {
          ...next[slug],
          visible: isCoreCombo,
          opacity: slug === 'batas-dusun-kemitir' ? 0.55 : (next[slug]?.opacity ?? 0.9),
        }
      }
      return next
    })
  }

  const ensureLayerVisible = (slug: string) => {
    setLayerState((prev) => ({
      ...prev,
      [slug]: {
        visible: true,
        opacity: prev[slug]?.opacity ?? 0.85,
        order: prev[slug]?.order ?? 60,
      },
    }))
  }

  const handleSelectMenu = (id: MenuId) => {
    setActiveMenu(id)
    setMobileNavOpen(false)
    if (id === 'sumber-air') ensureLayerVisible('sumber-air')
    else if (id === 'aksesibilitas') ensureLayerVisible('jalan-desa')
    else if (id === 'partisipatif') ensureLayerVisible('partisipatif')
    else if (id === 'prioritas') ensureLayerVisible('prioritas-dusun')
  }

  const handleMoveLayerOrder = (slug: string, direction: 'up' | 'down') => {
    setLayerState((prev) => {
      const entries = Object.entries(prev).sort((a, b) => a[1].order - b[1].order)
      const idx = entries.findIndex(([k]) => k === slug)
      if (idx === -1) return prev
      const swapIdx = direction === 'up' ? idx + 1 : idx - 1
      if (swapIdx < 0 || swapIdx >= entries.length) return prev

      const next: Record<string, LayerState> = { ...prev }
      const ordCurrent = entries[idx]![1].order
      const ordTarget = entries[swapIdx]![1].order
      next[entries[idx]![0]] = {
        ...entries[idx]![1],
        order: ordCurrent === ordTarget ? ordTarget + (direction === 'up' ? 1 : -1) : ordTarget,
      }
      next[entries[swapIdx]![0]] = { ...entries[swapIdx]![1], order: ordCurrent }
      return next
    })
  }

  const handleFlyTo = (lng: number, lat: number, zoom = 16) => {
    setFocusCoord({ lng, lat, zoom, seq: Date.now() })
  }

  const currentMenu = MENUS.find((m) => m.id === activeMenu) ?? MENUS[0]!
  if (currentMenu.isMap && lastMapMenu !== currentMenu.id) {
    setLastMapMenu(currentMenu.id as ThematicMapMenuId)
  }
  const mapMenuId = currentMenu.isMap ? (currentMenu.id as ThematicMapMenuId) : lastMapMenu
  const sections: MenuItem['section'][] = ['Utama', 'Peta Desa', 'Layanan']

  const renderMenuButtons = () =>
    sections.map((section) => (
      <div key={section} className="nav-group">
        <div className="nav-group-label">{section}</div>
        {MENUS.filter((m) => m.section === section).map((item) => {
          const Icon = item.icon
          const active = activeMenu === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${active ? 'nav-item-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => handleSelectMenu(item.id)}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>
    ))

  return (
    <div className="app-shell">
      <header className="top">
        <div className="top-left">
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Buka menu navigasi"
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu size={20} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="brand-btn"
            onClick={() => handleSelectMenu('dashboard')}
            aria-label={`${tokens.brand.appName}, kembali ke Dashboard`}
          >
            <img
              className="top-logo"
              src="/logo-kknt.png"
              alt="Logo KKN-T Desa Kemitir"
              width={40}
              height={40}
              fetchPriority="high"
            />
            <div className="brand-copy">
              <strong className="top-title">{tokens.brand.appName}</strong>
              <span className="top-sub">Desa Kemitir, Sumowono</span>
            </div>
          </button>
        </div>

        <div className="top-right">
          <button
            type="button"
            className="btn-primary top-report-btn"
            onClick={() => handleSelectMenu('laporan')}
          >
            <Plus size={16} aria-hidden="true" />
            <span>Lapor Kondisi</span>
          </button>

          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleColorScheme}
            aria-label={scheme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          >
            {scheme === 'dark' ? (
              <>
                <Sun size={16} aria-hidden="true" />
                <span className="hide-on-phone">Terang</span>
              </>
            ) : (
              <>
                <Moon size={16} aria-hidden="true" />
                <span className="hide-on-phone">Gelap</span>
              </>
            )}
          </button>
        </div>
      </header>

      <dialog
        ref={mobileDialogRef}
        className="mobile-nav-dialog"
        aria-label="Menu Navigasi WebGIS"
        onClose={() => setMobileNavOpen(false)}
        {...({ closedby: 'any' } as Record<string, unknown>)}
      >
        <div className="mobile-nav-sheet">
          <div className="mobile-nav-head">
            <strong>Menu Navigasi</strong>
            <form method="dialog">
              <button
                type="submit"
                className="icon-btn icon-btn-ghost"
                aria-label="Tutup menu"
                autoFocus
              >
                <X size={18} aria-hidden="true" />
              </button>
            </form>
          </div>
          <nav className="nav-scroll" aria-label="Menu Mobile">
            {renderMenuButtons()}
          </nav>
        </div>
      </dialog>

      <div className="app-body">
        <nav className="sidebar" aria-label="Menu Utama">
          <div className="nav-scroll">{renderMenuButtons()}</div>

          <footer className="sidebar-footer-wrap">
            <div className="sidebar-footer">
              <span
                className={`status-dot ${loadError ? 'status-err' : 'status-ok'}`}
                aria-hidden="true"
              />
              <span>{loadError ? 'Database Terputus' : 'PostGIS Aktif'}</span>
            </div>
            <p className="sidebar-copyright">Pemdes Kemitir & KKN-T UNDIP 2026</p>
          </footer>
        </nav>

        <main className="workspace-main">
          {loadError && !mapConfig ? (
            <div className="token-empty-state">
              <div className="token-empty-box">
                <h1>Server Data Belum Terhubung</h1>
                <p>{loadError}</p>
                <button type="button" className="btn-primary" onClick={loadCoreData}>
                  Hubungkan Ulang
                </button>
              </div>
            </div>
          ) : !mapConfig ? (
            <div className="token-empty-state">
              <span className="muted-line">Memuat data spasial Desa Kemitir...</span>
            </div>
          ) : (
            <>
              {mapMenuId && (
                <MapWorkspace
                  menuId={mapMenuId}
                  hidden={!currentMenu.isMap}
                  mapConfig={mapConfig}
                  layers={layers}
                  layerState={layerState}
                  activePresetSlug={activePresetSlug}
                  focusCoord={focusCoord}
                  waterSources={waterSources}
                  accessibility={accessibility}
                  participatoryCategories={participatoryCategories}
                  participatoryItems={participatoryItems}
                  concordancePerDusun={concordancePerDusun}
                  priorityOverview={priorityOverview}
                  reports={reports}
                  user={user}
                  onToggleLayer={(slug) =>
                    setLayerState((prev) => ({
                      ...prev,
                      [slug]: {
                        visible: !(prev[slug]?.visible ?? false),
                        opacity: prev[slug]?.opacity ?? 0.85,
                        order: prev[slug]?.order ?? 50,
                      },
                    }))
                  }
                  onEnsureLayerVisible={ensureLayerVisible}
                  onOpacityChange={(slug, opacity) =>
                    setLayerState((prev) => ({
                      ...prev,
                      [slug]: {
                        visible: prev[slug]?.visible ?? true,
                        opacity,
                        order: prev[slug]?.order ?? 50,
                      },
                    }))
                  }
                  onMoveLayerOrder={handleMoveLayerOrder}
                  onApplyPreset={handleApplyPreset}
                  onActivateComboOverlay={handleActivateComboOverlay}
                  onFlyTo={handleFlyTo}
                  onOpenMenu={(m) => handleSelectMenu(m)}
                  onPriorityUpdated={setPriorityOverview}
                />
              )}
              {currentMenu.isMap ? null : activeMenu === 'dashboard' ? (
                <DashboardView
                  dashboard={dashboard}
                  priorityOverview={priorityOverview}
                  layers={layers}
                  reports={reports}
                  reportsLoading={reportsLoading}
                  reportsError={reportsError}
                  articles={articles}
                  onNavigate={(m) => handleSelectMenu(m)}
                  onFocusMapCoord={(lng, lat, slug) => {
                    setActiveMenu('peta-dasar')
                    ensureLayerVisible(slug)
                    handleFlyTo(lng, lat, 16)
                  }}
                />
              ) : activeMenu === 'laporan' ? (
                <ReportsView
                  reports={reports}
                  loading={reportsLoading}
                  error={reportsError}
                  severityFilter={severityFilter}
                  user={user}
                  onFilterChange={handleSeverityFilter}
                  onFocusReport={(r) => {
                    setActiveMenu('peta-dasar')
                    ensureLayerVisible('laporan')
                    handleFlyTo(r.lng, r.lat, 16)
                  }}
                  onRefresh={loadCoreData}
                  onOpenAdmin={() => handleSelectMenu('admin')}
                />
              ) : activeMenu === 'edukasi' ? (
                <EducationView
                  articles={articles}
                  loading={articlesLoading}
                  error={articlesError}
                  onRefresh={loadCoreData}
                />
              ) : (
                <AdminWorkspace
                  user={user}
                  mapConfig={mapConfig}
                  layers={layers}
                  waterSources={waterSources}
                  participatoryCategories={participatoryCategories}
                  onAuthChange={setUser}
                  onConfigUpdated={setMapConfig}
                  onRefreshAll={loadCoreData}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  )
}
