<?php

namespace App\Http\Controllers;

use App\Helpers\PdfImageHelper;
use App\Models\Company;
use App\Models\DireksiRequest;
use App\Models\FeatureToggle;
use App\Models\Outlet;
use App\Models\Product;
use App\Models\Provider;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class DireksiRequestController extends Controller
{
    private function ensureSchemaAndToggle(): void
    {
        static $checked = false;
        if ($checked) {
            return;
        }
        $checked = true;

        try {
            if (!Schema::hasTable('direksi_requests')) {
                Schema::create('direksi_requests', function (Blueprint $table) {
                    $table->id();
                    $table->string('reference_number', 50)->unique();
                    $table->string('company_name')->default('PT Sanzaya Medika Pratama');
                    $table->date('budget_date');
                    $table->foreignId('requester_id')->constrained('users')->onDelete('cascade');
                    $table->unsignedBigInteger('division_id')->nullable();

                    $table->longText('trading_cash_items')->nullable();
                    $table->longText('supplier_debt_items')->nullable();
                    $table->longText('expedition_debt_items')->nullable();
                    $table->longText('operational_groups')->nullable();

                    $table->decimal('total_trading_cash', 20, 2)->default(0);
                    $table->decimal('total_supplier_debt', 20, 2)->default(0);
                    $table->decimal('total_supplier_realization', 20, 2)->default(0);
                    $table->decimal('total_expedition_debt', 20, 2)->default(0);
                    $table->decimal('total_operational', 20, 2)->default(0);
                    $table->decimal('current_balance', 20, 2)->default(0);
                    $table->decimal('grand_total', 20, 2)->default(0);
                    $table->decimal('remaining_balance', 20, 2)->default(0);

                    $table->text('notes')->nullable();
                    $table->string('status', 30)->default('pending');
                    $table->unsignedBigInteger('approver_id')->nullable();
                    $table->text('approval_notes')->nullable();
                    $table->timestamp('approved_at')->nullable();
                    $table->longText('approval_logs')->nullable();

                    $table->timestamps();
                    $table->softDeletes();

                    $table->index(['status', 'budget_date']);
                    $table->index('requester_id');
                    $table->index('company_name');
                });
            }
        } catch (\Throwable $e) {
            Log::warning('Direksi schema auto-check warning: ' . $e->getMessage());
        }

        try {
            if (Schema::hasTable('feature_toggles')) {
                $targetKey = FeatureToggle::normalizeFeatureKey('Menu Direksi');
                $exists = FeatureToggle::pluck('name')
                    ->contains(fn ($name) => FeatureToggle::normalizeFeatureKey((string) $name) === $targetKey);

                if (!$exists) {
                    FeatureToggle::create([
                        'name' => 'Menu Direksi',
                        'is_active' => true,
                        'disabled_for_users' => json_encode([]),
                    ]);
                }
            }
        } catch (\Throwable $e) {
            Log::warning('Direksi toggle auto-check warning: ' . $e->getMessage());
        }
    }

    private function checkMenuAccess($user)
    {
        if (!$user) {
            abort(403);
        }

        if ($user->isSuperAdminUser()) {
            return null;
        }

        if (!FeatureToggle::userHasFeature($user, 'Menu Direksi')) {
            return redirect()
                ->route('dashboard')
                ->with('error', 'Akses ditolak: Menu Direksi dinonaktifkan untuk akun Anda.');
        }

        return null;
    }

    private function ensureCanView($user, DireksiRequest $direksi): void
    {
        if ($user->isSuperAdminUser() || (int) $direksi->requester_id === (int) $user->id) {
            return;
        }

        abort(403, 'Anda tidak memiliki akses untuk melihat pengajuan Direksi ini.');
    }

    private function canModify($user, DireksiRequest $direksi): bool
    {
        if ($user->isSuperAdminUser()) {
            return true;
        }

        return (int) $direksi->requester_id === (int) $user->id
            && in_array($direksi->status, ['pending', 'revision'], true);
    }

    private function parseAmount($value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }

        if (is_int($value) || is_float($value)) {
            return max(0.0, round((float) $value, 2));
        }

        $str = trim((string) $value);
        if (preg_match('/^\d+(\.\d{1,2})?$/', $str)) {
            return max(0.0, round((float) $str, 2));
        }

        $clean = preg_replace('/[^0-9,]/', '', $str);
        if ($clean === '' || $clean === null) {
            return 0.0;
        }

        $clean = str_replace(',', '.', $clean);
        return max(0.0, round((float) $clean, 2));
    }

    private function parseQuantity($value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }

        $str = str_replace(',', '.', trim((string) $value));
        $num = is_numeric($str) ? (float) $str : 0.0;
        return max(0.0, round($num, 2));
    }

    private function normalizeDateOrNull($value): ?string
    {
        $str = trim((string) ($value ?? ''));
        if ($str === '') {
            return null;
        }

        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $str)) {
            return $str;
        }

        try {
            return Carbon::parse($str)->format('Y-m-d');
        } catch (\Throwable $e) {
            return null;
        }
    }

    private function loadFormMasterData(): array
    {
        $companies = [];
        try {
            $companies = Company::orderBy('name')->pluck('name')->filter()->values()->all();
        } catch (\Throwable $e) {
        }
        if (empty($companies)) {
            $companies = ['PT Sanzaya Medika Pratama'];
        }

        $providers = [];
        try {
            if (Schema::hasTable('providers') && Schema::hasColumn('providers', 'name')) {
                $providers = Provider::orderBy('name')->pluck('name')->filter()->unique()->values()->take(300)->all();
            }
        } catch (\Throwable $e) {
        }

        $outlets = [];
        try {
            if (Schema::hasTable('outlets') && Schema::hasColumn('outlets', 'name')) {
                $outlets = Outlet::orderBy('name')->pluck('name')->filter()->unique()->values()->take(300)->all();
            }
        } catch (\Throwable $e) {
        }

        $products = [];
        try {
            if (Schema::hasTable('products') && Schema::hasColumn('products', 'name')) {
                $products = Product::orderBy('name')->pluck('name')->filter()->unique()->values()->take(300)->all();
            }
        } catch (\Throwable $e) {
        }

        return [
            'companies' => $companies,
            'providers' => $providers,
            'outlets' => $outlets,
            'products' => $products,
            'defaultOperationalGroups' => DireksiRequest::DEFAULT_OPERATIONAL_GROUPS,
        ];
    }

    private function validateAndBuildPayload(Request $request): array
    {
        $request->validate([
            'company_name' => 'required|string|max:255',
            'budget_date' => 'required|date',
            'current_balance' => 'nullable',
            'notes' => 'nullable|string|max:3000',
            'trading_cash_items' => 'nullable|array|max:200',
            'supplier_debt_items' => 'nullable|array|max:200',
            'expedition_debt_items' => 'nullable|array|max:200',
            'operational_groups' => 'nullable|array|max:30',
        ], [
            'company_name.required' => 'Perusahaan / PT wajib dipilih.',
            'budget_date.required' => 'Tanggal anggaran wajib diisi.',
            'budget_date.date' => 'Format tanggal anggaran tidak valid.',
        ]);

        $tradingCash = [];
        foreach ((array) $request->input('trading_cash_items', []) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $item = [
                'tanggal_pengajuan' => $this->normalizeDateOrNull($row['tanggal_pengajuan'] ?? null),
                'no_pesanan' => trim((string) ($row['no_pesanan'] ?? '')),
                'nama_outlet' => trim((string) ($row['nama_outlet'] ?? '')),
                'nama_produk' => trim((string) ($row['nama_produk'] ?? '')),
                'qty' => $this->parseQuantity($row['qty'] ?? 0),
                'satuan' => trim((string) ($row['satuan'] ?? '')),
                'penyedia' => trim((string) ($row['penyedia'] ?? '')),
                'total_pengajuan' => $this->parseAmount($row['total_pengajuan'] ?? 0),
            ];
            $hasContent = $item['no_pesanan'] !== ''
                || $item['nama_outlet'] !== ''
                || $item['nama_produk'] !== ''
                || $item['penyedia'] !== ''
                || $item['satuan'] !== ''
                || $item['qty'] > 0
                || $item['total_pengajuan'] > 0;
            if ($hasContent) {
                $tradingCash[] = $item;
            }
        }

        $supplierDebts = [];
        foreach ((array) $request->input('supplier_debt_items', []) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $item = [
                'nama_penyedia' => trim((string) ($row['nama_penyedia'] ?? '')),
                'total_hutang' => $this->parseAmount($row['total_hutang'] ?? 0),
                'rencana_realisasi' => $this->parseAmount($row['rencana_realisasi'] ?? 0),
                'keterangan' => trim((string) ($row['keterangan'] ?? '')),
            ];
            $hasContent = $item['nama_penyedia'] !== ''
                || $item['keterangan'] !== ''
                || $item['total_hutang'] > 0
                || $item['rencana_realisasi'] > 0;
            if ($hasContent) {
                $supplierDebts[] = $item;
            }
        }

        $expeditionDebts = [];
        foreach ((array) $request->input('expedition_debt_items', []) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $item = [
                'nama_ekspedisi' => trim((string) ($row['nama_ekspedisi'] ?? '')),
                'total_hutang' => $this->parseAmount($row['total_hutang'] ?? 0),
            ];
            if ($item['nama_ekspedisi'] !== '' || $item['total_hutang'] > 0) {
                $expeditionDebts[] = $item;
            }
        }

        $operationalGroups = [];
        $operationalRowCount = 0;
        foreach ((array) $request->input('operational_groups', []) as $group) {
            if (!is_array($group)) {
                continue;
            }
            $title = mb_strtoupper(trim((string) ($group['title'] ?? '')));
            if ($title === '') {
                $title = 'OPERASIONAL LAINNYA';
            }
            $cleanItems = [];
            foreach ((array) ($group['items'] ?? []) as $row) {
                if (!is_array($row)) {
                    continue;
                }
                $item = [
                    'keterangan' => trim((string) ($row['keterangan'] ?? '')),
                    'nominal' => $this->parseAmount($row['nominal'] ?? 0),
                    'keterangan_tambahan' => trim((string) ($row['keterangan_tambahan'] ?? '')),
                ];
                if ($item['keterangan'] !== '' || $item['keterangan_tambahan'] !== '' || $item['nominal'] > 0) {
                    $cleanItems[] = $item;
                    $operationalRowCount++;
                }
            }
            if (!empty($cleanItems)) {
                $operationalGroups[] = [
                    'title' => $title,
                    'items' => $cleanItems,
                ];
            }
        }

        $totalRows = count($tradingCash) + count($supplierDebts) + count($expeditionDebts) + $operationalRowCount;
        if ($totalRows === 0) {
            throw ValidationException::withMessages([
                'items' => 'Isi minimal 1 baris data pada salah satu seksi (01 Trading Cash, 02 Hutang Penyedia, 03 Ekspedisi, atau 04 Operasional).',
            ]);
        }

        $totalTradingCash = round(collect($tradingCash)->sum('total_pengajuan'), 2);
        $totalSupplierDebt = round(collect($supplierDebts)->sum('total_hutang'), 2);
        $totalSupplierRealization = round(collect($supplierDebts)->sum('rencana_realisasi'), 2);
        $totalExpeditionDebt = round(collect($expeditionDebts)->sum('total_hutang'), 2);
        $totalOperational = round(
            collect($operationalGroups)->sum(fn ($g) => collect($g['items'])->sum('nominal')),
            2
        );

        $currentBalance = $this->parseAmount($request->input('current_balance', 0));
        $grandTotal = round($totalTradingCash + $totalSupplierRealization + $totalExpeditionDebt + $totalOperational, 2);
        $remainingBalance = round($currentBalance - $grandTotal, 2);

        return [
            'company_name' => trim((string) $request->input('company_name')),
            'budget_date' => $this->normalizeDateOrNull($request->input('budget_date')) ?? now()->format('Y-m-d'),
            'trading_cash_items' => $tradingCash,
            'supplier_debt_items' => $supplierDebts,
            'expedition_debt_items' => $expeditionDebts,
            'operational_groups' => $operationalGroups,
            'total_trading_cash' => $totalTradingCash,
            'total_supplier_debt' => $totalSupplierDebt,
            'total_supplier_realization' => $totalSupplierRealization,
            'total_expedition_debt' => $totalExpeditionDebt,
            'total_operational' => $totalOperational,
            'current_balance' => $currentBalance,
            'grand_total' => $grandTotal,
            'remaining_balance' => $remainingBalance,
            'notes' => trim((string) ($request->input('notes') ?? '')) ?: null,
        ];
    }

    public function index(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if ($denied = $this->checkMenuAccess($user)) {
            return $denied;
        }

        $isSuperAdmin = $user->isSuperAdminUser();
        $baseQuery = DireksiRequest::query();
        if (!$isSuperAdmin) {
            $baseQuery->where('requester_id', $user->id);
        }

        $companyFilter = trim((string) $request->input('company', ''));
        if ($companyFilter !== '') {
            $baseQuery->where('company_name', $companyFilter);
        }

        $summaryRows = (clone $baseQuery)->get(['id', 'status', 'grand_total']);
        $pendingCount = $summaryRows->where('status', 'pending')->count();
        $revisionCount = $summaryRows->where('status', 'revision')->count();
        $approvedCount = $summaryRows->where('status', 'approved')->count();
        $rejectedCount = $summaryRows->where('status', 'rejected')->count();

        $summary = [
            'total' => $summaryRows->count(),
            'pending' => $pendingCount,
            'revision' => $revisionCount,
            'approved' => $approvedCount,
            'rejected' => $rejectedCount,
            'completed' => $approvedCount + $rejectedCount,
            'pending_amount' => (float) $summaryRows->where('status', 'pending')->sum('grand_total'),
            'approved_amount' => (float) $summaryRows->where('status', 'approved')->sum('grand_total'),
        ];

        $tab = $request->input('tab');
        if (!in_array($tab, ['pending', 'revision', 'completed', 'all'], true)) {
            $tab = ($isSuperAdmin && $pendingCount > 0) ? 'pending' : 'all';
        }

        $listQuery = (clone $baseQuery)
            ->with(['requester:id,name', 'division:id,name', 'approver:id,name'])
            ->latest('budget_date')
            ->latest('id');

        if ($tab === 'pending') {
            $listQuery->where('status', 'pending');
        } elseif ($tab === 'revision') {
            $listQuery->where('status', 'revision');
        } elseif ($tab === 'completed') {
            $listQuery->whereIn('status', ['approved', 'rejected']);
        }

        $search = trim((string) $request->input('search', ''));
        if ($search !== '') {
            $listQuery->where(function ($q) use ($search) {
                $q->where('reference_number', 'like', "%{$search}%")
                    ->orWhere('company_name', 'like', "%{$search}%")
                    ->orWhere('notes', 'like', "%{$search}%")
                    ->orWhereHas('requester', fn ($u) => $u->where('name', 'like', "%{$search}%"));
            });
        }

        $month = trim((string) $request->input('month', ''));
        if (preg_match('/^\d{4}-\d{2}$/', $month)) {
            [$year, $mon] = explode('-', $month);
            $listQuery->whereYear('budget_date', (int) $year)->whereMonth('budget_date', (int) $mon);
        }

        $requests = $listQuery->paginate(15)->withQueryString();

        $companyNames = [];
        try {
            $masterNames = Company::orderBy('name')->pluck('name')->all();
            $usedNames = DireksiRequest::distinct()->pluck('company_name')->all();
            $companyNames = array_values(array_unique(array_filter(array_merge($masterNames, $usedNames))));
            sort($companyNames);
        } catch (\Throwable $e) {
        }

        return Inertia::render('Direksi/Index', [
            'requests' => $requests,
            'summary' => $summary,
            'companies' => $companyNames,
            'isSuperAdmin' => $isSuperAdmin,
            'filters' => [
                'tab' => $tab,
                'search' => $search,
                'company' => $companyFilter,
                'month' => $month,
            ],
        ]);
    }

    public function create()
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if ($denied = $this->checkMenuAccess($user)) {
            return $denied;
        }

        $master = $this->loadFormMasterData();
        $defaultCompany = $user->company?->name ?? ($master['companies'][0] ?? 'PT Sanzaya Medika Pratama');

        return Inertia::render('Direksi/Form', array_merge($master, [
            'mode' => 'create',
            'direksiRequest' => null,
            'defaultCompany' => $defaultCompany,
            'defaultBudgetDate' => now()->format('Y-m-d'),
        ]));
    }

    public function store(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if ($denied = $this->checkMenuAccess($user)) {
            return $denied;
        }

        $payload = $this->validateAndBuildPayload($request);
        $payload['reference_number'] = DireksiRequest::generateReferenceNumber($payload['budget_date']);
        $payload['requester_id'] = $user->id;
        $payload['division_id'] = $user->division_id;
        $payload['status'] = 'pending';
        $payload['approval_logs'] = [[
            'action' => 'submitted',
            'actor_id' => $user->id,
            'actor_name' => $user->name,
            'notes' => $payload['notes'],
            'acted_at' => now()->toIso8601String(),
        ]];

        $created = DireksiRequest::create($payload);

        return redirect()
            ->route('direksi.show', $created->id)
            ->with('success', 'Pengajuan anggaran ke Direksi (' . $created->reference_number . ') berhasil dikirim.');
    }

    public function show($id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if ($denied = $this->checkMenuAccess($user)) {
            return $denied;
        }

        $direksi = DireksiRequest::with(['requester:id,name', 'division:id,name', 'approver:id,name'])->findOrFail($id);
        $this->ensureCanView($user, $direksi);

        $isSuperAdmin = $user->isSuperAdminUser();
        $canAction = $isSuperAdmin && in_array($direksi->status, ['pending', 'revision'], true);
        $canModify = $this->canModify($user, $direksi);

        return Inertia::render('Direksi/Show', [
            'direksiRequest' => $direksi,
            'isSuperAdmin' => $isSuperAdmin,
            'canApprove' => $canAction,
            'canEdit' => $canModify,
            'canDelete' => $canModify,
        ]);
    }

    public function edit($id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if ($denied = $this->checkMenuAccess($user)) {
            return $denied;
        }

        $direksi = DireksiRequest::with(['approver:id,name'])->findOrFail($id);
        if (!$this->canModify($user, $direksi)) {
            abort(403, 'Pengajuan yang sudah diputuskan hanya dapat diubah oleh SUPERADMIN.');
        }

        $master = $this->loadFormMasterData();

        return Inertia::render('Direksi/Form', array_merge($master, [
            'mode' => 'edit',
            'direksiRequest' => $direksi,
            'defaultCompany' => $direksi->company_name,
            'defaultBudgetDate' => $direksi->budget_date?->format('Y-m-d') ?? now()->format('Y-m-d'),
        ]));
    }

    public function update(Request $request, $id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if ($denied = $this->checkMenuAccess($user)) {
            return $denied;
        }

        $direksi = DireksiRequest::findOrFail($id);
        if (!$this->canModify($user, $direksi)) {
            abort(403, 'Pengajuan yang sudah diputuskan hanya dapat diubah oleh SUPERADMIN.');
        }

        $payload = $this->validateAndBuildPayload($request);
        $logs = is_array($direksi->approval_logs) ? $direksi->approval_logs : [];

        if ($direksi->status === 'revision' && !$user->isSuperAdminUser()) {
            $payload['status'] = 'pending';
            $logs[] = [
                'action' => 'resubmitted',
                'actor_id' => $user->id,
                'actor_name' => $user->name,
                'notes' => 'Pengajuan diperbaiki dan diajukan kembali ke Direksi.',
                'acted_at' => now()->toIso8601String(),
            ];
            $payload['approval_logs'] = $logs;
            $message = 'Revisi pengajuan berhasil disimpan dan diajukan kembali ke Direksi.';
        } elseif ($direksi->status === 'revision' && $request->boolean('resubmit')) {
            $payload['status'] = 'pending';
            $logs[] = [
                'action' => 'resubmitted',
                'actor_id' => $user->id,
                'actor_name' => $user->name,
                'notes' => 'Pengajuan diperbaiki dan diajukan kembali ke Direksi.',
                'acted_at' => now()->toIso8601String(),
            ];
            $payload['approval_logs'] = $logs;
            $message = 'Pengajuan berhasil diperbarui dan diajukan kembali.';
        } else {
            $logs[] = [
                'action' => 'updated',
                'actor_id' => $user->id,
                'actor_name' => $user->name,
                'notes' => 'Data pengajuan diperbarui.',
                'acted_at' => now()->toIso8601String(),
            ];
            $payload['approval_logs'] = $logs;
            $message = 'Pengajuan Direksi berhasil diperbarui.';
        }

        $direksi->update($payload);

        return redirect()
            ->route('direksi.show', $direksi->id)
            ->with('success', $message);
    }

    public function approve(Request $request, $id)
    {
        return $this->applyDecision($request, $id, 'approved', false, 'Pengajuan Direksi berhasil disetujui.');
    }

    public function revise(Request $request, $id)
    {
        return $this->applyDecision($request, $id, 'revision', true, 'Pengajuan dikembalikan kepada pengaju untuk direvisi.');
    }

    public function reject(Request $request, $id)
    {
        return $this->applyDecision($request, $id, 'rejected', true, 'Pengajuan Direksi ditolak.');
    }

    private function applyDecision(Request $request, $id, string $newStatus, bool $requireNotes, string $successMessage)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$user || !$user->isSuperAdminUser()) {
            abort(403, 'Hanya SUPERADMIN yang dapat memproses persetujuan Direksi.');
        }

        $direksi = DireksiRequest::findOrFail($id);
        if (!in_array($direksi->status, ['pending', 'revision'], true)) {
            return redirect()->back()->with('error', 'Pengajuan ini sudah memiliki keputusan akhir dan tidak dapat diproses ulang.');
        }

        $notes = trim((string) ($request->input('notes') ?? ''));
        if ($requireNotes && $notes === '') {
            $label = $newStatus === 'revision' ? 'Catatan revisi wajib diisi.' : 'Alasan penolakan wajib diisi.';
            return redirect()->back()->with('error', $label);
        }

        $logs = is_array($direksi->approval_logs) ? $direksi->approval_logs : [];
        $logs[] = [
            'action' => $newStatus,
            'actor_id' => $user->id,
            'actor_name' => $user->name,
            'notes' => $notes !== '' ? $notes : null,
            'acted_at' => now()->toIso8601String(),
        ];

        $direksi->update([
            'status' => $newStatus,
            'approver_id' => $user->id,
            'approval_notes' => $notes !== '' ? $notes : null,
            'approved_at' => now(),
            'approval_logs' => $logs,
        ]);

        return redirect()->back()->with('success', $successMessage);
    }

    public function destroy($id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if ($denied = $this->checkMenuAccess($user)) {
            return $denied;
        }

        $direksi = DireksiRequest::findOrFail($id);
        if (!$this->canModify($user, $direksi)) {
            abort(403, 'Anda tidak memiliki hak akses untuk menghapus pengajuan ini.');
        }

        $direksi->delete();

        return redirect()
            ->route('direksi.index')
            ->with('success', 'Pengajuan Direksi berhasil dihapus.');
    }

    public function downloadPdf(Request $request, $id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if ($denied = $this->checkMenuAccess($user)) {
            return $denied;
        }

        $direksi = DireksiRequest::with(['requester:id,name', 'division:id,name', 'approver:id,name'])->findOrFail($id);
        $this->ensureCanView($user, $direksi);

        $company = null;
        $logoSrc = '';
        try {
            $company = Company::where('name', $direksi->company_name)->first();
            if ($company && !empty($company->logo)) {
                $logoSrc = PdfImageHelper::toPdfSrc($company->logo, 360);
            }
        } catch (\Throwable $e) {
        }

        $qrUrl = url('/direksi/' . $direksi->id);
        $qrCode = base64_encode(QrCode::format('svg')->size(90)->generate($qrUrl));

        $paperParam = strtolower((string) $request->query('paper', 'a4'));
        $paper = $paperParam === 'f4' ? [0, 0, 609.4488, 935.433] : $paperParam;
        $orientation = in_array($request->query('orientation'), ['portrait', 'landscape'], true)
            ? $request->query('orientation')
            : 'landscape';

        $pdf = Pdf::setOptions(['isRemoteEnabled' => true, 'isHtml5ParserEnabled' => true])
            ->loadView('pdf.direksi_request', [
                'direksi' => $direksi,
                'company' => $company,
                'logoSrc' => $logoSrc,
                'qrCode' => $qrCode,
            ])
            ->setPaper($paper, $orientation);

        $filename = 'Pengajuan_Direksi_' . str_replace(['/', '\\'], '-', $direksi->reference_number) . '.pdf';
        return ($request->has('preview') || $request->has('stream'))
            ? $pdf->stream($filename)
            : $pdf->download($filename);
    }
}
