<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Models\Company;
use App\Models\DireksiComparison;
use App\Models\Provider;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class PayableController extends Controller
{
    private const EXPORT_HEADINGS = [
        'No',
        'Nama Penyedia',
        'Nama PT',
        'Tahun',
        'Tanggal',
        'No. Invoice',
        'Nilai',
    ];

    private function normalizeIds($raw): array
    {
        if ($raw === null || $raw === '') {
            return [];
        }
        $items = is_array($raw) ? $raw : explode(',', (string) $raw);
        $ids = [];
        foreach ($items as $item) {
            $trimmed = trim((string) $item);
            if ($trimmed !== '' && is_numeric($trimmed)) {
                $ids[] = (int) $trimmed;
            }
        }
        return array_values(array_unique($ids));
    }

    private function normalizeYears($raw): array
    {
        if ($raw === null || $raw === '') {
            return [];
        }
        $items = is_array($raw) ? $raw : explode(',', (string) $raw);
        $years = [];
        foreach ($items as $item) {
            $trimmed = trim((string) $item);
            if ($trimmed !== '' && is_numeric($trimmed)) {
                $y = (int) $trimmed;
                if ($y >= 1900 && $y <= 2100) {
                    $years[] = $y;
                }
            }
        }
        $years = array_values(array_unique($years));
        rsort($years);
        return $years;
    }

    private function normalizeDateOrNull($raw): ?string
    {
        $str = trim((string) ($raw ?? ''));
        if ($str === '') {
            return null;
        }
        try {
            return Carbon::parse($str)->format('Y-m-d');
        } catch (\Throwable $e) {
            return null;
        }
    }

    private function formatRpDisplay(float $value): string
    {
        $rounded = round($value, 2);
        $hasDecimals = abs($rounded - round($rounded)) > 0.00001;
        return 'Rp ' . number_format($rounded, $hasDecimals ? 2 : 0, ',', '.');
    }

    private function buildFilteredQuery(Request $request, ?array $allowedCompanyIds = null): array
    {
        $hasCompanyId = Schema::hasColumn('direksi_comparisons', 'company_id');
        $hasTahun = Schema::hasColumn('direksi_comparisons', 'tahun');

        $query = DireksiComparison::query()
            ->where('category', DireksiComparison::CATEGORY_HUTANG);

        if ($hasCompanyId) {
            $query->with('company:id,name');
        }

        if ($allowedCompanyIds !== null && $hasCompanyId) {
            $allowedInts = array_map('intval', $allowedCompanyIds);
            $query->where(function ($q) use ($allowedInts) {
                $q->whereNull('company_id')
                    ->orWhereIn('company_id', $allowedInts);
            });
        }

        $search = trim((string) $request->input('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search, $hasCompanyId) {
                $q->where('nama_penyedia', 'like', "%{$search}%")
                    ->orWhere('no_inv', 'like', "%{$search}%");
                if ($hasCompanyId) {
                    $q->orWhereHas('company', fn($cq) => $cq->where('name', 'like', "%{$search}%"));
                }
            });
        }

        $selectedPts = $this->normalizeIds($request->input('pt'));
        if (!empty($selectedPts) && $hasCompanyId) {
            $query->whereIn('company_id', $selectedPts);
        }

        $selectedYears = $this->normalizeYears($request->input('year'));
        if (!empty($selectedYears)) {
            $query->where(function ($q) use ($selectedYears, $hasTahun) {
                $q->where(function ($sub) use ($selectedYears) {
                    $sub->whereNotNull('tanggal')
                        ->where(function ($yq) use ($selectedYears) {
                            foreach ($selectedYears as $year) {
                                $yq->orWhereYear('tanggal', $year);
                            }
                        });
                });
                if ($hasTahun) {
                    $q->orWhere(function ($sub) use ($selectedYears) {
                        $sub->whereNull('tanggal')
                            ->whereIn('tahun', $selectedYears);
                    });
                }
            });
        }

        return [$query, $hasCompanyId, $hasTahun, $selectedPts, $selectedYears];
    }

    private function serializeRow(DireksiComparison $row, bool $hasCompanyId, bool $hasTahun): array
    {
        $dateStr = $row->tanggal ? $row->tanggal->format('Y-m-d') : null;
        $tahun = DireksiComparison::resolveYear($row->tanggal, $hasTahun ? ($row->tahun ?? null) : null);

        return [
            'id' => (int) $row->id,
            'company_id' => ($hasCompanyId && $row->company_id) ? (int) $row->company_id : null,
            'company_name' => ($hasCompanyId && $row->relationLoaded('company') && $row->company)
                ? (string) $row->company->name
                : '',
            'nama_penyedia' => (string) $row->nama_penyedia,
            'tanggal' => $dateStr,
            'tahun' => $tahun,
            'no_inv' => (string) ($row->no_inv ?? ''),
            'nilai' => round((float) $row->nilai, 2),
            'updated_at' => $row->updated_at?->toIso8601String(),
        ];
    }

    private function loadAvailableYears(?array $allowedCompanyIds, bool $hasCompanyId, bool $hasTahun): array
    {
        $yearSet = [(int) date('Y') => true];

        try {
            $base = DireksiComparison::query()->where('category', DireksiComparison::CATEGORY_HUTANG);
            if ($allowedCompanyIds !== null && $hasCompanyId) {
                $allowedInts = array_map('intval', $allowedCompanyIds);
                $base->where(function ($q) use ($allowedInts) {
                    $q->whereNull('company_id')
                        ->orWhereIn('company_id', $allowedInts);
                });
            }

            $cols = ['tanggal'];
            if ($hasTahun) {
                $cols[] = 'tahun';
            }

            foreach ($base->get($cols) as $row) {
                $y = DireksiComparison::resolveYear($row->tanggal, $hasTahun ? ($row->tahun ?? null) : null);
                if ($y !== null) {
                    $yearSet[$y] = true;
                }
            }
        } catch (\Throwable $e) {
        }

        $years = array_keys($yearSet);
        rsort($years);
        return array_map('strval', $years);
    }

    private function loadVendorSuggestions(): array
    {
        $seen = [];
        $list = [];

        try {
            foreach (Provider::orderBy('name')->pluck('name') as $name) {
                $clean = trim((string) $name);
                if ($clean === '') {
                    continue;
                }
                $k = mb_strtolower($clean);
                if (!isset($seen[$k])) {
                    $seen[$k] = true;
                    $list[] = $clean;
                }
            }
        } catch (\Throwable $e) {
        }

        try {
            $compNames = DireksiComparison::query()
                ->where('category', DireksiComparison::CATEGORY_HUTANG)
                ->distinct()
                ->orderBy('nama_penyedia')
                ->pluck('nama_penyedia');
            foreach ($compNames as $name) {
                $clean = trim((string) $name);
                if ($clean === '') {
                    continue;
                }
                $k = mb_strtolower($clean);
                if (!isset($seen[$k])) {
                    $seen[$k] = true;
                    $list[] = $clean;
                }
            }
        } catch (\Throwable $e) {
        }

        usort($list, fn($a, $b) => strcasecmp($a, $b));
        return $list;
    }

    public function index(Request $request)
    {
        DireksiComparison::ensureSchema();

        $allowedCompanyIds = auth()->user()?->getAllowedCompanyIds();
        [$query, $hasCompanyId, $hasTahun, $selectedPts, $selectedYears] = $this->buildFilteredQuery($request, $allowedCompanyIds);

        $rows = $query
            ->orderBy('nama_penyedia')
            ->orderByDesc('tanggal')
            ->orderByDesc('id')
            ->get();

        $items = $rows
            ->map(fn($row) => $this->serializeRow($row, $hasCompanyId, $hasTahun))
            ->values()
            ->all();

        $companiesQuery = Company::orderBy('name');
        if ($allowedCompanyIds !== null) {
            $companiesQuery->whereIn('id', $allowedCompanyIds);
        }
        $companies = $companiesQuery->get(['id', 'name']);

        $totalAll = round(array_sum(array_column($items, 'nilai')), 2);
        $lastUpdated = DireksiComparison::where('category', DireksiComparison::CATEGORY_HUTANG)->max('updated_at');
        $availableYears = $this->loadAvailableYears($allowedCompanyIds, $hasCompanyId, $hasTahun);
        $vendorSuggestions = $this->loadVendorSuggestions();

        return Inertia::render('Payables/Index', [
            'items' => $items,
            'companies' => $companies,
            'vendorSuggestions' => $vendorSuggestions,
            'availableYears' => $availableYears,
            'filters' => [
                'search' => (string) $request->input('search', ''),
                'pt' => array_map('strval', $selectedPts),
                'year' => array_map('strval', $selectedYears),
                'sort' => (string) $request->input('sort', ''),
            ],
            'totalAll' => $totalAll,
            'lastUpdated' => $lastUpdated,
        ]);
    }

    public function store(Request $request)
    {
        DireksiComparison::ensureSchema();

        if ($request->filled('id')) {
            return $this->update($request, $request->input('id'));
        }

        $allowedCompanyIds = auth()->user()?->getAllowedCompanyIds();
        $hasCompanyId = Schema::hasColumn('direksi_comparisons', 'company_id');
        $hasTahun = Schema::hasColumn('direksi_comparisons', 'tahun');
        $hasNilaiInv = Schema::hasColumn('direksi_comparisons', 'nilai_inv');

        $rawItems = is_array($request->input('items'))
            ? $request->input('items')
            : [[
                'company_id' => $request->input('company_id'),
                'nama_penyedia' => $request->input('nama_penyedia') ?? $request->input('provider_name'),
                'tanggal' => $request->input('tanggal'),
                'tahun' => $request->input('tahun'),
                'no_inv' => $request->input('no_inv'),
                'nilai' => $request->input('nilai'),
            ]];

        $batchCompanyId = $request->filled('company_id') ? (int) $request->input('company_id') : null;
        if ($batchCompanyId !== null) {
            if (!Company::where('id', $batchCompanyId)->exists()) {
                throw ValidationException::withMessages(['company_id' => 'Perusahaan (PT) tidak ditemukan.']);
            }
            if ($allowedCompanyIds !== null && !in_array($batchCompanyId, array_map('intval', $allowedCompanyIds), true)) {
                abort(403, 'Akses ditolak: Anda tidak memiliki akses ke perusahaan tersebut.');
            }
        }

        $toInsert = [];
        $now = now();
        $userId = Auth::id();

        foreach ($rawItems as $idx => $row) {
            if (!is_array($row)) {
                continue;
            }

            $nama = trim((string) ($row['nama_penyedia'] ?? ''));
            $tanggalRaw = trim((string) ($row['tanggal'] ?? ''));
            $tahunRaw = $row['tahun'] ?? null;
            $noInv = trim((string) ($row['no_inv'] ?? ''));
            $rawNilai = $row['nilai'] ?? '';

            if (preg_match('/^\s*-/', (string) $rawNilai)) {
                throw ValidationException::withMessages([
                    "items.{$idx}.nilai" => 'Nilai pada baris ' . ($idx + 1) . ' tidak boleh negatif.',
                ]);
            }

            $nilai = DireksiComparison::parseAmount($rawNilai);
            $hasContent = $nama !== '' || $tanggalRaw !== '' || $noInv !== '' || $nilai > 0;
            if (!$hasContent) {
                continue;
            }

            if ($nama === '') {
                throw ValidationException::withMessages([
                    "items.{$idx}.nama_penyedia" => 'Nama penyedia wajib diisi pada baris ' . ($idx + 1) . '.',
                ]);
            }

            $rowCompanyId = isset($row['company_id']) && $row['company_id'] !== '' && $row['company_id'] !== null
                ? (int) $row['company_id']
                : $batchCompanyId;
            if ($rowCompanyId !== null) {
                if ($allowedCompanyIds !== null && !in_array($rowCompanyId, array_map('intval', $allowedCompanyIds), true)) {
                    abort(403, 'Akses ditolak: Anda tidak memiliki akses ke perusahaan tersebut.');
                }
            }

            $normalizedDate = $this->normalizeDateOrNull($tanggalRaw);
            $resolvedYear = DireksiComparison::resolveYear($normalizedDate, $tahunRaw);

            $entry = [
                'category' => DireksiComparison::CATEGORY_HUTANG,
                'nama_penyedia' => mb_substr($nama, 0, 255),
                'tanggal' => $normalizedDate,
                'no_inv' => $noInv !== '' ? mb_substr($noInv, 0, 120) : null,
                'nilai' => $nilai,
                'created_by' => $userId,
                'created_at' => $now,
                'updated_at' => $now,
            ];
            if ($hasCompanyId) {
                $entry['company_id'] = $rowCompanyId;
            }
            if ($hasTahun) {
                $entry['tahun'] = $resolvedYear;
            }
            if ($hasNilaiInv) {
                $entry['nilai_inv'] = 0.0;
            }

            $toInsert[] = $entry;
        }

        if (empty($toInsert)) {
            throw ValidationException::withMessages([
                'items' => 'Isi minimal 1 baris data hutang.',
            ]);
        }

        DB::transaction(function () use ($toInsert) {
            DireksiComparison::insert($toInsert);
        });

        return redirect()->back()->with('success', count($toInsert) . ' data hutang berhasil disimpan.');
    }

    public function update(Request $request, $id)
    {
        DireksiComparison::ensureSchema();

        $record = DireksiComparison::query()
            ->where('category', DireksiComparison::CATEGORY_HUTANG)
            ->findOrFail($id);

        $allowedCompanyIds = auth()->user()?->getAllowedCompanyIds();
        $hasCompanyId = Schema::hasColumn('direksi_comparisons', 'company_id');
        $hasTahun = Schema::hasColumn('direksi_comparisons', 'tahun');

        if ($allowedCompanyIds !== null && $hasCompanyId && $record->company_id) {
            if (!in_array((int) $record->company_id, array_map('intval', $allowedCompanyIds), true)) {
                abort(403, 'Akses ditolak.');
            }
        }

        $validated = $request->validate([
            'company_id' => 'nullable|exists:companies,id',
            'nama_penyedia' => 'required|string|max:255',
            'tanggal' => 'nullable|date',
            'tahun' => 'nullable|integer|min:1900|max:2100',
            'no_inv' => 'nullable|string|max:120',
            'nilai' => 'nullable',
        ], [
            'nama_penyedia.required' => 'Nama penyedia wajib diisi.',
        ]);

        $nextCompanyId = !empty($validated['company_id']) ? (int) $validated['company_id'] : null;
        if ($allowedCompanyIds !== null && $nextCompanyId !== null && !in_array($nextCompanyId, array_map('intval', $allowedCompanyIds), true)) {
            abort(403, 'Akses ditolak: Anda tidak memiliki akses ke perusahaan tersebut.');
        }

        $rawNilai = $request->input('nilai', 0);
        if (preg_match('/^\s*-/', (string) $rawNilai)) {
            throw ValidationException::withMessages([
                'nilai' => 'Nilai tidak boleh negatif.',
            ]);
        }

        $normalizedDate = $this->normalizeDateOrNull($validated['tanggal'] ?? null);
        $resolvedYear = DireksiComparison::resolveYear($normalizedDate, $validated['tahun'] ?? null);

        $updateData = [
            'nama_penyedia' => trim($validated['nama_penyedia']),
            'tanggal' => $normalizedDate,
            'no_inv' => trim((string) ($validated['no_inv'] ?? '')) ?: null,
            'nilai' => DireksiComparison::parseAmount($rawNilai),
        ];
        if ($hasCompanyId) {
            $updateData['company_id'] = $nextCompanyId;
        }
        if ($hasTahun) {
            $updateData['tahun'] = $resolvedYear;
        }

        $record->update($updateData);

        return redirect()->back()->with('success', 'Data hutang berhasil diperbarui.');
    }

    public function destroy($id)
    {
        DireksiComparison::ensureSchema();

        $record = DireksiComparison::query()
            ->where('category', DireksiComparison::CATEGORY_HUTANG)
            ->findOrFail($id);

        $allowedCompanyIds = auth()->user()?->getAllowedCompanyIds();
        if ($allowedCompanyIds !== null && Schema::hasColumn('direksi_comparisons', 'company_id') && $record->company_id) {
            if (!in_array((int) $record->company_id, array_map('intval', $allowedCompanyIds), true)) {
                abort(403, 'Akses ditolak.');
            }
        }

        $record->delete();

        return redirect()->back()->with('success', 'Data hutang berhasil dihapus.');
    }

    private function prepareExportRows(Request $request): array
    {
        DireksiComparison::ensureSchema();

        $allowedCompanyIds = auth()->user()?->getAllowedCompanyIds();
        [$query, $hasCompanyId, $hasTahun, $selectedPts, $selectedYears] = $this->buildFilteredQuery($request, $allowedCompanyIds);

        $sort = (string) $request->input('sort', '');
        if ($sort === 'terbesar') {
            $query->orderByDesc('nilai')->orderBy('nama_penyedia');
        } elseif ($sort === 'terkecil') {
            $query->orderBy('nilai')->orderBy('nama_penyedia');
        } elseif ($sort === 'terbaru') {
            $query->orderByDesc('tanggal')->orderByDesc('id');
        } else {
            $query->orderBy('nama_penyedia')->orderByDesc('tanggal')->orderByDesc('id');
        }

        $rows = $query->get();
        $serialized = $rows->map(fn($r) => $this->serializeRow($r, $hasCompanyId, $hasTahun))->values();

        $revenuePerYear = [];
        $revenuePerPt = [];
        $uniqueProviders = [];
        $totalAll = 0.0;

        foreach ($serialized as $item) {
            $val = (float) $item['nilai'];
            $totalAll += $val;

            $yearKey = $item['tahun'] !== null ? (string) $item['tahun'] : 'Tanpa Tahun';
            $revenuePerYear[$yearKey] = ($revenuePerYear[$yearKey] ?? 0.0) + $val;

            $ptKey = $item['company_name'] !== '' ? $item['company_name'] : 'Umum';
            $revenuePerPt[$ptKey] = ($revenuePerPt[$ptKey] ?? 0.0) + $val;

            $vKey = mb_strtolower(trim($item['nama_penyedia']));
            if ($vKey !== '') {
                $uniqueProviders[$vKey] = true;
            }
        }

        krsort($revenuePerYear);
        arsort($revenuePerPt);

        $requestedColumns = $request->query('columns', self::EXPORT_HEADINGS);
        if (!is_array($requestedColumns) || empty($requestedColumns)) {
            $requestedColumns = self::EXPORT_HEADINGS;
        }
        $headings = array_values(array_filter(
            self::EXPORT_HEADINGS,
            fn($h) => in_array($h, $requestedColumns, true)
        ));
        if (empty($headings)) {
            $headings = self::EXPORT_HEADINGS;
        }

        $activeFilters = [];
        if ($request->filled('search')) {
            $activeFilters['Pencarian'] = trim((string) $request->input('search'));
        }
        if (!empty($selectedYears)) {
            $activeFilters['Tahun'] = implode(', ', $selectedYears);
        }
        if (!empty($selectedPts)) {
            $ptNames = Company::whereIn('id', $selectedPts)->orderBy('name')->pluck('name')->all();
            if (!empty($ptNames)) {
                $activeFilters['PT'] = implode(', ', $ptNames);
            }
        }

        return [
            'serialized' => $serialized,
            'headings' => $headings,
            'activeFilters' => $activeFilters,
            'summaryCards' => [
                'total_title' => 'Total Semua Hutang',
                'total_amount' => round($totalAll, 2),
                'year_title' => 'Hutang Berdasarkan Tahun',
                'year_data' => $revenuePerYear,
                'pt_title' => 'Hutang Berdasarkan PT',
                'pt_data' => $revenuePerPt,
                'count_title' => 'Total Penyedia yang Punya Hutang',
                'count_value' => count($uniqueProviders),
                'count_label' => 'Penyedia',
            ],
        ];
    }

    public function exportPdf(Request $request)
    {
        $prepared = $this->prepareExportRows($request);
        $headings = $prepared['headings'];

        $rows = $prepared['serialized']->map(function ($item, $idx) use ($headings) {
            $dateFormatted = '-';
            if (!empty($item['tanggal'])) {
                try {
                    $dateFormatted = Carbon::parse($item['tanggal'])->locale('id')->translatedFormat('d M Y');
                } catch (\Throwable $e) {
                    $dateFormatted = $item['tanggal'];
                }
            }

            $full = [
                'No' => $idx + 1,
                'Nama Penyedia' => $item['nama_penyedia'] ?: '-',
                'Nama PT' => $item['company_name'] ?: '-',
                'Tahun' => $item['tahun'] !== null ? (string) $item['tahun'] : '-',
                'Tanggal' => $dateFormatted,
                'No. Invoice' => $item['no_inv'] ?: '-',
                'Nilai' => $this->formatRpDisplay((float) $item['nilai']),
            ];

            $out = [];
            foreach ($headings as $h) {
                $out[] = $full[$h] ?? '';
            }
            return $out;
        });

        $pdf = Pdf::loadView('pdf.generic_table', [
            'title' => 'Data Hutang',
            'headings' => $headings,
            'rows' => $rows,
            'summaryCards' => $prepared['summaryCards'],
            'activeFilters' => $prepared['activeFilters'],
        ])->setPaper(
            request()->query('paper') === 'f4' ? [0, 0, 609.4488, 935.433] : request()->query('paper', 'a4'),
            request()->query('orientation', 'landscape')
        );

        return request()->has('preview')
            ? $pdf->stream('Data_Hutang.pdf')
            : $pdf->download('Data_Hutang.pdf');
    }

    public function exportExcel(Request $request)
    {
        $prepared = $this->prepareExportRows($request);
        $headings = $prepared['headings'];

        $rows = $prepared['serialized']->map(function ($item, $idx) use ($headings) {
            $full = [
                'No' => $idx + 1,
                'Nama Penyedia' => $item['nama_penyedia'] ?: '-',
                'Nama PT' => $item['company_name'] ?: '-',
                'Tahun' => $item['tahun'] !== null ? (string) $item['tahun'] : '-',
                'Tanggal' => $item['tanggal'] ?: '-',
                'No. Invoice' => $item['no_inv'] ?: '-',
                'Nilai' => (float) $item['nilai'],
            ];

            $out = [];
            foreach ($headings as $h) {
                $out[] = $full[$h] ?? '';
            }
            return $out;
        });

        return request()->has('preview')
            ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($rows, $headings)))->header('Content-Type', 'text/html')
            : Excel::download(new GenericExport($rows, $headings), 'Data_Hutang.xlsx');
    }
}
