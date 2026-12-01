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

## Color Palette (Solid, WCAG AA Verified)
- **Canvas**: `#F8FAFC` (`bg-slate-50`) / `#F3F4F6` (`bg-gray-100`).
- **Surface / Card**: `#FFFFFF` (`bg-white`) dengan border solid `#E5E7EB` (`border-gray-200`).
- **Header / Banner Gelap**: `#0F172A` (`bg-slate-900`) atau `#1E293B` (`bg-slate-800`) dengan teks putih `#FFFFFF` dan subteks `#CBD5E1` (`text-slate-300`, kontras >= 11:1).
- **Primary Text (di latar terang)**: `#111827` (`text-gray-900`) / `#1E293B` (`text-slate-800`).
- **Secondary Text (di latar terang)**: `#4B5563` (`text-gray-600`) atau minimal `#6B7280` (`text-gray-500`, kontras >= 4.6:1). Hindari `text-gray-400`/`text-slate-400` untuk teks informatif di latar terang (hanya 2.54:1, gagal AA).
- **Primary Brand Accent**: `#2563EB` (`blue-600`, hover `#1D4ED8` `blue-700`) - digunakan terukur pada CTA utama, tab aktif, dan indikator fokus.
- **Semantic Status (Solid / Tegas, Tanpa Pastel Transparan)**:
  - Sukses / Disetujui: `#059669` (`bg-emerald-600 text-white`) atau teks polos `text-emerald-700 font-bold` di atas permukaan putih/abu netral.
  - Peringatan / Menunggu: `#D97706` (`bg-amber-600 text-white`) atau teks polos `text-amber-700 font-bold`.
  - Bahaya / Ditolak: `#DC2626` (`bg-red-600 text-white`) atau teks polos `text-red-700 font-bold`.
- **Aturan Transparansi & Pastel**: Tidak ada warna transparan (`/50`, `/80`, glassmorphism, ikon watermark `opacity-[0.08]`/`opacity-20`) dan tidak ada kotak berwarna pastel pudar (`bg-red-50`, `bg-blue-50`, `bg-amber-50`, `bg-emerald-50`, `bg-pink-50`, `bg-indigo-50`, dll.) pada kartu, banner, badge, header tabel, atau tombol. Gunakan hanya permukaan solid tegas (`bg-blue-600`, `bg-slate-900`, `bg-emerald-600`, `bg-red-600`, `bg-amber-600`) atau netral bersih (`bg-white`, `bg-gray-50`, `bg-gray-100`) dengan border `border-gray-200`/`border-gray-300`. Transparansi hanya diizinkan pada backdrop modal/drawer, overlay loader penuh, dan scrim hover foto.
- **Tanpa Hiasan Generik AI**: Dilarang memakai ikon generik AI (`Sparkles`, `Wand`, `Zap`), garis warna dekoratif sisi kiri (`border-l-4` berwarna), kartu terlalu membulat (`rounded-3xl`), dan animasi hover melayang (`hover:-translate-y-*`, `hover:scale-*`, `animate-bounce`, `animate-pulse` statis).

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
