<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Models\Company;
use App\Models\CompanyTarget;
use App\Models\LogisticReport;
use App\Models\Outlet;
use App\Models\OutletMapping;
use App\Models\User;
use App\Models\WarehouseStock;
use App\Models\WarehouseStockIn;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Pagination\Paginator;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class LogisticReportController extends Controller
{
    private const MONTHS_INDO = [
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

    private const MONTHS_SHORT_INDO = [
        1 => 'Jan',
        2 => 'Feb',
        3 => 'Mar',
        4 => 'Apr',
        5 => 'Mei',
        6 => 'Jun',
        7 => 'Jul',
        8 => 'Agt',
        9 => 'Sep',
        10 => 'Okt',
        11 => 'Nov',
        12 => 'Des',
    ];

    private function normalizeCompanyIds($raw): array
    {
        if ($raw === null || $raw === '') {
            return [];
        }
        $items = is_array($raw) ? $raw : explode(',', (string) $raw);
        $ids = [];
        foreach ($items as $item) {
            $trimmed = trim((string) $item);
            if ($trimmed !== '') {
                $ids[] = $trimmed;
            }
        }
        return array_values(array_unique($ids));
    }

    private function normalizePaymentMethod($raw): ?string
    {
        $clean = strtolower(trim((string) ($raw ?? '')));
        if ($clean === 'cash' || $clean === 'tunai') {
            return 'Cash';
        }
        if ($clean === 'kredit' || $clean === 'credit') {
            return 'Kredit';
        }
        return null;
    }

    private function normalizeMonths($raw): array
    {
        if ($raw === null || $raw === '') {
            return [];
        }
        $items = is_array($raw) ? $raw : explode(',', (string) $raw);
        $months = [];
        foreach ($items as $item) {
            $num = (int) trim((string) $item);
            if ($num >= 1 && $num <= 12) {
                $months[] = $num;
            }
        }
        $months = array_values(array_unique($months));
        sort($months);
        return $months;
    }

    private const SCHEMA_CACHE_KEY = 'logistic_reports:schema_meta_v3';

    private array $searchMatchCache = [];

    private function getSchemaMeta(): array
    {
        return Cache::remember(self::SCHEMA_CACHE_KEY, 3600, function () {
            try {
                WarehouseStockIn::ensureSchema();
            } catch (\Throwable $e) {}

            $hasLogisticTable = Schema::hasTable('logistic_reports');
            if ($hasLogisticTable) {
                try {
                    $existingIdx = collect(DB::select('SHOW INDEX FROM `logistic_reports`'))
                        ->pluck('Key_name')
                        ->unique()
                        ->all();

                    $desiredIndexes = [
                        'idx_lr_tanggal_id' => ['tanggal', 'id'],
                        'idx_lr_company_tanggal' => ['company_id', 'tanggal'],
                        'idx_lr_outlet_tanggal' => ['outlet_id', 'tanggal'],
                        'idx_lr_nama_sales' => ['nama_sales'],
                        'idx_lr_jenis_barang' => ['jenis_barang'],
                        'idx_lr_no_faktur' => ['no_faktur'],
                    ];

                    foreach ($desiredIndexes as $idxName => $cols) {
                        if (!in_array($idxName, $existingIdx, true)) {
                            try {
                                Schema::table('logistic_reports', function (\Illuminate\Database\Schema\Blueprint $table) use ($cols, $idxName) {
                                    $table->index($cols, $idxName);
                                });
                            } catch (\Throwable $e) {}
                        }
                    }
                } catch (\Throwable $e) {}
            }

            $hasWarehouseStocks = Schema::hasTable('warehouse_stocks');

            return [
                'has_stock_link' => $hasLogisticTable && Schema::hasColumn('logistic_reports', 'warehouse_stock_id'),
                'has_payment_method' => $hasLogisticTable && Schema::hasColumn('logistic_reports', 'metode_pembayaran'),
                'has_warehouse_stocks' => $hasWarehouseStocks,
                'has_stock_price' => $hasWarehouseStocks && Schema::hasColumn('warehouse_stocks', 'price'),
                'has_company_targets' => Schema::hasTable('company_targets'),
            ];
        });
    }

    private function resolveYearState(
        Request $request,
        ?array $allowedCompanyIds = null,
        ?User $authUser = null
    ): array {
        $ver = LogisticReport::cacheVersion();
        $scopeKey = md5(json_encode([
            'allowed' => $allowedCompanyIds,
            'mkt' => ($authUser && $authUser->isMarketingScopedUser()) ? $authUser->id : null,
        ]));

        $dbYears = Cache::remember("logistic_reports:years:v{$ver}:{$scopeKey}", 300, function () use ($allowedCompanyIds, $authUser) {
            $yearQuery = LogisticReport::query()
                ->whereNotNull('tanggal')
                ->selectRaw('DISTINCT YEAR(tanggal) as yr');

            if ($allowedCompanyIds !== null) {
                $yearQuery->whereIn('company_id', $allowedCompanyIds);
            }
            if ($authUser && $authUser->isMarketingScopedUser()) {
                $authUser->applySalesScope($yearQuery, 'nama_sales');
            }

            return $yearQuery->pluck('yr')
                ->map(fn($y) => (int) $y)
                ->filter(fn($y) => $y >= 2000 && $y <= 2100)
                ->unique()
                ->sortDesc()
                ->values()
                ->all();
        });

        $currentYear = (int) date('Y');
        $defaultYear = !empty($dbYears) ? $dbYears[0] : $currentYear;

        $maxOptionYear = max($defaultYear, $currentYear);
        $minOptionYear = !empty($dbYears) ? min(min($dbYears), $maxOptionYear - 4) : ($maxOptionYear - 9);
        $yearOptions = [];
        for ($y = $maxOptionYear; $y >= $minOptionYear; $y--) {
            $yearOptions[] = $y;
        }
        foreach ($dbYears as $y) {
            if (!in_array($y, $yearOptions, true)) {
                $yearOptions[] = $y;
            }
        }
        rsort($yearOptions);

        $rawTahun = trim((string) $request->input('tahun', ''));
        if (strtolower($rawTahun) === 'all') {
            return [
                'default_year' => $defaultYear,
                'query_year' => null,
                'filter_value' => 'all',
                'year_options' => $yearOptions,
            ];
        }

        if ($rawTahun !== '' && ctype_digit($rawTahun)) {
            $parsedYear = (int) $rawTahun;
            if (!in_array($parsedYear, $yearOptions, true)) {
                $yearOptions[] = $parsedYear;
                rsort($yearOptions);
            }
            return [
                'default_year' => $defaultYear,
                'query_year' => $parsedYear,
                'filter_value' => (string) $parsedYear,
                'year_options' => $yearOptions,
            ];
        }

        return [
            'default_year' => $defaultYear,
            'query_year' => $defaultYear,
            'filter_value' => (string) $defaultYear,
            'year_options' => $yearOptions,
        ];
    }

    private function buildFilteredQuery(
        Request $request,
        ?array $allowedCompanyIds = null,
        bool $ignoreBulan = false,
        bool $ignoreJenisBarang = false,
        ?User $authUser = null,
        ?int $effectiveYear = null,
        ?bool $hasPaymentMethodOverride = null
    ) {
        $user = $authUser ?? auth()->user();
        $query = LogisticReport::query();

        $bulans = $ignoreBulan ? [] : $this->normalizeMonths($request->input('bulan'));

        // Use SARGable date range predicates so MySQL utilizes idx_lr_tanggal_id / idx_lr_company_tanggal
        if ($effectiveYear !== null) {
            if (count($bulans) === 1) {
                $startDate = sprintf('%04d-%02d-01', $effectiveYear, $bulans[0]);
                $endDate = Carbon::create($effectiveYear, $bulans[0], 1)->addMonth()->format('Y-m-d');
                $query->where('tanggal', '>=', $startDate)->where('tanggal', '<', $endDate);
            } else {
                $query->where('tanggal', '>=', sprintf('%04d-01-01', $effectiveYear))
                    ->where('tanggal', '<', sprintf('%04d-01-01', $effectiveYear + 1));
                if (!empty($bulans)) {
                    $query->whereIn(DB::raw('MONTH(tanggal)'), $bulans);
                }
            }
        } elseif (!empty($bulans)) {
            $query->whereIn(DB::raw('MONTH(tanggal)'), $bulans);
        }

        if ($allowedCompanyIds !== null) {
            $query->whereIn('company_id', $allowedCompanyIds);
        }

        $selectedCompanyIds = $this->normalizeCompanyIds($request->input('company_id'));
        if (!empty($selectedCompanyIds)) {
            $query->whereIn('company_id', $selectedCompanyIds);
        }

        if ($user && $user->isMarketingScopedUser()) {
            $user->applySalesScope($query, 'nama_sales');
        } elseif ($request->filled('nama_sales')) {
            $query->where('nama_sales', trim((string) $request->input('nama_sales')));
        }

        if (!$ignoreJenisBarang && $request->filled('jenis_barang')) {
            $query->where('jenis_barang', trim((string) $request->input('jenis_barang')));
        }

        if ($request->filled('outlet_id')) {
            $query->where('outlet_id', $request->input('outlet_id'));
        }

        $hasPaymentMethod = $hasPaymentMethodOverride ?? ($this->getSchemaMeta()['has_payment_method'] ?? false);
        if ($hasPaymentMethod && $request->filled('metode_pembayaran')) {
            $pm = $this->normalizePaymentMethod($request->input('metode_pembayaran'));
            if ($pm !== null) {
                $query->where('metode_pembayaran', $pm);
            }
        }

        $search = trim((string) $request->input('search', ''));
        if ($search !== '') {
            // Pre-resolve matching outlet & company IDs once per request to avoid repeated queries & correlated EXISTS subqueries
            if (!isset($this->searchMatchCache[$search])) {
                $this->searchMatchCache[$search] = [
                    'outlets' => Outlet::where('name', 'like', "%{$search}%")->pluck('id')->all(),
                    'companies' => Company::where('name', 'like', "%{$search}%")->pluck('id')->all(),
                ];
            }
            $matchedOutletIds = $this->searchMatchCache[$search]['outlets'];
            $matchedCompanyIds = $this->searchMatchCache[$search]['companies'];

            $query->where(function ($q) use ($search, $hasPaymentMethod, $matchedOutletIds, $matchedCompanyIds) {
                $q->where('nama_produk', 'like', "%{$search}%")
                    ->orWhere('nama_sales', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%")
                    ->orWhere('no_faktur', 'like', "%{$search}%")
                    ->orWhere('id_paket', 'like', "%{$search}%")
                    ->orWhere('jenis_pelanggan', 'like', "%{$search}%")
                    ->orWhere('jenis_barang', 'like', "%{$search}%")
                    ->orWhere('tanggal', 'like', "%{$search}%");
                if (!empty($matchedOutletIds)) {
                    $q->orWhereIn('outlet_id', $matchedOutletIds);
                }
                if (!empty($matchedCompanyIds)) {
                    $q->orWhereIn('company_id', $matchedCompanyIds);
                }
                if ($hasPaymentMethod) {
                    $q->orWhere('metode_pembayaran', 'like', "%{$search}%");
                }
            });
        }

        return $query;
    }

    private function attachGrandTotalsForPage(LengthAwarePaginator $paginatedItems, ?array $allowedCompanyIds = null): LengthAwarePaginator
    {
        $collection = $paginatedItems->getCollection();
        $fakturs = $collection->pluck('no_faktur')
            ->filter(fn($f) => $f !== null && trim((string) $f) !== '')
            ->unique()
            ->values()
            ->all();

        $totalsByFaktur = [];
        if (!empty($fakturs)) {
            $fakturQuery = LogisticReport::query()
                ->whereIn('no_faktur', $fakturs)
                ->selectRaw('no_faktur, COALESCE(SUM(total), 0) as sum_total')
                ->groupBy('no_faktur');

            if ($allowedCompanyIds !== null) {
                $fakturQuery->whereIn('company_id', $allowedCompanyIds);
            }

            foreach ($fakturQuery->get() as $row) {
                $totalsByFaktur[(string) $row->no_faktur] = (float) $row->sum_total;
            }
        }

        $collection->transform(function ($item) use ($totalsByFaktur) {
            $fk = trim((string) ($item->no_faktur ?? ''));
            if ($fk !== '' && isset($totalsByFaktur[$fk])) {
                $item->grand_total = round($totalsByFaktur[$fk], 2);
            } else {
                $item->grand_total = round((float) $item->total, 2);
            }
            return $item;
        });

        return $paginatedItems;
    }

    private function attachGrandTotals($items)
    {
        $totalsByFaktur = [];
        foreach ($items as $item) {
            if (!empty($item->no_faktur)) {
                if (!isset($totalsByFaktur[$item->no_faktur])) {
                    $totalsByFaktur[$item->no_faktur] = 0;
                }
                $totalsByFaktur[$item->no_faktur] += (float) $item->total;
            }
        }

        return $items->map(function ($item) use ($totalsByFaktur) {
            if (!empty($item->no_faktur) && isset($totalsByFaktur[$item->no_faktur])) {
                $item->grand_total = round($totalsByFaktur[$item->no_faktur], 2);
            } else {
                $item->grand_total = round((float) $item->total, 2);
            }
            return $item;
        });
    }

    private function formatRpSummary(float $val): string
    {
        return 'Rp ' . number_format($val, 0, ',', '.');
    }

    private function resolveRowPtName($item): string
    {
        $pt = $item->company ? trim((string) $item->company->name) : '';
        return ($pt === '' || $pt === '-') ? 'Lainnya' : $pt;
    }

    private function resolveRowSalesName($item, string $rowPt): string
    {
        $namaSales = strtoupper(trim((string) ($item->nama_sales ?? '')));
        if ($namaSales !== '' && $namaSales !== '-') {
            return $namaSales;
        }
        if (stripos($rowPt, 'MSI') !== false || stripos($rowPt, 'MULTI SENTOSA') !== false) {
            return 'KANTOR MSI';
        }
        if (stripos($rowPt, 'SANZAYA') !== false) {
            return 'KANTOR SANZAYA';
        }
        return 'KANTOR ' . strtoupper($rowPt ?: 'PUSAT');
    }

    private function parseItemDate($tanggal): ?Carbon
    {
        if (empty($tanggal)) {
            return null;
        }
        try {
            return Carbon::parse($tanggal);
        } catch (\Throwable $e) {
            return null;
        }
    }

    private function resolveCompanyTargets(array $effectiveCompanyIds)
    {
        try {
            if (!Schema::hasTable('company_targets')) {
                return collect([]);
            }
            if (empty($effectiveCompanyIds)) {
                return CompanyTarget::with('companies')->get();
            }

            $companies = Company::whereIn('id', $effectiveCompanyIds)->get(['id', 'name', 'company_target_id']);
            $targetIds = $companies->pluck('company_target_id')->filter()->unique()->values()->all();
            $companyNames = $companies->pluck('name')->filter()->values()->all();

            $byFk = !empty($targetIds)
                ? CompanyTarget::with('companies')->whereIn('id', $targetIds)->get()
                : collect([]);
            $byName = !empty($companyNames)
                ? ReportController::getCompanyTargetsForPt($companyNames)
                : collect([]);

            return $byFk->concat($byName)->unique('id')->values();
        } catch (\Throwable $e) {
            return collect([]);
        }
    }

    private function sumSalesForCompanyTarget($rows, CompanyTarget $ct): float
    {
        $ctCompanyIds = $ct->companies
            ? $ct->companies->pluck('id')->map(fn($id) => (int) $id)->all()
            : [];
        $sum = 0.0;
        foreach ($rows as $row) {
            $rowCompanyId = (int) ($row->company_id ?? 0);
            $rowPt = $this->resolveRowPtName($row);
            if (
                ($rowCompanyId > 0 && in_array($rowCompanyId, $ctCompanyIds, true))
                || ReportController::matchesPtRow($rowPt, '', [$ct->name])
            ) {
                $sum += (float) ($row->total ?? 0);
            }
        }
        return $sum;
    }

    private function buildAnalyticsSummary(
        $items,
        $annualItems,
        $jenisScopeItems,
        Request $request,
        array $selectedCompanyIds,
        ?array $allowedCompanyIds,
        array $selectedBulans,
        ?User $authUser = null,
        ?int $effectiveYear = null,
        ?int $latestAvailableYear = null
    ): array {
        $monthOrder = [
            'Januari' => 1, 'Februari' => 2, 'Maret' => 3, 'April' => 4,
            'Mei' => 5, 'Juni' => 6, 'Juli' => 7, 'Agustus' => 8,
            'September' => 9, 'Oktober' => 10, 'November' => 11, 'Desember' => 12,
            'Lainnya' => 13,
        ];

        $distinctYears = [];
        foreach ($items as $row) {
            $dt = $this->parseItemDate($row->tanggal);
            if ($dt) {
                $distinctYears[$dt->year] = true;
            }
        }
        $multiYearMode = count($distinctYears) > 1;

        $totalPenjualan = 0.0;
        $salesBreakdown = [];
        $pesananSales = [];
        $ptBreakdown = [];
        $brandBreakdown = [];
        $monthBreakdown = [];
        $monthSortKeys = [];
        $outletDetailsMap = [];
        $produkDetailsMap = [];

        foreach ($items as $row) {
            $val = (float) ($row->total ?? 0);
            $totalPenjualan += $val;
            $rowPt = $this->resolveRowPtName($row);
            $dt = $this->parseItemDate($row->tanggal);

            $mName = 'Lainnya';
            $mChartKey = 'Lainnya';
            $mSortKey = '9999-99';
            if ($dt) {
                $mName = self::MONTHS_INDO[$dt->month] ?? 'Lainnya';
                if ($multiYearMode) {
                    $mChartKey = (self::MONTHS_SHORT_INDO[$dt->month] ?? $dt->format('M')) . ' ' . $dt->year;
                    $mSortKey = $dt->format('Y-m');
                } else {
                    $mChartKey = $mName;
                    $mSortKey = str_pad((string) $dt->month, 2, '0', STR_PAD_LEFT);
                }
            }
            $monthBreakdown[$mChartKey] = ($monthBreakdown[$mChartKey] ?? 0.0) + $val;
            $monthSortKeys[$mChartKey] = $mSortKey;

            $pel = $row->outlet ? trim((string) $row->outlet->name) : '';
            if ($pel !== '' && $pel !== '-') {
                if (!isset($outletDetailsMap[$pel])) {
                    $outletDetailsMap[$pel] = ['total' => 0.0, 'count' => 0, 'pt' => [], 'bulan' => []];
                }
                $outletDetailsMap[$pel]['total'] += $val;
                $outletDetailsMap[$pel]['count'] += 1;
                $outletDetailsMap[$pel]['pt'][$rowPt] = ($outletDetailsMap[$pel]['pt'][$rowPt] ?? 0.0) + $val;
                $outletDetailsMap[$pel]['bulan'][$mName] = ($outletDetailsMap[$pel]['bulan'][$mName] ?? 0.0) + $val;
            }

            $nBrand = trim((string) ($row->brand ?? ''));
            if ($nBrand !== '' && $nBrand !== '-') {
                $brandBreakdown[$nBrand] = ($brandBreakdown[$nBrand] ?? 0.0) + $val;
            }

            $prod = trim((string) ($row->nama_produk ?? ''));
            if ($prod === '' || $prod === '-') {
                $faktur = trim((string) ($row->no_faktur ?? ''));
                $prod = $faktur !== '' ? 'Faktur ' . $faktur : '';
            }
            if ($prod !== '') {
                $qtyVal = $this->parseFlexibleNumber($row->qty ?? 0);
                if (!isset($produkDetailsMap[$prod])) {
                    $produkDetailsMap[$prod] = [
                        'total' => 0.0,
                        'count' => 0,
                        'qty' => 0.0,
                        'satuan' => trim((string) ($row->satuan ?? '')) ?: 'Pcs',
                        'pt' => [],
                        'bulan' => [],
                    ];
                }
                $produkDetailsMap[$prod]['total'] += $val;
                $produkDetailsMap[$prod]['count'] += 1;
                $produkDetailsMap[$prod]['qty'] += $qtyVal;
                $produkDetailsMap[$prod]['pt'][$rowPt] = ($produkDetailsMap[$prod]['pt'][$rowPt] ?? 0.0) + $val;
                $produkDetailsMap[$prod]['bulan'][$mName] = ($produkDetailsMap[$prod]['bulan'][$mName] ?? 0.0) + $val;
            }

            $namaSales = $this->resolveRowSalesName($row, $rowPt);
            $salesBreakdown[$namaSales] = ($salesBreakdown[$namaSales] ?? 0.0) + $val;
            $pesananSales[$namaSales] = ($pesananSales[$namaSales] ?? 0) + 1;

            if ($rowPt !== '') {
                $ptBreakdown[$rowPt] = ($ptBreakdown[$rowPt] ?? 0.0) + $val;
            }
        }

        arsort($salesBreakdown);
        arsort($pesananSales);
        arsort($ptBreakdown);
        arsort($brandBreakdown);

        uasort($outletDetailsMap, fn($a, $b) => $b['total'] <=> $a['total']);
        uasort($produkDetailsMap, function ($a, $b) {
            if ($b['total'] != $a['total']) {
                return $b['total'] <=> $a['total'];
            }
            return $b['count'] <=> $a['count'];
        });

        $totalOutletNominal = 0.0;
        foreach ($outletDetailsMap as $od) {
            $totalOutletNominal += $od['total'];
        }
        $outletDetailFormatted = [];
        foreach (array_slice($outletDetailsMap, 0, 15, true) as $outlet => $od) {
            $ptFmt = [];
            arsort($od['pt']);
            foreach ($od['pt'] as $pt => $v) {
                $ptFmt[$pt] = $this->formatRpSummary($v);
            }
            $bulanFmt = [];
            uksort($od['bulan'], fn($a, $b) => ($monthOrder[$a] ?? 99) <=> ($monthOrder[$b] ?? 99));
            foreach ($od['bulan'] as $b => $v) {
                $bulanFmt[$b] = $this->formatRpSummary($v);
            }
            $outletDetailFormatted[$outlet] = [
                'total_formatted' => $this->formatRpSummary($od['total']),
                'count' => $od['count'],
                'pt' => $ptFmt,
                'bulan' => $bulanFmt,
            ];
        }

        $totalProdukNominal = 0.0;
        foreach ($produkDetailsMap as $pd) {
            $totalProdukNominal += $pd['total'];
        }
        $produkDetailFormatted = [];
        foreach (array_slice($produkDetailsMap, 0, 15, true) as $prodName => $pd) {
            $ptFmt = [];
            arsort($pd['pt']);
            foreach ($pd['pt'] as $pt => $v) {
                $ptFmt[$pt] = $this->formatRpSummary($v);
            }
            $bulanFmt = [];
            uksort($pd['bulan'], fn($a, $b) => ($monthOrder[$a] ?? 99) <=> ($monthOrder[$b] ?? 99));
            foreach ($pd['bulan'] as $b => $v) {
                $bulanFmt[$b] = $this->formatRpSummary($v);
            }
            $produkDetailFormatted[$prodName] = [
                'total_formatted' => $this->formatRpSummary($pd['total']),
                'total_num' => round($pd['total'], 2),
                'count' => $pd['count'],
                'qty' => round($pd['qty'], 2),
                'satuan' => $pd['satuan'],
                'pt' => $ptFmt,
                'bulan' => $bulanFmt,
            ];
        }

        $salesBreakdownFormatted = [];
        foreach ($salesBreakdown as $s => $v) {
            $salesBreakdownFormatted[$s] = $this->formatRpSummary($v);
        }
        $ptBreakdownFormatted = [];
        foreach ($ptBreakdown as $p => $v) {
            $ptBreakdownFormatted[$p] = $this->formatRpSummary($v);
        }
        $brandBreakdownFormatted = [];
        foreach ($brandBreakdown as $b => $v) {
            $brandBreakdownFormatted[$b] = $this->formatRpSummary($v);
        }

        uksort($monthBreakdown, fn($a, $b) => strcmp($monthSortKeys[$a] ?? '9999-99', $monthSortKeys[$b] ?? '9999-99'));
        $monthBreakdownFormatted = [];
        foreach ($monthBreakdown as $m => $v) {
            $monthBreakdownFormatted[$m] = $this->formatRpSummary($v);
        }

        // Hitung periode bulanan: bulan terpilih jika filter bulan aktif, atau bulan berjalan jika tahun terbaru/berjalan.
        // Untuk tahun sebelumnya tanpa filter bulan, kosongkan (0) agar tidak menampilkan bulan berjalan di tahun lampau.
        $selectedTahun = $effectiveYear;
        $latestActiveYear = max((int) date('Y'), (int) ($latestAvailableYear ?? date('Y')));
        $refSalesBreakdown = [];
        $refPtBreakdown = [];
        $refTotalPenjualan = 0.0;

        if (empty($selectedBulans)) {
            $monthCountForTarget = 1;
            if ($selectedTahun !== null && $selectedTahun < $latestActiveYear) {
                $monthlyPeriodLabel = "Tahun {$selectedTahun}";
                $refItems = collect([]);
            } else {
                $currentMonthNum = (int) date('n');
                $refYear = $selectedTahun ?? $latestActiveYear;
                $monthlyPeriodLabel = (self::MONTHS_INDO[$currentMonthNum] ?? 'Bulan Ini') . ' ' . $refYear;

                $refItems = $items->filter(function ($row) use ($currentMonthNum, $refYear) {
                    $dt = $this->parseItemDate($row->tanggal);
                    return $dt && $dt->month === $currentMonthNum && $dt->year === $refYear;
                });

                foreach ($refItems as $row) {
                    $val = (float) ($row->total ?? 0);
                    $refTotalPenjualan += $val;
                    $rowPt = $this->resolveRowPtName($row);
                    $nSales = $this->resolveRowSalesName($row, $rowPt);
                    $refSalesBreakdown[$nSales] = ($refSalesBreakdown[$nSales] ?? 0.0) + $val;
                    $refPtBreakdown[$rowPt] = ($refPtBreakdown[$rowPt] ?? 0.0) + $val;
                }
            }
        } else {
            $refItems = $items;
            $refSalesBreakdown = $salesBreakdown;
            $refPtBreakdown = $ptBreakdown;
            $refTotalPenjualan = $totalPenjualan;
            $monthCountForTarget = count($selectedBulans);

            if ($monthCountForTarget === 1) {
                $mLabel = self::MONTHS_INDO[$selectedBulans[0]] ?? 'Bulan Terpilih';
                $monthlyPeriodLabel = $selectedTahun ? "{$mLabel} {$selectedTahun}" : $mLabel;
            } elseif ($monthCountForTarget <= 3) {
                $mLabels = array_map(fn($m) => self::MONTHS_SHORT_INDO[$m] ?? (string) $m, $selectedBulans);
                $monthlyPeriodLabel = implode(', ', $mLabels) . ($selectedTahun ? " {$selectedTahun}" : '');
            } else {
                $monthlyPeriodLabel = "{$monthCountForTarget} Bulan Dipilih" . ($selectedTahun ? " ({$selectedTahun})" : '');
            }
        }

        arsort($refPtBreakdown);
        $refPtBreakdownFormatted = [];
        foreach ($refPtBreakdown as $p => $v) {
            $refPtBreakdownFormatted[$p] = $this->formatRpSummary($v);
        }

        arsort($refSalesBreakdown);
        $refSalesBreakdownFormatted = [];
        foreach ($refSalesBreakdown as $s => $v) {
            $refSalesBreakdownFormatted[$s] = $this->formatRpSummary($v);
        }

        // Hitung periode tahunan (tanpa filter bulan)
        $annualPeriodLabel = $selectedTahun ? "Tahun {$selectedTahun}" : 'Semua Tahun';
        $totalPenjualanAnnual = 0.0;
        $ptBreakdownAnnual = [];
        $salesBreakdownAnnual = [];

        foreach ($annualItems as $row) {
            $val = (float) ($row->total ?? 0);
            $totalPenjualanAnnual += $val;
            $rowPt = $this->resolveRowPtName($row);
            if (strtolower($rowPt) !== 'lainnya') {
                $ptBreakdownAnnual[$rowPt] = ($ptBreakdownAnnual[$rowPt] ?? 0.0) + $val;
            }
            $nSales = $this->resolveRowSalesName($row, $rowPt);
            $salesBreakdownAnnual[$nSales] = ($salesBreakdownAnnual[$nSales] ?? 0.0) + $val;
        }

        arsort($ptBreakdownAnnual);
        $ptBreakdownAnnualFormatted = [];
        foreach ($ptBreakdownAnnual as $p => $v) {
            $ptBreakdownAnnualFormatted[$p] = $this->formatRpSummary($v);
        }

        arsort($salesBreakdownAnnual);
        $salesBreakdownAnnualFormatted = [];
        foreach ($salesBreakdownAnnual as $s => $v) {
            $salesBreakdownAnnualFormatted[$s] = $this->formatRpSummary($v);
        }

        // Target & Capaian Bulanan / Tahunan
        $formatCapaian = function (float $sales, float $target): array {
            if ($target <= 0) {
                return ['sales' => $sales, 'percent' => '0%'];
            }
            $capPercent = ($sales / $target) * 100;
            return ['sales' => $sales, 'percent' => number_format($capPercent, 1, ',', '.') . '%'];
        };

        $effectiveCompanyIds = !empty($selectedCompanyIds)
            ? $selectedCompanyIds
            : ($allowedCompanyIds ?? []);
        $companyTargets = $this->resolveCompanyTargets($effectiveCompanyIds);

        $isMarketingScoped = $authUser && $authUser->isMarketingScopedUser();
        $salesFilter = $isMarketingScoped
            ? $authUser->getPrimarySalesLabel()
            : trim((string) $request->input('nama_sales', ''));
        $matchedSalesUserTarget = null;
        if ($isMarketingScoped) {
            $matchedSalesUserTarget = ((float) ($authUser->monthly_target ?? 0) > 0) ? $authUser : null;
        } elseif ($salesFilter !== '') {
            try {
                $matchedSalesUserTarget = User::where(function ($q) use ($salesFilter) {
                    $q->where('name', $salesFilter)
                        ->orWhere('spreadsheet_sales_name', $salesFilter);
                })->where('monthly_target', '>', 0)->first();
            } catch (\Throwable $e) {
                $matchedSalesUserTarget = null;
            }
        }

        $targetBulanan = 0.0;
        $targetDetail = [];
        $capaianDetail = [];

        if ($matchedSalesUserTarget) {
            $targetBulanan = (float) $matchedSalesUserTarget->monthly_target * $monthCountForTarget;
            $salesKey = $matchedSalesUserTarget->spreadsheet_sales_name ?: $matchedSalesUserTarget->name;
            $userPenjualan = 0.0;
            foreach ($refSalesBreakdown as $key => $val) {
                if (strcasecmp(trim($key), trim($salesKey)) === 0 || strcasecmp(trim($key), trim($matchedSalesUserTarget->name)) === 0) {
                    $userPenjualan += $val;
                }
            }
            if ($userPenjualan == 0.0) {
                $userPenjualan = $refTotalPenjualan;
            }
            $targetDetail[$matchedSalesUserTarget->name] = $this->formatRpSummary($targetBulanan);
            $capaianDetail[$matchedSalesUserTarget->name] = $formatCapaian($userPenjualan, $targetBulanan);
        } elseif (!$isMarketingScoped && $companyTargets->count() > 0) {
            foreach ($companyTargets as $ct) {
                $ctMonthlyBase = ($ct->monthly_target > 0)
                    ? (float) $ct->monthly_target
                    : (($ct->annual_target > 0) ? round((float) $ct->annual_target / 12) : 0.0);
                $ctMonthlyTarget = $ctMonthlyBase * $monthCountForTarget;
                $targetBulanan += $ctMonthlyTarget;

                $ptPenjualan = $this->sumSalesForCompanyTarget($refItems, $ct);
                $targetDetail[$ct->name] = $ctMonthlyTarget > 0 ? $this->formatRpSummary($ctMonthlyTarget) : 'Tanpa Target';
                $capaianDetail[$ct->name] = $formatCapaian($ptPenjualan, $ctMonthlyTarget);
            }
        } elseif (!$isMarketingScoped) {
            try {
                $usersWithTarget = User::whereNotNull('monthly_target')
                    ->where('monthly_target', '>', 0)
                    ->orderByDesc('monthly_target')
                    ->get();
                foreach ($usersWithTarget as $u) {
                    $uTarget = (float) $u->monthly_target * $monthCountForTarget;
                    $targetBulanan += $uTarget;
                    $salesKey = $u->spreadsheet_sales_name ?: $u->name;
                    $userPenjualan = 0.0;
                    foreach ($refSalesBreakdown as $key => $val) {
                        if (strcasecmp(trim($key), trim($salesKey)) === 0 || strcasecmp(trim($key), trim($u->name)) === 0) {
                            $userPenjualan += $val;
                        }
                    }
                    $targetDetail[$u->name] = $this->formatRpSummary($uTarget);
                    $capaianDetail[$u->name] = $formatCapaian($userPenjualan, $uTarget);
                }
            } catch (\Throwable $e) {
            }
        }

        foreach ($targetDetail as $key => $val) {
            if (isset($capaianDetail[$key])) {
                $salesVal = $capaianDetail[$key]['sales'] ?? 0.0;
                $percentStr = $capaianDetail[$key]['percent'] ?? '0%';
                if ($val === 'Tanpa Target' || $percentStr === 'Tanpa Target' || $percentStr === '-') {
                    $targetDetail[$key] = $this->formatRpSummary($salesVal) . ' (Tanpa Target)';
                } else {
                    $targetDetail[$key] = $this->formatRpSummary($salesVal) . ' (' . $percentStr . ')';
                }
            }
        }

        $capaianTarget = null;
        if ($targetBulanan > 0) {
            $capPercent = ($refTotalPenjualan / $targetBulanan) * 100;
            $capaianTarget = number_format($capPercent, 1, ',', '.') . '%';
        }

        $targetTahunan = 'Tanpa Target';
        $capaianTahunan = '-';
        $targetTahunanDetail = [];
        $capaianTahunanDetail = [];

        if ($matchedSalesUserTarget) {
            $annualSalesTarget = (float) $matchedSalesUserTarget->monthly_target * 12;
            $targetTahunan = $this->formatRpSummary($annualSalesTarget);
            $capAnn = $annualSalesTarget > 0 ? ($totalPenjualanAnnual / $annualSalesTarget) * 100 : 0.0;
            $capaianTahunan = number_format($capAnn, 1, ',', '.') . '%';
            $targetTahunanDetail[$matchedSalesUserTarget->name] = $this->formatRpSummary($totalPenjualanAnnual) . ' (' . $capaianTahunan . ')';
            $capaianTahunanDetail[$matchedSalesUserTarget->name] = $capaianTahunan;
        } elseif ($isMarketingScoped) {
            $label = $salesFilter !== '' ? $salesFilter : ($authUser->name ?? 'Sales');
            $targetTahunanDetail[$label] = $this->formatRpSummary($totalPenjualanAnnual) . ' (Tanpa Target)';
            $capaianTahunanDetail[$label] = '-';
        } else {
            $targetTahunanVal = (float) $companyTargets->sum('annual_target');
            if ($targetTahunanVal > 0) {
                $targetTahunan = $this->formatRpSummary($targetTahunanVal);
                foreach ($companyTargets as $ct) {
                    $ptPenjualanAnn = $this->sumSalesForCompanyTarget($annualItems, $ct);
                    $capPercent = ($ct->annual_target > 0) ? ($ptPenjualanAnn / (float) $ct->annual_target) * 100 : 0.0;
                    $targetTahunanDetail[$ct->name] = $this->formatRpSummary($ptPenjualanAnn) . ' (' . number_format($capPercent, 1, ',', '.') . '%)';
                    $capaianTahunanDetail[$ct->name] = number_format($capPercent, 1, ',', '.') . '%';
                }
                $capPercentTahunan = ($totalPenjualanAnnual / $targetTahunanVal) * 100;
                $capaianTahunan = number_format($capPercentTahunan, 1, ',', '.') . '%';
            } else {
                $label = 'Semua PT';
                if (!empty($selectedCompanyIds)) {
                    $cNames = Company::whereIn('id', $selectedCompanyIds)->orderBy('name')->pluck('name')->all();
                    if (!empty($cNames)) {
                        $label = implode(', ', $cNames);
                    }
                }
                $targetTahunanDetail[$label] = $this->formatRpSummary($totalPenjualanAnnual) . ' (Tanpa Target)';
                $capaianTahunanDetail[$label] = '-';
            }
        }

        // Breakdown jenis barang (BMHP / ALAT) sebelum filter jenis_barang agar quick filter selalu informatif
        $bmhpRows = $jenisScopeItems->filter(fn($r) => strtoupper(trim((string) ($r->jenis_barang ?? ''))) === 'BMHP');
        $alatRows = $jenisScopeItems->filter(fn($r) => strtoupper(trim((string) ($r->jenis_barang ?? ''))) === 'ALAT');

        $buildPtTotals = function ($rows): array {
            $map = [];
            foreach ($rows as $r) {
                $ptName = $this->resolveRowPtName($r);
                $map[$ptName] = ($map[$ptName] ?? 0.0) + (float) ($r->total ?? 0);
            }
            arsort($map);
            $out = [];
            foreach ($map as $pt => $val) {
                $out[$pt] = round($val, 2);
            }
            return $out;
        };

        $topOutletName = !empty($outletDetailsMap) ? array_key_first($outletDetailsMap) : '-';
        $topProdukName = !empty($produkDetailsMap) ? array_key_first($produkDetailsMap) : '-';

        return [
            'total_transaksi' => $items->count(),
            'total_pendapatan' => round($totalPenjualan, 2),
            'pendapatan_bmhp' => round($items->filter(fn($r) => strtoupper(trim((string) ($r->jenis_barang ?? ''))) === 'BMHP')->sum('total'), 2),
            'pendapatan_alat' => round($items->filter(fn($r) => strtoupper(trim((string) ($r->jenis_barang ?? ''))) === 'ALAT')->sum('total'), 2),
            'jenis_breakdown' => [
                'all_count' => $jenisScopeItems->count(),
                'all_total' => round((float) $jenisScopeItems->sum('total'), 2),
                'all_pt' => $buildPtTotals($jenisScopeItems),
                'bmhp_count' => $bmhpRows->count(),
                'bmhp_total' => round((float) $bmhpRows->sum('total'), 2),
                'bmhp_pt' => $buildPtTotals($bmhpRows),
                'alat_count' => $alatRows->count(),
                'alat_total' => round((float) $alatRows->sum('total'), 2),
                'alat_pt' => $buildPtTotals($alatRows),
            ],
            'monthly_period_label' => $monthlyPeriodLabel,
            'annual_period_label' => $annualPeriodLabel,
            'total_penjualan' => $this->formatRpSummary($totalPenjualanAnnual),
            'total_penjualan_filtered' => $this->formatRpSummary($totalPenjualan),
            'total_penjualan_bulan_ini' => $this->formatRpSummary($refTotalPenjualan),
            'target_bulanan' => $targetBulanan > 0 ? $this->formatRpSummary($targetBulanan) : null,
            'capaian_target' => $capaianTarget,
            'target_tahunan' => $targetTahunan,
            'capaian_tahunan' => $capaianTahunan,
            'target_tahunan_detail' => $targetTahunanDetail,
            'capaian_tahunan_detail' => $capaianTahunanDetail,
            'target_detail' => $targetDetail,
            'capaian_detail' => $capaianDetail,
            'top_outlet' => $topOutletName,
            'top_produk' => $topProdukName,
            'total_pesanan' => $items->count(),
            'total_outlet' => $this->formatRpSummary($totalOutletNominal),
            'total_produk' => $this->formatRpSummary($totalProdukNominal),
            'penjualan_detail' => $salesBreakdownFormatted,
            'sales_penjualan_bulan_ini' => $refSalesBreakdownFormatted,
            'sales_penjualan_tahunan' => $salesBreakdownAnnualFormatted,
            'pt_penjualan_detail' => $ptBreakdownFormatted,
            'pt_penjualan_bulan_ini' => $refPtBreakdownFormatted,
            'pt_penjualan_tahunan' => $ptBreakdownAnnualFormatted,
            'brand_detail' => $brandBreakdownFormatted,
            'bulan_detail' => $monthBreakdownFormatted,
            'outlet_detail' => $outletDetailFormatted,
            'produk_detail' => $produkDetailFormatted,
            'pesanan_sales' => $pesananSales,
        ];
    }

    private function resolveSalesNameFromStrings(?string $rawSales, string $rowPt): string
    {
        $namaSales = strtoupper(trim((string) ($rawSales ?? '')));
        if ($namaSales !== '' && $namaSales !== '-') {
            return $namaSales;
        }
        if (stripos($rowPt, 'MSI') !== false || stripos($rowPt, 'MULTI SENTOSA') !== false) {
            return 'KANTOR MSI';
        }
        if (stripos($rowPt, 'SANZAYA') !== false) {
            return 'KANTOR SANZAYA';
        }
        return 'KANTOR ' . strtoupper($rowPt ?: 'PUSAT');
    }

    private function sumSalesForCompanyTargetFromMap(array $companyTotals, array $companyMap, CompanyTarget $ct): float
    {
        $ctCompanyIds = $ct->companies
            ? $ct->companies->pluck('id')->map(fn($id) => (int) $id)->all()
            : [];
        $sum = 0.0;
        foreach ($companyTotals as $companyId => $total) {
            $cid = (int) $companyId;
            $rowPt = $companyMap[$cid] ?? 'Lainnya';
            if (
                ($cid > 0 && in_array($cid, $ctCompanyIds, true))
                || ReportController::matchesPtRow($rowPt, '', [$ct->name])
            ) {
                $sum += (float) $total;
            }
        }
        return $sum;
    }

    private function buildAnalyticsSummarySql(
        Request $request,
        array $selectedCompanyIds,
        ?array $allowedCompanyIds,
        array $selectedBulans,
        ?User $authUser,
        ?int $effectiveYear,
        int $latestAvailableYear,
        array $schemaMeta
    ): array {
        $monthOrder = [
            'Januari' => 1, 'Februari' => 2, 'Maret' => 3, 'April' => 4,
            'Mei' => 5, 'Juni' => 6, 'Juli' => 7, 'Agustus' => 8,
            'September' => 9, 'Oktober' => 10, 'November' => 11, 'Desember' => 12,
            'Lainnya' => 13,
        ];

        $hasPm = (bool) ($schemaMeta['has_payment_method'] ?? false);
        $baseQuery = fn (bool $ignoreBulan = false, bool $ignoreJenis = false) => $this->buildFilteredQuery(
            $request,
            $allowedCompanyIds,
            $ignoreBulan,
            $ignoreJenis,
            $authUser,
            $effectiveYear,
            $hasPm
        );

        // Company ID -> Clean PT name lookup (tiny table, ~5 rows)
        $companyMap = [];
        foreach (Company::get(['id', 'name']) as $c) {
            $n = trim((string) $c->name);
            $companyMap[(int) $c->id] = ($n === '' || $n === '-') ? 'Lainnya' : $n;
        }
        $ptOf = fn ($cid): string => $companyMap[(int) ($cid ?? 0)] ?? 'Lainnya';

        // Q1: Monthly breakdown + total count + total revenue + multi-year detection
        $monthRows = $baseQuery(false, false)
            ->selectRaw('YEAR(tanggal) as yr, MONTH(tanggal) as mo, COUNT(*) as cnt, COALESCE(SUM(total), 0) as sum_total')
            ->groupByRaw('YEAR(tanggal), MONTH(tanggal)')
            ->get();

        $distinctYears = [];
        $totalTransaksi = 0;
        $totalPenjualan = 0.0;
        foreach ($monthRows as $mr) {
            $totalTransaksi += (int) $mr->cnt;
            $totalPenjualan += (float) $mr->sum_total;
            if (!empty($mr->yr)) {
                $distinctYears[(int) $mr->yr] = true;
            }
        }
        $multiYearMode = count($distinctYears) > 1;

        $monthBreakdown = [];
        $monthSortKeys = [];
        foreach ($monthRows as $mr) {
            $val = (float) $mr->sum_total;
            $yr = (int) ($mr->yr ?? 0);
            $mo = (int) ($mr->mo ?? 0);
            if ($yr > 0 && $mo >= 1 && $mo <= 12) {
                $mName = self::MONTHS_INDO[$mo] ?? 'Lainnya';
                if ($multiYearMode) {
                    $mChartKey = (self::MONTHS_SHORT_INDO[$mo] ?? (string) $mo) . ' ' . $yr;
                    $mSortKey = sprintf('%04d-%02d', $yr, $mo);
                } else {
                    $mChartKey = $mName;
                    $mSortKey = sprintf('%02d', $mo);
                }
            } else {
                $mChartKey = 'Lainnya';
                $mSortKey = '9999-99';
            }
            $monthBreakdown[$mChartKey] = ($monthBreakdown[$mChartKey] ?? 0.0) + $val;
            $monthSortKeys[$mChartKey] = $mSortKey;
        }
        uksort($monthBreakdown, fn($a, $b) => strcmp($monthSortKeys[$a] ?? '9999-99', $monthSortKeys[$b] ?? '9999-99'));
        $monthBreakdownFormatted = [];
        foreach ($monthBreakdown as $m => $v) {
            $monthBreakdownFormatted[$m] = $this->formatRpSummary($v);
        }

        // Q2: Sales & PT breakdown + order counts per sales (1 compact GROUP BY)
        $salesPtRows = $baseQuery(false, false)
            ->selectRaw('company_id, nama_sales, COUNT(*) as cnt, COALESCE(SUM(total), 0) as sum_total')
            ->groupBy('company_id', 'nama_sales')
            ->get();

        $salesBreakdown = [];
        $pesananSales = [];
        $ptBreakdown = [];
        $companyTotalsFiltered = [];

        foreach ($salesPtRows as $sr) {
            $cid = (int) ($sr->company_id ?? 0);
            $val = (float) $sr->sum_total;
            $cnt = (int) $sr->cnt;
            $rowPt = $ptOf($cid);
            $namaSales = $this->resolveSalesNameFromStrings($sr->nama_sales, $rowPt);

            $salesBreakdown[$namaSales] = ($salesBreakdown[$namaSales] ?? 0.0) + $val;
            $pesananSales[$namaSales] = ($pesananSales[$namaSales] ?? 0) + $cnt;
            $ptBreakdown[$rowPt] = ($ptBreakdown[$rowPt] ?? 0.0) + $val;
            $companyTotalsFiltered[$cid] = ($companyTotalsFiltered[$cid] ?? 0.0) + $val;
        }
        arsort($salesBreakdown);
        arsort($pesananSales);
        arsort($ptBreakdown);

        $salesBreakdownFormatted = [];
        foreach ($salesBreakdown as $s => $v) {
            $salesBreakdownFormatted[$s] = $this->formatRpSummary($v);
        }
        $ptBreakdownFormatted = [];
        foreach ($ptBreakdown as $p => $v) {
            $ptBreakdownFormatted[$p] = $this->formatRpSummary($v);
        }

        // Q3: Brand breakdown
        $brandRows = $baseQuery(false, false)
            ->whereNotNull('brand')
            ->where('brand', '!=', '')
            ->where('brand', '!=', '-')
            ->selectRaw('TRIM(brand) as brand_name, COALESCE(SUM(total), 0) as sum_total')
            ->groupByRaw('TRIM(brand)')
            ->orderByDesc('sum_total')
            ->get();

        $brandBreakdownFormatted = [];
        foreach ($brandRows as $br) {
            $bn = trim((string) ($br->brand_name ?? ''));
            if ($bn !== '' && $bn !== '-') {
                $brandBreakdownFormatted[$bn] = $this->formatRpSummary((float) $br->sum_total);
            }
        }

        // Q4: Outlet ranking (SQL GROUP BY outlet_id, fetch PT/month breakdown ONLY for Top 15!)
        $outletAggRows = $baseQuery(false, false)
            ->whereNotNull('outlet_id')
            ->selectRaw('outlet_id, COUNT(*) as cnt, COALESCE(SUM(total), 0) as sum_total')
            ->groupBy('outlet_id')
            ->get();

        $outletIdsPresent = $outletAggRows->pluck('outlet_id')->map(fn($id) => (int) $id)->unique()->all();
        $outletNameMap = !empty($outletIdsPresent)
            ? Outlet::whereIn('id', $outletIdsPresent)->pluck('name', 'id')->map(fn($n) => trim((string) $n))->all()
            : [];

        $outletByName = [];
        $outletIdsByName = [];
        $totalOutletNominal = 0.0;
        foreach ($outletAggRows as $or) {
            $oid = (int) $or->outlet_id;
            $name = $outletNameMap[$oid] ?? '';
            if ($name === '' || $name === '-') {
                continue;
            }
            $val = (float) $or->sum_total;
            $totalOutletNominal += $val;
            if (!isset($outletByName[$name])) {
                $outletByName[$name] = ['total' => 0.0, 'count' => 0];
                $outletIdsByName[$name] = [];
            }
            $outletByName[$name]['total'] += $val;
            $outletByName[$name]['count'] += (int) $or->cnt;
            $outletIdsByName[$name][] = $oid;
        }
        uasort($outletByName, fn($a, $b) => $b['total'] <=> $a['total']);
        $topOutlets = array_slice($outletByName, 0, 15, true);
        $topOutletName = !empty($topOutlets) ? array_key_first($topOutlets) : '-';

        $topOutletIds = [];
        foreach (array_keys($topOutlets) as $oName) {
            foreach ($outletIdsByName[$oName] as $oid) {
                $topOutletIds[] = $oid;
            }
        }
        $topOutletIds = array_values(array_unique($topOutletIds));

        $outletPtMap = [];
        $outletBulanMap = [];
        if (!empty($topOutletIds)) {
            $oPtRows = $baseQuery(false, false)
                ->whereIn('outlet_id', $topOutletIds)
                ->selectRaw('outlet_id, company_id, COALESCE(SUM(total), 0) as sum_total')
                ->groupBy('outlet_id', 'company_id')
                ->get();
            foreach ($oPtRows as $r) {
                $nm = $outletNameMap[(int) $r->outlet_id] ?? '';
                if ($nm !== '') {
                    $pt = $ptOf($r->company_id);
                    $outletPtMap[$nm][$pt] = ($outletPtMap[$nm][$pt] ?? 0.0) + (float) $r->sum_total;
                }
            }

            $oMoRows = $baseQuery(false, false)
                ->whereIn('outlet_id', $topOutletIds)
                ->selectRaw('outlet_id, MONTH(tanggal) as mo, COALESCE(SUM(total), 0) as sum_total')
                ->groupByRaw('outlet_id, MONTH(tanggal)')
                ->get();
            foreach ($oMoRows as $r) {
                $nm = $outletNameMap[(int) $r->outlet_id] ?? '';
                if ($nm !== '') {
                    $mo = (int) ($r->mo ?? 0);
                    $mLabel = self::MONTHS_INDO[$mo] ?? 'Lainnya';
                    $outletBulanMap[$nm][$mLabel] = ($outletBulanMap[$nm][$mLabel] ?? 0.0) + (float) $r->sum_total;
                }
            }
        }

        $outletDetailFormatted = [];
        foreach ($topOutlets as $oName => $od) {
            $ptRaw = $outletPtMap[$oName] ?? [];
            arsort($ptRaw);
            $ptFmt = [];
            foreach ($ptRaw as $pt => $v) {
                $ptFmt[$pt] = $this->formatRpSummary($v);
            }
            $bRaw = $outletBulanMap[$oName] ?? [];
            uksort($bRaw, fn($a, $b) => ($monthOrder[$a] ?? 99) <=> ($monthOrder[$b] ?? 99));
            $bFmt = [];
            foreach ($bRaw as $b => $v) {
                $bFmt[$b] = $this->formatRpSummary($v);
            }
            $outletDetailFormatted[$oName] = [
                'total_formatted' => $this->formatRpSummary($od['total']),
                'count' => $od['count'],
                'pt' => $ptFmt,
                'bulan' => $bFmt,
            ];
        }

        // Q5: Product ranking (SQL GROUP BY effective product key, detail ONLY for Top 15!)
        $prodExpr = "CASE WHEN TRIM(COALESCE(nama_produk, '')) NOT IN ('', '-') THEN TRIM(nama_produk) WHEN TRIM(COALESCE(no_faktur, '')) != '' THEN CONCAT('Faktur ', TRIM(no_faktur)) ELSE '' END";
        $prodAggRows = $baseQuery(false, false)
            ->selectRaw("{$prodExpr} as prod_key, COUNT(*) as cnt, COALESCE(SUM(total), 0) as sum_total, COALESCE(SUM(CAST(REPLACE(COALESCE(qty, '0'), ',', '.') AS DECIMAL(18,2))), 0) as sum_qty, SUBSTRING_INDEX(GROUP_CONCAT(NULLIF(TRIM(COALESCE(satuan, '')), '') ORDER BY tanggal DESC, id DESC SEPARATOR '||'), '||', 1) as satuan_val")
            ->groupByRaw($prodExpr)
            ->get();

        $produkDetailsMap = [];
        $totalProdukNominal = 0.0;
        foreach ($prodAggRows as $pr) {
            $pk = trim((string) ($pr->prod_key ?? ''));
            if ($pk === '') {
                continue;
            }
            $val = (float) $pr->sum_total;
            $totalProdukNominal += $val;
            $produkDetailsMap[$pk] = [
                'total' => $val,
                'count' => (int) $pr->cnt,
                'qty' => (float) $pr->sum_qty,
                'satuan' => trim((string) ($pr->satuan_val ?? '')) ?: 'Pcs',
            ];
        }
        uasort($produkDetailsMap, function ($a, $b) {
            if ($b['total'] != $a['total']) {
                return $b['total'] <=> $a['total'];
            }
            return $b['count'] <=> $a['count'];
        });
        $topProducts = array_slice($produkDetailsMap, 0, 15, true);
        $topProdukName = !empty($topProducts) ? array_key_first($topProducts) : '-';

        $prodPtMap = [];
        $prodBulanMap = [];
        $topProdKeys = array_keys($topProducts);
        if (!empty($topProdKeys)) {
            $placeholders = implode(',', array_fill(0, count($topProdKeys), '?'));

            $pPtRows = $baseQuery(false, false)
                ->whereRaw("({$prodExpr}) IN ({$placeholders})", $topProdKeys)
                ->selectRaw("{$prodExpr} as prod_key, company_id, COALESCE(SUM(total), 0) as sum_total")
                ->groupByRaw("{$prodExpr}, company_id")
                ->get();
            foreach ($pPtRows as $r) {
                $pk = trim((string) $r->prod_key);
                $pt = $ptOf($r->company_id);
                $prodPtMap[$pk][$pt] = ($prodPtMap[$pk][$pt] ?? 0.0) + (float) $r->sum_total;
            }

            $pMoRows = $baseQuery(false, false)
                ->whereRaw("({$prodExpr}) IN ({$placeholders})", $topProdKeys)
                ->selectRaw("{$prodExpr} as prod_key, MONTH(tanggal) as mo, COALESCE(SUM(total), 0) as sum_total")
                ->groupByRaw("{$prodExpr}, MONTH(tanggal)")
                ->get();
            foreach ($pMoRows as $r) {
                $pk = trim((string) $r->prod_key);
                $mo = (int) ($r->mo ?? 0);
                $mLabel = self::MONTHS_INDO[$mo] ?? 'Lainnya';
                $prodBulanMap[$pk][$mLabel] = ($prodBulanMap[$pk][$mLabel] ?? 0.0) + (float) $r->sum_total;
            }
        }

        $produkDetailFormatted = [];
        foreach ($topProducts as $prodName => $pd) {
            $ptRaw = $prodPtMap[$prodName] ?? [];
            arsort($ptRaw);
            $ptFmt = [];
            foreach ($ptRaw as $pt => $v) {
                $ptFmt[$pt] = $this->formatRpSummary($v);
            }
            $bRaw = $prodBulanMap[$prodName] ?? [];
            uksort($bRaw, fn($a, $b) => ($monthOrder[$a] ?? 99) <=> ($monthOrder[$b] ?? 99));
            $bFmt = [];
            foreach ($bRaw as $b => $v) {
                $bFmt[$b] = $this->formatRpSummary($v);
            }
            $produkDetailFormatted[$prodName] = [
                'total_formatted' => $this->formatRpSummary($pd['total']),
                'total_num' => round($pd['total'], 2),
                'count' => $pd['count'],
                'qty' => round($pd['qty'], 2),
                'satuan' => $pd['satuan'],
                'pt' => $ptFmt,
                'bulan' => $bFmt,
            ];
        }

        // Q6: Reference Monthly Period
        $selectedTahun = $effectiveYear;
        $latestActiveYear = max((int) date('Y'), $latestAvailableYear);
        $refSalesBreakdown = [];
        $refPtBreakdown = [];
        $refCompanyTotals = [];
        $refTotalPenjualan = 0.0;

        if (empty($selectedBulans)) {
            $monthCountForTarget = 1;
            if ($selectedTahun !== null && $selectedTahun < $latestActiveYear) {
                $monthlyPeriodLabel = "Tahun {$selectedTahun}";
            } else {
                $currentMonthNum = (int) date('n');
                $refYear = $selectedTahun ?? $latestActiveYear;
                $monthlyPeriodLabel = (self::MONTHS_INDO[$currentMonthNum] ?? 'Bulan Ini') . ' ' . $refYear;

                $refStart = sprintf('%04d-%02d-01', $refYear, $currentMonthNum);
                $refEnd = Carbon::create($refYear, $currentMonthNum, 1)->addMonth()->format('Y-m-d');
                $refRows = $baseQuery(false, false)
                    ->where('tanggal', '>=', $refStart)
                    ->where('tanggal', '<', $refEnd)
                    ->selectRaw('company_id, nama_sales, COALESCE(SUM(total), 0) as sum_total')
                    ->groupBy('company_id', 'nama_sales')
                    ->get();

                foreach ($refRows as $r) {
                    $cid = (int) ($r->company_id ?? 0);
                    $val = (float) $r->sum_total;
                    $rowPt = $ptOf($cid);
                    $nSales = $this->resolveSalesNameFromStrings($r->nama_sales, $rowPt);
                    $refTotalPenjualan += $val;
                    $refSalesBreakdown[$nSales] = ($refSalesBreakdown[$nSales] ?? 0.0) + $val;
                    $refPtBreakdown[$rowPt] = ($refPtBreakdown[$rowPt] ?? 0.0) + $val;
                    $refCompanyTotals[$cid] = ($refCompanyTotals[$cid] ?? 0.0) + $val;
                }
            }
        } else {
            $refSalesBreakdown = $salesBreakdown;
            $refPtBreakdown = $ptBreakdown;
            $refCompanyTotals = $companyTotalsFiltered;
            $refTotalPenjualan = $totalPenjualan;
            $monthCountForTarget = count($selectedBulans);

            if ($monthCountForTarget === 1) {
                $mLabel = self::MONTHS_INDO[$selectedBulans[0]] ?? 'Bulan Terpilih';
                $monthlyPeriodLabel = $selectedTahun ? "{$mLabel} {$selectedTahun}" : $mLabel;
            } elseif ($monthCountForTarget <= 3) {
                $mLabels = array_map(fn($m) => self::MONTHS_SHORT_INDO[$m] ?? (string) $m, $selectedBulans);
                $monthlyPeriodLabel = implode(', ', $mLabels) . ($selectedTahun ? " {$selectedTahun}" : '');
            } else {
                $monthlyPeriodLabel = "{$monthCountForTarget} Bulan Dipilih" . ($selectedTahun ? " ({$selectedTahun})" : '');
            }
        }

        arsort($refPtBreakdown);
        $refPtBreakdownFormatted = [];
        foreach ($refPtBreakdown as $p => $v) {
            $refPtBreakdownFormatted[$p] = $this->formatRpSummary($v);
        }
        arsort($refSalesBreakdown);
        $refSalesBreakdownFormatted = [];
        foreach ($refSalesBreakdown as $s => $v) {
            $refSalesBreakdownFormatted[$s] = $this->formatRpSummary($v);
        }

        // Q7: Annual Period (reuse Q2 if no month filter!)
        $annualPeriodLabel = $selectedTahun ? "Tahun {$selectedTahun}" : 'Semua Tahun';
        $totalPenjualanAnnual = 0.0;
        $ptBreakdownAnnual = [];
        $salesBreakdownAnnual = [];
        $annualCompanyTotals = [];

        $annualRows = empty($selectedBulans)
            ? $salesPtRows
            : $baseQuery(true, false)
                ->selectRaw('company_id, nama_sales, COALESCE(SUM(total), 0) as sum_total')
                ->groupBy('company_id', 'nama_sales')
                ->get();

        foreach ($annualRows as $ar) {
            $cid = (int) ($ar->company_id ?? 0);
            $val = (float) $ar->sum_total;
            $totalPenjualanAnnual += $val;
            $rowPt = $ptOf($cid);
            if (strtolower($rowPt) !== 'lainnya') {
                $ptBreakdownAnnual[$rowPt] = ($ptBreakdownAnnual[$rowPt] ?? 0.0) + $val;
            }
            $nSales = $this->resolveSalesNameFromStrings($ar->nama_sales, $rowPt);
            $salesBreakdownAnnual[$nSales] = ($salesBreakdownAnnual[$nSales] ?? 0.0) + $val;
            $annualCompanyTotals[$cid] = ($annualCompanyTotals[$cid] ?? 0.0) + $val;
        }
        arsort($ptBreakdownAnnual);
        $ptBreakdownAnnualFormatted = [];
        foreach ($ptBreakdownAnnual as $p => $v) {
            $ptBreakdownAnnualFormatted[$p] = $this->formatRpSummary($v);
        }
        arsort($salesBreakdownAnnual);
        $salesBreakdownAnnualFormatted = [];
        foreach ($salesBreakdownAnnual as $s => $v) {
            $salesBreakdownAnnualFormatted[$s] = $this->formatRpSummary($v);
        }

        // Target & Capaian Bulanan / Tahunan
        $formatCapaian = function (float $salesVal, float $target): array {
            if ($target <= 0) {
                return ['sales' => $salesVal, 'percent' => '0%'];
            }
            return ['sales' => $salesVal, 'percent' => number_format(($salesVal / $target) * 100, 1, ',', '.') . '%'];
        };

        $effectiveCompanyIds = !empty($selectedCompanyIds)
            ? $selectedCompanyIds
            : ($allowedCompanyIds ?? []);
        $companyTargets = ($schemaMeta['has_company_targets'] ?? false)
            ? $this->resolveCompanyTargets($effectiveCompanyIds)
            : collect([]);

        $isMarketingScoped = $authUser && $authUser->isMarketingScopedUser();
        $salesFilter = $isMarketingScoped
            ? $authUser->getPrimarySalesLabel()
            : trim((string) $request->input('nama_sales', ''));
        $matchedSalesUserTarget = null;
        if ($isMarketingScoped) {
            $matchedSalesUserTarget = ((float) ($authUser->monthly_target ?? 0) > 0) ? $authUser : null;
        } elseif ($salesFilter !== '') {
            try {
                $matchedSalesUserTarget = User::where(function ($q) use ($salesFilter) {
                    $q->where('name', $salesFilter)
                        ->orWhere('spreadsheet_sales_name', $salesFilter);
                })->where('monthly_target', '>', 0)->first();
            } catch (\Throwable $e) {
                $matchedSalesUserTarget = null;
            }
        }

        $targetBulanan = 0.0;
        $targetDetail = [];
        $capaianDetail = [];

        if ($matchedSalesUserTarget) {
            $targetBulanan = (float) $matchedSalesUserTarget->monthly_target * $monthCountForTarget;
            $salesKey = $matchedSalesUserTarget->spreadsheet_sales_name ?: $matchedSalesUserTarget->name;
            $userPenjualan = 0.0;
            foreach ($refSalesBreakdown as $key => $val) {
                if (strcasecmp(trim($key), trim($salesKey)) === 0 || strcasecmp(trim($key), trim($matchedSalesUserTarget->name)) === 0) {
                    $userPenjualan += $val;
                }
            }
            if ($userPenjualan == 0.0) {
                $userPenjualan = $refTotalPenjualan;
            }
            $targetDetail[$matchedSalesUserTarget->name] = $this->formatRpSummary($targetBulanan);
            $capaianDetail[$matchedSalesUserTarget->name] = $formatCapaian($userPenjualan, $targetBulanan);
        } elseif (!$isMarketingScoped && $companyTargets->count() > 0) {
            foreach ($companyTargets as $ct) {
                $ctMonthlyBase = ($ct->monthly_target > 0)
                    ? (float) $ct->monthly_target
                    : (($ct->annual_target > 0) ? round((float) $ct->annual_target / 12) : 0.0);
                $ctMonthlyTarget = $ctMonthlyBase * $monthCountForTarget;
                $targetBulanan += $ctMonthlyTarget;

                $ptPenjualan = $this->sumSalesForCompanyTargetFromMap($refCompanyTotals, $companyMap, $ct);
                $targetDetail[$ct->name] = $ctMonthlyTarget > 0 ? $this->formatRpSummary($ctMonthlyTarget) : 'Tanpa Target';
                $capaianDetail[$ct->name] = $formatCapaian($ptPenjualan, $ctMonthlyTarget);
            }
        } elseif (!$isMarketingScoped) {
            try {
                $usersWithTarget = User::whereNotNull('monthly_target')
                    ->where('monthly_target', '>', 0)
                    ->orderByDesc('monthly_target')
                    ->get(['name', 'spreadsheet_sales_name', 'monthly_target']);
                foreach ($usersWithTarget as $u) {
                    $uTarget = (float) $u->monthly_target * $monthCountForTarget;
                    $targetBulanan += $uTarget;
                    $salesKey = $u->spreadsheet_sales_name ?: $u->name;
                    $userPenjualan = 0.0;
                    foreach ($refSalesBreakdown as $key => $val) {
                        if (strcasecmp(trim($key), trim($salesKey)) === 0 || strcasecmp(trim($key), trim($u->name)) === 0) {
                            $userPenjualan += $val;
                        }
                    }
                    $targetDetail[$u->name] = $this->formatRpSummary($uTarget);
                    $capaianDetail[$u->name] = $formatCapaian($userPenjualan, $uTarget);
                }
            } catch (\Throwable $e) {}
        }

        foreach ($targetDetail as $key => $val) {
            if (isset($capaianDetail[$key])) {
                $salesVal = $capaianDetail[$key]['sales'] ?? 0.0;
                $percentStr = $capaianDetail[$key]['percent'] ?? '0%';
                if ($val === 'Tanpa Target' || $percentStr === 'Tanpa Target' || $percentStr === '-') {
                    $targetDetail[$key] = $this->formatRpSummary($salesVal) . ' (Tanpa Target)';
                } else {
                    $targetDetail[$key] = $this->formatRpSummary($salesVal) . ' (' . $percentStr . ')';
                }
            }
        }

        $capaianTarget = null;
        if ($targetBulanan > 0) {
            $capaianTarget = number_format(($refTotalPenjualan / $targetBulanan) * 100, 1, ',', '.') . '%';
        }

        $targetTahunan = 'Tanpa Target';
        $capaianTahunan = '-';
        $targetTahunanDetail = [];
        $capaianTahunanDetail = [];

        if ($matchedSalesUserTarget) {
            $annualSalesTarget = (float) $matchedSalesUserTarget->monthly_target * 12;
            $targetTahunan = $this->formatRpSummary($annualSalesTarget);
            $capAnn = $annualSalesTarget > 0 ? ($totalPenjualanAnnual / $annualSalesTarget) * 100 : 0.0;
            $capaianTahunan = number_format($capAnn, 1, ',', '.') . '%';
            $targetTahunanDetail[$matchedSalesUserTarget->name] = $this->formatRpSummary($totalPenjualanAnnual) . ' (' . $capaianTahunan . ')';
            $capaianTahunanDetail[$matchedSalesUserTarget->name] = $capaianTahunan;
        } elseif ($isMarketingScoped) {
            $label = $salesFilter !== '' ? $salesFilter : ($authUser->name ?? 'Sales');
            $targetTahunanDetail[$label] = $this->formatRpSummary($totalPenjualanAnnual) . ' (Tanpa Target)';
            $capaianTahunanDetail[$label] = '-';
        } else {
            $targetTahunanVal = (float) $companyTargets->sum('annual_target');
            if ($targetTahunanVal > 0) {
                $targetTahunan = $this->formatRpSummary($targetTahunanVal);
                foreach ($companyTargets as $ct) {
                    $ptPenjualanAnn = $this->sumSalesForCompanyTargetFromMap($annualCompanyTotals, $companyMap, $ct);
                    $capPercent = ($ct->annual_target > 0) ? ($ptPenjualanAnn / (float) $ct->annual_target) * 100 : 0.0;
                    $targetTahunanDetail[$ct->name] = $this->formatRpSummary($ptPenjualanAnn) . ' (' . number_format($capPercent, 1, ',', '.') . '%)';
                    $capaianTahunanDetail[$ct->name] = number_format($capPercent, 1, ',', '.') . '%';
                }
                $capaianTahunan = number_format(($totalPenjualanAnnual / $targetTahunanVal) * 100, 1, ',', '.') . '%';
            } else {
                $label = 'Semua PT';
                if (!empty($selectedCompanyIds)) {
                    $cNames = Company::whereIn('id', $selectedCompanyIds)->orderBy('name')->pluck('name')->all();
                    if (!empty($cNames)) {
                        $label = implode(', ', $cNames);
                    }
                }
                $targetTahunanDetail[$label] = $this->formatRpSummary($totalPenjualanAnnual) . ' (Tanpa Target)';
                $capaianTahunanDetail[$label] = '-';
            }
        }

        // Q8: Jenis Barang Breakdown (BMHP / ALAT per PT) via SQL GROUP BY
        $jenisRows = $baseQuery(false, true)
            ->selectRaw("UPPER(TRIM(COALESCE(jenis_barang, ''))) as jb, company_id, COUNT(*) as cnt, COALESCE(SUM(total), 0) as sum_total")
            ->groupByRaw("UPPER(TRIM(COALESCE(jenis_barang, ''))), company_id")
            ->get();

        $allCount = 0;
        $allTotal = 0.0;
        $allPt = [];
        $bmhpCount = 0;
        $bmhpTotal = 0.0;
        $bmhpPt = [];
        $alatCount = 0;
        $alatTotal = 0.0;
        $alatPt = [];

        foreach ($jenisRows as $jr) {
            $jb = (string) ($jr->jb ?? '');
            $cnt = (int) $jr->cnt;
            $val = (float) $jr->sum_total;
            $ptName = $ptOf($jr->company_id);

            $allCount += $cnt;
            $allTotal += $val;
            $allPt[$ptName] = ($allPt[$ptName] ?? 0.0) + $val;

            if ($jb === 'BMHP') {
                $bmhpCount += $cnt;
                $bmhpTotal += $val;
                $bmhpPt[$ptName] = ($bmhpPt[$ptName] ?? 0.0) + $val;
            } elseif ($jb === 'ALAT') {
                $alatCount += $cnt;
                $alatTotal += $val;
                $alatPt[$ptName] = ($alatPt[$ptName] ?? 0.0) + $val;
            }
        }

        $sortRoundPt = function (array $map): array {
            arsort($map);
            $out = [];
            foreach ($map as $k => $v) {
                $out[$k] = round($v, 2);
            }
            return $out;
        };

        $activeJenis = strtoupper(trim((string) $request->input('jenis_barang', '')));
        $pendapatanBmhpFiltered = $activeJenis === '' || $activeJenis === 'BMHP' ? $bmhpTotal : 0.0;
        $pendapatanAlatFiltered = $activeJenis === '' || $activeJenis === 'ALAT' ? $alatTotal : 0.0;

        return [
            'total_transaksi' => $totalTransaksi,
            'total_pendapatan' => round($totalPenjualan, 2),
            'pendapatan_bmhp' => round($pendapatanBmhpFiltered, 2),
            'pendapatan_alat' => round($pendapatanAlatFiltered, 2),
            'jenis_breakdown' => [
                'all_count' => $allCount,
                'all_total' => round($allTotal, 2),
                'all_pt' => $sortRoundPt($allPt),
                'bmhp_count' => $bmhpCount,
                'bmhp_total' => round($bmhpTotal, 2),
                'bmhp_pt' => $sortRoundPt($bmhpPt),
                'alat_count' => $alatCount,
                'alat_total' => round($alatTotal, 2),
                'alat_pt' => $sortRoundPt($alatPt),
            ],
            'monthly_period_label' => $monthlyPeriodLabel,
            'annual_period_label' => $annualPeriodLabel,
            'total_penjualan' => $this->formatRpSummary($totalPenjualanAnnual),
            'total_penjualan_filtered' => $this->formatRpSummary($totalPenjualan),
            'total_penjualan_bulan_ini' => $this->formatRpSummary($refTotalPenjualan),
            'target_bulanan' => $targetBulanan > 0 ? $this->formatRpSummary($targetBulanan) : null,
            'capaian_target' => $capaianTarget,
            'target_tahunan' => $targetTahunan,
            'capaian_tahunan' => $capaianTahunan,
            'target_tahunan_detail' => $targetTahunanDetail,
            'capaian_tahunan_detail' => $capaianTahunanDetail,
            'target_detail' => $targetDetail,
            'capaian_detail' => $capaianDetail,
            'top_outlet' => $topOutletName,
            'top_produk' => $topProdukName,
            'total_pesanan' => $totalTransaksi,
            'total_outlet' => $this->formatRpSummary($totalOutletNominal),
            'total_produk' => $this->formatRpSummary($totalProdukNominal),
            'penjualan_detail' => $salesBreakdownFormatted,
            'sales_penjualan_bulan_ini' => $refSalesBreakdownFormatted,
            'sales_penjualan_tahunan' => $salesBreakdownAnnualFormatted,
            'pt_penjualan_detail' => $ptBreakdownFormatted,
            'pt_penjualan_bulan_ini' => $refPtBreakdownFormatted,
            'pt_penjualan_tahunan' => $ptBreakdownAnnualFormatted,
            'brand_detail' => $brandBreakdownFormatted,
            'bulan_detail' => $monthBreakdownFormatted,
            'outlet_detail' => $outletDetailFormatted,
            'produk_detail' => $produkDetailFormatted,
            'pesanan_sales' => $pesananSales,
        ];
    }

    public function index(Request $request)
    {
        $schemaMeta = $this->getSchemaMeta();
        $hasStockLink = (bool) ($schemaMeta['has_stock_link'] ?? false);
        $hasPaymentMethod = (bool) ($schemaMeta['has_payment_method'] ?? false);

        $authUser = auth()->user();
        $isMarketingRestricted = $authUser && $authUser->isMarketingScopedUser();
        $lockedSalesName = $isMarketingRestricted ? $authUser->getPrimarySalesLabel() : '';
        $allowedCompanyIds = $authUser?->getAllowedCompanyIds();
        $selectedCompanyIds = $this->normalizeCompanyIds($request->input('company_id'));
        $selectedBulans = $this->normalizeMonths($request->input('bulan'));
        $yearState = $this->resolveYearState($request, $allowedCompanyIds, $authUser);
        $effectiveYear = $yearState['query_year'];

        $perPageRaw = (int) $request->input('per_page', 50);
        $perPage = in_array($perPageRaw, [25, 50, 100], true) ? $perPageRaw : 50;

        // Native SQL pagination (LIMIT/OFFSET) -> loads ONLY current page rows (25/50/100) into PHP RAM!
        $withRelations = ['company:id,name', 'outlet:id,name'];
        if ($hasStockLink) {
            $withRelations[] = 'warehouseStock:id,name,code,quantity,unit';
        }

        $paginatedItems = $this->buildFilteredQuery(
            $request,
            $allowedCompanyIds,
            false,
            false,
            $authUser,
            $effectiveYear,
            $hasPaymentMethod
        )
            ->with($withRelations)
            ->orderBy('tanggal', 'desc')
            ->orderBy('id', 'desc')
            ->paginate($perPage)
            ->withQueryString();

        $paginatedItems = $this->attachGrandTotalsForPage($paginatedItems, $allowedCompanyIds);

        $cacheVer = LogisticReport::cacheVersion();
        $summaryMemo = null;
        $getSummary = function () use (
            &$summaryMemo,
            $cacheVer,
            $request,
            $selectedCompanyIds,
            $allowedCompanyIds,
            $selectedBulans,
            $authUser,
            $effectiveYear,
            $yearState,
            $schemaMeta,
            $isMarketingRestricted
        ): array {
            if ($summaryMemo !== null) {
                return $summaryMemo;
            }
            $fingerprint = md5(json_encode([
                'v' => $cacheVer,
                'y' => $effectiveYear,
                'dy' => (int) $yearState['default_year'],
                'm' => $selectedBulans,
                'c' => $selectedCompanyIds,
                'ac' => $allowedCompanyIds,
                'jb' => (string) $request->input('jenis_barang', ''),
                'pm' => (string) ($this->normalizePaymentMethod($request->input('metode_pembayaran')) ?? ''),
                'o' => (string) $request->input('outlet_id', ''),
                's' => $isMarketingRestricted ? ('u:' . $authUser->id) : trim((string) $request->input('nama_sales', '')),
                'q' => trim((string) $request->input('search', '')),
                'ym' => date('Y-m'),
            ]));

            $summaryMemo = Cache::remember("logistic_reports:summary:{$fingerprint}", 300, function () use (
                $request,
                $selectedCompanyIds,
                $allowedCompanyIds,
                $selectedBulans,
                $authUser,
                $effectiveYear,
                $yearState,
                $schemaMeta
            ) {
                return $this->buildAnalyticsSummarySql(
                    $request,
                    $selectedCompanyIds,
                    $allowedCompanyIds,
                    $selectedBulans,
                    $authUser,
                    $effectiveYear,
                    (int) $yearState['default_year'],
                    $schemaMeta
                );
            });

            return $summaryMemo;
        };

        $masterScopeKey = md5(json_encode(['v' => $cacheVer, 'ac' => $allowedCompanyIds]));

        return Inertia::render('LogisticReports/Index', [
            'items' => $paginatedItems,
            // Closure props: skipped completely during Inertia partial reloads (e.g., pagination only: ['items'])!
            'summary' => fn () => $getSummary(),
            'chartData' => function () use ($getSummary) {
                $summary = $getSummary();
                $chartData = [];
                foreach ($summary['bulan_detail'] as $label => $rpStr) {
                    $chartData[] = [
                        'tanggal' => $label,
                        'total' => ReportController::parseCurrency($rpStr),
                    ];
                }
                return $chartData;
            },
            'sales' => function () use ($isMarketingRestricted, $lockedSalesName, $authUser, $allowedCompanyIds, $masterScopeKey) {
                if ($isMarketingRestricted) {
                    return $lockedSalesName !== ''
                        ? [['id' => $authUser->id, 'name' => $lockedSalesName]]
                        : [];
                }
                return Cache::remember("logistic_reports:sales:{$masterScopeKey}", 300, function () use ($allowedCompanyIds) {
                    try {
                        $salesUsers = User::role('Sales')->orderBy('name')->get(['id', 'name']);
                        if ($salesUsers->isEmpty()) {
                            $salesUsers = User::orderBy('name')->get(['id', 'name']);
                        }
                    } catch (\Exception $e) {
                        $salesUsers = User::orderBy('name')->get(['id', 'name']);
                    }

                    $reportSalesQuery = LogisticReport::query()
                        ->select('nama_sales')
                        ->distinct()
                        ->whereNotNull('nama_sales')
                        ->where('nama_sales', '!=', '');
                    if ($allowedCompanyIds !== null) {
                        $reportSalesQuery->whereIn('company_id', $allowedCompanyIds);
                    }
                    $existingSalesNames = $reportSalesQuery->pluck('nama_sales')->all();

                    $salesSeen = [];
                    $sales = [];
                    foreach ($salesUsers as $u) {
                        $clean = trim((string) $u->name);
                        if ($clean === '') {
                            continue;
                        }
                        $k = mb_strtolower($clean);
                        if (!isset($salesSeen[$k])) {
                            $salesSeen[$k] = true;
                            $sales[] = ['id' => $u->id, 'name' => $clean];
                        }
                    }
                    foreach ($existingSalesNames as $name) {
                        $clean = trim((string) $name);
                        if ($clean === '' || $clean === '-') {
                            continue;
                        }
                        $k = mb_strtolower($clean);
                        if (!isset($salesSeen[$k])) {
                            $salesSeen[$k] = true;
                            $sales[] = ['id' => null, 'name' => $clean];
                        }
                    }
                    usort($sales, fn($a, $b) => strcasecmp($a['name'], $b['name']));
                    return $sales;
                });
            },
            'outlets' => fn () => Cache::remember('logistic_reports:outlets_list', 300, fn () => Outlet::orderBy('name')->get(['id', 'name'])),
            'companies' => fn () => Cache::remember("logistic_reports:companies:{$masterScopeKey}", 300, function () use ($allowedCompanyIds) {
                $q = Company::orderBy('name');
                if ($allowedCompanyIds !== null) {
                    $q->whereIn('id', $allowedCompanyIds);
                }
                return $q->get(['id', 'name']);
            }),
            'warehouseStocks' => function () use ($schemaMeta) {
                if (!($schemaMeta['has_warehouse_stocks'] ?? false)) {
                    return [];
                }
                $hasStockPrice = (bool) ($schemaMeta['has_stock_price'] ?? false);
                $stockSelectColumns = ['id', 'name', 'code', 'category', 'quantity', 'unit'];
                if ($hasStockPrice) {
                    $stockSelectColumns[] = 'price';
                }
                return WarehouseStock::query()
                    ->orderBy('name')
                    ->get($stockSelectColumns)
                    ->map(fn($s) => [
                        'id' => (int) $s->id,
                        'name' => (string) $s->name,
                        'code' => (string) ($s->code ?? ''),
                        'category' => (string) ($s->category ?? ''),
                        'quantity' => (int) $s->quantity,
                        'unit' => (string) ($s->unit ?? ''),
                        'price' => ($hasStockPrice && $s->price !== null) ? round((float) $s->price, 2) : null,
                    ])
                    ->values()
                    ->all();
            },
            'defaultYear' => (string) $yearState['default_year'],
            'availableYears' => array_map('strval', $yearState['year_options']),
            'filters' => [
                'bulan' => array_map('strval', $selectedBulans),
                'tahun' => $yearState['filter_value'],
                'company_id' => $selectedCompanyIds,
                'jenis_barang' => (string) $request->input('jenis_barang', ''),
                'metode_pembayaran' => (string) ($this->normalizePaymentMethod($request->input('metode_pembayaran')) ?? ''),
                'outlet_id' => (string) $request->input('outlet_id', ''),
                'nama_sales' => $isMarketingRestricted ? $lockedSalesName : (string) $request->input('nama_sales', ''),
                'search' => (string) $request->input('search', ''),
                'per_page' => $perPage,
            ],
            'isMarketingRestricted' => $isMarketingRestricted,
            'lockedSalesName' => $lockedSalesName,
        ]);
    }

    private function parseFlexibleNumber($value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }
        if (is_int($value) || is_float($value)) {
            return (float) $value;
        }

        $str = preg_replace('/[^0-9.,-]/', '', trim((string) $value));
        if ($str === '' || $str === '-') {
            return 0.0;
        }

        $hasDot = str_contains($str, '.');
        $hasComma = str_contains($str, ',');

        if ($hasDot && $hasComma) {
            if (strrpos($str, ',') > strrpos($str, '.')) {
                $str = str_replace('.', '', $str);
                $str = str_replace(',', '.', $str);
            } else {
                $str = str_replace(',', '', $str);
            }
        } elseif ($hasComma) {
            if (substr_count($str, ',') > 1 || preg_match('/^-?[1-9]\d{0,2},\d{3}$/', $str)) {
                $str = str_replace(',', '', $str);
            } else {
                $str = str_replace(',', '.', $str);
            }
        } elseif ($hasDot) {
            if (substr_count($str, '.') > 1 || preg_match('/^-?[1-9]\d{0,2}\.\d{3}$/', $str)) {
                $str = str_replace('.', '', $str);
            }
        }

        return (float) $str;
    }

    public function update(Request $request, $id)
    {
        $request->merge(['id' => $id]);
        return $this->store($request);
    }

    public function store(Request $request)
    {
        WarehouseStockIn::ensureSchema();
        $hasStockLink = Schema::hasColumn('logistic_reports', 'warehouse_stock_id');
        $hasPaymentMethod = Schema::hasColumn('logistic_reports', 'metode_pembayaran');

        $normalizedMerge = [];
        foreach (['hna', 'subtotal', 'ppn'] as $numField) {
            if ($request->has($numField) && $request->input($numField) !== null && $request->input($numField) !== '') {
                $normalizedMerge[$numField] = $this->parseFlexibleNumber($request->input($numField));
            }
        }
        if ($request->has('qty') && $request->input('qty') !== null) {
            $normalizedMerge['qty'] = trim((string) $request->input('qty'));
        }
        if ($request->has('warehouse_stock_id') && ($request->input('warehouse_stock_id') === '' || $request->input('warehouse_stock_id') === '0')) {
            $normalizedMerge['warehouse_stock_id'] = null;
        }
        if ($request->has('metode_pembayaran')) {
            $rawPm = trim((string) ($request->input('metode_pembayaran') ?? ''));
            $normalizedMerge['metode_pembayaran'] = $rawPm === '' ? null : ($this->normalizePaymentMethod($rawPm) ?? $rawPm);
        }
        if (!empty($normalizedMerge)) {
            $request->merge($normalizedMerge);
        }

        $validated = $request->validate([
            'company_id' => 'nullable|exists:companies,id',
            'outlet_name' => 'nullable|string',
            'warehouse_stock_id' => 'nullable|integer|exists:warehouse_stocks,id',
            'jenis_pelanggan' => 'nullable|string',
            'tanggal' => 'nullable|date',
            'nama_sales' => 'nullable|string',
            'no_faktur' => 'nullable|string',
            'id_paket' => 'nullable|string',
            'brand' => 'nullable|string',
            'nama_produk' => 'nullable|string',
            'qty' => 'nullable|string',
            'satuan' => 'nullable|string',
            'hna' => 'nullable|numeric',
            'subtotal' => 'nullable|numeric',
            'ppn' => 'nullable|numeric',
            'jenis_barang' => 'nullable|string',
            'metode_pembayaran' => 'nullable|in:Cash,Kredit',
        ]);

        if (!$hasPaymentMethod) {
            unset($validated['metode_pembayaran']);
        }

        $authUser = auth()->user();
        $isMarketingRestricted = $authUser && $authUser->isMarketingScopedUser();
        if ($isMarketingRestricted) {
            $validated['nama_sales'] = $authUser->getPrimarySalesLabel();
        }

        $allowedCompanyIds = $authUser?->getAllowedCompanyIds();
        if ($allowedCompanyIds !== null) {
            $allowedIntIds = array_map('intval', $allowedCompanyIds);
            if (!empty($validated['company_id']) && !in_array((int) $validated['company_id'], $allowedIntIds, true)) {
                abort(403, 'Akses ditolak: Anda tidak memiliki akses ke perusahaan tersebut.');
            }
        }

        $qty = $this->parseFlexibleNumber($validated['qty'] ?? 0);
        $newQtyInt = max(0, (int) round($qty));
        $hna = $this->parseFlexibleNumber($validated['hna'] ?? 0);
        $validated['hna'] = round($hna, 2);
        $validated['subtotal'] = round($qty * $hna, 2);
        $validated['ppn'] = round($this->parseFlexibleNumber($validated['ppn'] ?? 0), 2);
        $validated['total'] = round($validated['subtotal'] + $validated['ppn'], 2);
        $validated['grand_total'] = 0;

        $newStockId = ($hasStockLink && !empty($validated['warehouse_stock_id']))
            ? (int) $validated['warehouse_stock_id']
            : null;
        if ($hasStockLink) {
            $validated['warehouse_stock_id'] = $newStockId;
        } else {
            unset($validated['warehouse_stock_id']);
        }

        if ($newStockId) {
            $linkedStock = WarehouseStock::find($newStockId);
            if ($linkedStock) {
                if (trim((string) ($validated['nama_produk'] ?? '')) === '') {
                    $validated['nama_produk'] = $linkedStock->name;
                }
                if (trim((string) ($validated['satuan'] ?? '')) === '' && !empty($linkedStock->unit)) {
                    $validated['satuan'] = $linkedStock->unit;
                }
            }
        }

        if (!empty($validated['outlet_name'])) {
            $outletName = trim((string) $validated['outlet_name']);
            $mapping = OutletMapping::where('raw_name', $outletName)->with('outlet')->first();
            if ($mapping && $mapping->outlet) {
                $outletName = $mapping->outlet->name;
            }
            $outlet = Outlet::firstOrCreate(['name' => $outletName]);
            if ($outlet->wasRecentlyCreated) {
                Cache::forget('logistic_reports:outlets_list');
            }
            $validated['outlet_id'] = $outlet->id;
        } else {
            $validated['outlet_id'] = null;
        }
        unset($validated['outlet_name']);

        DB::transaction(function () use ($request, $validated, $allowedCompanyIds, $hasStockLink, $newStockId, $newQtyInt, $authUser, $isMarketingRestricted) {
            if ($request->id) {
                $record = LogisticReport::lockForUpdate()->findOrFail($request->id);
                if ($allowedCompanyIds !== null && $record->company_id && !in_array((int) $record->company_id, array_map('intval', $allowedCompanyIds), true)) {
                    abort(403, 'Akses ditolak.');
                }
                if ($isMarketingRestricted && !$authUser->matchesSalesName($record->nama_sales)) {
                    abort(403, 'Akses ditolak: Anda hanya dapat mengubah data penjualan milik Anda sendiri.');
                }

                $oldStockId = ($hasStockLink && !empty($record->warehouse_stock_id)) ? (int) $record->warehouse_stock_id : null;
                $oldQtyInt = max(0, (int) round($this->parseFlexibleNumber($record->qty ?? 0)));

                if ($hasStockLink) {
                    if ($oldStockId && $oldStockId === $newStockId) {
                        $diff = $newQtyInt - $oldQtyInt;
                        if ($diff !== 0) {
                            $stock = WarehouseStock::lockForUpdate()->find($newStockId);
                            if ($stock) {
                                $stock->quantity = max(0, (int) $stock->quantity - $diff);
                                $stock->save();
                            }
                        }
                    } else {
                        if ($oldStockId && $oldQtyInt > 0) {
                            $oldStock = WarehouseStock::lockForUpdate()->find($oldStockId);
                            if ($oldStock) {
                                $oldStock->quantity = (int) $oldStock->quantity + $oldQtyInt;
                                $oldStock->save();
                            }
                        }
                        if ($newStockId && $newQtyInt > 0) {
                            $newStock = WarehouseStock::lockForUpdate()->find($newStockId);
                            if ($newStock) {
                                $newStock->quantity = max(0, (int) $newStock->quantity - $newQtyInt);
                                $newStock->save();
                            }
                        }
                    }
                }

                $record->update($validated);
            } else {
                LogisticReport::create($validated);

                if ($hasStockLink && $newStockId && $newQtyInt > 0) {
                    $stock = WarehouseStock::lockForUpdate()->find($newStockId);
                    if ($stock) {
                        $stock->quantity = max(0, (int) $stock->quantity - $newQtyInt);
                        $stock->save();
                    }
                }
            }
        });

        $msg = $newStockId
            ? 'Data penjualan berhasil disimpan dan Stok Gudang otomatis disesuaikan.'
            : 'Data penjualan berhasil disimpan.';

        return redirect()->back()->with('success', $msg);
    }

    public function destroy($id)
    {
        WarehouseStockIn::ensureSchema();
        $hasStockLink = Schema::hasColumn('logistic_reports', 'warehouse_stock_id');
        $authUser = auth()->user();
        $allowedCompanyIds = $authUser?->getAllowedCompanyIds();

        DB::transaction(function () use ($id, $allowedCompanyIds, $hasStockLink, $authUser) {
            $record = LogisticReport::lockForUpdate()->findOrFail($id);
            if ($allowedCompanyIds !== null && $record->company_id && !in_array((int) $record->company_id, array_map('intval', $allowedCompanyIds), true)) {
                abort(403, 'Akses ditolak.');
            }
            if ($authUser && $authUser->isMarketingScopedUser() && !$authUser->matchesSalesName($record->nama_sales)) {
                abort(403, 'Akses ditolak: Anda hanya dapat menghapus data penjualan milik Anda sendiri.');
            }

            if ($hasStockLink && !empty($record->warehouse_stock_id)) {
                $qtyInt = max(0, (int) round($this->parseFlexibleNumber($record->qty ?? 0)));
                if ($qtyInt > 0) {
                    $stock = WarehouseStock::lockForUpdate()->find((int) $record->warehouse_stock_id);
                    if ($stock) {
                        $stock->quantity = (int) $stock->quantity + $qtyInt;
                        $stock->save();
                    }
                }
            }

            $record->delete();
        });

        return redirect()->back()->with('success', 'Data penjualan berhasil dihapus.');
    }

    public function exportPdf(Request $request)
    {
        ini_set('memory_limit', '-1');
        ini_set('max_execution_time', 300);

        WarehouseStockIn::ensureSchema();
        $authUser = auth()->user();
        $isMarketingRestricted = $authUser && $authUser->isMarketingScopedUser();
        $allowedCompanyIds = $authUser?->getAllowedCompanyIds();
        $selectedCompanyIds = $this->normalizeCompanyIds($request->input('company_id'));
        $selectedBulans = $this->normalizeMonths($request->input('bulan'));
        $yearState = $this->resolveYearState($request, $allowedCompanyIds, $authUser);
        $effectiveYear = $yearState['query_year'];

        $items = $this->buildFilteredQuery($request, $allowedCompanyIds, false, false, $authUser, $effectiveYear)
            ->with(['company', 'outlet'])
            ->orderBy('tanggal', 'desc')
            ->orderBy('id', 'desc')
            ->get();
        $items = $this->attachGrandTotals($items);

        $summary = [
            'total_transaksi' => $items->count(),
            'total_pendapatan' => $items->sum('total'),
            'pendapatan_bmhp' => $items->where('jenis_barang', 'BMHP')->sum('total'),
            'pendapatan_alat' => $items->where('jenis_barang', 'ALAT')->sum('total'),
        ];

        $activeFilters = [];
        if (!empty($selectedBulans)) {
            $bulanTexts = array_map(fn($b) => self::MONTHS_INDO[$b] ?? (string) $b, $selectedBulans);
            $activeFilters['Bulan'] = implode(', ', $bulanTexts);
        }
        if ($effectiveYear !== null) {
            $activeFilters['Tahun'] = (string) $effectiveYear;
        }
        if (!empty($selectedCompanyIds)) {
            $companyNames = Company::whereIn('id', $selectedCompanyIds)->orderBy('name')->pluck('name')->toArray();
            if (!empty($companyNames)) {
                $activeFilters['Nama PT'] = implode(', ', $companyNames);
            }
        }
        if ($isMarketingRestricted) {
            $activeFilters['Nama Sales'] = $authUser->getPrimarySalesLabel();
        } elseif ($request->filled('nama_sales')) {
            $activeFilters['Nama Sales'] = $request->nama_sales;
        }
        if ($request->filled('jenis_barang')) {
            $activeFilters['Jenis Barang'] = $request->jenis_barang;
        }
        if ($request->filled('metode_pembayaran')) {
            $pmFilter = $this->normalizePaymentMethod($request->input('metode_pembayaran'));
            if ($pmFilter !== null) {
                $activeFilters['Cash / Kredit'] = $pmFilter;
            }
        }
        if ($request->filled('outlet_id')) {
            $outlet = Outlet::find($request->outlet_id);
            if ($outlet) {
                $activeFilters['Pelanggan'] = $outlet->name;
            }
        }
        if ($request->filled('search')) {
            $activeFilters['Pencarian'] = trim((string) $request->search);
        }

        $allHeadings = ['No', 'Nama PT', 'Pelanggan', 'Jenis', 'Tanggal', 'Sales Name', 'No Faktur', 'ID PAKET', 'BRAND', 'Nama Produk', 'Qty', 'Satuan', 'HNA', 'Subtotal', 'PPN', 'Total', 'Grand Total', 'Jenis Brg', 'Cash / Kredit'];

        $requestedColumns = $request->query('columns', $allHeadings);
        if (!is_array($requestedColumns)) {
            $requestedColumns = $allHeadings;
        }

        $headings = array_values(array_filter($allHeadings, fn($h) => in_array($h, $requestedColumns, true)));

        $fmtNum = function ($v) {
            $rounded = round((float) $v, 2);
            return abs($rounded - round($rounded)) > 0.00001
                ? number_format($rounded, 2, ',', '.')
                : number_format($rounded, 0, ',', '.');
        };

        $rows = $items->map(function ($item, $key) use ($headings, $fmtNum) {
            $fullRow = [
                'No' => $key + 1,
                'Nama PT' => $item->company ? $item->company->name : '-',
                'Pelanggan' => $item->outlet ? $item->outlet->name : '-',
                'Jenis' => $item->jenis_pelanggan,
                'Tanggal' => $item->tanggal,
                'Sales Name' => $item->nama_sales,
                'No Faktur' => $item->no_faktur,
                'ID PAKET' => $item->id_paket,
                'BRAND' => $item->brand,
                'Nama Produk' => $item->nama_produk,
                'Qty' => $item->qty,
                'Satuan' => $item->satuan,
                'HNA' => $fmtNum($item->hna),
                'Subtotal' => $fmtNum($item->subtotal),
                'PPN' => $fmtNum($item->ppn),
                'Total' => $fmtNum($item->total),
                'Grand Total' => $fmtNum($item->grand_total),
                'Jenis Brg' => $item->jenis_barang,
                'Cash / Kredit' => $item->metode_pembayaran ?: '-',
            ];

            $filteredRow = [];
            foreach ($headings as $h) {
                $filteredRow[] = $fullRow[$h] ?? '';
            }
            return $filteredRow;
        });

        $revenuePerPt = $items->groupBy(fn($item) => $item->company ? $item->company->name : '-')
            ->map(fn($ptItems) => $ptItems->sum('total'));

        $pdf = Pdf::loadView('pdf.generic_table', [
            'title' => 'Data Penjualan',
            'headings' => $headings,
            'rows' => $rows,
            'summary' => $summary,
            'activeFilters' => $activeFilters,
            'revenuePerPt' => $revenuePerPt,
        ])->setPaper(
            request()->query('paper') === 'f4' ? [0, 0, 609.4488, 935.433] : request()->query('paper', 'a4'),
            request()->query('orientation', 'landscape')
        );

        return request()->has('preview') ? $pdf->stream('Data_Penjualan.pdf') : $pdf->download('Data_Penjualan.pdf');
    }

    public function exportExcel(Request $request)
    {
        WarehouseStockIn::ensureSchema();
        $authUser = auth()->user();
        $allowedCompanyIds = $authUser?->getAllowedCompanyIds();
        $yearState = $this->resolveYearState($request, $allowedCompanyIds, $authUser);
        $effectiveYear = $yearState['query_year'];

        $items = $this->buildFilteredQuery($request, $allowedCompanyIds, false, false, $authUser, $effectiveYear)
            ->with(['company', 'outlet'])
            ->orderBy('tanggal', 'desc')
            ->orderBy('id', 'desc')
            ->get();
        $items = $this->attachGrandTotals($items);

        $allHeadings = ['No', 'Nama PT', 'Pelanggan', 'Jenis', 'Tanggal', 'Sales Name', 'No Faktur', 'ID PAKET', 'BRAND', 'Nama Produk', 'Qty', 'Satuan', 'HNA', 'Subtotal', 'PPN', 'Total', 'Grand Total', 'Jenis Brg', 'Cash / Kredit'];

        $requestedColumns = $request->query('columns', $allHeadings);
        if (!is_array($requestedColumns)) {
            $requestedColumns = $allHeadings;
        }

        $headings = array_values(array_filter($allHeadings, fn($h) => in_array($h, $requestedColumns, true)));

        $rows = $items->map(function ($item, $key) use ($headings) {
            $fullRow = [
                'No' => $key + 1,
                'Nama PT' => $item->company ? $item->company->name : '-',
                'Pelanggan' => $item->outlet ? $item->outlet->name : '-',
                'Jenis' => $item->jenis_pelanggan,
                'Tanggal' => $item->tanggal,
                'Sales Name' => $item->nama_sales,
                'No Faktur' => $item->no_faktur,
                'ID PAKET' => $item->id_paket,
                'BRAND' => $item->brand,
                'Nama Produk' => $item->nama_produk,
                'Qty' => $item->qty,
                'Satuan' => $item->satuan,
                'HNA' => $item->hna,
                'Subtotal' => $item->subtotal,
                'PPN' => $item->ppn,
                'Total' => $item->total,
                'Grand Total' => $item->grand_total,
                'Jenis Brg' => $item->jenis_barang,
                'Cash / Kredit' => $item->metode_pembayaran ?: '-',
            ];

            $filteredRow = [];
            foreach ($headings as $h) {
                $filteredRow[] = $fullRow[$h] ?? '';
            }
            return $filteredRow;
        });

        return request()->has('preview')
            ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($rows, $headings)))->header('Content-Type', 'text/html')
            : Excel::download(new GenericExport($rows, $headings), 'Data_Penjualan.xlsx');
    }
}
