<?php

namespace App\Support;

class KpiTemplateDefaults
{
    public const MONTHS_ID = [
        1 => 'Januari',
        2 => 'Februari',
        3 => 'Maret',
        4 => 'April',
        5 => 'Mei',
        6 => 'Juni',
        7 => 'Juli',
        8 => 'Agustus',
        9 => 'September',
        10 => 'Oktober',
        11 => 'November',
        12 => 'Desember',
    ];

    public const CALC_TYPES = [
        'standard' => 'Standar (Realisasi / Target x 100%)',
        'pelanggaran_driver' => 'Khusus Pelanggaran Driver (0=100%, 1=80%, 2=60%, >=3=0%)',
        'temuan_acc' => 'Khusus Temuan Accounting (<2=120%, 2=110%, 3=100%, 4-6=80%, >6=0%)',
        'temuan_it' => 'Khusus Temuan IT (<4=120%, 4=100%, >4=0%)',
        'pelanggan_aktif' => 'Khusus Pelanggan/SPPG Aktif (>=7=120%, 6=110%, 5=100%, 4=80%, <4=0%)',
        'akuisisi_baru' => 'Khusus Akuisisi Baru (>=2=120%, 1=100%, 0=0%)',
        'manual' => 'Input Score Manual (%)',
    ];

    public static function monthName(int $month): string
    {
        return self::MONTHS_ID[$month] ?? 'Januari';
    }

    /**
     * Calculate KPI score (%) for a single indicator based on its calc_type.
     */
    public static function calculateItemScore(
        string $calcType,
        ?float $realization,
        float $target,
        ?float $manualScore = null
    ): float {
        if ($calcType === 'manual') {
            return round(max(0, (float) ($manualScore ?? 0)), 2);
        }

        if ($realization === null) {
            return 0.0;
        }

        switch ($calcType) {
            case 'pelanggaran_driver':
                if ($realization <= 0) {
                    return 100.0;
                }
                if ($realization <= 1) {
                    return 80.0;
                }
                if ($realization <= 2) {
                    return 60.0;
                }
                return 0.0;

            case 'temuan_acc':
                if ($realization < 2) {
                    return 120.0;
                }
                if ($realization == 2.0) {
                    return 110.0;
                }
                if ($realization == 3.0) {
                    return 100.0;
                }
                if ($realization >= 4 && $realization <= 6) {
                    return 80.0;
                }
                return 0.0;

            case 'temuan_it':
                if ($realization < 4) {
                    return 120.0;
                }
                if ($realization == 4.0) {
                    return 100.0;
                }
                return 0.0;

            case 'pelanggan_aktif':
                if ($realization >= 7) {
                    return 120.0;
                }
                if ($realization >= 6) {
                    return 110.0;
                }
                if ($realization >= 5) {
                    return 100.0;
                }
                if ($realization >= 4) {
                    return 80.0;
                }
                return 0.0;

            case 'akuisisi_baru':
                if ($realization > 1) {
                    return 120.0;
                }
                if ($realization == 1.0) {
                    return 100.0;
                }
                return 0.0;

            case 'standard':
            default:
                if ($target <= 0) {
                    return $manualScore !== null ? round(max(0, $manualScore), 2) : 0.0;
                }
                return round(max(0, ($realization / $target) * 100), 2);
        }
    }

    public static function calculateWeightedScore(float $scorePercent, float $weightPercent): float
    {
        return round(($scorePercent / 100.0) * $weightPercent, 2);
    }

    public static function resolveGrade(float $totalScore, bool $hasAnyRealization = true): string
    {
        if (!$hasAnyRealization) {
            return 'Belum Dinilai';
        }
        if ($totalScore >= 100) {
            return 'Sangat Baik';
        }
        if ($totalScore >= 85) {
            return 'Baik';
        }
        if ($totalScore >= 70) {
            return 'Cukup';
        }
        return 'Perlu Perbaikan';
    }

    /**
     * Exact KPI templates extracted from all 9 Excel workbooks in folder KPI/.
     */
    public static function templates(): array
    {
        $driverHelperItems = [
            [
                'indicator' => 'Ketepatan Waktu Pengiriman',
                'definition' => 'Kemampuan Driver/Helper menyelesaikan pengiriman sesuai jadwal yang ditentukan.',
                'weight' => 20,
                'target_value' => 95,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Tepat waktu / Total pengiriman x 100%',
                'calc_type' => 'standard',
            ],
            [
                'indicator' => 'Akurasi dan Kelengkapan Pengiriman',
                'definition' => 'Kesesuaian barang yang dikirim dengan dokumen pesanan atau surat jalan.',
                'weight' => 20,
                'target_value' => 100,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Sesuai surat jalan / Total surat jalan x 100%',
                'calc_type' => 'standard',
            ],
            [
                'indicator' => 'Keamanan dan Kondisi Barang',
                'definition' => 'Tanggung jawab dalam menjaga barang selama proses pemuatan, perjalanan, dan penyerahan.',
                'weight' => 15,
                'target_value' => 100,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Pengiriman tanpa kerusakan/kehilangan / Total pengiriman x 100%',
                'calc_type' => 'standard',
            ],
            [
                'indicator' => 'Kelengkapan Bukti Pengiriman (POD)',
                'definition' => 'POD (Proof of Delivery) merupakan bukti bahwa barang telah diterima pelanggan.',
                'weight' => 15,
                'target_value' => 100,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Bukti lengkap / Total pengiriman x 100%',
                'calc_type' => 'standard',
            ],
            [
                'indicator' => '% Temuan produk yang tidak sesuai dengan area penyimpanan',
                'definition' => 'Penyelesaian seluruh tugas yang diberikan oleh Admin Logistik atau PJT.',
                'weight' => 10,
                'target_value' => 100,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Tidak sesuai area / Total area x 100%',
                'calc_type' => 'standard',
            ],
            [
                'indicator' => 'Pemeliharaan Kendaraan dan Perlengkapan',
                'definition' => 'Pemeriksaan, menjaga kebersihan, memastikan kelengkapan, melaporkan kerusakan, dan menjaga perlengkapan pengiriman.',
                'weight' => 10,
                'target_value' => 100,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Checklist lengkap / Checklist wajib x 100%',
                'calc_type' => 'standard',
            ],
            [
                'indicator' => 'Kerja Sama dan Koordinasi Tim',
                'definition' => 'Kemampuan karyawan bekerja sama, berkomunikasi, dan mendukung aktivitas operasional tim logistik.',
                'weight' => 10,
                'target_value' => 90,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Diisi oleh PJT sesuai kriteria penilaian',
                'calc_type' => 'standard',
            ],
        ];

        $buildSalesItems = function (float $omzetTarget): array {
            return [
                [
                    'indicator' => '% Pencapaian omzet penjualan',
                    'definition' => 'Nilai penjualan yang sah dan tercatat pada invoice.',
                    'weight' => 50,
                    'target_value' => $omzetTarget,
                    'target_label' => null,
                    'unit_type' => 'currency',
                    'formula_text' => 'Realisasi / Target',
                    'calc_type' => 'standard',
                ],
                [
                    'indicator' => 'Jumlah pelanggan aktif bertransaksi',
                    'definition' => 'Jumlah pelanggan yang melakukan minimal 1 transaksi penjualan yang sah.',
                    'weight' => 15,
                    'target_value' => 5,
                    'target_label' => null,
                    'unit_type' => 'number',
                    'formula_text' => "Formula khusus:\n>=7 = 120%\n6 = 110%\n5 = 100%\n4 = 80%\n<4 = 0%",
                    'calc_type' => 'pelanggan_aktif',
                ],
                [
                    'indicator' => 'Jumlah kunjungan pelanggan',
                    'definition' => 'Kunjungan dengan hasil terverifikasi dan tindak lanjut jelas.',
                    'weight' => 10,
                    'target_value' => 60,
                    'target_label' => null,
                    'unit_type' => 'number',
                    'formula_text' => 'Realisasi / Target',
                    'calc_type' => 'standard',
                ],
                [
                    'indicator' => 'Jumlah akuisisi pelanggan baru',
                    'definition' => 'Pelanggan baru yang sudah menghasilkan transaksi pertama.',
                    'weight' => 10,
                    'target_value' => 1,
                    'target_label' => null,
                    'unit_type' => 'number',
                    'formula_text' => "Formula khusus:\n>1 = 120%\n1 = 100%\n<1 = 0%",
                    'calc_type' => 'akuisisi_baru',
                ],
                [
                    'indicator' => '% Realisasi penagihan piutang',
                    'definition' => 'Persentase nilai piutang jatuh tempo normal yang berhasil ditagih dan diterima pembayarannya.',
                    'weight' => 15,
                    'target_value' => 90,
                    'target_label' => null,
                    'unit_type' => 'percent',
                    'formula_text' => 'Piutang terbayar / Total piutang jatuh tempo x 100%',
                    'calc_type' => 'standard',
                ],
            ];
        };

        return [
            // 1. DRIVER PRIBADI (DRIVER PRIBADI.xlsx)
            [
                'code' => 'driver-pribadi-driver-pimpinan',
                'division' => 'DRIVER PRIBADI',
                'position_name' => 'DRIVER PIMPINAN (ARI)',
                'sheet_label' => 'DRIV ARI',
                'default_employees' => 'ARI',
                'description' => 'KPI Driver Pimpinan berdasarkan file DRIVER PRIBADI.xlsx (Sheet DRIV ARI).',
                'sort_order' => 1,
                'items' => [
                    [
                        'indicator' => 'Penyelesaian Tugas Perjalanan',
                        'definition' => 'Mengukur kemampuan driver menyelesaikan seluruh tugas perjalanan yang diberikan pimpinan sesuai tujuan dan instruksi.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Perjalanan Selesai / Total Tugas Perjalanan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Ketepatan Waktu Penjemputan dan Pengantaran',
                        'definition' => 'Mengukur ketepatan driver dalam hadir di lokasi penjemputan dan mengantarkan pimpinan sesuai waktu yang telah disepakati.',
                        'weight' => 15,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Perjalanan Tepat Waktu / Total Perjalanan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Kesiapan Kendaraan Sebelum Digunakan',
                        'definition' => 'Mengukur kesiapan kendaraan sebelum digunakan untuk kebutuhan pimpinan.',
                        'weight' => 30,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Checklist Terpenuhi / Total Checklist x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Jumlah laporan pelanggaran terkait kepatuhan Keselamatan Berkendara',
                        'definition' => 'Mengukur kepatuhan terhadap penggunaan sabuk pengaman, rambu dan peraturan lalu lintas, penggunaan HP saat mengemudi, tidak ugal-ugalan.',
                        'weight' => 10,
                        'target_value' => 0,
                        'target_label' => '0',
                        'unit_type' => 'number',
                        'formula_text' => "Formula khusus:\n0 = 100%\n1 = 80%\n2 = 60%\n>=3 = 0%",
                        'calc_type' => 'pelanggaran_driver',
                    ],
                    [
                        'indicator' => 'Ketepatan Laporan BBM dan Biaya Perjalanan',
                        'definition' => 'Mengukur kedisiplinan driver dalam melaporkan penggunaan BBM dan biaya perjalanan.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Laporan Lengkap dan Tepat Waktu / Total Laporan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Sikap dan Pelayanan kepada Pimpinan',
                        'definition' => 'Mengukur sikap: 1. Sopan dan menjaga komunikasi, 2. Responsif terhadap instruksi, 3. Menjaga kerahasiaan pembicaraan dan aktivitas pimpinan, 4. Tidak mengganggu kenyamanan pimpinan, 5. Menjaga penampilan dan profesional.',
                        'weight' => 20,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Poin Diperoleh / 5 x 100%',
                        'calc_type' => 'standard',
                    ],
                ],
            ],
            [
                'code' => 'driver-pribadi-driver-keluarga-pimpinan',
                'division' => 'DRIVER PRIBADI',
                'position_name' => 'DRIVER KELUARGA PIMPINAN (REZA)',
                'sheet_label' => 'DRIV REZA',
                'default_employees' => 'REZA',
                'description' => 'KPI Driver Keluarga Pimpinan berdasarkan file DRIVER PRIBADI.xlsx (Sheet DRIV REZA).',
                'sort_order' => 2,
                'items' => [
                    [
                        'indicator' => 'Penyelesaian Tugas Antar-Jemput',
                        'definition' => 'Mengukur kemampuan driver menyelesaikan seluruh tugas antar-jemput sesuai permintaan keluarga pimpinan.',
                        'weight' => 20,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Tugas Selesai / Total Tugas x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Ketepatan Waktu Antar-Jemput',
                        'definition' => 'Mengukur kedisiplinan driver dalam menjemput dan mengantar sesuai waktu yang telah disepakati.',
                        'weight' => 20,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Tugas Tepat Waktu / Total Tugas x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Jumlah laporan pelanggaran terkait kepatuhan Keselamatan Berkendara',
                        'definition' => 'Mengukur kepatuhan terhadap penggunaan sabuk pengaman, rambu dan peraturan lalu lintas, penggunaan HP saat mengemudi, tidak ugal-ugalan.',
                        'weight' => 15,
                        'target_value' => 0,
                        'target_label' => '0',
                        'unit_type' => 'number',
                        'formula_text' => "Formula khusus:\n0 = 100%\n1 = 80%\n2 = 60%\n>=3 = 0%",
                        'calc_type' => 'pelanggaran_driver',
                    ],
                    [
                        'indicator' => 'Kesiapan dan Kebersihan Kendaraan Sebelum Digunakan',
                        'definition' => 'Mengukur kesiapan kendaraan sebelum digunakan untuk kebutuhan keluarga pimpinan.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Checklist Terpenuhi / Total Checklist x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Ketepatan Komunikasi dan Koordinasi',
                        'definition' => 'Mengukur kemampuan driver berkomunikasi dengan keluarga pimpinan terkait aktivitas antar-jemput.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Komunikasi Dilakukan / Total Komunikasi Wajib x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Sikap dan Pelayanan kepada Keluarga Pimpinan',
                        'definition' => 'Mengukur sikap: 1. Sopan dan ramah, 2. Sabar menghadapi anak, 3. Tidak berkata kasar, 4. Menjaga privasi keluarga, 5. Berpenampilan rapi dan bersih.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Poin Diperoleh / 5 x 100%',
                        'calc_type' => 'standard',
                    ],
                ],
            ],

            // 2. FINANCE (FINANCE.xlsx)
            [
                'code' => 'finance-direktur-operasional',
                'division' => 'FINANCE',
                'position_name' => 'DIREKTUR OPERASIONAL',
                'sheet_label' => 'MANAGER',
                'default_employees' => null,
                'description' => 'KPI Direktur Operasional berdasarkan file FINANCE.xlsx (Sheet MANAGER).',
                'sort_order' => 3,
                'items' => [
                    [
                        'indicator' => '% Pencapaian KPI Divisi di Bawah Koordinasi',
                        'definition' => 'Tingkat pencapaian target KPI divisi yang berada di bawah koordinasi Direktur Operasional.',
                        'weight' => 25,
                        'target_value' => 90,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Rata-rata pencapaian KPI divisi yang menjadi tanggung jawabnya.',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Efektivitas Pengendalian Operasional Lintas Divisi',
                        'definition' => 'Mengukur persentase permasalahan atau ketidaksesuaian operasional lintas divisi yang berhasil ditindaklanjuti dan diselesaikan sesuai tenggat waktu.',
                        'weight' => 15,
                        'target_value' => 90,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Masalah selesai / Total masalah x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Tingkat Keberhasilan Pelayanan Operasional (OTIF)',
                        'definition' => 'Mengukur persentase pesanan pelanggan yang berhasil dipenuhi secara lengkap dan tepat waktu.',
                        'weight' => 15,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Pesanan lengkap tepat waktu / Total pesanan wajib dipenuhi x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Jumlah bulan dengan cash flow positif',
                        'definition' => 'Mengukur kemampuan menjaga arus kas tetap positif tiap bulan dengan pengelolaan pemasukan, pengeluaran, kewajiban, dan prioritas penggunaan dana.',
                        'weight' => 25,
                        'target_value' => 12,
                        'target_label' => null,
                        'unit_type' => 'number',
                        'formula_text' => 'Realisasi / Target',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Efektivitas Pengendalian dan Persetujuan Keuangan',
                        'definition' => 'Mengukur persentase pengajuan pembayaran yang mendapatkan keputusan sesuai matriks kewenangan yang ditetapkan.',
                        'weight' => 10,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Pengajuan diputuskan / Total pengajuan yang wajib diputuskan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Ketepatan Evaluasi dan Review Laporan Keuangan',
                        'definition' => 'Mengukur ketepatan waktu dalam melakukan review, evaluasi, dan penyampaian laporan keuangan kepada pimpinan.',
                        'weight' => 10,
                        'target_value' => 90,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Laporan direview tepat waktu / Total laporan wajib review x 100%',
                        'calc_type' => 'standard',
                    ],
                ],
            ],
            [
                'code' => 'finance-accounting-staff',
                'division' => 'FINANCE',
                'position_name' => 'ACCOUNTING STAFF',
                'sheet_label' => 'ACC',
                'default_employees' => null,
                'description' => 'KPI Accounting Staff berdasarkan file FINANCE.xlsx (Sheet ACC).',
                'sort_order' => 4,
                'items' => [
                    [
                        'indicator' => '% invoice yang dibayarkan tepat waktu',
                        'definition' => 'Persentase invoice supplier yang berhasil dibayarkan sesuai atau sebelum tanggal jatuh tempo.',
                        'weight' => 20,
                        'target_value' => 90,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Inv dibayar tepat waktu / Total Inv x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Akurasi pencatatan jurnal transaksi',
                        'definition' => 'Tingkat ketepatan pencatatan transaksi berdasarkan akun, nominal, tanggal, dan posisi debit-kredit.',
                        'weight' => 20,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Jurnal benar / Total jurnal x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Ketepatan waktu pencatatan transaksi',
                        'definition' => 'Persentase transaksi yang dicatat ke sistem sesuai batas waktu yang ditentukan perusahaan.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Transaksi dicatat tepat waktu / Total transaksi wajib dicatat x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Ketepatan rekonsiliasi bank',
                        'definition' => 'Persentase rekening bank yang berhasil direkonsiliasi sesuai jadwal bulanan.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Rek selesai direkon / Total Rek wajib rekon x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Ketepatan Waktu Penyusunan Laporan Keuangan',
                        'definition' => 'Ketepatan penyelesaian laporan keuangan bulanan sesuai deadline perusahaan.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Lap selesai tepat waktu / Total Lap wajib selesai x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Kelengkapan dokumen transaksi',
                        'definition' => 'Persentase transaksi yang memiliki dokumen pendukung lengkap dan dapat ditelusuri.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Transaksi dengan dokumen lengkap / Total transaksi diperiksa x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Rekonsiliasi Saldo Akun',
                        'definition' => 'Persentase akun neraca selain rekening bank yang telah dicocokkan dengan dokumen atau sumber pendukung dan memiliki saldo yang dapat dipertanggungjawabkan.',
                        'weight' => 5,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Akun selesai direkonsiliasi / Total akun wajib direkonsiliasi x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Jumlah temuan terkait kesalahan pencatatan keuangan',
                        'definition' => 'Mengukur jumlah kesalahan pencatatan keuangan yang ditemukan selama periode penilaian bulanan.',
                        'weight' => 5,
                        'target_value' => 3,
                        'target_label' => 'Maks. 3',
                        'unit_type' => 'number',
                        'formula_text' => "Formula khusus:\n<2 = 120%\n2 = 110%\n3 = 100%\n4 - 6 = 80%\n>6 = 0%",
                        'calc_type' => 'temuan_acc',
                    ],
                ],
            ],
            [
                'code' => 'finance-tax-staff',
                'division' => 'FINANCE',
                'position_name' => 'TAX STAFF',
                'sheet_label' => 'TAX',
                'default_employees' => null,
                'description' => 'KPI Tax Staff berdasarkan file FINANCE.xlsx (Sheet TAX).',
                'sort_order' => 5,
                'items' => [
                    [
                        'indicator' => 'Ketepatan Waktu Pelaporan Pajak',
                        'definition' => 'Persentase kewajiban pelaporan pajak yang diselesaikan dan dilaporkan sebelum atau pada batas waktu yang ditentukan.',
                        'weight' => 35,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Tepat waktu / Total lap pajak x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Ketepatan Pembayaran Pajak',
                        'definition' => 'Persentase kewajiban pembayaran pajak yang dibayarkan sesuai nominal dan sebelum batas waktu pembayaran.',
                        'weight' => 20,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Tepat waktu dan sesuai / Total kewajiban x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Akurasi Perhitungan Pajak',
                        'definition' => 'Tingkat ketepatan perhitungan pajak berdasarkan transaksi, dokumen pendukung, dan ketentuan perpajakan yang berlaku.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Perhitungan benar / Total perhitungan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Kelengkapan Administrasi Dokumen Pajak',
                        'definition' => 'Tingkat kelengkapan dan ketersediaan dokumen perpajakan yang wajib disimpan dan diarsipkan.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Data lengkap dan tersimpan / Total data wajib x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Ketepatan Rekonsiliasi Pajak',
                        'definition' => 'Tingkat penyelesaian rekonsiliasi data perpajakan dengan data transaksi dan pembukuan perusahaan.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Selesai sesuai jadwal / Total pekerjaan rekonsiliasi x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Penyelesaian Permintaan Data dan Dokumen Pajak',
                        'definition' => 'Persentase permintaan data atau dokumen perpajakan dari internal maupun eksternal yang diselesaikan sesuai batas waktu yang telah disepakati.',
                        'weight' => 5,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Selesai sesuai tenggat / Total permintaan x 100%',
                        'calc_type' => 'standard',
                    ],
                ],
            ],

            // 3. HR (HR.xlsx)
            [
                'code' => 'hr-hr-ga-staff',
                'division' => 'HR',
                'position_name' => 'HR/GA STAFF',
                'sheet_label' => 'HR',
                'default_employees' => null,
                'description' => 'KPI HR/GA Staff berdasarkan file HR.xlsx.',
                'sort_order' => 6,
                'items' => [
                    [
                        'indicator' => '% Pemenuhan Kebutuhan SDM (Recruitment Fulfillment)',
                        'definition' => 'Kemampuan memenuhi kebutuhan tenaga kerja berdasarkan permintaan dan persetujuan pimpinan.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Total posisi terpenuhi / Total posisi dibutuhkan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Tingkat Kepatuhan Kehadiran dan Kedisiplinan Karyawan',
                        'definition' => 'Tingkat kepatuhan karyawan terhadap ketentuan jam kerja, kehadiran, keterlambatan, dan ketentuan kedisiplinan.',
                        'weight' => 15,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => "100 - Potongan Terlambat - Potongan Alpha\n*Potongan Terlambat = jumlah telat x 0,5\n*Potongan Alpha = jumlah alpha x 3",
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketepatan dan Kelengkapan Administrasi SDM',
                        'definition' => 'Ketepatan waktu, kelengkapan, dan akurasi dokumen administrasi karyawan.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Total dokumen lengkap / Total dokumen wajib x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Pelaksanaan Program Pengembangan dan Evaluasi SDM',
                        'definition' => 'Tingkat penyelesaian program pengembangan kompetensi dan evaluasi kinerja karyawan sesuai jadwal perusahaan.',
                        'weight' => 10,
                        'target_value' => 90,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Total program terlaksana / Total program direncanakan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Tingkat Kepatuhan terhadap Peraturan Perusahaan dan SOP',
                        'definition' => 'Efektivitas pengawasan dan tindak lanjut terhadap penerapan peraturan perusahaan serta SOP di seluruh divisi.',
                        'weight' => 10,
                        'target_value' => 90,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Temuan ditindaklanjuti / Total temuan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Pemenuhan Kebutuhan Operasional Kantor',
                        'definition' => 'Persentase permintaan kebutuhan operasional kantor yang dipenuhi sesuai kebutuhan dan tenggat waktu yang telah disepakati.',
                        'weight' => 15,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Total permintaan terpenuhi / Total seluruh permintaan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Kesiapan dan Kondisi Fasilitas Kantor',
                        'definition' => 'Persentase fasilitas dan lingkungan kerja yang berada dalam kondisi layak, berfungsi, bersih, aman, dan siap digunakan.',
                        'weight' => 15,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Total fasilitas sesuai standar / Total fasilitas x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Pengelolaan Aset dan Inventaris Perusahaan',
                        'definition' => 'Tingkat ketertiban pencatatan, identifikasi, pemantauan, dan kesesuaian fisik aset serta inventaris perusahaan.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Total aset tercatat dan terverifikasi / Total aset x 100%',
                        'calc_type' => 'standard',
                    ],
                ],
            ],

            // 4. IT & GA (IT & GA.xlsx)
            [
                'code' => 'it-ga-itga',
                'division' => 'IT & GA',
                'position_name' => 'IT/GA',
                'sheet_label' => 'ITGA',
                'default_employees' => null,
                'description' => 'KPI IT/GA berdasarkan file IT & GA.xlsx.',
                'sort_order' => 7,
                'items' => [
                    [
                        'indicator' => '% Ketersediaan dan Keandalan Sistem Internal',
                        'definition' => 'Mengukur tingkat ketersediaan sistem, aplikasi, jaringan, perangkat kerja, dan fasilitas IT yang digunakan untuk mendukung aktivitas perusahaan.',
                        'weight' => 15,
                        'target_value' => 98,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => '(624 - Downtime) / 624 x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Jumlah temuan Data pada Sistem yang tidak akurat/update',
                        'definition' => 'Mengukur ketepatan, kelengkapan, dan pembaruan data informasi internal perusahaan.',
                        'weight' => 25,
                        'target_value' => 4,
                        'target_label' => '4',
                        'unit_type' => 'number',
                        'formula_text' => "Formula khusus:\n<4 = 120%\n4 = 100%\n>4 = 0%",
                        'calc_type' => 'temuan_it',
                    ],
                    [
                        'indicator' => 'Pembaruan Keamanan dan Integritas Data Internal',
                        'definition' => 'Tingkat kepatuhan terhadap perlindungan hak akses pengguna (password akun).',
                        'weight' => 10,
                        'target_value' => 1,
                        'target_label' => null,
                        'unit_type' => 'number',
                        'formula_text' => 'Realisasi / Target',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Pemenuhan Kebutuhan Operasional Kantor',
                        'definition' => 'Persentase permintaan kebutuhan operasional kantor yang dipenuhi sesuai kebutuhan dan tenggat waktu yang telah disepakati.',
                        'weight' => 15,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Total permintaan terpenuhi / Total seluruh permintaan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Kesiapan dan Kondisi Fasilitas Kantor',
                        'definition' => 'Persentase fasilitas dan lingkungan kerja yang berada dalam kondisi layak, berfungsi, bersih, aman, dan siap digunakan.',
                        'weight' => 15,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Total fasilitas sesuai standar / Total fasilitas x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Pengelolaan Aset dan Inventaris Perusahaan',
                        'definition' => 'Tingkat ketertiban pencatatan, identifikasi, pemantauan, dan kesesuaian fisik aset serta inventaris perusahaan.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Total aset tercatat dan terverifikasi / Total aset x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketertiban Administrasi Umum',
                        'definition' => 'Tingkat ketepatan waktu, kelengkapan, dan kerapian pengelolaan dokumen serta administrasi umum perusahaan.',
                        'weight' => 10,
                        'target_value' => 98,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Total dokumen lengkap / Total dokumen wajib dikelola x 100%',
                        'calc_type' => 'standard',
                    ],
                ],
            ],

            // 5. LOGISTIK (LOGISTIK.xlsx)
            [
                'code' => 'logistik-pjt',
                'division' => 'LOGISTIK',
                'position_name' => 'PENANGGUNG JAWAB TEKNIS (PJT)',
                'sheet_label' => 'PJT',
                'default_employees' => null,
                'description' => 'KPI Penanggung Jawab Teknis (PJT) berdasarkan file LOGISTIK.xlsx (Sheet PJT).',
                'sort_order' => 8,
                'items' => [
                    [
                        'indicator' => 'Kepatuhan Dokumen dan Perizinan Produk Alkes/BMHP',
                        'definition' => 'Tingkat kepatuhan dokumen teknis dan legalitas produk yang dikelola perusahaan, termasuk kelengkapan dokumen perizinan dan dokumen pendukung distribusi.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Dokumen produk lengkap / Total produk x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Akurasi Persediaan Barang (Stock Accuracy)',
                        'definition' => 'Tingkat kesesuaian antara stok fisik barang di gudang dengan stok yang tercatat dalam sistem.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Stok fisik / Stok sistem x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketepatan dan Kecepatan Pemenuhan Pesanan (Order Fulfillment)',
                        'definition' => 'Kemampuan divisi logistik dalam menyiapkan pesanan pelanggan sesuai jumlah, jenis, spesifikasi, dan waktu yang telah disepakati.',
                        'weight' => 15,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Realisasi / Permintaan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketepatan Penanganan Klikan/Permintaan INAPROC',
                        'definition' => 'Kemampuan tindak lanjut/koordinasi dan update status kepada pihak terkait.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Klikan selesai / Klikan masuk x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketepatan Pengiriman Barang (Delivery Performance)',
                        'definition' => 'Tingkat keberhasilan pengiriman barang kepada pelanggan sesuai jadwal, alamat, jumlah, dan kondisi barang.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Pengiriman tepat waktu dan sesuai / Total pengiriman x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketepatan Administrasi dan Dokumentasi Logistik',
                        'definition' => 'Tingkat ketepatan dan kelengkapan dokumen administrasi yang dikelola oleh Admin Logistik.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Dokumen lengkap dan benar / Total dokumen x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Pengendalian Kondisi Penyimpanan dan Mutu Produk',
                        'definition' => 'Kemampuan PJT memastikan produk disimpan dan ditangani sesuai persyaratan penyimpanan masing-masing produk.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Pemeriksaan memenuhi standar / Total pemeriksaan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Disiplin dan Produktivitas Tim Logistik',
                        'definition' => 'Kemampuan PJT mengendalikan kedisiplinan, pembagian tugas, dan produktivitas Admin Logistik serta Driver/Helper Gudang.',
                        'weight' => 5,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Total tugas selesai tepat waktu dan sesuai / Total tugas dijadwalkan x 100%',
                        'calc_type' => 'standard',
                    ],
                ],
            ],
            [
                'code' => 'logistik-admin-logistik',
                'division' => 'LOGISTIK',
                'position_name' => 'ADMIN LOGISTIK',
                'sheet_label' => 'ADMIN',
                'default_employees' => null,
                'description' => 'KPI Admin Logistik berdasarkan file LOGISTIK.xlsx (Sheet ADMIN).',
                'sort_order' => 9,
                'items' => [
                    [
                        'indicator' => 'Akurasi Pencatatan Stok',
                        'definition' => 'Tingkat kesesuaian antara jumlah stok yang tercatat dalam sistem/kartu stok dengan stok fisik di gudang.',
                        'weight' => 20,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Stok fisik / Stok sistem x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketepatan Administrasi Barang Masuk',
                        'definition' => 'Persentase transaksi penerimaan barang yang dicatat secara lengkap, benar, dan sesuai dokumen penerimaan.',
                        'weight' => 20,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Dicatat benar / Total penerimaan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketepatan Administrasi Barang Keluar',
                        'definition' => 'Persentase transaksi pengeluaran barang yang diproses dengan benar sesuai permintaan dan dokumen pengiriman.',
                        'weight' => 20,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Diproses benar / Total pengiriman x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketepatan dan Kecepatan Input Transaksi',
                        'definition' => 'Persentase transaksi logistik yang diinput ke sistem sesuai batas waktu yang telah ditetapkan.',
                        'weight' => 15,
                        'target_value' => 98,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Diinput tepat waktu / Total transaksi x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Kelengkapan Dokumen Logistik',
                        'definition' => 'Persentase dokumen transaksi logistik yang lengkap dan tersimpan sesuai ketentuan perusahaan.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Dokumen lengkap / Total dokumen x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketepatan Laporan Persediaan',
                        'definition' => 'Ketepatan waktu dan kelengkapan penyampaian laporan persediaan kepada PJT.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Laporan stok mingguan tepat waktu / 4 x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Ketepatan Administrasi Retur dan Barang Bermasalah',
                        'definition' => 'Persentase transaksi retur dan barang bermasalah yang dicatat, didokumentasikan, dan dilaporkan sesuai prosedur.',
                        'weight' => 5,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Terdokumentasi dengan benar / Total kasus retur x 100%',
                        'calc_type' => 'standard',
                    ],
                ],
            ],
            [
                'code' => 'logistik-driver-haerul',
                'division' => 'LOGISTIK',
                'position_name' => 'DRIVER/HELPER (HAERUL)',
                'sheet_label' => 'DRIVER HAERUL',
                'default_employees' => 'HAERUL',
                'description' => 'KPI Driver/Helper Logistik berdasarkan file LOGISTIK.xlsx (Sheet DRIVER HAERUL).',
                'sort_order' => 10,
                'items' => $driverHelperItems,
            ],
            [
                'code' => 'logistik-driver-egi',
                'division' => 'LOGISTIK',
                'position_name' => 'DRIVER/HELPER (EGI)',
                'sheet_label' => 'DRIVER EGI',
                'default_employees' => 'EGI',
                'description' => 'KPI Driver/Helper Logistik berdasarkan file LOGISTIK.xlsx (Sheet DRIVER EGI).',
                'sort_order' => 11,
                'items' => $driverHelperItems,
            ],

            // 6. OB (OB.xlsx)
            [
                'code' => 'ob-office-boy',
                'division' => 'OB',
                'position_name' => 'OFFICE BOY (OB)',
                'sheet_label' => 'OB',
                'default_employees' => null,
                'description' => 'KPI Office Boy (OB) berdasarkan file OB.xlsx.',
                'sort_order' => 12,
                'items' => [
                    [
                        'indicator' => 'Kebersihan Ruangan Kantor',
                        'definition' => 'Mengukur kebersihan area kerja dan ruangan kantor.',
                        'weight' => 20,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Checklist dikerjakan dengan baik / Total checklist kebersihan wajib x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Kebersihan Toilet dan Area Cuci',
                        'definition' => 'Mengukur kebersihan dan kelayakan toilet.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Pemeriksaan sesuai standar / Total pemeriksaan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Kebersihan Area Dapur dan Pantry',
                        'definition' => 'Ruang lingkup: membersihkan meja pantry, mencuci gelas dan peralatan makan kantor, membersihkan wastafel, membersihkan area pembuatan minuman, memastikan pantry tetap rapi.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Checklist yang selesai dengan baik / Total checklist x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Ketersediaan Air Minum dan Perlengkapan Pantry',
                        'definition' => 'Mengukur kesiapan kebutuhan pantry.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Kondisi stok dan perlengkapan sesuai standar / Total pemeriksaan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Pengelolaan Sampah',
                        'definition' => 'Mengumpulkan sampah dari tempat sampah, mengganti kantong sampah, membuang sampah ke tempat pembuangan, memastikan tidak ada sampah menumpuk, menjaga area tempat sampah tetap bersih.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Pelaksanaan sesuai jadwal / Total jadwal pembuangan sampah x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Pelayanan Kebutuhan Karyawan dan Tamu',
                        'definition' => 'Mengukur kualitas pelayanan OB kepada karyawan dan tamu kantor.',
                        'weight' => 15,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Permintaan yang dilayani dengan baik / Total permintaan bantuan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Ketepatan Penyelesaian Tugas Harian',
                        'definition' => 'Mengukur apakah pekerjaan yang sudah dijadwalkan selesai sesuai waktu.',
                        'weight' => 10,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Tugas selesai tepat waktu / Total tugas terjadwal x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Perawatan Peralatan Kebersihan',
                        'definition' => 'Mengukur tanggung jawab OB dalam menjaga peralatan kebersihan.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Pemeriksaan dengan kondisi sesuai standar / Total pemeriksaan x 100%',
                        'calc_type' => 'standard',
                    ],
                ],
            ],

            // 7. PURCHASE (PUCHASE.xlsx)
            [
                'code' => 'purchase-purchasing-staff',
                'division' => 'PURCHASE',
                'position_name' => 'PURCHASING STAFF',
                'sheet_label' => 'PURCHASE',
                'default_employees' => null,
                'description' => 'KPI Purchasing Staff berdasarkan file PUCHASE.xlsx.',
                'sort_order' => 13,
                'items' => [
                    [
                        'indicator' => '% Pemenuhan Kebutuhan Barang (Purchase Fulfillment)',
                        'definition' => 'Kemampuan memenuhi seluruh permintaan pembelian barang yang telah disetujui.',
                        'weight' => 30,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Realisasi / Permintaan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Pengendalian Ketersediaan Barang Cito',
                        'definition' => 'Memastikan barang yang telah ditetapkan sebagai barang cito diperoleh sesuai kebutuhan dan jadwal pengadaan.',
                        'weight' => 20,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Realisasi / Permintaan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Akurasi Purchase Order (PO)',
                        'definition' => 'Ketepatan dalam menerbitkan PO berdasarkan jenis barang, spesifikasi, jumlah, harga, dan supplier.',
                        'weight' => 20,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'PO sesuai / Total PO terbit x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketepatan Pemenuhan Purchase Order oleh Supplier',
                        'definition' => 'Persentase PO yang dipenuhi supplier sesuai jumlah, spesifikasi, dan tanggal pengiriman yang telah disepakati.',
                        'weight' => 15,
                        'target_value' => 95,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'PO terpenuhi sesuai permintaan / Total PO terbit x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Kelengkapan Administrasi Purchasing',
                        'definition' => 'Kelengkapan dan ketepatan pengarsipan seluruh dokumen pengadaan.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Dokumen lengkap / Total transaksi pengadaan x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Kepatuhan terhadap SOP dan Kebijakan Pembelian',
                        'definition' => 'Kepatuhan Purchasing terhadap alur persetujuan, batas kewenangan, dan prosedur pembelian perusahaan.',
                        'weight' => 5,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Transaksi sesuai SOP / Total transaksi pengadaan x 100%',
                        'calc_type' => 'standard',
                    ],
                ],
            ],

            // 8. SALES (SALES.xlsx)
            [
                'code' => 'sales-spv-sales-marketing',
                'division' => 'SALES',
                'position_name' => 'SPV SALES MARKETING (ILHAM)',
                'sheet_label' => 'ILHAM',
                'default_employees' => 'ILHAM',
                'description' => 'KPI SPV Sales Marketing berdasarkan file SALES.xlsx (Sheet ILHAM).',
                'sort_order' => 14,
                'items' => [
                    [
                        'indicator' => 'Persentase pencapaian omzet seluruh tim Marketing',
                        'definition' => 'Realisasi omzet penjualan seluruh Marketing dibandingkan target omzet tim.',
                        'weight' => 45,
                        'target_value' => 3150000000,
                        'target_label' => null,
                        'unit_type' => 'currency',
                        'formula_text' => 'Realisasi / Target',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Produktivitas Marketing mencapai minimal 75% target individu',
                        'definition' => 'Memastikan seluruh Marketing bekerja produktif, mencapai target individu, serta mendapatkan pembinaan secara konsisten.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Marketing yang mencapai / Total marketing x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Pelaksanaan pembinaan dan evaluasi Marketing',
                        'definition' => 'Pelaksanaan kegiatan pembinaan dan evaluasi rutin tim Marketing.',
                        'weight' => 10,
                        'target_value' => 4,
                        'target_label' => null,
                        'unit_type' => 'number',
                        'formula_text' => 'Realisasi / Target',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Pengembangan Outlet & Wilayah Baru',
                        'definition' => 'Mengembangkan basis pelanggan dan memperluas kontribusi penjualan di seluruh wilayah kerja.',
                        'weight' => 15,
                        'target_value' => 6,
                        'target_label' => null,
                        'unit_type' => 'number',
                        'formula_text' => 'Realisasi / Target',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Jumlah Ketepatan waktu laporan',
                        'definition' => 'Memastikan aktivitas tim terpantau, laporan tersedia, dan hasil pengawasan dapat diverifikasi.',
                        'weight' => 5,
                        'target_value' => 4,
                        'target_label' => null,
                        'unit_type' => 'number',
                        'formula_text' => 'Realisasi / Target',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Kelengkapan dan validitas laporan Marketing',
                        'definition' => 'Kelengkapan dan validitas komponen laporan aktivitas Marketing.',
                        'weight' => 3,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Jumlah komponen valid / Total komponen yang diperiksa x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Tindak lanjut kendala dan hasil pengawasan',
                        'definition' => 'Penyelesaian tindak lanjut kendala lapangan dan hasil pengawasan tim.',
                        'weight' => 2,
                        'target_value' => 10,
                        'target_label' => null,
                        'unit_type' => 'number',
                        'formula_text' => 'Realisasi / Target',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Realisasi Penagihan Piutang Tim',
                        'definition' => 'Persentase total piutang jatuh tempo normal seluruh tim Marketing yang berhasil ditagih dan diterima pembayarannya melalui pengawasan dan koordinasi SPV.',
                        'weight' => 10,
                        'target_value' => 90,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Total piutang jatuh tempo normal tim yang berhasil dibayar / Total piutang jatuh tempo normal tim x 100%',
                        'calc_type' => 'standard',
                    ],
                ],
            ],
            [
                'code' => 'sales-marketing-support',
                'division' => 'SALES',
                'position_name' => 'MARKETING SUPPORT (FAUZIA)',
                'sheet_label' => 'FAUZIA',
                'default_employees' => 'FAUZIAH',
                'description' => 'KPI Marketing Support berdasarkan file SALES.xlsx (Sheet FAUZIA).',
                'sort_order' => 15,
                'items' => [
                    [
                        'indicator' => '% Pencapaian omzet penjualan SPPG',
                        'definition' => 'Pencapaian omzet penjualan produk kepada seluruh SPPG.',
                        'weight' => 35,
                        'target_value' => 275000000,
                        'target_label' => null,
                        'unit_type' => 'currency',
                        'formula_text' => 'Realisasi / Target',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => 'Jumlah SPPG aktif bertransaksi',
                        'definition' => 'Jumlah pelanggan yang melakukan minimal 1 transaksi penjualan yang sah.',
                        'weight' => 10,
                        'target_value' => 5,
                        'target_label' => null,
                        'unit_type' => 'number',
                        'formula_text' => "Formula khusus:\n>=7 = 120%\n6 = 110%\n5 = 100%\n4 = 80%\n<4 = 0%",
                        'calc_type' => 'pelanggan_aktif',
                    ],
                    [
                        'indicator' => 'Jumlah akuisisi SPPG baru yang melakukan transaksi',
                        'definition' => 'Mengukur keberhasilan mendapatkan pelanggan SPPG baru yang sudah melakukan transaksi pertama.',
                        'weight' => 10,
                        'target_value' => 1,
                        'target_label' => null,
                        'unit_type' => 'number',
                        'formula_text' => "Formula khusus:\n>1 = 120%\n1 = 100%\n<1 = 0%",
                        'calc_type' => 'akuisisi_baru',
                    ],
                    [
                        'indicator' => '% Follow up tindak lanjut prospek SPPG',
                        'definition' => 'Mengukur pelaksanaan tindak lanjut terhadap prospek maupun pelanggan SPPG sesuai rencana.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Jumlah FU terlaksana / Total FU terjadwal x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketepatan dan akurasi input order penjualan',
                        'definition' => 'Ketepatan input pesanan berdasarkan PO atau dokumen pesanan pelanggan.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Order benar dan tepat waktu / Total order x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Kelengkapan dan akurasi database pelanggan',
                        'definition' => 'Mengukur kelengkapan, validitas, dan pembaruan data pelanggan seluruh Marketing.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Data valid dan lengkap / Total data diperiksa x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Ketepatan dan akurasi rekap omzet seluruh Sales',
                        'definition' => 'Kesesuaian rekap omzet setiap Marketing dengan data transaksi perusahaan.',
                        'weight' => 10,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Rekap benar dan tepat waktu / Total rekap wajib x 100%',
                        'calc_type' => 'standard',
                    ],
                    [
                        'indicator' => '% Kelengkapan dan ketepatan administrasi data piutang pelanggan',
                        'definition' => 'Mengukur ketepatan penyediaan dan pembaruan data administrasi piutang pelanggan untuk mendukung proses penagihan oleh Sales dan AR.',
                        'weight' => 5,
                        'target_value' => 100,
                        'target_label' => null,
                        'unit_type' => 'percent',
                        'formula_text' => 'Data piutang lengkap dan tepat waktu / Total data wajib diperbarui x 100%',
                        'calc_type' => 'standard',
                    ],
                ],
            ],
            [
                'code' => 'sales-marketing-alamsyah',
                'division' => 'SALES',
                'position_name' => 'SALES MARKETING (ALAMSYAH)',
                'sheet_label' => 'ALAM',
                'default_employees' => 'ALAMSYAH',
                'description' => 'KPI Sales Marketing target omzet Rp 1.500.000.000/bulan (SALES.xlsx Sheet ALAM).',
                'sort_order' => 16,
                'items' => $buildSalesItems(1500000000),
            ],
            [
                'code' => 'sales-marketing-fadly',
                'division' => 'SALES',
                'position_name' => 'SALES MARKETING (FADLY)',
                'sheet_label' => 'FADLY',
                'default_employees' => 'FADLI',
                'description' => 'KPI Sales Marketing target omzet Rp 350.000.000/bulan (SALES.xlsx Sheet FADLY).',
                'sort_order' => 17,
                'items' => $buildSalesItems(350000000),
            ],
            [
                'code' => 'sales-marketing-robby',
                'division' => 'SALES',
                'position_name' => 'SALES MARKETING (ROBBY)',
                'sheet_label' => 'ROBBY',
                'default_employees' => 'ROBBY',
                'description' => 'KPI Sales Marketing target omzet Rp 350.000.000/bulan (SALES.xlsx Sheet ROBBY).',
                'sort_order' => 18,
                'items' => $buildSalesItems(350000000),
            ],
            [
                'code' => 'sales-marketing-ida',
                'division' => 'SALES',
                'position_name' => 'SALES MARKETING (IDA)',
                'sheet_label' => 'IDA',
                'default_employees' => 'IDAWATI',
                'description' => 'KPI Sales Marketing target omzet Rp 500.000.000/bulan (SALES.xlsx Sheet IDA).',
                'sort_order' => 19,
                'items' => $buildSalesItems(500000000),
            ],
            [
                'code' => 'sales-marketing-darma',
                'division' => 'SALES',
                'position_name' => 'SALES MARKETING (DARMA)',
                'sheet_label' => 'DARMA',
                'default_employees' => 'DARMA',
                'description' => 'KPI Sales Marketing target omzet Rp 175.000.000/bulan (SALES.xlsx Sheet DARMA).',
                'sort_order' => 20,
                'items' => $buildSalesItems(175000000),
            ],

            // 9. SECURITY (SECURITY.xlsx)
            [
                'code' => 'security-emba',
                'division' => 'SECURITY',
                'position_name' => 'SECURITY (EMBA)',
                'sheet_label' => 'SEC EMBA',
                'default_employees' => 'EMBA',
                'description' => 'KPI Security berdasarkan file SECURITY.xlsx (Sheet SEC EMBA).',
                'sort_order' => 21,
                'items' => self::securityItems(),
            ],
            [
                'code' => 'security-ilyas',
                'division' => 'SECURITY',
                'position_name' => 'SECURITY (ILYAS)',
                'sheet_label' => 'SEC ILYAS',
                'default_employees' => 'ILYAS',
                'description' => 'KPI Security berdasarkan file SECURITY.xlsx (Sheet SEC ILYAS).',
                'sort_order' => 22,
                'items' => self::securityItems(),
            ],
            [
                'code' => 'security-ride',
                'division' => 'SECURITY',
                'position_name' => 'SECURITY (RIDE)',
                'sheet_label' => 'SEC RIDE',
                'default_employees' => 'RIDE',
                'description' => 'KPI Security berdasarkan file SECURITY.xlsx (Sheet SEC RIDE).',
                'sort_order' => 23,
                'items' => self::securityItems(),
            ],
        ];
    }

    private static function securityItems(): array
    {
        return [
            [
                'indicator' => 'Ketertiban Pencatatan Tamu dan Pengunjung',
                'definition' => 'Memastikan setiap tamu, vendor, dan pengunjung yang datang ke kantor tercatat dengan baik.',
                'weight' => 15,
                'target_value' => 100,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Jumlah tamu tercatat / Total tamu yang datang x 100%',
                'calc_type' => 'standard',
            ],
            [
                'indicator' => 'Pemeriksaan Kendaraan Keluar dan Masuk',
                'definition' => 'Memastikan kendaraan yang keluar dan masuk kantor diperiksa sesuai prosedur.',
                'weight' => 15,
                'target_value' => 100,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Kendaraan diperiksa / Total kendaraan wajib diperiksa x 100%',
                'calc_type' => 'standard',
            ],
            [
                'indicator' => 'Pemeriksaan Barang Keluar dari Kantor',
                'definition' => 'Memastikan tidak ada barang kantor atau barang perusahaan yang keluar tanpa dokumen atau persetujuan.',
                'weight' => 20,
                'target_value' => 100,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Barang keluar diperiksa lengkap / Total pengeluaran barang x 100%',
                'calc_type' => 'standard',
            ],
            [
                'indicator' => 'Pengawasan Keamanan Area Kantor',
                'definition' => 'Memastikan area kantor dalam kondisi aman dan tidak ada gangguan yang dibiarkan tanpa penanganan.',
                'weight' => 15,
                'target_value' => 100,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Checklist area yang sesuai / Total checklist area x 100%',
                'calc_type' => 'standard',
            ],
            [
                'indicator' => 'Ketertiban Laporan Kejadian Keamanan',
                'definition' => 'Memastikan setiap kejadian keamanan dilaporkan dan ditindaklanjuti.',
                'weight' => 10,
                'target_value' => 100,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Kejadian dilaporkan sesuai prosedur / Total kejadian yang ditemukan x 100%',
                'calc_type' => 'standard',
            ],
            [
                'indicator' => 'Pelaksanaan Patroli dan Checklist Keamanan',
                'definition' => 'Memastikan security melakukan patroli sesuai jadwal.',
                'weight' => 15,
                'target_value' => 100,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Jumlah patroli terlaksana / Total jadwal patroli x 100%',
                'calc_type' => 'standard',
            ],
            [
                'indicator' => 'Ketepatan Pelaporan dan Administrasi Security',
                'definition' => 'Memastikan seluruh laporan pengamanan diserahkan tepat waktu dan lengkap.',
                'weight' => 10,
                'target_value' => 100,
                'target_label' => null,
                'unit_type' => 'percent',
                'formula_text' => 'Laporan tepat waktu dan lengkap / Total laporan wajib x 100%',
                'calc_type' => 'standard',
            ],
        ];
    }
}
