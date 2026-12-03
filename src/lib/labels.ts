import type {
  DroughtSeverity,
  JenisKondisi,
  JenisSumberAir,
  KesesuaianAncaman,
  KondisiAir,
  ReportStatus,
  StatusValidasiPartisipatif,
} from './api'

export type ThematicMapMenuId =
  | 'peta-dasar'
  | 'ancaman'
  | 'risiko'
  | 'sumber-air'
  | 'aksesibilitas'
  | 'partisipatif'
  | 'prioritas'

export const SEVERITY_LABEL: Record<DroughtSeverity, string> = {
  normal: 'Normal',
  waspada: 'Waspada',
  siaga: 'Siaga',
  awas: 'Awas',
}

export const JENIS_KONDISI_LABEL: Record<JenisKondisi, string> = {
  air_sumur_berkurang: 'Air sumur surut',
  air_sumur_habis: 'Air sumur kering',
  sumber_air_kering: 'Mata air / tandon kering',
  gagal_panen: 'Lahan kekeringan',
  butuh_air_bersih: 'Butuh air bersih segera',
  lainnya: 'Kondisi kekeringan lain',
}

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  terkirim: 'Menunggu Verifikasi',
  diverifikasi: 'Terverifikasi',
  ditindaklanjuti: 'Ditindaklanjuti',
  selesai: 'Selesai',
  ditolak: 'Ditolak',
}

export const JENIS_SUMBER_AIR_LABEL: Record<JenisSumberAir, string> = {
  sumur_gali: 'Sumur Gali',
  sumur_bor: 'Sumur Bor',
  mata_air: 'Mata Air',
  embung: 'Embung',
  sungai: 'Sungai',
  tandon_pah: 'Tandon Air',
  pdam_pamsimas: 'Pamsimas / PDAM',
}

export const KONDISI_AIR_LABEL: Record<KondisiAir, string> = {
  baik: 'Mengalir Baik',
  berkurang: 'Debit Turun',
  kering: 'Kering',
  rusak: 'Rusak',
}

export const VALIDASI_PARTISIPATIF_LABEL: Record<StatusValidasiPartisipatif, string> = {
  draf: 'Draf',
  menunggu_validasi: 'Menunggu',
  valid: 'Valid',
  perlu_revisi: 'Perlu Revisi',
  ditolak: 'Ditolak',
}

export const KESESUAIAN_LABEL: Record<
  KesesuaianAncaman,
  { short: string; badgeClass: string; panduan: string }
> = {
  sesuai: {
    short: 'Sesuai Ancaman',
    badgeClass: 'badge-ok',
    panduan: 'Sejalan dengan peta ancaman ilmiah.',
  },
  tidak_sesuai_underestimated: {
    short: 'Warga Lebih Terdampak',
    badgeClass: 'badge-danger',
    panduan: 'Dampak warga lebih tinggi dari peta ilmiah. Utamakan cek lokasi.',
  },
  tidak_sesuai_perlu_verifikasi: {
    short: 'Perlu Cek Lapangan',
    badgeClass: 'badge-warn',
    panduan: 'Ancaman tinggi tetapi dampak warga rendah. Cek cadangan air lokal.',
  },
}

export const PRIORITY_CLASS_META: Record<
  1 | 2 | 3 | 4,
  { label: string; short: string; badgeClass: string; ringkasan: string }
> = {
  1: {
    label: 'Prioritas 1 · Mendesak',
    short: 'Prioritas 1',
    badgeClass: 'badge-danger',
    ringkasan: 'Utamakan pengiriman tangki air bersih dan tandon darurat.',
  },
  2: {
    label: 'Prioritas 2 · Tinggi',
    short: 'Prioritas 2',
    badgeClass: 'badge-orange',
    ringkasan: 'Atur gilir air, perbaikan pipa, dan pantauan mingguan.',
  },
  3: {
    label: 'Prioritas 3 · Sedang',
    short: 'Prioritas 3',
    badgeClass: 'badge-warn',
    ringkasan: 'Siagakan cadangan air dusun dan hemat pemakaian air.',
  },
  4: {
    label: 'Prioritas 4 · Terkendali',
    short: 'Prioritas 4',
    badgeClass: 'badge-ok',
    ringkasan: 'Pasokan cukup, lanjutkan pemantauan rutin.',
  },
}

/** Data faktual Laporan Agisoft Metashape M3M Desa Kemitir (01 November 2026). */
export const UAV_SURVEY_FACTS = Object.freeze({
  tanggalLaporan: '01 November 2026',
  wahanaSensor: 'DJI Mavic 3 Multispectral (12,29 mm)',
  jumlahFoto: '7.607 foto (7.606 terkalibrasi)',
  tinggiTerbang: '168 m',
  resolusiTanah: '4,51 cm/piksel',
  luasCakupan: '12,4 km²',
  sistemKoordinat: 'DGN95 / UTM 49S (EPSG:23879) & WGS 84',
  kerapatanDem: '493 titik/m² (100 s/d 1.300 mdpl)',
  akurasiGcp: '0,81 cm (6 titik GCP)',
  akurasiIcp: '8,68 cm (12 titik ICP)',
  standarUji: 'Perka BIG No. 15 Tahun 2014',
})

export const MAP_MENU_META: Record<
  ThematicMapMenuId,
  {
    judul: string
    ringkas: string
  }
> = {
  'peta-dasar': {
    judul: 'Peta Dasar & Titik Kontrol',
    ringkas: 'Batas dusun, kontur 3D lereng, dan 18 titik ikat survei UAV.',
  },
  ancaman: {
    judul: 'Peta Ancaman Kekeringan',
    ringkas: 'Tingkat kerawanan fisik lahan berdasarkan lereng dan indeks vegetasi.',
  },
  risiko: {
    judul: 'Peta Risiko Kekeringan',
    ringkas: 'Gabungan tingkat ancaman dengan jumlah keluarga dan lahan terdampak.',
  },
  'sumber-air': {
    judul: 'Sumber Air Desa',
    ringkas: 'Lokasi mata air, sumur, embung, dan tandon beserta kondisi debit.',
  },
  aksesibilitas: {
    judul: 'Aksesibilitas Air & Jalan',
    ringkas: 'Kondisi jaringan jalan desa dan jarak dusun ke sumber air terdekat.',
  },
  partisipatif: {
    judul: 'Peta Partisipatif Warga',
    ringkas: 'Titik, jalur pipa, dan area terdampak kiriman lapangan dibanding peta ancaman.',
  },
  prioritas: {
    judul: 'Prioritas Penanganan',
    ringkas: 'Urutan dusun prioritas dari skor risiko, air, akses, dan partisipatif.',
  },
}

export const INSPECT_KEY_LABELS: Record<string, string> = {
  nama: 'Nama',
  name: 'Nama',
  id: 'Kode',
  kode: 'Kode',
  type: 'Tipe',
  jenis: 'Jenis',
  jenis_kondisi: 'Kondisi',
  severity: 'Tingkat',
  status: 'Status',
  status_kekeringan: 'Status Dusun',
  kondisi_terkini: 'Kondisi Air',
  kondisi_kemarau: 'Saat Kemarau',
  debit_lps: 'Debit (L/dtk)',
  debit: 'Debit (L/dtk)',
  jumlah_kk: 'Jumlah KK',
  kk_pengguna: 'KK Pengguna',
  kk_terdampak: 'KK Terdampak',
  kelas_prioritas: 'Kelas Prioritas',
  skor_prioritas: 'Skor Prioritas',
  kesesuaian: 'Kesesuaian Peta',
  kategori: 'Kategori',
  dampak: 'Dampak Warga',
  keterangan: 'Keterangan',
  elevation_m: 'Elevasi (m)',
  easting_utm: 'UTM X (m)',
  northing_utm: 'UTM Y (m)',
  delta_2d_m: 'Residu 2D (m)',
  delta_z_m: 'Residu Z (m)',
  kelas: 'Kelas',
}
