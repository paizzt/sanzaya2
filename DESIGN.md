# DESIGN.md - Sanzaya ERP Visual Direction

> Dokumen arah desain resmi untuk aplikasi operasional & keuangan internal multi-PT (`sanzaya2`: PT Sanzaya Medika Pratama, CV Meraki, dkk.). Digunakan bersama skill `antislop` sebagai acuan konsistensi seluruh halaman.

## Identity & Purpose
- **Produk**: Aplikasi ERP & operasional internal (absensi, pengajuan UC/BHP, manajemen gaji, laporan penjualan, hutang/piutang, armada, stok gudang, SOP, dan manajemen pengguna).
- **Audiens**: Staf operasional, sales lapangan, admin keuangan, HR, dan pimpinan (akses desktop kantor & mobile lapangan).
- **Karakter visual**: Korporat medis-operasional yang tegas, padat informasi namun mudah dipindai, bersih tanpa hiasan generik.

## Liveliness Dials
Dial: ENERGY 1 / RHYTHM 2 / MOTION 2

- **ENERGY 1 (Calm)**: Permukaan solid dan tenang; angka, tabel, dan status transaksi menjadi pusat perhatian.
- **RHYTHM 2 (Balanced)**: Kombinasi header/banner ringkas, kartu KPI terstruktur, panel filter solid, dan tabel data lebar penuh.
- **MOTION 2 (Balanced & Purposeful)**: Transisi halus berbasis `cubic-bezier(0.22, 1, 0.36, 1)` (160-220ms, GPU `transform` & `opacity`) untuk umpan balik taktil tombol (`active:scale-[0.98]`), buka-tutup dropdown (`.animate-dropdown-enter`), modal/drawer (`.animate-backdrop-enter` + `.animate-modal-enter`), akordeon sidebar (`grid-rows`), perpindahan tab/halaman (`.animate-panel-enter` / `.animate-page-enter`), dan batang progres. Selalu mematuhi `prefers-reduced-motion: reduce`, dan tetap melarang animasi loop tanpa pemicu (`animate-bounce`, `animate-pulse` dekoratif).

## Color Palette (Strict 2-Core + 1-Accent, WCAG AA Verified, R-29)
- **Canvas**: `#F8FAFC` (`bg-slate-50`) / `#F3F4F6` (`bg-gray-100`).
- **Surface / Card**: `#FFFFFF` (`bg-white`) dengan border solid `#E2E8F0` (`border-slate-200`). Header tabel memakai permukaan terang bersih (`bg-slate-100 text-slate-600 border-b border-slate-200`) agar tidak menumpuk blok gelap ganda di bawah banner.
- **Header / Banner Gelap (maksimal 1 per halaman)**: `#0F172A` (`bg-slate-900`) dengan teks putih `#FFFFFF`, ikon wadah netral (`bg-slate-800 border border-slate-700`), dan subteks `#CBD5E1` (`text-slate-300`, kontras >= 11:1).
- **Primary Text (di latar terang)**: `#0F172A` (`text-slate-900`) / `#111827` (`text-gray-900`).
- **Secondary Text (di latar terang)**: `#475569` (`text-slate-600`) atau minimal `#64748B` (`text-slate-500`, kontras >= 4.6:1). Hindari `text-gray-400`/`text-slate-400` untuk teks informatif di latar terang.
- **Single Brand Accent (Medical Blue)**: `#2563EB` (`blue-600`, hover `#1D4ED8` `blue-700`) - SATU-SATUNYA warna aksen merek untuk sidebar aktif, tab aktif, kartu filter aktif, fokus input (`focus:ring-blue-600`), dan CTA utama. Dilarang memakai `indigo`, `purple`, `violet`, `pink`, `fuchsia`, `cyan`, `teal`, `sky`, `orange`, `yellow`, `rose`, atau `green` sebagai aksen tambahan.
- **Semantic Status ONLY (Hanya 3 Warna, Terbatas pada Makna Status)**:
  - Sukses / Disetujui / Hadir: `#047857` / `#059669` (`text-emerald-700`, `bg-emerald-600`).
  - Peringatan / Menunggu / Revisi / Terlambat: `#B45309` / `#D97706` (`text-amber-700`, `bg-amber-600`).
  - Bahaya / Ditolak / Alpha / Hapus: `#DC2626` / `#B91C1C` (`text-red-700`, `bg-red-600`).
  - **Aturan Disiplin Warna (R-29)**: Dilarang mewarnai kartu KPI dengan warna pelangi (kotak ikon biru/oranye/hijau atau garis atas `border-t-4` berwarna), dilarang memakai warna tab aktif berbeda-beda antar tab, dan dilarang memakai avatar berwarna acak (gunakan monokrom `bg-slate-800 text-white` / `bg-slate-700 text-white`). Kartu KPI selalu duduk bersih di latar putih dengan ikon netral `bg-slate-100 text-slate-700` (berubah ke `bg-blue-600 text-white` hanya jika sedang aktif dipilih).
- **Aturan Transparansi & Pastel**: Tidak ada warna transparan (`/50`, `/80`, glassmorphism, ikon watermark `opacity-[0.08]`/`opacity-20`) dan tidak ada kotak berwarna pastel pudar (`bg-red-50`, `bg-blue-50`, `bg-amber-50`, `bg-emerald-50`, dll.) pada kartu, banner, badge, header tabel, atau tombol. Transparansi hanya diizinkan pada backdrop modal/drawer, overlay loader penuh, dan scrim hover foto.
- **Tanpa Hiasan Generik AI**: Dilarang memakai ikon generik AI (`Sparkles`, `Wand`, `Zap`), garis warna dekoratif (`border-l-4`, `border-t-4` berwarna), kartu terlalu membulat (`rounded-3xl`), dan animasi hover melayang (`hover:-translate-y-*`, `hover:scale-*`, `animate-bounce`, `animate-pulse` statis).

## Typography
- **Font**: `Figtree` / system sans-serif.
- **Angka & Keuangan**: Selalu gunakan `tabular-nums` untuk nominal rupiah, jumlah stok, dan persentase.
- **Kapitalisasi & Tracking**: Gunakan huruf normal (`tracking-normal`) untuk tombol aksi utama dan judul; `uppercase tracking-wider` hanya untuk header kolom tabel dan label mikro `text-[11px]`/`text-xs`. Hindari `tracking-widest`.

## Radii & Elevation
- **Radius**: `rounded-xl` / `rounded-2xl` untuk kartu & modal; `rounded-lg` untuk input, dropdown, dan tombol. Hindari menjadikan semua elemen berbentuk pil (`rounded-full`) kecuali avatar/indikator hitungan kecil.
- **Elevation**: Kartu reguler duduk datar dengan `border border-gray-200 shadow-sm`. `shadow-xl` hanya untuk modal, dialog, dan menu dropdown mengambang. Hindari bayangan kustom berpendar warna (`shadow-blue-500/20`, `shadow-[0_8px_30px_...]`).
- **SweetAlert2 Global Theme**: Semua dialog konfirmasi dan toast (`Swal.fire`) diotomatiskan lewat `resources/js/lib/swalTheme.js` + `resources/css/app.css` memakai medallion ikon solid (`#047857`, `#DC2626`, `#B45309`, `#2563EB`, `#0F172A`), tombol aksi berkontras WCAG AA (`min-h-[44px]`, Batal netral di kiri + aksi utama di kanan), backdrop blur seragam modal, dan animasi `MOTION 2` tanpa pantulan generik.

## Accessibility & Mobile Rules
- Semua dialog/modal wajib bisa ditutup dengan tombol `Escape` dan memiliki backdrop klik-tutup.
- Semua kontrol interaktif dapat dijangkau dan diaktifkan via keyboard (`Tab`, `Enter`, `Space`) dengan focus ring jelas (`focus:ring-2`).
- Grid multi-kolom wajib kolaps di layar kecil (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`).
- Target sentuh tombol interaktif di mobile minimal `44x44px` dengan jarak antar tombol.
