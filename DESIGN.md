# DESIGN.md - Sanzaya ERP Visual Direction

> Dokumen arah desain resmi untuk aplikasi operasional & keuangan internal multi-PT (`sanzaya2`: PT Sanzaya Medika Pratama, CV Meraki, dkk.). Digunakan bersama skill `antislop` sebagai acuan konsistensi seluruh halaman.

## Identity & Purpose
- **Produk**: Aplikasi ERP & operasional internal (absensi, pengajuan UC/BHP, manajemen gaji, laporan penjualan, hutang/piutang, armada, stok gudang, SOP, dan manajemen pengguna).
- **Audiens**: Staf operasional, sales lapangan, admin keuangan, HR, dan pimpinan (akses desktop kantor & mobile lapangan).
- **Karakter visual**: Korporat medis-operasional yang tegas, padat informasi namun mudah dipindai, bersih tanpa hiasan generik.

## Liveliness Dials
Dial: ENERGY 1 / RHYTHM 2 / MOTION 1

- **ENERGY 1 (Calm)**: Permukaan solid dan tenang; angka, tabel, dan status transaksi menjadi pusat perhatian.
- **RHYTHM 2 (Balanced)**: Kombinasi header/banner ringkas, kartu KPI terstruktur, panel filter solid, dan tabel data lebar penuh.
- **MOTION 1 (Hover & Focus Only)**: Transisi warna/border cepat saat hover/focus. Tidak ada animasi berulang tanpa pemicu (`animate-bounce`, `animate-pulse` dekoratif).

## Color Palette (Solid, WCAG AA Verified)
- **Canvas**: `#F8FAFC` (`bg-slate-50`) / `#F3F4F6` (`bg-gray-100`).
- **Surface / Card**: `#FFFFFF` (`bg-white`) dengan border solid `#E5E7EB` (`border-gray-200`).
- **Header / Banner Gelap**: `#0F172A` (`bg-slate-900`) atau `#1E293B` (`bg-slate-800`) dengan teks putih `#FFFFFF` dan subteks `#CBD5E1` (`text-slate-300`, kontras >= 11:1).
- **Primary Text (di latar terang)**: `#111827` (`text-gray-900`) / `#1E293B` (`text-slate-800`).
- **Secondary Text (di latar terang)**: `#4B5563` (`text-gray-600`) atau minimal `#6B7280` (`text-gray-500`, kontras >= 4.6:1). Hindari `text-gray-400`/`text-slate-400` untuk teks informatif di latar terang (hanya 2.54:1, gagal AA).
- **Primary Brand Accent**: `#2563EB` (`blue-600`, hover `#1D4ED8` `blue-700`) - digunakan terukur pada CTA utama, tab aktif, dan indikator fokus.
- **Semantic Status (Solid / Tegas)**:
  - Sukses / Disetujui: `#059669` (`emerald-600`) / latar lembut solid `#ECFDF5` (`bg-emerald-50`) + teks `#047857` (`text-emerald-700`).
  - Peringatan / Menunggu: `#D97706` (`amber-600`) / latar lembut solid `#FFFBEB` (`bg-amber-50`) + teks `#B45309` (`text-amber-700`).
  - Bahaya / Ditolak: `#DC2626` (`red-600`) / latar lembut solid `#FEF2F2` (`bg-red-50`) + teks `#B91C1C` (`text-red-700`).
- **Aturan Transparansi**: Tidak ada warna transparan (`/50`, `/80`, glassmorphism) pada kartu, header, tombol, atau tabel. Transparansi hanya diizinkan pada backdrop modal/drawer, overlay loader penuh, dan scrim hover foto.

## Typography
- **Font**: `Figtree` / system sans-serif.
- **Angka & Keuangan**: Selalu gunakan `tabular-nums` untuk nominal rupiah, jumlah stok, dan persentase.
- **Kapitalisasi & Tracking**: Gunakan huruf normal (`tracking-normal`) untuk tombol aksi utama dan judul; `uppercase tracking-wider` hanya untuk header kolom tabel dan label mikro `text-[11px]`/`text-xs`. Hindari `tracking-widest`.

## Radii & Elevation
- **Radius**: `rounded-xl` / `rounded-2xl` untuk kartu & modal; `rounded-lg` untuk input, dropdown, dan tombol. Hindari menjadikan semua elemen berbentuk pil (`rounded-full`) kecuali avatar/indikator hitungan kecil.
- **Elevation**: Kartu reguler duduk datar dengan `border border-gray-200 shadow-sm`. `shadow-xl` hanya untuk modal, dialog, dan menu dropdown mengambang. Hindari bayangan kustom berpendar warna (`shadow-blue-500/20`, `shadow-[0_8px_30px_...]`).

## Accessibility & Mobile Rules
- Semua dialog/modal wajib bisa ditutup dengan tombol `Escape` dan memiliki backdrop klik-tutup.
- Semua kontrol interaktif dapat dijangkau dan diaktifkan via keyboard (`Tab`, `Enter`, `Space`) dengan focus ring jelas (`focus:ring-2`).
- Grid multi-kolom wajib kolaps di layar kecil (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`).
- Target sentuh tombol interaktif di mobile minimal `44x44px` dengan jarak antar tombol.
