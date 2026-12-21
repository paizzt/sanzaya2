<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Models\Company;
use App\Models\FeatureToggle;
use App\Models\FinanceTransaction;
use App\Services\ImageUploadService;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class FinanceTransactionController extends Controller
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

    private const EXPORT_HEADINGS = [
        'No',
        'Tanggal',
        'Nama PT',
        'Kategori',
        'Keterangan',
        'Metode',
        'Rekening / Kas',
        'No. Bukti',
        'Nominal',
    ];

    private function authorizeType(string $type): void
    {
        $user = Auth::user();
        $feature = $type === FinanceTransaction::TYPE_EXPENSE ? 'Pengeluaran' : 'Pemasukan';
        if (!FeatureToggle::userHasFeature($user, $feature)) {
            abort(403, 'Anda tidak memiliki akses ke menu ' . $feature . '.');
        }
    }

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

    private function normalizeMonths($raw): array
    {
        if ($raw === null || $raw === '') {
            return [];
        }
        $items = is_array($raw) ? $raw : explode(',', (string) $raw);
        $months = [];
        foreach ($items as $item) {
            $trimmed = trim((string) $item);
            if ($trimmed !== '' && is_numeric($trimmed)) {
                $m = (int) $trimmed;
                if ($m >= 1 && $m <= 12) {
                    $months[] = $m;
                }
            }
        }
        $months = array_values(array_unique($months));
        sort($months);
        return $months;
    }

    private function formatRpDisplay(float $value): string
    {
        $rounded = round($value, 2);
        $hasDecimals = abs($rounded - round($rounded)) > 0.00001;
        return 'Rp ' . number_format($rounded, $hasDecimals ? 2 : 0, ',', '.');
    }

    private function applyScopeFilters($query, Request $request, ?array $allowedCompanyIds, bool $includeDetailFilters = true): array
    {
        if ($allowedCompanyIds !== null) {
            $allowedInts = array_map('intval', $allowedCompanyIds);
            $query->where(function ($q) use ($allowedInts) {
                $q->whereNull('company_id')
                    ->orWhereIn('company_id', $allowedInts);
            });
        }

        $selectedCompanyIds = $this->normalizeIds($request->input('company_id'));
        if (!empty($selectedCompanyIds)) {
            $query->whereIn('company_id', $selectedCompanyIds);
        }

        $selectedMonths = $this->normalizeMonths($request->input('bulan'));
        if (!empty($selectedMonths)) {
            $query->where(function ($q) use ($selectedMonths) {
                foreach ($selectedMonths as $m) {
                    $q->orWhereMonth('transaction_date', $m);
                }
            });
        }

        $tahun = trim((string) $request->input('tahun', ''));
        if ($tahun !== '' && is_numeric($tahun)) {
            $y = (int) $tahun;
            if ($y >= 1900 && $y <= 2100) {
                $query->whereYear('transaction_date', $y);
            }
        }

        if ($includeDetailFilters) {
            $search = trim((string) $request->input('search', ''));
            if ($search !== '') {
                $query->where(function ($q) use ($search) {
                    $q->where('description', 'like', "%{$search}%")
                        ->orWhere('category', 'like', "%{$search}%")
                        ->orWhere('reference_no', 'like', "%{$search}%")
                        ->orWhere('account_name', 'like', "%{$search}%")
                        ->orWhere('payment_method', 'like', "%{$search}%")
                        ->orWhereHas('company', fn($cq) => $cq->where('name', 'like', "%{$search}%"));
                });
            }

            $category = trim((string) $request->input('category', ''));
            if ($category !== '') {
                $query->where('category', $category);
            }

            $method = trim((string) $request->input('payment_method', ''));
            if ($method !== '') {
                $query->where('payment_method', $method);
            }
        }

        return [$selectedCompanyIds, $selectedMonths, $tahun];
    }

    private function serializeRow(FinanceTransaction $row): array
    {
        $hasAttachment = !empty($row->attachment_path);
        $isPdf = $hasAttachment && (
            str_ends_with(strtolower((string) $row->attachment_name), '.pdf')
            || str_ends_with(strtolower((string) $row->attachment_path), '.pdf')
        );

        return [
            'id' => (int) $row->id,
            'type' => (string) $row->type,
            'transaction_date' => $row->transaction_date ? $row->transaction_date->format('Y-m-d') : null,
            'company_id' => $row->company_id ? (int) $row->company_id : null,
            'company_name' => $row->relationLoaded('company') && $row->company ? (string) $row->company->name : '',
            'category' => (string) ($row->category ?? ''),
            'description' => (string) ($row->description ?? ''),
            'amount' => round((float) $row->amount, 2),
            'payment_method' => (string) ($row->payment_method ?? ''),
            'account_name' => (string) ($row->account_name ?? ''),
            'reference_no' => (string) ($row->reference_no ?? ''),
            'has_attachment' => $hasAttachment,
            'attachment_name' => (string) ($row->attachment_name ?? ''),
            'attachment_is_pdf' => $isPdf,
            'attachment_url' => $hasAttachment ? route('finance.transactions.attachment', $row->id) : null,
            'creator_name' => $row->relationLoaded('creator') && $row->creator ? (string) $row->creator->name : '',
            'created_at' => $row->created_at?->toIso8601String(),
        ];
    }

    private function loadAvailableYears(?array $allowedCompanyIds): array
    {
        $yearSet = [(int) date('Y') => true];
        try {
            $q = FinanceTransaction::query()->whereNotNull('transaction_date');
            if ($allowedCompanyIds !== null) {
                $allowedInts = array_map('intval', $allowedCompanyIds);
                $q->where(function ($sub) use ($allowedInts) {
                    $sub->whereNull('company_id')->orWhereIn('company_id', $allowedInts);
                });
            }
            foreach ($q->pluck('transaction_date') as $d) {
                if ($d instanceof Carbon) {
                    $yearSet[(int) $d->year] = true;
                } elseif (!empty($d)) {
                    $yearSet[(int) Carbon::parse($d)->year] = true;
                }
            }
        } catch (\Throwable $e) {
        }

        $years = array_keys($yearSet);
        rsort($years);
        return array_map('strval', $years);
    }

    private function loadCategorySuggestions(string $type): array
    {
        $defaults = $type === FinanceTransaction::TYPE_EXPENSE
            ? FinanceTransaction::DEFAULT_EXPENSE_CATEGORIES
            : FinanceTransaction::DEFAULT_INCOME_CATEGORIES;

        $seen = [];
        $list = [];
        foreach ($defaults as $cat) {
            $k = mb_strtolower($cat);
            $seen[$k] = true;
            $list[] = $cat;
        }

        try {
            $existing = FinanceTransaction::query()
                ->where('type', $type)
                ->whereNotNull('category')
                ->where('category', '!=', '')
                ->distinct()
                ->orderBy('category')
                ->pluck('category');
            foreach ($existing as $cat) {
                $clean = trim((string) $cat);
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

        return $list;
    }

    private function loadAccountSuggestions(): array
    {
        $seen = [];
        $list = [];
        foreach (FinanceTransaction::DEFAULT_ACCOUNTS as $acc) {
            $k = mb_strtolower($acc);
            $seen[$k] = true;
            $list[] = $acc;
        }

        try {
            $existing = FinanceTransaction::query()
                ->whereNotNull('account_name')
                ->where('account_name', '!=', '')
                ->distinct()
                ->orderBy('account_name')
                ->pluck('account_name');
            foreach ($existing as $acc) {
                $clean = trim((string) $acc);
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

        return $list;
    }

    private function renderByType(Request $request, string $type)
    {
        $this->authorizeType($type);
        FinanceTransaction::ensureSchema();

        $allowedCompanyIds = Auth::user()?->getAllowedCompanyIds();

        $query = FinanceTransaction::query()
            ->where('type', $type)
            ->with(['company:id,name', 'creator:id,name']);

        [$selectedCompanyIds, $selectedMonths, $tahun] = $this->applyScopeFilters($query, $request, $allowedCompanyIds, true);

        $rows = $query
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->get();

        $items = $rows->map(fn($row) => $this->serializeRow($row))->values()->all();

        $totalAmount = 0.0;
        $kasAmount = 0.0;
        $bankAmount = 0.0;

        foreach ($items as $it) {
            $val = (float) $it['amount'];
            $totalAmount += $val;
            if (mb_strtolower(trim($it['payment_method'])) === 'kas') {
                $kasAmount += $val;
            } else {
                $bankAmount += $val;
            }
        }

        // Hitung total Pemasukan & Pengeluaran pada periode/PT yang sama untuk Saldo Bersih
        $incomeScopeQ = FinanceTransaction::query()->where('type', FinanceTransaction::TYPE_INCOME);
        $this->applyScopeFilters($incomeScopeQ, $request, $allowedCompanyIds, false);
        $periodIncomeTotal = round((float) $incomeScopeQ->sum('amount'), 2);

        $expenseScopeQ = FinanceTransaction::query()->where('type', FinanceTransaction::TYPE_EXPENSE);
        $this->applyScopeFilters($expenseScopeQ, $request, $allowedCompanyIds, false);
        $periodExpenseTotal = round((float) $expenseScopeQ->sum('amount'), 2);

        $companiesQuery = Company::orderBy('name');
        if ($allowedCompanyIds !== null) {
            $companiesQuery->whereIn('id', $allowedCompanyIds);
        }
        $companies = $companiesQuery->get(['id', 'name']);

        $otherType = $type === FinanceTransaction::TYPE_INCOME
            ? FinanceTransaction::TYPE_EXPENSE
            : FinanceTransaction::TYPE_INCOME;
        $canViewOtherType = FeatureToggle::userHasFeature(
            Auth::user(),
            $otherType === FinanceTransaction::TYPE_EXPENSE ? 'Pengeluaran' : 'Pemasukan'
        );

        return Inertia::render('Finance/Cashflow', [
            'type' => $type,
            'items' => $items,
            'companies' => $companies,
            'availableYears' => $this->loadAvailableYears($allowedCompanyIds),
            'categorySuggestions' => $this->loadCategorySuggestions($type),
            'accountSuggestions' => $this->loadAccountSuggestions(),
            'paymentMethods' => FinanceTransaction::PAYMENT_METHODS,
            'canViewOtherType' => $canViewOtherType,
            'summary' => [
                'total_amount' => round($totalAmount, 2),
                'total_count' => count($items),
                'kas_amount' => round($kasAmount, 2),
                'bank_amount' => round($bankAmount, 2),
                'period_income_total' => $periodIncomeTotal,
                'period_expense_total' => $periodExpenseTotal,
                'net_balance' => round($periodIncomeTotal - $periodExpenseTotal, 2),
            ],
            'filters' => [
                'search' => (string) $request->input('search', ''),
                'company_id' => array_map('strval', $selectedCompanyIds),
                'bulan' => array_map('strval', $selectedMonths),
                'tahun' => $tahun,
                'category' => (string) $request->input('category', ''),
                'payment_method' => (string) $request->input('payment_method', ''),
            ],
        ]);
    }

    public function income(Request $request)
    {
        return $this->renderByType($request, FinanceTransaction::TYPE_INCOME);
    }

    public function expense(Request $request)
    {
        return $this->renderByType($request, FinanceTransaction::TYPE_EXPENSE);
    }

    private function storeAttachmentFile(UploadedFile $file): array
    {
        $originalName = $file->getClientOriginalName() ?: ('lampiran_' . time());
        $ext = strtolower($file->getClientOriginalExtension() ?: '');
        $mime = strtolower((string) ($file->getMimeType() ?: $file->getClientMimeType() ?: ''));

        if ($ext === 'pdf' || str_contains($mime, 'pdf')) {
            $path = $file->store('finance_attachments', 'public');
            return [$path, $originalName];
        }

        $path = ImageUploadService::uploadImage($file, 'finance_attachments');
        return [$path, $originalName];
    }

    private function deleteLocalAttachmentIfAny(?string $path): void
    {
        if (!$path || str_starts_with($path, 'http')) {
            return;
        }
        try {
            if (Storage::disk('public')->exists($path)) {
                Storage::disk('public')->delete($path);
            }
        } catch (\Throwable $e) {
        }
    }

    private function validateTransactionRequest(Request $request, bool $requireType = true): array
    {
        $rules = [
            'transaction_date' => 'required|date',
            'company_id' => 'nullable|integer|exists:companies,id',
            'category' => 'nullable|string|max:120',
            'description' => 'required|string|max:2000',
            'amount' => 'required',
            'payment_method' => 'nullable|string|max:80',
            'account_name' => 'nullable|string|max:120',
            'reference_no' => 'nullable|string|max:120',
            'attachment' => 'nullable|file|mimes:jpeg,png,jpg,webp,gif,bmp,heic,heif,pdf|max:15360',
            'remove_attachment' => 'nullable|boolean',
        ];
        if ($requireType) {
            $rules['type'] = 'required|in:income,expense';
        }

        if ($request->input('company_id') === '') {
            $request->merge(['company_id' => null]);
        }

        $validated = $request->validate($rules, [
            'type.required' => 'Jenis transaksi wajib dipilih.',
            'type.in' => 'Jenis transaksi tidak valid.',
            'transaction_date.required' => 'Tanggal transaksi wajib diisi.',
            'description.required' => 'Keterangan transaksi wajib diisi.',
            'amount.required' => 'Nominal wajib diisi.',
            'attachment.mimes' => 'Lampiran harus berupa gambar (JPG, PNG, WEBP, HEIC) atau PDF.',
            'attachment.max' => 'Ukuran lampiran maksimal 15 MB.',
        ]);

        $rawAmount = $request->input('amount');
        if (preg_match('/^\s*-/', (string) $rawAmount)) {
            throw ValidationException::withMessages(['amount' => 'Nominal tidak boleh negatif.']);
        }
        $parsedAmount = FinanceTransaction::parseAmount($rawAmount);
        if ($parsedAmount <= 0) {
            throw ValidationException::withMessages(['amount' => 'Nominal harus lebih besar dari 0.']);
        }

        $validated['parsed_amount'] = $parsedAmount;
        return $validated;
    }

    public function store(Request $request)
    {
        FinanceTransaction::ensureSchema();

        $validated = $this->validateTransactionRequest($request, true);
        $type = $validated['type'];
        $this->authorizeType($type);

        $allowedCompanyIds = Auth::user()?->getAllowedCompanyIds();
        $companyId = !empty($validated['company_id']) ? (int) $validated['company_id'] : null;
        if ($allowedCompanyIds !== null && $companyId !== null && !in_array($companyId, array_map('intval', $allowedCompanyIds), true)) {
            abort(403, 'Akses ditolak: Anda tidak memiliki akses ke perusahaan tersebut.');
        }

        $attachmentPath = null;
        $attachmentName = null;
        if ($request->hasFile('attachment')) {
            [$attachmentPath, $attachmentName] = $this->storeAttachmentFile($request->file('attachment'));
        }

        FinanceTransaction::create([
            'type' => $type,
            'transaction_date' => Carbon::parse($validated['transaction_date'])->format('Y-m-d'),
            'company_id' => $companyId,
            'category' => trim((string) ($validated['category'] ?? '')) ?: null,
            'description' => trim((string) $validated['description']),
            'amount' => $validated['parsed_amount'],
            'payment_method' => trim((string) ($validated['payment_method'] ?? '')) ?: 'Kas',
            'account_name' => trim((string) ($validated['account_name'] ?? '')) ?: null,
            'reference_no' => trim((string) ($validated['reference_no'] ?? '')) ?: null,
            'attachment_path' => $attachmentPath,
            'attachment_name' => $attachmentName,
            'created_by' => Auth::id(),
        ]);

        $label = $type === FinanceTransaction::TYPE_EXPENSE ? 'pengeluaran' : 'pemasukan';
        return redirect()->back()->with('success', 'Data ' . $label . ' berhasil disimpan.');
    }

    public function update(Request $request, $id)
    {
        FinanceTransaction::ensureSchema();

        $record = FinanceTransaction::findOrFail($id);
        $this->authorizeType($record->type);

        $allowedCompanyIds = Auth::user()?->getAllowedCompanyIds();
        if ($allowedCompanyIds !== null && $record->company_id && !in_array((int) $record->company_id, array_map('intval', $allowedCompanyIds), true)) {
            abort(403, 'Akses ditolak.');
        }

        $validated = $this->validateTransactionRequest($request, false);
        $companyId = !empty($validated['company_id']) ? (int) $validated['company_id'] : null;
        if ($allowedCompanyIds !== null && $companyId !== null && !in_array($companyId, array_map('intval', $allowedCompanyIds), true)) {
            abort(403, 'Akses ditolak: Anda tidak memiliki akses ke perusahaan tersebut.');
        }

        $attachmentPath = $record->attachment_path;
        $attachmentName = $record->attachment_name;

        if ($request->boolean('remove_attachment') && !$request->hasFile('attachment')) {
            $this->deleteLocalAttachmentIfAny($record->attachment_path);
            $attachmentPath = null;
            $attachmentName = null;
        }

        if ($request->hasFile('attachment')) {
            $this->deleteLocalAttachmentIfAny($record->attachment_path);
            [$attachmentPath, $attachmentName] = $this->storeAttachmentFile($request->file('attachment'));
        }

        $record->update([
            'transaction_date' => Carbon::parse($validated['transaction_date'])->format('Y-m-d'),
            'company_id' => $companyId,
            'category' => trim((string) ($validated['category'] ?? '')) ?: null,
            'description' => trim((string) $validated['description']),
            'amount' => $validated['parsed_amount'],
            'payment_method' => trim((string) ($validated['payment_method'] ?? '')) ?: 'Kas',
            'account_name' => trim((string) ($validated['account_name'] ?? '')) ?: null,
            'reference_no' => trim((string) ($validated['reference_no'] ?? '')) ?: null,
            'attachment_path' => $attachmentPath,
            'attachment_name' => $attachmentName,
        ]);

        $label = $record->type === FinanceTransaction::TYPE_EXPENSE ? 'pengeluaran' : 'pemasukan';
        return redirect()->back()->with('success', 'Data ' . $label . ' berhasil diperbarui.');
    }

    public function destroy($id)
    {
        FinanceTransaction::ensureSchema();

        $record = FinanceTransaction::findOrFail($id);
        $this->authorizeType($record->type);

        $allowedCompanyIds = Auth::user()?->getAllowedCompanyIds();
        if ($allowedCompanyIds !== null && $record->company_id && !in_array((int) $record->company_id, array_map('intval', $allowedCompanyIds), true)) {
            abort(403, 'Akses ditolak.');
        }

        $this->deleteLocalAttachmentIfAny($record->attachment_path);
        $label = $record->type === FinanceTransaction::TYPE_EXPENSE ? 'pengeluaran' : 'pemasukan';
        $record->delete();

        return redirect()->back()->with('success', 'Data ' . $label . ' berhasil dihapus.');
    }

    public function attachment($id)
    {
        FinanceTransaction::ensureSchema();

        $record = FinanceTransaction::findOrFail($id);
        $this->authorizeType($record->type);

        $allowedCompanyIds = Auth::user()?->getAllowedCompanyIds();
        if ($allowedCompanyIds !== null && $record->company_id && !in_array((int) $record->company_id, array_map('intval', $allowedCompanyIds), true)) {
            abort(403, 'Akses ditolak.');
        }

        if (empty($record->attachment_path)) {
            abort(404, 'Lampiran tidak ditemukan.');
        }

        if (str_starts_with($record->attachment_path, 'http')) {
            if (str_contains($record->attachment_path, 'i.ibb.co')) {
                return redirect('https://wsrv.nl/?url=' . urlencode($record->attachment_path));
            }
            return redirect($record->attachment_path);
        }

        if (Storage::disk('public')->exists($record->attachment_path)) {
            return Storage::disk('public')->response(
                $record->attachment_path,
                $record->attachment_name ?: basename($record->attachment_path)
            );
        }

        $fallbackPath = public_path('storage/' . $record->attachment_path);
        if (file_exists($fallbackPath)) {
            return response()->file($fallbackPath);
        }

        return redirect()->back()->with('error', 'File lampiran tidak ditemukan di server.');
    }

    private function prepareExport(Request $request, string $type): array
    {
        $this->authorizeType($type);
        FinanceTransaction::ensureSchema();

        $allowedCompanyIds = Auth::user()?->getAllowedCompanyIds();
        $query = FinanceTransaction::query()
            ->where('type', $type)
            ->with('company:id,name');

        [$selectedCompanyIds, $selectedMonths, $tahun] = $this->applyScopeFilters($query, $request, $allowedCompanyIds, true);

        $rows = $query
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn($r) => $this->serializeRow($r))
            ->values();

        $totalAll = 0.0;
        $byYear = [];
        $byPt = [];
        foreach ($rows as $item) {
            $val = (float) $item['amount'];
            $totalAll += $val;
            $yKey = !empty($item['transaction_date']) ? substr($item['transaction_date'], 0, 4) : 'Lainnya';
            $byYear[$yKey] = ($byYear[$yKey] ?? 0.0) + $val;
            $ptKey = $item['company_name'] !== '' ? $item['company_name'] : 'Umum';
            $byPt[$ptKey] = ($byPt[$ptKey] ?? 0.0) + $val;
        }
        krsort($byYear);
        arsort($byPt);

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
        if (!empty($selectedMonths)) {
            $activeFilters['Bulan'] = implode(', ', array_map(fn($m) => self::MONTHS_INDO[$m] ?? (string) $m, $selectedMonths));
        }
        if ($tahun !== '') {
            $activeFilters['Tahun'] = $tahun;
        }
        if (!empty($selectedCompanyIds)) {
            $ptNames = Company::whereIn('id', $selectedCompanyIds)->orderBy('name')->pluck('name')->all();
            if (!empty($ptNames)) {
                $activeFilters['Nama PT'] = implode(', ', $ptNames);
            }
        }
        if ($request->filled('category')) {
            $activeFilters['Kategori'] = (string) $request->input('category');
        }
        if ($request->filled('payment_method')) {
            $activeFilters['Metode'] = (string) $request->input('payment_method');
        }

        $label = $type === FinanceTransaction::TYPE_EXPENSE ? 'Pengeluaran' : 'Pemasukan';

        return [
            'label' => $label,
            'rows' => $rows,
            'headings' => $headings,
            'activeFilters' => $activeFilters,
            'summaryCards' => [
                'total_title' => 'Total ' . $label,
                'total_amount' => round($totalAll, 2),
                'year_title' => $label . ' Berdasarkan Tahun',
                'year_data' => $byYear,
                'pt_title' => $label . ' Berdasarkan PT',
                'pt_data' => $byPt,
                'count_title' => 'Jumlah Transaksi',
                'count_value' => $rows->count(),
                'count_label' => 'Transaksi',
            ],
        ];
    }

    private function exportPdfByType(Request $request, string $type)
    {
        $prepared = $this->prepareExport($request, $type);
        $headings = $prepared['headings'];

        $tableRows = $prepared['rows']->map(function ($item, $idx) use ($headings) {
            $dateFormatted = '-';
            if (!empty($item['transaction_date'])) {
                try {
                    $dateFormatted = Carbon::parse($item['transaction_date'])->locale('id')->translatedFormat('d M Y');
                } catch (\Throwable $e) {
                    $dateFormatted = $item['transaction_date'];
                }
            }

            $full = [
                'No' => $idx + 1,
                'Tanggal' => $dateFormatted,
                'Nama PT' => $item['company_name'] ?: '-',
                'Kategori' => $item['category'] ?: '-',
                'Keterangan' => $item['description'] ?: '-',
                'Metode' => $item['payment_method'] ?: '-',
                'Rekening / Kas' => $item['account_name'] ?: '-',
                'No. Bukti' => $item['reference_no'] ?: '-',
                'Nominal' => $this->formatRpDisplay((float) $item['amount']),
            ];

            $out = [];
            foreach ($headings as $h) {
                $out[] = $full[$h] ?? '';
            }
            return $out;
        });

        $title = 'Data ' . $prepared['label'];
        $filename = 'Data_' . $prepared['label'] . '.pdf';

        $pdf = Pdf::loadView('pdf.generic_table', [
            'title' => $title,
            'headings' => $headings,
            'rows' => $tableRows,
            'summaryCards' => $prepared['summaryCards'],
            'activeFilters' => $prepared['activeFilters'],
        ])->setPaper(
            request()->query('paper') === 'f4' ? [0, 0, 609.4488, 935.433] : request()->query('paper', 'a4'),
            request()->query('orientation', 'landscape')
        );

        return request()->has('preview') ? $pdf->stream($filename) : $pdf->download($filename);
    }

    private function exportExcelByType(Request $request, string $type)
    {
        $prepared = $this->prepareExport($request, $type);
        $headings = $prepared['headings'];

        $tableRows = $prepared['rows']->map(function ($item, $idx) use ($headings) {
            $full = [
                'No' => $idx + 1,
                'Tanggal' => $item['transaction_date'] ?: '-',
                'Nama PT' => $item['company_name'] ?: '-',
                'Kategori' => $item['category'] ?: '-',
                'Keterangan' => $item['description'] ?: '-',
                'Metode' => $item['payment_method'] ?: '-',
                'Rekening / Kas' => $item['account_name'] ?: '-',
                'No. Bukti' => $item['reference_no'] ?: '-',
                'Nominal' => (float) $item['amount'],
            ];

            $out = [];
            foreach ($headings as $h) {
                $out[] = $full[$h] ?? '';
            }
            return $out;
        });

        $filename = 'Data_' . $prepared['label'] . '.xlsx';

        return request()->has('preview')
            ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($tableRows, $headings)))->header('Content-Type', 'text/html')
            : Excel::download(new GenericExport($tableRows, $headings), $filename);
    }

    public function exportIncomePdf(Request $request)
    {
        return $this->exportPdfByType($request, FinanceTransaction::TYPE_INCOME);
    }

    public function exportIncomeExcel(Request $request)
    {
        return $this->exportExcelByType($request, FinanceTransaction::TYPE_INCOME);
    }

    public function exportExpensePdf(Request $request)
    {
        return $this->exportPdfByType($request, FinanceTransaction::TYPE_EXPENSE);
    }

    public function exportExpenseExcel(Request $request)
    {
        return $this->exportExcelByType($request, FinanceTransaction::TYPE_EXPENSE);
    }
}
