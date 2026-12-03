# AGENTS.md — webgiskemitir (WebGIS Kemitir Tangguh Bencana)

Frontend WebGIS berbasis **React 19 + Vite + TypeScript + Bun** untuk sistem pemantauan dan penanggulangan kekeringan Desa Kemitir (KKN).
Repo ini adalah klien web dari backend [`bekemitir`](https://github.com/bgsnr/bekemitir) dan berbagi 1 database serta 1 design system dengan aplikasi mobile Expo [`appgiskemitir`](https://github.com/bgsnr/appgiskemitir).

## Runtime & Commands (Bun)

Proyek ini memakai `bun.lock`. Gunakan `bun` / `bunx` (bukan npm/yarn/pnpm):

```bash
bun install
bun run dev
bun run build   # tsc -b + vite build
bun run lint
bun run format        # Prettier (.prettierrc.json); file *.md dikecualikan
bun run format:check
```

`bun run build`, `bun run lint`, dan `bun run format:check` wajib lolos sebelum tugas dianggap selesai.

TypeScript sengaja dikunci di `~6.0.3` (sama dengan `appgiskemitir`): TypeScript 7 (kompiler native Go) belum punya API pemrograman stabil, sehingga `typescript-eslint` belum bisa berjalan di atasnya. Jangan naikkan ke 7.x sebelum `typescript-eslint` resmi mendukungnya.

## Kontrak Backend (Single Source of Truth)

- **Base API:** `${import.meta.env.VITE_API_BASE_URL}/api/v1`
- **Dokumentasi OpenAPI 3.1:** `GET /api/v1/openapi.json` & `GET /api/v1/docs` (sumber di `../bekemitir/openapi.json`)
- **Jangan mengarang nama field JSON.** Selalu cocokkan dengan kontrak `openapi.json` dari `bekemitir`.
- **Envelope respons:** `{ success: boolean, data, error, meta }`.

## Autentikasi Web (Cookie `httpOnly`)

- Wajib kirim `credentials: 'include'` pada semua `fetch` ke `/api/v1/*`.
- **Dilarang** menyimpan JWT di `localStorage` atau `sessionStorage` di klien web.
- Login admin: `POST /api/v1/auth/login` dengan `{ username, password, clientType: 'web' }` (username, bukan email). Warga tidak login di web.
- `GET /api/v1/auth/me` saat aplikasi dibuka mengembalikan `401` bila pengunjung belum login. Ini normal (cek sesi), tidak memicu refresh, dan tidak perlu ditangani sebagai error.
- Saat `401`: panggil `POST /api/v1/auth/refresh` (cookie refresh dikirim otomatis oleh browser) lalu ulangi request.

## Peta 3D & Multi-Layer Overlay (Mapbox GL JS)

- Gunakan **Mapbox GL JS** (`mapbox-gl`) dengan token publik `import.meta.env.VITE_MAPBOX_ACCESS_TOKEN` (berawalan `pk.`, **dilarang** menaruh token rahasia `sk.` atau meng-commit `.env`).
- **Wajib Server-Driven:** Saat halaman peta dimuat, panggil:
  1. `GET /api/v1/map-config` → mengambil kamera default Desa Kemitir, konfigurasi **3D Terrain** (Opsi A default `mapbox://mapbox.mapbox-terrain-dem-v1`; otomatis beralih ke Opsi B bila Admin mengubahnya), daftar basemap Mapbox, `orthophoto`, `layerGroups`, `overlayPresets`, dan `designTokens`.
  2. `GET /api/v1/layers` → mengambil daftar seluruh layer spasial aktif beserta `tileUrlTemplate` (`.mvt`), `pmtilesUrl`, `styleConfig`, `groupCode`, `defaultOpacity`, dan `metadata`.
- **Dilarang** hardcode daftar layer atau memuat GeoJSON besar. Gunakan Vector Tiles MVT dari backend `bekemitir` (`type: 'vector'`, URL `/api/v1/tiles/:slug/{z}/{x}/{y}.mvt`).
- **Logo Mapbox wajib terlihat** (ToS): elemen mengambang di kiri bawah peta (mis. tombol Legenda) tidak boleh menutupi logo `mapboxgl-ctrl-logo`.
- **Wajib `maxzoom` (14–15) & `bounds` pada setiap Vector Source:** Pasang `minzoom: layer.minZoom`, `maxzoom: Math.min(layer.maxZoom, 14)` (maks `15` jika presisi persil), dan `bounds: layer.bbox` pada setiap source `vector` (termasuk `observations`). Mapbox GL JS melakukan *client-side overzooming* tajam hingga z22 tanpa mengirim request `.mvt` baru (z18 memicu 256× lebih banyak tile dibanding z14), sedangkan `bounds` mencegah banjir request tile kosong ke cakrawala saat kamera 3D miring (`pitch: 45°`). Backend mengembalikan `204 No Content` untuk tile kosong dan `Cache-Control` / `ETag` terpisah antara layer statis dan dinamis (`observations`).
- **Hemat Kuota Mapbox & ToS:**
  - Akun Mapbox proyek saat ini **tanpa kartu (demo access)**: batas **5.000 Map Load/bulan** untuk satu akun (semua pengunjung digabung). Bila terlampaui, semua API Mapbox mati untuk web *dan* app sampai bulan berikutnya. Angka free tier yang lebih besar hanya berlaku setelah kartu dipasang (lihat https://docs.mapbox.com/accounts/guides/signup/).
  - Pada akun demo, tile **`mapbox.satellite` ditolak `429`** (Raster Tiles API terkunci), sedangkan terrain `mapbox-terrain-dem-v1`, style, dan tile vektor tetap jalan. Karena itu basemap satelit memakai citra cadangan **Esri World Imagery** (source `kemitir-sat-fallback`, atribusi "Tiles © Esri") — jangan dihapus selama akun belum berkartu.
  - Mapbox GL JS v2/v3 dihitung per **Map Load** (setiap inisialisasi `new mapboxgl.Map(...)`, berlaku 1 sesi maks 12 jam; interaksi, zoom, ganti style tidak menambah hitungan), bukan per tile.
  - **Jaga 1 instance `mapboxgl.Map` tetap hidup** saat berpindah menu peta tematik (menu 2–8) atau panel/tab — hindari *unmount → remount* yang memicu Map Load baru, dan waspadai remount berulang saat *development* (HMR/StrictMode).
  - Ganti basemap dengan `map.setStyle(...)` pada instance yang sama (tidak menambah Map Load).
  - **Dilarang** mem-proxy atau men-cache tile basemap/terrain Mapbox di server sendiri (melanggar ToS Mapbox dan tidak menghemat Map Loads). Cache tile di backend `bekemitir` hanya untuk melindungi server/PostGIS kita sendiri.

## 11 Menu Utama WebGIS

1. Dashboard
2. Peta Dasar
3. Peta Ancaman Kekeringan
4. Peta Risiko Kekeringan
5. Sumber Air
6. Aksesibilitas
7. Peta Partisipatif *(harus bisa di-overlay & dibandingkan dengan Peta Ancaman)*
8. Prioritas Penanganan
9. Laporan Masyarakat
10. Edukasi / Informasi
11. Admin *(validasi masyarakat, upload GeoJSON via `POST /api/v1/layers/import-geojson`, kelola layer, dan skala ketinggian 3D via `PATCH /api/v1/map-config` — hanya `terrainExaggeration`)*

Konfigurasi raster (`.tif` → `.pmtiles`, pendaftaran layer raster, sumber terrain DTM, key orthofoto) adalah urusan **developer** lewat Postman / `/api/v1/docs` ke backend. **Jangan** menambahkan form upload `.tif`/`.pmtiles` atau isian key/URL `.pmtiles` di web. Storage memakai **RustFS** (bukan Cloudflare R2).

Halaman peta tematik (menu 2–8) wajib memakai **1 komponen peta multi-layer yang sama** dengan preset layer awal berbeda.

## Design System Bersama

Gunakan token warna dan tipografi dari [src/design-tokens.json](src/design-tokens.json) (identik dengan `bekemitir/docs/design-tokens.json` dan `data.designTokens` dari `GET /api/v1/map-config`) agar identitas visual konsisten dengan `appgiskemitir`.
