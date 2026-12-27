/**
 * ============================================================================
 *  LAPORJALAN — FRONTEND LENGKAP (SIAP DISAMBUNGKAN KE SUPABASE)
 * ============================================================================
 *  Letak file di proyek Vite: src/App.jsx (pasangan dari src/index.css)
 *  Stack: React (Vite) + Leaflet.js (OpenStreetMap) + siap Supabase
 *
 *  Status saat ini:
 *  - Semua tampilan & alur 4 POV (Publik, Warga, Petugas, Admin) sudah jalan
 *    memakai data contoh sementara (MOCK_LAPORAN & MOCK_USERS).
 *  - Semua titik sambung backend ditandai `// TODO [SUPABASE]: ...` supaya
 *    saat waktunya masuk tahap database/auth/storage tinggal mengganti isi
 *    fungsi-fungsi itu saja.
 * ============================================================================
 */

import { useState, useEffect, useRef, useMemo } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// TODO [SUPABASE]: Aktifkan baris di bawah setelah `.env.local` & `schema.sql` siap
// import { supabase } from './lib/supabase'

// ----------------------------------------------------------------------------
// KONSTANTA REFERENSI (Menyesuaikan supabase/schema.sql)
// ----------------------------------------------------------------------------
const BUCKET_FOTO = 'foto-laporan'
const MAX_UPLOAD_MB = 5
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const DEFAULT_CENTER = [-7.7829, 110.3671] // Titik tengah Yogyakarta

const ROLES = {
  WARGA: 'warga',
  PETUGAS: 'petugas',
  ADMIN: 'admin',
}

const DAFTAR_STATUS = [
  'Menunggu',
  'Diverifikasi',
  'Diproses',
  'Selesai',
  'Ditolak',
]

const DAFTAR_KERUSAKAN = [
  'Lubang Kecil',
  'Lubang Besar / Dalam',
  'Jalan Retak / Amblas',
  'Aspal Mengelupas',
  'Drainase Rusak',
]

const STATUS_META = {
  Menunggu: { color: '#d97706', cls: 'badge-menunggu' },
  Diverifikasi: { color: '#2563eb', cls: 'badge-diverifikasi' },
  Diproses: { color: '#7c3aed', cls: 'badge-diproses' },
  Selesai: { color: '#16a34a', cls: 'badge-selesai' },
  Ditolak: { color: '#dc2626', cls: 'badge-ditolak' },
}

// ----------------------------------------------------------------------------
// HELPER: ILUSTRASI FOTO OFFLINE (SVG DATA URI) UNTUK DATA CONTOH
// ----------------------------------------------------------------------------
function buatIlustrasiJalan({ title, subtitle, bg1, bg2, accent, repaired = false }) {
  const roadSvg = repaired
    ? `
      <rect x="0" y="138" width="600" height="162" fill="#334155"/>
      <rect x="190" y="168" width="220" height="72" rx="14" fill="#1e293b" opacity="0.65"/>
      <rect x="200" y="178" width="200" height="52" rx="10" fill="#475569" opacity="0.7"/>
      <path d="M270 205 l18 18 l36 -38" stroke="#4ade80" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    `
    : `
      <rect x="0" y="138" width="600" height="162" fill="#334155"/>
      <ellipse cx="300" cy="212" rx="115" ry="38" fill="#0f172a"/>
      <ellipse cx="300" cy="216" rx="88" ry="26" fill="#1e293b"/>
      <path d="M188 205 L145 190 M220 242 L180 268 M395 198 L452 178 M365 245 L425 272" stroke="#0f172a" stroke-width="5" stroke-linecap="round"/>
      <polygon points="300,148 318,180 282,180" fill="${accent}"/>
      <rect x="298" y="160" width="4" height="10" rx="2" fill="#0f172a"/>
      <circle cx="300" cy="174" r="2.2" fill="#0f172a"/>
    `

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
      </defs>
      <rect width="600" height="145" fill="url(#sky)"/>
      <rect x="0" y="132" width="600" height="10" fill="#cbd5e1"/>
      ${roadSvg}
      <rect x="20" y="210" width="68" height="10" rx="3" fill="#f8fafc" opacity="0.55"/>
      <rect x="512" y="210" width="68" height="10" rx="3" fill="#f8fafc" opacity="0.55"/>
      <rect x="20" y="20" width="330" height="58" rx="10" fill="#0f172a" opacity="0.72"/>
      <text x="36" y="45" fill="#f8fafc" font-family="system-ui,sans-serif" font-size="18" font-weight="700">${title}</text>
      <text x="36" y="66" fill="#cbd5e1" font-family="system-ui,sans-serif" font-size="13">${subtitle}</text>
      <rect x="440" y="20" width="140" height="28" rx="14" fill="${accent}"/>
      <text x="510" y="39" text-anchor="middle" fill="#0f172a" font-family="system-ui,sans-serif" font-size="12" font-weight="700">${repaired ? 'SESUDAH' : 'DOKUMENTASI'}</text>
    </svg>
  `
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

// ----------------------------------------------------------------------------
// DATA CONTOH SEMENTARA (Nanti diganti data asli dari Supabase)
// ----------------------------------------------------------------------------
const MOCK_USERS = {
  warga: { id: 'user-warga-001', nama: 'Raka Pratama', email: 'raka@warga.demo', role: ROLES.WARGA, poin: 45 },
  petugas: { id: 'user-petugas-001', nama: 'Budi Santoso', email: 'budi@petugas.demo', role: ROLES.PETUGAS, poin: 0 },
  admin: { id: 'user-admin-001', nama: 'Nadia Kusuma', email: 'nadia@admin.demo', role: ROLES.ADMIN, poin: 0 },
}

const MOCK_PROFILES_LIST = [
  MOCK_USERS.warga,
  { id: 'user-warga-002', nama: 'Sinta Wijaya', email: 'sinta@warga.demo', role: ROLES.WARGA, poin: 30 },
  { id: 'user-warga-003', nama: 'Dimas Saputra', email: 'dimas@warga.demo', role: ROLES.WARGA, poin: 15 },
  MOCK_USERS.petugas,
  MOCK_USERS.admin,
]

const MOCK_LAPORAN = [
  {
    id: 'lap-001',
    user_id: 'user-warga-001',
    pelapor_nama: 'Raka Pratama',
    nama_jalan: 'Jl. Malioboro No. 42',
    jenis_kerusakan: 'Lubang Besar / Dalam',
    deskripsi: 'Lubang cukup dalam di lajur kiri dekat perempatan. Saat hujan tertutup genangan air sehingga rawan membuat pengendara motor oleng.',
    latitude: -7.7928,
    longitude: 110.3658,
    foto_url: buatIlustrasiJalan({ title: 'Jl. Malioboro No. 42', subtitle: 'Lubang Besar / Dalam • Lajur Kiri', bg1: '#94a3b8', bg2: '#e2e8f0', accent: '#f59e0b' }),
    status: 'Menunggu',
    catatan_petugas: '',
    foto_selesai_url: '',
    created_at: '2026-12-22T02:30:00Z',
    updated_at: '2026-12-22T02:30:00Z',
  },
  {
    id: 'lap-002',
    user_id: 'user-warga-002',
    pelapor_nama: 'Sinta Wijaya',
    nama_jalan: 'Jl. Kaliurang KM 5',
    jenis_kerusakan: 'Jalan Retak / Amblas',
    deskripsi: 'Permukaan aspal turun sekitar 8 cm sepanjang 3 meter tepat di depan halte bus, menyebabkan kendaraan melambat mendadak.',
    latitude: -7.7623,
    longitude: 110.3812,
    foto_url: buatIlustrasiJalan({ title: 'Jl. Kaliurang KM 5', subtitle: 'Jalan Retak / Amblas • Depan Halte', bg1: '#a5b4fc', bg2: '#e0e7ff', accent: '#a78bfa' }),
    status: 'Diproses',
    catatan_petugas: 'Tim lapangan sedang memotong bagian aspal amblas dan menyiapkan penambalan hotmix.',
    foto_selesai_url: '',
    created_at: '2026-12-21T08:15:00Z',
    updated_at: '2026-12-22T01:40:00Z',
  },
  {
    id: 'lap-003',
    user_id: 'user-warga-003',
    pelapor_nama: 'Dimas Saputra',
    nama_jalan: 'Jl. Affandi (Gejayan)',
    jenis_kerusakan: 'Aspal Mengelupas',
    deskripsi: 'Lapisan atas aspal terkelupas dan kerikil berserakan di tikungan arah selatan, licin untuk sepeda motor saat malam.',
    latitude: -7.7751,
    longitude: 110.3894,
    foto_url: buatIlustrasiJalan({ title: 'Jl. Affandi (Gejayan)', subtitle: 'Aspal Mengelupas • Arah Selatan', bg1: '#93c5fd', bg2: '#dbeafe', accent: '#60a5fa' }),
    status: 'Diverifikasi',
    catatan_petugas: 'Laporan valid. Dijadwalkan penanganan pada shift perbaikan besok pagi.',
    foto_selesai_url: '',
    created_at: '2026-12-20T14:20:00Z',
    updated_at: '2026-12-21T04:10:00Z',
  },
  {
    id: 'lap-004',
    user_id: 'user-warga-001',
    pelapor_nama: 'Raka Pratama',
    nama_jalan: 'Jl. Ring Road Utara (Kentungan)',
    jenis_kerusakan: 'Drainase Rusak',
    deskripsi: 'Grill penutup selokan di sisi bahu jalan patah dan menyebabkan air meluap ke aspal setiap hujan deras.',
    latitude: -7.7564,
    longitude: 110.3745,
    foto_url: buatIlustrasiJalan({ title: 'Ring Road Utara', subtitle: 'Drainase Rusak • Penutup Patah', bg1: '#86efac', bg2: '#dcfce7', accent: '#f59e0b' }),
    status: 'Selesai',
    catatan_petugas: 'Penutup drainase sudah diganti rangka besi baru dan saluran dibersihkan dari endapan.',
    foto_selesai_url: buatIlustrasiJalan({ title: 'Ring Road Utara', subtitle: 'Drainase & Bahu Jalan Sudah Normal', bg1: '#bbf7d0', bg2: '#f0fdf4', accent: '#4ade80', repaired: true }),
    created_at: '2026-12-18T06:00:00Z',
    updated_at: '2026-12-20T09:50:00Z',
  },
  {
    id: 'lap-005',
    user_id: 'user-warga-002',
    pelapor_nama: 'Sinta Wijaya',
    nama_jalan: 'Jl. Magelang KM 4',
    jenis_kerusakan: 'Lubang Kecil',
    deskripsi: 'Laporan lubang kecil di depan kompleks ruko sisi timur.',
    latitude: -7.7689,
    longitude: 110.3542,
    foto_url: buatIlustrasiJalan({ title: 'Jl. Magelang KM 4', subtitle: 'Lubang Kecil • Sisi Timur', bg1: '#fca5a5', bg2: '#fee2e2', accent: '#f87171' }),
    status: 'Ditolak',
    catatan_petugas: 'Duplikat dari laporan lain dan berada di area parkir privat (di luar ruas jalan umum).',
    foto_selesai_url: '',
    created_at: '2026-12-19T11:05:00Z',
    updated_at: '2026-12-19T15:25:00Z',
  },
]

// ----------------------------------------------------------------------------
// FUNGSI BANTU UMUM
// ----------------------------------------------------------------------------
function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatTanggal(isoString) {
  if (!isoString) return '-'
  return new Date(isoString).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function bacaFileKeDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'))
    reader.readAsDataURL(file)
  })
}

function buatIkonMarker(color, isActive = false) {
  const size = isActive ? 38 : 30
  return L.divIcon({
    className: '',
    html: `
      <svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 4px rgba(15,23,42,0.35));">
        <path d="M18 2C11.37 2 6 7.37 6 14c0 8.55 12 20 12 20s12-11.45 12-20c0-6.63-5.37-12-12-12z" fill="${color}" stroke="#ffffff" stroke-width="${isActive ? 3 : 2}"/>
        <circle cx="18" cy="14" r="4.5" fill="#ffffff"/>
      </svg>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
  })
}

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.Menunggu
  return (
    <span className={`badge ${meta.cls}`}>
      <span className="badge-dot" />
      {status}
    </span>
  )
}

// ============================================================================
// KOMPONEN UTAMA APLIKASI
// ============================================================================
export default function App() {
  // --------------------------------------------------------------------------
  // BAGIAN 1: STATE
  // --------------------------------------------------------------------------
  const [profile, setProfile] = useState(null) // null = Publik, atau { id, nama, email, role, poin }
  const [halamanAktif, setHalamanAktif] = useState('peta') // 'peta' | 'login' | 'lapor' | 'petugas' | 'admin'

  const [daftarLaporan, setDaftarLaporan] = useState(MOCK_LAPORAN)
  const [laporanDipilih, setLaporanDipilih] = useState(null)
  const [modalDetail, setModalDetail] = useState(null)
  const [modalUpdate, setModalUpdate] = useState(null)
  const [modalHapus, setModalHapus] = useState(null)

  // Filter
  const [kataCari, setKataCari] = useState('')
  const [filterStatus, setFilterStatus] = useState('Semua')
  const [filterKerusakan, setFilterKerusakan] = useState('Semua')
  const [filterPetugasTab, setFilterPetugasTab] = useState('Aktif')

  // Form Auth
  const [modeAuth, setModeAuth] = useState('login')
  const [formAuth, setFormAuth] = useState({ nama: '', email: '', password: '' })

  // Form Laporan Warga
  const [formLaporan, setFormLaporan] = useState({
    nama_jalan: '',
    jenis_kerusakan: DAFTAR_KERUSAKAN[0],
    deskripsi: '',
    latitude: DEFAULT_CENTER[0].toFixed(5),
    longitude: DEFAULT_CENTER[1].toFixed(5),
  })
  const [fileFoto, setFileFoto] = useState(null)
  const [previewFoto, setPreviewFoto] = useState('')
  const [loadingGPS, setLoadingGPS] = useState(false)

  // Form Update Status (Petugas / Admin)
  const [formUpdate, setFormUpdate] = useState({
    status: 'Diverifikasi',
    catatan_petugas: '',
    fileFotoSelesai: null,
    previewFotoSelesai: '',
  })

  // Status UI & Notifikasi
  const [loading, setLoading] = useState(false)
  const [pesanError, setPesanError] = useState('')
  const [pesanSukses, setPesanSukses] = useState('')

  // Referensi wadah peta Leaflet
  const publicMapContainerRef = useRef(null)
  const publicMapRef = useRef(null)
  const publicMarkersRef = useRef(null)

  const pickerMapContainerRef = useRef(null)
  const pickerMapRef = useRef(null)
  const pickerMarkerRef = useRef(null)

  // Hak akses UI (keamanan asli nanti tetap dijaga RLS di database!)
  const roleAktif = profile?.role || null
  const adalahAdmin = roleAktif === ROLES.ADMIN
  const adalahPetugas = roleAktif === ROLES.PETUGAS
  const bisaKelola = adalahAdmin || adalahPetugas

  // --------------------------------------------------------------------------
  // DATA TURUNAN (Statistik & Daftar Terfilter)
  // --------------------------------------------------------------------------
  const statistik = useMemo(() => {
    const counts = { Total: daftarLaporan.length, Menunggu: 0, Diverifikasi: 0, Diproses: 0, Selesai: 0, Ditolak: 0 }
    const perKerusakan = {}
    for (const item of daftarLaporan) {
      if (counts[item.status] !== undefined) counts[item.status] += 1
      perKerusakan[item.jenis_kerusakan] = (perKerusakan[item.jenis_kerusakan] || 0) + 1
    }
    return { counts, perKerusakan }
  }, [daftarLaporan])

  const laporanTerfilter = useMemo(() => {
    const q = kataCari.trim().toLowerCase()
    return daftarLaporan.filter((item) => {
      const cocokStatus = filterStatus === 'Semua' || item.status === filterStatus
      const cocokKerusakan = filterKerusakan === 'Semua' || item.jenis_kerusakan === filterKerusakan
      const cocokCari =
        !q ||
        item.nama_jalan.toLowerCase().includes(q) ||
        (item.deskripsi || '').toLowerCase().includes(q) ||
        (item.pelapor_nama || '').toLowerCase().includes(q) ||
        item.jenis_kerusakan.toLowerCase().includes(q)
      return cocokStatus && cocokKerusakan && cocokCari
    })
  }, [daftarLaporan, kataCari, filterStatus, filterKerusakan])

  const laporanPetugasTerfilter = useMemo(() => {
    if (filterPetugasTab === 'Semua') return daftarLaporan
    if (filterPetugasTab === 'Selesai') {
      return daftarLaporan.filter((item) => item.status === 'Selesai' || item.status === 'Ditolak')
    }
    if (filterPetugasTab === 'Diproses') {
      return daftarLaporan.filter((item) => item.status === 'Diproses')
    }
    return daftarLaporan.filter((item) => item.status === 'Menunggu' || item.status === 'Diverifikasi')
  }, [daftarLaporan, filterPetugasTab])

  const laporanSaya = useMemo(() => {
    if (!profile) return []
    return daftarLaporan.filter((item) => item.user_id === profile.id)
  }, [daftarLaporan, profile])

  const filterSedangAktif = kataCari.trim() !== '' || filterStatus !== 'Semua' || filterKerusakan !== 'Semua'

  // --------------------------------------------------------------------------
  // HELPER UI
  // --------------------------------------------------------------------------
  function tutupSemuaModal() {
    setModalDetail(null)
    setModalUpdate(null)
    setModalHapus(null)
  }

  function tampilkanError(teks) {
    setPesanSukses('')
    setPesanError(teks)
  }

  function tampilkanSukses(teks) {
    setPesanError('')
    setPesanSukses(teks)
  }

  function resetFilter() {
    setKataCari('')
    setFilterStatus('Semua')
    setFilterKerusakan('Semua')
  }

  function pindahHalaman(target) {
    setPesanError('')
    setPesanSukses('')
    tutupSemuaModal()
    if (target === 'lapor' && !profile) {
      setModeAuth('login')
      setHalamanAktif('login')
      tampilkanError('Silakan masuk atau gunakan Mode Demo Warga terlebih dahulu untuk melapor.')
      return
    }
    setHalamanAktif(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // --------------------------------------------------------------------------
  // BAGIAN 2: INISIALISASI AWAL (Nanti untuk cek session Supabase)
  // --------------------------------------------------------------------------
  useEffect(() => {
    // TODO [SUPABASE]:
    // 1. Cek session -> supabase.auth.getSession() + ambilProfilUser(user.id)
    // 2. Listener -> supabase.auth.onAuthStateChange(...)
    // 3. Muat data -> ambilDaftarLaporan()
  }, [])

  // --------------------------------------------------------------------------
  // BAGIAN 3: AUTENTIKASI & ROLE (Mode Demo -> siap diganti Supabase Auth)
  // --------------------------------------------------------------------------
  function switchDemoPOV(pov) {
    tutupSemuaModal()
    setPesanError('')
    if (pov === 'publik') {
      setProfile(null)
      if (['lapor', 'petugas', 'admin'].includes(halamanAktif)) setHalamanAktif('peta')
      tampilkanSukses('Berpindah ke sudut pandang Publik (belum login).')
      return
    }
    const akun = MOCK_USERS[pov]
    if (!akun) return
    setProfile(akun)
    setHalamanAktif(pov === 'admin' ? 'admin' : pov === 'petugas' ? 'petugas' : 'lapor')
    tampilkanSukses(`Berpindah ke sudut pandang ${akun.nama} (${akun.role}).`)
  }

  async function handleDaftar(event) {
    event.preventDefault()
    const { nama, email, password } = formAuth
    if (!nama.trim() || !email.trim() || password.length < 6) {
      tampilkanError('Nama wajib diisi, email valid, dan password minimal 6 karakter.')
      return
    }
    setLoading(true)
    // TODO [SUPABASE]: await supabase.auth.signUp({ email, password, options: { data: { nama } } })
    const userBaru = {
      id: `user-warga-${Date.now()}`,
      nama: nama.trim(),
      email: email.trim(),
      role: ROLES.WARGA,
      poin: 0,
    }
    setProfile(userBaru)
    setFormAuth({ nama: '', email: '', password: '' })
    setHalamanAktif('peta')
    setLoading(false)
    tampilkanSukses(`Akun demo ${userBaru.nama} dibuat dengan role 'warga'.`)
  }

  async function handleLogin(event) {
    event.preventDefault()
    const { email, password } = formAuth
    if (!email.trim() || !password) {
      tampilkanError('Email dan password wajib diisi.')
      return
    }
    setLoading(true)
    // TODO [SUPABASE]: await supabase.auth.signInWithPassword({ email, password })
    const cocok = Object.values(MOCK_USERS).find((u) => u.email.toLowerCase() === email.trim().toLowerCase())
    const akunMasuk = cocok || {
      id: `user-warga-${Date.now()}`,
      nama: email.split('@')[0],
      email: email.trim(),
      role: ROLES.WARGA,
      poin: 10,
    }
    setProfile(akunMasuk)
    setFormAuth({ nama: '', email: '', password: '' })
    setHalamanAktif(akunMasuk.role === ROLES.ADMIN ? 'admin' : akunMasuk.role === ROLES.PETUGAS ? 'petugas' : 'peta')
    setLoading(false)
    tampilkanSukses(`Berhasil masuk sebagai ${akunMasuk.nama} (${akunMasuk.role}).`)
  }

  async function handleLogout() {
    // TODO [SUPABASE]: await supabase.auth.signOut()
    tutupSemuaModal()
    setProfile(null)
    setHalamanAktif('peta')
    tampilkanSukses('Kamu telah keluar dari akun.')
  }

  // --------------------------------------------------------------------------
  // BAGIAN 4: LAPORAN & UPLOAD FOTO (Siap disambung Storage & PostgreSQL)
  // --------------------------------------------------------------------------
  async function handlePilihFoto(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      tampilkanError('Format foto harus JPG, PNG, atau WebP.')
      return
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      tampilkanError(`Ukuran foto maksimal ${MAX_UPLOAD_MB} MB.`)
      return
    }
    try {
      const dataUrl = await bacaFileKeDataUrl(file)
      setFileFoto(file)
      setPreviewFoto(dataUrl)
      setPesanError('')
    } catch (err) {
      tampilkanError(err.message)
    }
  }

  async function uploadFotoLaporan(file, userId) {
    // TODO [SUPABASE]: Upload file asli ke bucket `${BUCKET_FOTO}` dengan path wajib `${userId}/...`
    // const path = `${userId}/${Date.now()}-${file.name}`
    // await supabase.storage.from(BUCKET_FOTO).upload(path, file)
    // const { data } = supabase.storage.from(BUCKET_FOTO).getPublicUrl(path)
    // return data.publicUrl
    void userId
    return previewFoto || (await bacaFileKeDataUrl(file))
  }

  async function handleKirimLaporan(event) {
    event.preventDefault()
    if (!profile) {
      tampilkanError('Harap masuk terlebih dahulu untuk mengirim laporan.')
      return
    }
    if (!formLaporan.nama_jalan.trim()) {
      tampilkanError('Nama jalan wajib diisi.')
      return
    }
    const lat = Number(formLaporan.latitude)
    const lng = Number(formLaporan.longitude)
    if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      tampilkanError('Koordinat latitude/longitude belum valid. Klik peta atau tombol GPS.')
      return
    }
    if (!fileFoto) {
      tampilkanError('Mohon lampirkan minimal 1 foto dokumentasi kerusakan.')
      return
    }

    setLoading(true)
    const fotoUrl = await uploadFotoLaporan(fileFoto, profile.id)
    const sekarang = new Date().toISOString()

    // TODO [SUPABASE]: await supabase.from('laporan').insert({ user_id, nama_jalan, ... })
    const laporanBaru = {
      id: `lap-${Date.now()}`,
      user_id: profile.id,
      pelapor_nama: profile.nama,
      nama_jalan: formLaporan.nama_jalan.trim(),
      jenis_kerusakan: formLaporan.jenis_kerusakan,
      deskripsi: formLaporan.deskripsi.trim(),
      latitude: lat,
      longitude: lng,
      foto_url: fotoUrl,
      status: 'Menunggu',
      catatan_petugas: '',
      foto_selesai_url: '',
      created_at: sekarang,
      updated_at: sekarang,
    }

    setDaftarLaporan((prev) => [laporanBaru, ...prev])
    setProfile((prev) => (prev ? { ...prev, poin: (prev.poin || 0) + 5 } : prev))
    setFormLaporan({
      nama_jalan: '',
      jenis_kerusakan: DAFTAR_KERUSAKAN[0],
      deskripsi: '',
      latitude: DEFAULT_CENTER[0].toFixed(5),
      longitude: DEFAULT_CENTER[1].toFixed(5),
    })
    setFileFoto(null)
    setPreviewFoto('')
    resetFilter()
    setLaporanDipilih(laporanBaru.id)
    setHalamanAktif('peta')
    setLoading(false)
    tampilkanSukses('Laporan berhasil ditambahkan ke daftar sementara (mode frontend)!')
  }

  function bukaModalUpdate(laporan) {
    setModalUpdate(laporan)
    setFormUpdate({
      status: laporan.status,
      catatan_petugas: laporan.catatan_petugas || '',
      fileFotoSelesai: null,
      previewFotoSelesai: laporan.foto_selesai_url || '',
    })
  }

  async function handlePilihFotoSelesai(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      tampilkanError('Format foto bukti harus JPG, PNG, atau WebP.')
      return
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      tampilkanError(`Ukuran foto bukti maksimal ${MAX_UPLOAD_MB} MB.`)
      return
    }
    try {
      const dataUrl = await bacaFileKeDataUrl(file)
      setFormUpdate((prev) => ({ ...prev, fileFotoSelesai: file, previewFotoSelesai: dataUrl }))
    } catch (err) {
      tampilkanError(err.message)
    }
  }

  async function handleUpdateStatus(event) {
    event.preventDefault()
    if (!modalUpdate || !bisaKelola) return
    setLoading(true)
    const fotoSelesaiUrl = formUpdate.fileFotoSelesai
      ? formUpdate.previewFotoSelesai
      : modalUpdate.foto_selesai_url

    // TODO [SUPABASE]: Upload foto selesai (jika ada) lalu update tabel `public.laporan`
    const waktuUpdate = new Date().toISOString()
    setDaftarLaporan((prev) =>
      prev.map((item) =>
        item.id === modalUpdate.id
          ? {
              ...item,
              status: formUpdate.status,
              catatan_petugas: formUpdate.catatan_petugas.trim(),
              foto_selesai_url: fotoSelesaiUrl,
              updated_at: waktuUpdate,
            }
          : item
      )
    )
    const namaJalan = modalUpdate.nama_jalan
    const statusBaru = formUpdate.status
    setModalUpdate(null)
    setLoading(false)
    tampilkanSukses(`Status laporan "${namaJalan}" diperbarui menjadi ${statusBaru}.`)
  }

  async function handleHapusLaporan(laporanId) {
    if (!adalahAdmin) return
    // TODO [SUPABASE]: await supabase.from('laporan').delete().eq('id', laporanId)
    setDaftarLaporan((prev) => prev.filter((item) => item.id !== laporanId))
    if (laporanDipilih === laporanId) setLaporanDipilih(null)
    tutupSemuaModal()
    tampilkanSukses('Laporan berhasil dihapus dari daftar sementara.')
  }

  // --------------------------------------------------------------------------
  // BAGIAN 5: GPS OTOMATIS & PETA LEAFLET.JS
  // --------------------------------------------------------------------------
  function ambilLokasiGPS() {
    if (!('geolocation' in navigator)) {
      tampilkanError('Browser kamu tidak mendukung fitur GPS (Geolocation).')
      return
    }
    setLoadingGPS(true)
    navigator.geolocation.getCurrentPosition(
      (posisi) => {
        const lat = posisi.coords.latitude.toFixed(5)
        const lng = posisi.coords.longitude.toFixed(5)
        setFormLaporan((prev) => ({ ...prev, latitude: lat, longitude: lng }))
        setLoadingGPS(false)
        tampilkanSukses(`Koordinat GPS berhasil diambil: ${lat}, ${lng}`)
      },
      () => {
        setLoadingGPS(false)
        tampilkanError('Izin lokasi ditolak atau tidak tersedia. Kamu tetap bisa klik titik langsung di peta.')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  // 5A. Inisialisasi Peta Publik
  useEffect(() => {
    if (halamanAktif !== 'peta' || !publicMapContainerRef.current) return
    const map = L.map(publicMapContainerRef.current, { center: DEFAULT_CENTER, zoom: 13 })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)
    const markersGroup = L.layerGroup().addTo(map)
    publicMapRef.current = map
    publicMarkersRef.current = markersGroup
    const timer = setTimeout(() => map.invalidateSize(), 120)
    return () => {
      clearTimeout(timer)
      map.remove()
      publicMapRef.current = null
      publicMarkersRef.current = null
    }
  }, [halamanAktif])

  // 5B. Perbarui Pin Marker di Peta Publik
  useEffect(() => {
    const map = publicMapRef.current
    const group = publicMarkersRef.current
    if (halamanAktif !== 'peta' || !map || !group) return
    group.clearLayers()

    laporanTerfilter.forEach((item) => {
      const meta = STATUS_META[item.status] || STATUS_META.Menunggu
      const marker = L.marker([item.latitude, item.longitude], {
        icon: buatIkonMarker(meta.color, item.id === laporanDipilih),
      })

      const popupContainer = document.createElement('div')
      popupContainer.style.minWidth = '195px'
      popupContainer.innerHTML = `
        <div class="popup-title">${escapeHtml(item.nama_jalan)}</div>
        <div class="popup-sub">${escapeHtml(item.jenis_kerusakan)} &bull; <strong>${escapeHtml(item.status)}</strong></div>
        <div style="font-size:0.75rem;color:#64748b;">Pelapor: ${escapeHtml(item.pelapor_nama || 'Warga')}</div>
      `
      const detailBtn = document.createElement('button')
      detailBtn.type = 'button'
      detailBtn.className = 'popup-btn'
      detailBtn.textContent = 'Lihat Detail'
      detailBtn.addEventListener('click', () => setModalDetail(item))
      popupContainer.appendChild(detailBtn)

      marker.bindPopup(popupContainer)
      marker.on('click', () => setLaporanDipilih(item.id))
      marker.addTo(group)
    })

    if (laporanDipilih) {
      const target = laporanTerfilter.find((item) => item.id === laporanDipilih)
      if (target) map.flyTo([target.latitude, target.longitude], 15, { duration: 0.6 })
    }
  }, [halamanAktif, laporanTerfilter, laporanDipilih])

  // 5C. Inisialisasi Peta Pemilih Koordinat (Form Warga)
  useEffect(() => {
    if (halamanAktif !== 'lapor' || !profile || !pickerMapContainerRef.current) return
    const initLat = Number(formLaporan.latitude) || DEFAULT_CENTER[0]
    const initLng = Number(formLaporan.longitude) || DEFAULT_CENTER[1]
    const map = L.map(pickerMapContainerRef.current, { center: [initLat, initLng], zoom: 14 })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)
    const marker = L.marker([initLat, initLng], { icon: buatIkonMarker('#f59e0b', true) }).addTo(map)
    map.on('click', (e) => {
      setFormLaporan((prev) => ({
        ...prev,
        latitude: e.latlng.lat.toFixed(5),
        longitude: e.latlng.lng.toFixed(5),
      }))
    })
    pickerMapRef.current = map
    pickerMarkerRef.current = marker
    const timer = setTimeout(() => map.invalidateSize(), 120)
    return () => {
      clearTimeout(timer)
      map.remove()
      pickerMapRef.current = null
      pickerMarkerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [halamanAktif, profile?.id])

  // Sinkronkan pin picker saat GPS / input manual berubah
  useEffect(() => {
    const map = pickerMapRef.current
    const marker = pickerMarkerRef.current
    if (halamanAktif !== 'lapor' || !map || !marker) return
    const lat = Number(formLaporan.latitude)
    const lng = Number(formLaporan.longitude)
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      marker.setLatLng([lat, lng])
      map.panTo([lat, lng], { animate: true })
    }
  }, [halamanAktif, formLaporan.latitude, formLaporan.longitude])

  // --------------------------------------------------------------------------
  // BAGIAN 6: TAMPILAN / UI PER POV
  // --------------------------------------------------------------------------
  return (
    <div className="app-shell">
      {/* NAVBAR */}
      <header className="navbar">
        <div className="navbar-inner">
          <button type="button" className="brand" onClick={() => pindahHalaman('peta')}>
            <div className="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 64 64" fill="none">
                <path d="M32 8c-11.05 0-20 8.95-20 20 0 15 20 28 20 28s20-13 20-28c0-11.05-8.95-20-20-20z" fill="#f59e0b" />
                <circle cx="32" cy="28" r="8" fill="#0f172a" />
              </svg>
            </div>
            <div className="brand-text">
              <span className="brand-title">LaporJalan</span>
              <span className="brand-sub">Pelaporan Kerusakan Jalan</span>
            </div>
          </button>

          <nav className="nav-links" aria-label="Navigasi utama">
            <button type="button" className={`nav-btn ${halamanAktif === 'peta' ? 'active' : ''}`} onClick={() => pindahHalaman('peta')}>
              Peta Laporan
            </button>
            <button type="button" className={`nav-btn ${halamanAktif === 'lapor' ? 'active' : ''}`} onClick={() => pindahHalaman('lapor')}>
              Buat Laporan
            </button>
            {bisaKelola && (
              <button type="button" className={`nav-btn ${halamanAktif === 'petugas' ? 'active' : ''}`} onClick={() => pindahHalaman('petugas')}>
                Panel Petugas
              </button>
            )}
            {adalahAdmin && (
              <button type="button" className={`nav-btn ${halamanAktif === 'admin' ? 'active' : ''}`} onClick={() => pindahHalaman('admin')}>
                Panel Admin
              </button>
            )}
          </nav>

          <div className="nav-actions">
            {profile ? (
              <>
                <div className="user-pill">
                  <span className="user-name">{profile.nama}</span>
                  <span className={`role-chip ${profile.role}`}>{profile.role}</span>
                  {profile.role === ROLES.WARGA && (
                    <span style={{ color: '#fcd34d', fontWeight: 600 }}>{profile.poin} pt</span>
                  )}
                </div>
                <button type="button" className="btn btn-outline-light btn-sm" onClick={handleLogout}>
                  Keluar
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => pindahHalaman('login')}>
                Masuk / Daftar
              </button>
            )}
          </div>
        </div>
      </header>

      {/* STRIP SIMULASI POV (Sementara sebelum Supabase aktif) */}
      <div className="demo-strip">
        <div className="demo-strip-inner">
          <div className="demo-label">
            <span className="demo-badge">MODE PREVIEW FRONTEND</span>
            <span>Data contoh sementara di memori browser. Nanti diganti Auth &amp; Database <strong>Supabase</strong>.</span>
          </div>
          <div className="demo-switcher" role="group" aria-label="Pilih simulasi POV">
            <button type="button" className={`demo-btn ${!profile ? 'active' : ''}`} onClick={() => switchDemoPOV('publik')}>Publik</button>
            <button type="button" className={`demo-btn ${profile?.role === ROLES.WARGA ? 'active' : ''}`} onClick={() => switchDemoPOV('warga')}>Warga</button>
            <button type="button" className={`demo-btn ${profile?.role === ROLES.PETUGAS ? 'active' : ''}`} onClick={() => switchDemoPOV('petugas')}>Petugas</button>
            <button type="button" className={`demo-btn ${profile?.role === ROLES.ADMIN ? 'active' : ''}`} onClick={() => switchDemoPOV('admin')}>Admin</button>
          </div>
        </div>
      </div>

      {/* KONTEN UTAMA */}
      <main className="main-content">
        {pesanError && (
          <div className="toast error" role="alert">
            <span>{pesanError}</span>
            <button type="button" className="toast-close" onClick={() => setPesanError('')} aria-label="Tutup pesan">&times;</button>
          </div>
        )}
        {pesanSukses && (
          <div className="toast success" role="status">
            <span>{pesanSukses}</span>
            <button type="button" className="toast-close" onClick={() => setPesanSukses('')} aria-label="Tutup pesan">&times;</button>
          </div>
        )}

        {/* HALAMAN 1: PETA PUBLIK */}
        {halamanAktif === 'peta' && (
          <section>
            <div className="page-header">
              <div>
                <h1 className="page-title">Peta Laporan Kerusakan Jalan</h1>
                <p className="page-subtitle">Pantau sebaran titik lubang jalan, status perbaikan lapangan, dan laporkan kerusakan di sekitarmu.</p>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => pindahHalaman('lapor')}>
                + Laporkan Jalan Rusak
              </button>
            </div>

            <div className="stats-grid">
              <div className="stat-card"><span className="stat-label">Total Laporan</span><span className="stat-value">{statistik.counts.Total}</span></div>
              <div className="stat-card accent-amber"><span className="stat-label">Menunggu</span><span className="stat-value">{statistik.counts.Menunggu}</span></div>
              <div className="stat-card accent-blue"><span className="stat-label">Diverifikasi</span><span className="stat-value">{statistik.counts.Diverifikasi}</span></div>
              <div className="stat-card accent-purple"><span className="stat-label">Diproses</span><span className="stat-value">{statistik.counts.Diproses}</span></div>
              <div className="stat-card accent-green"><span className="stat-label">Selesai</span><span className="stat-value">{statistik.counts.Selesai}</span></div>
            </div>

            <div className="filter-bar">
              <div className="filter-top">
                <input type="search" className="input" placeholder="Cari nama jalan, deskripsi, atau pelapor..." value={kataCari} onChange={(e) => setKataCari(e.target.value)} />
                <select className="select" value={filterKerusakan} onChange={(e) => setFilterKerusakan(e.target.value)} aria-label="Filter jenis kerusakan">
                  <option value="Semua">Semua Jenis Kerusakan</option>
                  {DAFTAR_KERUSAKAN.map((j) => <option key={j} value={j}>{j}</option>)}
                </select>
                {filterSedangAktif && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={resetFilter}>Reset Filter</button>
                )}
              </div>
              <div className="pill-row">
                {['Semua', ...DAFTAR_STATUS].map((st) => (
                  <button key={st} type="button" className={`filter-pill ${filterStatus === st ? 'active' : ''}`} onClick={() => setFilterStatus(st)}>
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="peta-layout">
              <div className="card map-card">
                <div className="map-card-header">
                  <strong style={{ fontSize: '0.92rem' }}>Peta Sebaran ({laporanTerfilter.length} titik)</strong>
                  <span style={{ fontSize: '0.76rem', color: '#64748b' }}>Klik pin atau kartu di samping untuk fokus lokasi</span>
                </div>
                <div ref={publicMapContainerRef} className="map-box" />
                <div className="map-legend">
                  {DAFTAR_STATUS.map((st) => (
                    <span key={st} className="legend-item">
                      <span className="legend-dot" style={{ background: STATUS_META[st].color }} />
                      {st}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                {laporanTerfilter.length === 0 ? (
                  <div className="empty-state">
                    <h3>Tidak ada laporan yang cocok</h3>
                    <p style={{ margin: 0, fontSize: '0.86rem' }}>Coba ubah filter status, jenis kerusakan, atau kata kunci pencarian.</p>
                  </div>
                ) : (
                  <div className="report-list">
                    {laporanTerfilter.map((item) => (
                      <div
                        key={item.id}
                        className={`report-card ${laporanDipilih === item.id ? 'selected' : ''}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => { setLaporanDipilih(item.id); setModalDetail(item) }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setLaporanDipilih(item.id)
                            setModalDetail(item)
                          }
                        }}
                      >
                        <img src={item.foto_url} alt={`Foto ${item.nama_jalan}`} className="report-thumb" />
                        <div className="report-body">
                          <div className="report-top">
                            <h3 className="report-title">{item.nama_jalan}</h3>
                            <StatusBadge status={item.status} />
                          </div>
                          <div className="report-meta">{item.jenis_kerusakan} &bull; {item.pelapor_nama || 'Warga'} &bull; {formatTanggal(item.created_at)}</div>
                          <p className="report-desc">{item.deskripsi || 'Tidak ada catatan tambahan dari pelapor.'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* HALAMAN 2: LOGIN & DAFTAR */}
        {halamanAktif === 'login' && (
          <section className="auth-wrapper">
            <div className="card">
              <div style={{ marginBottom: 14, textAlign: 'center' }}>
                <h1 className="page-title" style={{ fontSize: '1.35rem' }}>
                  {modeAuth === 'login' ? 'Masuk ke LaporJalan' : 'Daftar Akun Warga'}
                </h1>
                <p className="page-subtitle">
                  {modeAuth === 'login' ? 'Akses form pelaporan atau panel tindak lanjut sesuai role akunmu.' : 'Akun baru otomatis mendapat role warga.'}
                </p>
              </div>

              <div className="tab-switch">
                <button type="button" className={`tab-btn ${modeAuth === 'login' ? 'active' : ''}`} onClick={() => { setModeAuth('login'); setPesanError('') }}>Masuk</button>
                <button type="button" className={`tab-btn ${modeAuth === 'daftar' ? 'active' : ''}`} onClick={() => { setModeAuth('daftar'); setPesanError('') }}>Daftar Baru</button>
              </div>

              <form className="form-grid" onSubmit={modeAuth === 'login' ? handleLogin : handleDaftar}>
                {modeAuth === 'daftar' && (
                  <div className="field">
                    <label className="field-label" htmlFor="auth-nama">Nama Lengkap</label>
                    <input id="auth-nama" type="text" className="input" placeholder="Contoh: Raka Pratama" value={formAuth.nama} onChange={(e) => setFormAuth((p) => ({ ...p, nama: e.target.value }))} />
                  </div>
                )}
                <div className="field">
                  <label className="field-label" htmlFor="auth-email">Email</label>
                  <input id="auth-email" type="email" className="input" placeholder="nama@email.com" value={formAuth.email} onChange={(e) => setFormAuth((p) => ({ ...p, email: e.target.value }))} />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="auth-password">Password</label>
                  <input id="auth-password" type="password" className="input" placeholder="Minimal 6 karakter" value={formAuth.password} onChange={(e) => setFormAuth((p) => ({ ...p, password: e.target.value }))} />
                </div>
                <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                  {modeAuth === 'login' ? 'Masuk Sekarang' : 'Buat Akun Warga'}
                </button>
              </form>

              <div className="quick-login-box">
                <div className="field-hint" style={{ textAlign: 'center' }}>Atau uji cepat tanpa ketik password (mode frontend):</div>
                <div className="quick-login-row">
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => switchDemoPOV('warga')}>Demo Warga</button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => switchDemoPOV('petugas')}>Demo Petugas</button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => switchDemoPOV('admin')}>Demo Admin</button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* HALAMAN 3: FORM LAPORAN WARGA */}
        {halamanAktif === 'lapor' && profile && (
          <section>
            <div className="page-header">
              <div>
                <h1 className="page-title">Buat Laporan Jalan Rusak</h1>
                <p className="page-subtitle">Lengkapi lokasi, dokumentasi foto, dan deskripsi kerusakan agar mudah diverifikasi petugas.</p>
              </div>
            </div>

            <div className="form-layout">
              <form className="card form-grid" onSubmit={handleKirimLaporan}>
                <div className="field">
                  <label className="field-label" htmlFor="lapor-jalan">Nama Jalan / Patokan Lokasi *</label>
                  <input id="lapor-jalan" type="text" className="input" placeholder="Contoh: Jl. Kaliurang KM 6 depan Apotek" value={formLaporan.nama_jalan} onChange={(e) => setFormLaporan((p) => ({ ...p, nama_jalan: e.target.value }))} />
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="lapor-jenis">Jenis Kerusakan *</label>
                  <select id="lapor-jenis" className="select" value={formLaporan.jenis_kerusakan} onChange={(e) => setFormLaporan((p) => ({ ...p, jenis_kerusakan: e.target.value }))}>
                    {DAFTAR_KERUSAKAN.map((j) => <option key={j} value={j}>{j}</option>)}
                  </select>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="lapor-deskripsi">Deskripsi Kerusakan</label>
                  <textarea id="lapor-deskripsi" className="textarea" placeholder="Jelaskan ukuran lubang, posisi lajur, atau kondisi saat hujan..." value={formLaporan.deskripsi} onChange={(e) => setFormLaporan((p) => ({ ...p, deskripsi: e.target.value }))} />
                </div>

                <div className="row-2">
                  <div className="field">
                    <label className="field-label" htmlFor="lapor-lat">Latitude *</label>
                    <input id="lapor-lat" type="text" className="input" value={formLaporan.latitude} onChange={(e) => setFormLaporan((p) => ({ ...p, latitude: e.target.value }))} />
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor="lapor-lng">Longitude *</label>
                    <input id="lapor-lng" type="text" className="input" value={formLaporan.longitude} onChange={(e) => setFormLaporan((p) => ({ ...p, longitude: e.target.value }))} />
                  </div>
                </div>

                <div>
                  <button type="button" className="btn btn-outline btn-sm" onClick={ambilLokasiGPS} disabled={loadingGPS}>
                    {loadingGPS ? 'Mengambil koordinat GPS...' : 'Ambil Lokasi GPS Otomatis'}
                  </button>
                </div>

                <div className="field">
                  <span className="field-label">Foto Dokumentasi *</span>
                  {previewFoto ? (
                    <div className="upload-preview">
                      <img src={previewFoto} alt="Preview foto laporan" />
                      <div className="upload-preview-actions">
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fileFoto?.name || 'Foto dipilih'}</span>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => { setFileFoto(null); setPreviewFoto('') }}>Ganti Foto</button>
                      </div>
                    </div>
                  ) : (
                    <label className="upload-box">
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePilihFoto} />
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>Klik untuk pilih foto jalan rusak</div>
                      <div className="field-hint">Format JPG, PNG, atau WebP &bull; Maks. {MAX_UPLOAD_MB} MB (nanti masuk bucket <code>{BUCKET_FOTO}</code>)</div>
                    </label>
                  )}
                </div>

                <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                  {loading ? 'Mengirim laporan...' : 'Kirim Laporan Sekarang'}
                </button>
              </form>

              <div className="card form-grid">
                <div>
                  <h2 className="card-title" style={{ marginBottom: 4 }}>Pilih Titik di Peta</h2>
                  <p className="field-hint" style={{ margin: 0 }}>Klik lokasi lubang di peta untuk mengisi koordinat otomatis, atau tekan tombol GPS.</p>
                </div>
                <div ref={pickerMapContainerRef} className="picker-map-box" />
                <div className="info-note">
                  <strong>Pelapor aktif:</strong> {profile.nama} ({profile.role})<br />
                  Status awal laporan otomatis diset ke <strong>Menunggu</strong> sampai diverifikasi petugas/admin.
                </div>
              </div>
            </div>

            <div style={{ marginTop: 28 }}>
              <h2 className="card-title" style={{ fontSize: '1.1rem' }}>Riwayat Laporan Saya ({laporanSaya.length})</h2>
              {laporanSaya.length === 0 ? (
                <div className="empty-state">
                  <h3>Belum ada laporan darimu</h3>
                  <p style={{ margin: 0, fontSize: '0.86rem' }}>Laporan yang kamu kirim akan muncul di sini beserta status penanganannya.</p>
                </div>
              ) : (
                <div className="history-grid">
                  {laporanSaya.map((item) => (
                    <div
                      key={item.id}
                      className="report-card"
                      role="button"
                      tabIndex={0}
                      onClick={() => setModalDetail(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setModalDetail(item)
                        }
                      }}
                    >
                      <img src={item.foto_url} alt={item.nama_jalan} className="report-thumb" />
                      <div className="report-body">
                        <div className="report-top">
                          <h3 className="report-title">{item.nama_jalan}</h3>
                          <StatusBadge status={item.status} />
                        </div>
                        <div className="report-meta">{item.jenis_kerusakan} &bull; {formatTanggal(item.created_at)}</div>
                        {item.catatan_petugas && <p className="report-desc"><strong>Catatan:</strong> {item.catatan_petugas}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* HALAMAN 4: PANEL PETUGAS */}
        {halamanAktif === 'petugas' && (
          <section>
            {!bisaKelola ? (
              <div className="empty-state">
                <h3>Akses terbatas untuk Petugas &amp; Admin</h3>
                <p style={{ fontSize: '0.88rem' }}>Gunakan tombol simulasi <strong>Petugas</strong> atau <strong>Admin</strong> di bar atas untuk membuka panel ini.</p>
              </div>
            ) : (
              <>
                <div className="page-header">
                  <div>
                    <h1 className="page-title">Panel Petugas Lapangan</h1>
                    <p className="page-subtitle">Verifikasi laporan warga, perbarui progres perbaikan, dan lampirkan bukti foto selesai.</p>
                  </div>
                </div>

                <div className="stats-grid">
                  <div className="stat-card accent-amber"><span className="stat-label">Menunggu</span><span className="stat-value">{statistik.counts.Menunggu}</span></div>
                  <div className="stat-card accent-blue"><span className="stat-label">Diverifikasi</span><span className="stat-value">{statistik.counts.Diverifikasi}</span></div>
                  <div className="stat-card accent-purple"><span className="stat-label">Sedang Diproses</span><span className="stat-value">{statistik.counts.Diproses}</span></div>
                  <div className="stat-card accent-green"><span className="stat-label">Selesai</span><span className="stat-value">{statistik.counts.Selesai}</span></div>
                </div>

                <div className="pill-row" style={{ marginBottom: 16 }}>
                  {[
                    { id: 'Aktif', label: 'Perlu Ditangani' },
                    { id: 'Diproses', label: 'Sedang Diproses' },
                    { id: 'Selesai', label: 'Selesai / Ditolak' },
                    { id: 'Semua', label: 'Semua Laporan' },
                  ].map((tab) => (
                    <button key={tab.id} type="button" className={`filter-pill ${filterPetugasTab === tab.id ? 'active' : ''}`} onClick={() => setFilterPetugasTab(tab.id)}>
                      {tab.label}
                    </button>
                  ))}
                </div>

                {laporanPetugasTerfilter.length === 0 ? (
                  <div className="empty-state">
                    <h3>Tidak ada tugas di kategori ini</h3>
                    <p style={{ margin: 0, fontSize: '0.86rem' }}>Pilih tab lain untuk melihat seluruh daftar laporan.</p>
                  </div>
                ) : (
                  <div className="petugas-grid">
                    {laporanPetugasTerfilter.map((item) => (
                      <article key={item.id} className="card petugas-card">
                        <img src={item.foto_url} alt={item.nama_jalan} className="petugas-card-img" />
                        <div className="petugas-card-content">
                          <div className="report-top">
                            <h3 className="report-title" style={{ whiteSpace: 'normal' }}>{item.nama_jalan}</h3>
                            <StatusBadge status={item.status} />
                          </div>
                          <div className="report-meta">{item.jenis_kerusakan} &bull; Pelapor: {item.pelapor_nama || 'Warga'} &bull; {formatTanggal(item.created_at)}</div>
                          <p className="report-desc" style={{ WebkitLineClamp: 3 }}>{item.deskripsi || 'Tidak ada deskripsi tambahan.'}</p>
                          {item.catatan_petugas && (
                            <div className="info-note"><strong>Catatan petugas:</strong> {item.catatan_petugas}</div>
                          )}
                          <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => bukaModalUpdate(item)}>Update Status</button>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setModalDetail(item)}>Detail</button>
                            <a href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">Buka Maps</a>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* HALAMAN 5: PANEL ADMIN */}
        {halamanAktif === 'admin' && (
          <section>
            {!adalahAdmin ? (
              <div className="empty-state">
                <h3>Akses khusus Admin</h3>
                <p style={{ fontSize: '0.88rem' }}>Pilih tombol simulasi <strong>Admin</strong> di bar atas untuk melihat dashboard ini.</p>
              </div>
            ) : (
              <>
                <div className="page-header">
                  <div>
                    <h1 className="page-title">Panel Admin LaporJalan</h1>
                    <p className="page-subtitle">Pantau statistik keseluruhan, kelola status laporan, hapus laporan duplikat/spam, dan lihat daftar pengguna.</p>
                  </div>
                </div>

                <div className="stats-grid">
                  <div className="stat-card"><span className="stat-label">Total</span><span className="stat-value">{statistik.counts.Total}</span></div>
                  <div className="stat-card accent-amber"><span className="stat-label">Menunggu</span><span className="stat-value">{statistik.counts.Menunggu}</span></div>
                  <div className="stat-card accent-blue"><span className="stat-label">Diverifikasi</span><span className="stat-value">{statistik.counts.Diverifikasi}</span></div>
                  <div className="stat-card accent-purple"><span className="stat-label">Diproses</span><span className="stat-value">{statistik.counts.Diproses}</span></div>
                  <div className="stat-card accent-green"><span className="stat-label">Selesai</span><span className="stat-value">{statistik.counts.Selesai}</span></div>
                  <div className="stat-card accent-red"><span className="stat-label">Ditolak</span><span className="stat-value">{statistik.counts.Ditolak}</span></div>
                </div>

                <div className="analytics-grid">
                  <div className="card">
                    <h2 className="card-title">Sebaran Status Laporan</h2>
                    {DAFTAR_STATUS.map((st) => {
                      const jumlah = statistik.counts[st] || 0
                      const persen = statistik.counts.Total > 0 ? Math.round((jumlah / statistik.counts.Total) * 100) : 0
                      return (
                        <div key={st} className="bar-row">
                          <div className="bar-label"><span>{st}</span><span>{jumlah} ({persen}%)</span></div>
                          <div className="bar-track"><div className="bar-fill" style={{ width: `${persen}%`, background: STATUS_META[st].color }} /></div>
                        </div>
                      )
                    })}
                  </div>
                  <div className="card">
                    <h2 className="card-title">Rekap Jenis Kerusakan</h2>
                    {DAFTAR_KERUSAKAN.map((jenis) => {
                      const jumlah = statistik.perKerusakan[jenis] || 0
                      const persen = statistik.counts.Total > 0 ? Math.round((jumlah / statistik.counts.Total) * 100) : 0
                      return (
                        <div key={jenis} className="bar-row">
                          <div className="bar-label"><span>{jenis}</span><span>{jumlah} ({persen}%)</span></div>
                          <div className="bar-track"><div className="bar-fill" style={{ width: `${persen}%`, background: '#0f172a' }} /></div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="card" style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                    <h2 className="card-title" style={{ margin: 0 }}>Kelola Semua Laporan ({laporanTerfilter.length})</h2>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <input type="search" className="input" style={{ width: 220 }} placeholder="Cari jalan / pelapor..." value={kataCari} onChange={(e) => setKataCari(e.target.value)} />
                      <select className="select" style={{ width: 160 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                        <option value="Semua">Semua Status</option>
                        {DAFTAR_STATUS.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                      {filterSedangAktif && (
                        <button type="button" className="btn btn-outline btn-sm" onClick={resetFilter}>Reset</button>
                      )}
                    </div>
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Foto</th>
                          <th>Nama Jalan &amp; Koordinat</th>
                          <th>Kerusakan</th>
                          <th>Pelapor</th>
                          <th>Status</th>
                          <th>Tanggal</th>
                          <th>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {laporanTerfilter.length === 0 ? (
                          <tr><td colSpan={7} style={{ textAlign: 'center', color: '#64748b' }}>Tidak ada data laporan sesuai filter.</td></tr>
                        ) : (
                          laporanTerfilter.map((item) => (
                            <tr key={item.id}>
                              <td><img src={item.foto_url} alt={item.nama_jalan} className="table-thumb" /></td>
                              <td>
                                <strong>{item.nama_jalan}</strong>
                                <div className="field-hint">{item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}</div>
                              </td>
                              <td>{item.jenis_kerusakan}</td>
                              <td>{item.pelapor_nama || 'Warga'}</td>
                              <td><StatusBadge status={item.status} /></td>
                              <td style={{ whiteSpace: 'nowrap' }}>{formatTanggal(item.created_at)}</td>
                              <td>
                                <div className="table-actions">
                                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setModalDetail(item)}>Lihat</button>
                                  <button type="button" className="btn btn-dark btn-sm" onClick={() => bukaModalUpdate(item)}>Ubah</button>
                                  <button type="button" className="btn btn-danger btn-sm" onClick={() => setModalHapus(item)}>Hapus</button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                    <h2 className="card-title" style={{ margin: 0 }}>Daftar Pengguna (Preview tabel <code>profiles</code>)</h2>
                    <span className="field-hint">Nanti terhubung ke Supabase RLS (ubah role &amp; poin hanya bisa oleh admin)</span>
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr><th>Nama</th><th>Email</th><th>Role</th><th>Poin</th></tr>
                      </thead>
                      <tbody>
                        {MOCK_PROFILES_LIST.map((user) => (
                          <tr key={user.id}>
                            <td><strong>{user.nama}</strong></td>
                            <td>{user.email}</td>
                            <td>
                              <span
                                className="badge"
                                style={{
                                  background: user.role === 'admin' ? '#fee2e2' : user.role === 'petugas' ? '#dbeafe' : '#f1f5f9',
                                  color: user.role === 'admin' ? '#b91c1c' : user.role === 'petugas' ? '#1d4ed8' : '#334155',
                                }}
                              >
                                {user.role}
                              </span>
                            </td>
                            <td>{user.poin}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        )}
      </main>

      <footer className="footer">
        LaporJalan &bull; Frontend React + Vite + Leaflet.js &mdash; Siap dihubungkan ke Supabase
      </footer>

      {/* MODAL DETAIL LAPORAN */}
      {modalDetail && (
        <div className="modal-backdrop" onClick={() => setModalDetail(null)} role="dialog" aria-modal="true">
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="modal-title">{modalDetail.nama_jalan}</h2>
                <div style={{ marginTop: 6, display: 'flex', gap: 8, alignItems: 'center' }}>
                  <StatusBadge status={modalDetail.status} />
                  <span className="field-hint">Dilaporkan {formatTanggal(modalDetail.created_at)}</span>
                </div>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setModalDetail(null)}>Tutup</button>
            </div>

            <div className="modal-body">
              <div className="photo-compare">
                <div className="photo-frame">
                  <img src={modalDetail.foto_url} alt="Foto kondisi kerusakan" />
                  <div className="photo-caption">Foto Dokumentasi Warga</div>
                </div>
                {modalDetail.foto_selesai_url && (
                  <div className="photo-frame">
                    <img src={modalDetail.foto_selesai_url} alt="Foto bukti selesai" />
                    <div className="photo-caption">Foto Bukti Perbaikan</div>
                  </div>
                )}
              </div>

              <div className="detail-meta-grid">
                <div className="detail-meta-item"><span>Pelapor</span><strong>{modalDetail.pelapor_nama || 'Warga'}</strong></div>
                <div className="detail-meta-item"><span>Jenis Kerusakan</span><strong>{modalDetail.jenis_kerusakan}</strong></div>
                <div className="detail-meta-item"><span>Koordinat GPS</span><strong>{Number(modalDetail.latitude).toFixed(5)}, {Number(modalDetail.longitude).toFixed(5)}</strong></div>
                <div className="detail-meta-item"><span>Update Terakhir</span><strong>{formatTanggal(modalDetail.updated_at)}</strong></div>
              </div>

              <div>
                <div className="field-label" style={{ marginBottom: 4 }}>Deskripsi Laporan</div>
                <div className="info-note">{modalDetail.deskripsi || 'Tidak ada deskripsi tambahan.'}</div>
              </div>

              {modalDetail.catatan_petugas && (
                <div>
                  <div className="field-label" style={{ marginBottom: 4 }}>Catatan Petugas / Admin</div>
                  <div className="info-note" style={{ background: '#eff6ff', borderColor: '#bfdbfe' }}>{modalDetail.catatan_petugas}</div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <a href={`https://www.google.com/maps?q=${modalDetail.latitude},${modalDetail.longitude}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                Buka di Google Maps
              </a>
              {bisaKelola && (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => { const t = modalDetail; setModalDetail(null); bukaModalUpdate(t) }}>
                  Update Status
                </button>
              )}
              {adalahAdmin && (
                <button type="button" className="btn btn-danger btn-sm" onClick={() => { const t = modalDetail; setModalDetail(null); setModalHapus(t) }}>
                  Hapus
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL UPDATE STATUS */}
      {modalUpdate && (
        <div className="modal-backdrop" onClick={() => setModalUpdate(null)} role="dialog" aria-modal="true">
          <form className="modal-panel narrow" onClick={(e) => e.stopPropagation()} onSubmit={handleUpdateStatus}>
            <div className="modal-header">
              <div>
                <h2 className="modal-title">Perbarui Status Laporan</h2>
                <div className="field-hint">{modalUpdate.nama_jalan}</div>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setModalUpdate(null)}>Batal</button>
            </div>
            <div className="modal-body">
              <div className="field">
                <label className="field-label" htmlFor="upd-status">Status Baru</label>
                <select id="upd-status" className="select" value={formUpdate.status} onChange={(e) => setFormUpdate((p) => ({ ...p, status: e.target.value }))}>
                  {DAFTAR_STATUS.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="upd-catatan">Catatan Petugas</label>
                <textarea id="upd-catatan" className="textarea" placeholder="Tulis hasil pengecekan atau keterangan perbaikan..." value={formUpdate.catatan_petugas} onChange={(e) => setFormUpdate((p) => ({ ...p, catatan_petugas: e.target.value }))} />
              </div>
              <div className="field">
                <span className="field-label">Foto Bukti Selesai (opsional)</span>
                {formUpdate.previewFotoSelesai ? (
                  <div className="upload-preview">
                    <img src={formUpdate.previewFotoSelesai} alt="Preview bukti selesai" style={{ height: 160 }} />
                    <div className="upload-preview-actions">
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{formUpdate.fileFotoSelesai?.name || 'Foto tersimpan'}</span>
                      <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                        Ganti
                        <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={handlePilihFotoSelesai} />
                      </label>
                    </div>
                  </div>
                ) : (
                  <label className="upload-box">
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePilihFotoSelesai} />
                    <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>Pilih foto bukti setelah diperbaiki</div>
                  </label>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setModalUpdate(null)}>Batal</button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>{loading ? 'Menyimpan...' : 'Simpan Perubahan'}</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS */}
      {modalHapus && (
        <div className="modal-backdrop" onClick={() => setModalHapus(null)} role="dialog" aria-modal="true">
          <div className="modal-panel narrow" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><h2 className="modal-title">Hapus Laporan?</h2></div>
            <div className="modal-body">
              <p style={{ margin: 0, fontSize: '0.9rem', color: '#334155' }}>
                Yakin ingin menghapus laporan untuk <strong>{modalHapus.nama_jalan}</strong> ({modalHapus.jenis_kerusakan})? Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setModalHapus(null)}>Batal</button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => handleHapusLaporan(modalHapus.id)}>Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
