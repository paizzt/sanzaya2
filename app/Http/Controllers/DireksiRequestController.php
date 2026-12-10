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
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class DireksiRequestController extends Controller
{
    public const FEATURE_PENGAJUAN = 'Pengajuan Direksi';
    public const FEATURE_RIWAYAT = 'Riwayat Pengajuan Direksi';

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
                    $table->longText('cn_items')->nullable();
                    $table->longText('pabrikan_items')->nullable();

                    $table->decimal('total_trading_cash', 20, 2)->default(0);
                    $table->decimal('total_supplier_debt', 20, 2)->default(0);
                    $table->decimal('total_supplier_realization', 20, 2)->default(0);
                    $table->decimal('total_expedition_debt', 20, 2)->default(0);
                    $table->decimal('total_operational', 20, 2)->default(0);
                    $table->decimal('total_cn_invoice', 20, 2)->default(0);
                    $table->decimal('total_cn', 20, 2)->default(0);
                    $table->decimal('total_pabrikan_dp', 20, 2)->default(0);
                    $table->decimal('total_pabrikan_pelunasan', 20, 2)->default(0);
                    $table->decimal('total_pabrikan', 20, 2)->default(0);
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
            } else {
                $missingCnItems = !Schema::hasColumn('direksi_requests', 'cn_items');
                $missingCnInvoice = !Schema::hasColumn('direksi_requests', 'total_cn_invoice');
                $missingCnTotal = !Schema::hasColumn('direksi_requests', 'total_cn');
                $missingPabItems = !Schema::hasColumn('direksi_requests', 'pabrikan_items');
                $missingPabDp = !Schema::hasColumn('direksi_requests', 'total_pabrikan_dp');
                $missingPabPel = !Schema::hasColumn('direksi_requests', 'total_pabrikan_pelunasan');
                $missingPabTotal = !Schema::hasColumn('direksi_requests', 'total_pabrikan');
                if ($missingCnItems || $missingCnInvoice || $missingCnTotal || $missingPabItems || $missingPabDp || $missingPabPel || $missingPabTotal) {
                    Schema::table('direksi_requests', function (Blueprint $table) use ($missingCnItems, $missingCnInvoice, $missingCnTotal, $missingPabItems, $missingPabDp, $missingPabPel, $missingPabTotal) {
                        if ($missingCnItems) {
                            $table->longText('cn_items')->nullable()->after('operational_groups');
                        }
                        if ($missingPabItems) {
                            $table->longText('pabrikan_items')->nullable()->after('cn_items');
                        }
                        if ($missingCnInvoice) {
                            $table->decimal('total_cn_invoice', 20, 2)->default(0)->after('total_operational');
                        }
                        if ($missingCnTotal) {
                            $table->decimal('total_cn', 20, 2)->default(0)->after('total_cn_invoice');
                        }
                        if ($missingPabDp) {
                            $table->decimal('total_pabrikan_dp', 20, 2)->default(0)->after('total_cn');
                        }
                        if ($missingPabPel) {
                            $table->decimal('total_pabrikan_pelunasan', 20, 2)->default(0)->after('total_pabrikan_dp');
                        }
                        if ($missingPabTotal) {
                            $table->decimal('total_pabrikan', 20, 2)->default(0)->after('total_pabrikan_pelunasan');
                        }
                    });
                }
            }
        } catch (\Throwable $e) {
            Log::warning('Direksi schema auto-check warning: ' . $e->getMessage());
        }

        try {
            if (Schema::hasTable('feature_toggles')) {
                $existing = FeatureToggle::all();
                $legacyKey = FeatureToggle::normalizeFeatureKey('Menu Direksi');
                $legacyRow = $existing->first(
                    fn ($row) => FeatureToggle::normalizeFeatureKey((string) $row->name) === $legacyKey
                );
                $initialDisabled = $legacyRow ? ($legacyRow->disabled_for_users ?? json_encode([])) : json_encode([]);

                foreach ([self::FEATURE_PENGAJUAN, self::FEATURE_RIWAYAT] as $featureName) {
                    $targetKey = FeatureToggle::normalizeFeatureKey($featureName);
                    $exists = $existing->contains(
                        fn ($row) => FeatureToggle::normalizeFeatureKey((string) $row->name) === $targetKey
                    );
                    if (!$exists) {
                        FeatureToggle::create([
                            'name' => $featureName,
                            'is_active' => true,
                            'disabled_for_users' => $initialDisabled,
                        ]);
                    }
                }

                if ($legacyRow) {
                    $legacyRow->delete();
                }
            }
        } catch (\Throwable $e) {
            Log::warning('Direksi toggle auto-check warning: ' . $e->getMessage());
        }
    }

    /**
     * Checks per-user access strictly against the feature_toggles table (fail-closed, no role hardcoding).
     */
    private function userHasToggle($user, string $featureName): bool
    {
        if (!$user) {
            return false;
        }

        try {
            if (!Schema::hasTable('feature_toggles')) {
                return false;
            }

            $targetKey = FeatureToggle::normalizeFeatureKey($featureName);
            $userIdStr = (string) $user->id;
            $rows = FeatureToggle::all(['name', 'disabled_for_users']);

            foreach ($rows as $row) {
                if (FeatureToggle::normalizeFeatureKey((string) $row->name) === $targetKey) {
                    $disabled = array_map('strval', (array) (json_decode($row->disabled_for_users, true) ?? []));
                    if (!in_array($userIdStr, $disabled, true)) {
                        return true;
                    }
                }
            }

            return false;
        } catch (\Throwable $e) {
            Log::warning('Direksi toggle check failed closed: ' . $e->getMessage());
            return false;
        }
    }

    private function canModifySubmission($user, DireksiRequest $direksi): bool
    {
        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            return false;
        }

        if ((int) $direksi->requester_id !== (int) $user->id) {
            return false;
        }

        $metrics = $direksi->computeMetrics();
        return $metrics['approved_items'] === 0;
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

        $parts = explode(',', $clean, 2);
        $normalized = ($parts[0] !== '' ? $parts[0] : '0')
            . (isset($parts[1]) ? '.' . substr(str_replace(',', '', $parts[1]), 0, 2) : '');
        return max(0.0, round((float) $normalized, 2));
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

    private function formatRupiahPlain(float $amount): string
    {
        $rounded = round($amount, 2);
        $abs = abs($rounded);
        $decimals = ($abs - floor($abs)) > 0.0001 ? 2 : 0;
        $prefix = $rounded < 0 ? '-Rp ' : 'Rp ';
        return $prefix . number_format($abs, $decimals, ',', '.');
    }

    private function normalizeRecordItems(DireksiRequest $direksi): array
    {
        $status = (string) ($direksi->status ?? 'pending');

        $tradingCash = array_values(array_map(function ($row) use ($status) {
            $item = is_array($row) ? $row : [];
            $item['approved'] = DireksiRequest::itemIsApproved($item, $status);
            return $item;
        }, is_array($direksi->trading_cash_items) ? $direksi->trading_cash_items : []));

        $supplierDebts = array_values(array_map(function ($row) use ($status) {
            $item = is_array($row) ? $row : [];
            $item['approved'] = DireksiRequest::itemIsApproved($item, $status);
            return $item;
        }, is_array($direksi->supplier_debt_items) ? $direksi->supplier_debt_items : []));

        $expeditionDebts = array_values(array_map(function ($row) use ($status) {
            $item = is_array($row) ? $row : [];
            $item['approved'] = DireksiRequest::itemIsApproved($item, $status);
            return $item;
        }, is_array($direksi->expedition_debt_items) ? $direksi->expedition_debt_items : []));

        $operationalGroups = array_values(array_map(function ($group) use ($status) {
            $g = is_array($group) ? $group : [];
            $items = is_array($g['items'] ?? null) ? $g['items'] : [];
            $g['items'] = array_values(array_map(function ($row) use ($status) {
                $item = is_array($row) ? $row : [];
                $item['approved'] = DireksiRequest::itemIsApproved($item, $status);
                return $item;
            }, $items));
            return $g;
        }, is_array($direksi->operational_groups) ? $direksi->operational_groups : []));

        $cnItems = array_values(array_map(function ($row) use ($status) {
            $item = is_array($row) ? $row : [];
            $item['approved'] = DireksiRequest::itemIsApproved($item, $status);
            return $item;
        }, is_array($direksi->cn_items) ? $direksi->cn_items : []));

        $pabrikanItems = array_values(array_map(function ($row) use ($status) {
            $item = is_array($row) ? $row : [];
            $item['approved'] = DireksiRequest::itemIsApproved($item, $status);
            return $item;
        }, is_array($direksi->pabrikan_items) ? $direksi->pabrikan_items : []));

        return [$tradingCash, $supplierDebts, $expeditionDebts, $operationalGroups, $cnItems, $pabrikanItems];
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
            'cn_items' => 'nullable|array|max:200',
            'pabrikan_items' => 'nullable|array|max:200',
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
                'nama_outlet' => trim((string) ($row['nama_outlet'] ?? '')),
                'nama_produk' => trim((string) ($row['nama_produk'] ?? '')),
                'qty' => $this->parseQuantity($row['qty'] ?? 0),
                'satuan' => trim((string) ($row['satuan'] ?? '')),
                'penyedia' => trim((string) ($row['penyedia'] ?? '')),
                'total_pengajuan' => $this->parseAmount($row['total_pengajuan'] ?? 0),
                'approved' => false,
            ];
            $hasContent = $item['nama_outlet'] !== ''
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
                'approved' => false,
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
                'approved' => false,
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
                    'approved' => false,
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

        $cnItems = [];
        foreach ((array) $request->input('cn_items', []) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $methodRaw = strtoupper(trim((string) ($row['metode_bayar'] ?? 'TF')));
            $method = in_array($methodRaw, ['TF', 'CASH'], true) ? $methodRaw : 'TF';
            $item = [
                'nama_tujuan' => trim((string) ($row['nama_tujuan'] ?? '')),
                'nilai_inv' => $this->parseAmount($row['nilai_inv'] ?? 0),
                'tanggal_bayar' => $this->normalizeDateOrNull($row['tanggal_bayar'] ?? null),
                'nilai_cn' => $this->parseAmount($row['nilai_cn'] ?? 0),
                'metode_bayar' => $method,
                'keterangan' => trim((string) ($row['keterangan'] ?? '')),
                'approved' => false,
            ];
            $hasContent = $item['nama_tujuan'] !== ''
                || $item['keterangan'] !== ''
                || $item['tanggal_bayar'] !== null
                || $item['nilai_inv'] > 0
                || $item['nilai_cn'] > 0;
            if ($hasContent) {
                $cnItems[] = $item;
            }
        }

        $pabrikanItems = [];
        foreach ((array) $request->input('pabrikan_items', []) as $row) {
            if (!is_array($row)) {
                continue;
            }
            $item = [
                'penyedia' => trim((string) ($row['penyedia'] ?? '')),
                'dp' => $this->parseAmount($row['dp'] ?? 0),
                'pelunasan' => $this->parseAmount($row['pelunasan'] ?? 0),
                'keterangan' => trim((string) ($row['keterangan'] ?? '')),
                'approved' => false,
            ];
            if ($item['penyedia'] !== '' || $item['keterangan'] !== '' || $item['dp'] > 0 || $item['pelunasan'] > 0) {
                $pabrikanItems[] = $item;
            }
        }

        $totalRows = count($tradingCash) + count($supplierDebts) + count($expeditionDebts) + $operationalRowCount + count($cnItems) + count($pabrikanItems);
        if ($totalRows === 0) {
            throw ValidationException::withMessages([
                'items' => 'Isi minimal 1 baris data pada salah satu seksi.',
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
        $totalCnInvoice = round(collect($cnItems)->sum('nilai_inv'), 2);
        $totalCn = round(collect($cnItems)->sum('nilai_cn'), 2);
        $totalPabrikanDp = round(collect($pabrikanItems)->sum('dp'), 2);
        $totalPabrikanPelunasan = round(collect($pabrikanItems)->sum('pelunasan'), 2);
        $totalPabrikan = round($totalPabrikanDp + $totalPabrikanPelunasan, 2);

        $currentBalance = $this->parseAmount($request->input('current_balance', 0));
        $grandTotal = round($totalTradingCash + $totalSupplierRealization + $totalExpeditionDebt + $totalOperational + $totalCn + $totalPabrikan, 2);
        $remainingBalance = round($currentBalance - $grandTotal, 2);

        return [
            'company_name' => trim((string) $request->input('company_name')),
            'budget_date' => $this->normalizeDateOrNull($request->input('budget_date')) ?? now()->format('Y-m-d'),
            'trading_cash_items' => $tradingCash,
            'supplier_debt_items' => $supplierDebts,
            'expedition_debt_items' => $expeditionDebts,
            'operational_groups' => $operationalGroups,
            'cn_items' => $cnItems,
            'pabrikan_items' => $pabrikanItems,
            'total_trading_cash' => $totalTradingCash,
            'total_supplier_debt' => $totalSupplierDebt,
            'total_supplier_realization' => $totalSupplierRealization,
            'total_expedition_debt' => $totalExpeditionDebt,
            'total_operational' => $totalOperational,
            'total_cn_invoice' => $totalCnInvoice,
            'total_cn' => $totalCn,
            'total_pabrikan_dp' => $totalPabrikanDp,
            'total_pabrikan_pelunasan' => $totalPabrikanPelunasan,
            'total_pabrikan' => $totalPabrikan,
            'current_balance' => $currentBalance,
            'grand_total' => $grandTotal,
            'remaining_balance' => $remainingBalance,
            'notes' => trim((string) ($request->input('notes') ?? '')) ?: null,
        ];
    }

    public function redirectEntry()
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();

        if ($this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            return redirect()->route('direksi.pengajuan');
        }

        if ($this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
            return redirect()->route('direksi.riwayat');
        }

        return redirect()
            ->route('dashboard')
            ->with('error', 'Akses ditolak: Sub-menu Direksi dinonaktifkan untuk akun Anda.');
    }

    public function pengajuan(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();

        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            if ($this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
                return redirect()->route('direksi.riwayat');
            }
            return redirect()
                ->route('dashboard')
                ->with('error', 'Akses ditolak: Sub-menu Pengajuan + Histori dinonaktifkan untuk akun Anda.');
        }

        return $this->renderList($request, $user, 'pengajuan');
    }

    public function riwayat(Request $request)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();

        if (!$this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
            if ($this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
                return redirect()
                    ->route('direksi.pengajuan')
                    ->with('error', 'Akses ditolak: Sub-menu Riwayat Pengajuan dinonaktifkan untuk akun Anda.');
            }
            return redirect()
                ->route('dashboard')
                ->with('error', 'Akses ditolak: Sub-menu Riwayat Pengajuan dinonaktifkan untuk akun Anda.');
        }

        return $this->renderList($request, $user, 'riwayat');
    }

    private function renderList(Request $request, $user, string $viewMode)
    {
        $isRiwayat = $viewMode === 'riwayat';
        $baseQuery = DireksiRequest::query();
        if (!$isRiwayat) {
            $baseQuery->where('requester_id', $user->id);
        }

        $companyFilter = trim((string) $request->input('company', ''));
        if ($companyFilter !== '') {
            $baseQuery->where('company_name', $companyFilter);
        }

        $summaryRows = (clone $baseQuery)->get([
            'id',
            'status',
            'current_balance',
            'grand_total',
            'trading_cash_items',
            'supplier_debt_items',
            'expedition_debt_items',
            'operational_groups',
            'cn_items',
            'pabrikan_items',
        ]);

        $pendingCount = 0;
        $partialCount = 0;
        $approvedCount = 0;
        $pendingAmount = 0.0;
        $submittedAmount = 0.0;
        $approvedAmount = 0.0;

        foreach ($summaryRows as $row) {
            $m = $row->computeMetrics();
            $submittedAmount += $m['submitted_grand_total'];
            $approvedAmount += $m['approved_grand_total'];

            if ($m['derived_status'] === 'approved') {
                $approvedCount++;
            } elseif ($m['derived_status'] === 'partial') {
                $partialCount++;
            } else {
                $pendingCount++;
                $pendingAmount += $m['submitted_grand_total'];
            }
        }

        $summary = [
            'total' => $summaryRows->count(),
            'pending' => $pendingCount,
            'partial' => $partialCount,
            'approved' => $approvedCount,
            'pending_amount' => round($pendingAmount, 2),
            'submitted_amount' => round($submittedAmount, 2),
            'approved_amount' => round($approvedAmount, 2),
        ];

        $tab = $request->input('tab');
        if (!in_array($tab, ['pending', 'partial', 'approved', 'all'], true)) {
            $tab = 'all';
        }

        $listQuery = (clone $baseQuery)
            ->with(['requester:id,name', 'division:id,name', 'approver:id,name'])
            ->latest('budget_date')
            ->latest('id');

        if ($tab === 'pending') {
            $listQuery->whereNotIn('status', ['partial', 'approved']);
        } elseif ($tab === 'partial') {
            $listQuery->where('status', 'partial');
        } elseif ($tab === 'approved') {
            $listQuery->where('status', 'approved');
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
            'viewMode' => $viewMode,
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
        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan + Histori dinonaktifkan untuk akun Anda.');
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
        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan + Histori dinonaktifkan untuk akun Anda.');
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
            ->with('success', 'Pengajuan anggaran (' . $created->reference_number . ') berhasil dikirim.');
    }

    public function show($id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        $hasPengajuan = $this->userHasToggle($user, self::FEATURE_PENGAJUAN);
        $hasRiwayat = $this->userHasToggle($user, self::FEATURE_RIWAYAT);

        if (!$hasPengajuan && !$hasRiwayat) {
            abort(403, 'Akses ditolak: Sub-menu Direksi dinonaktifkan untuk akun Anda.');
        }

        $direksi = DireksiRequest::with(['requester:id,name', 'division:id,name', 'approver:id,name'])->findOrFail($id);
        $isOwner = (int) $direksi->requester_id === (int) $user->id;

        if (!$hasPengajuan || !$isOwner) {
            if ($hasRiwayat) {
                return redirect()->route('direksi.riwayat.show', $direksi->id);
            }
            abort(403, 'Anda hanya dapat melihat pengajuan milik Anda sendiri pada sub-menu Pengajuan + Histori.');
        }

        $canModify = $this->canModifySubmission($user, $direksi);

        return Inertia::render('Direksi/Show', [
            'direksiRequest' => $direksi,
            'viewMode' => 'pengajuan',
            'canToggleApproval' => false,
            'canEdit' => $canModify,
            'canDelete' => $canModify,
        ]);
    }

    public function showRiwayat($id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
            abort(403, 'Akses ditolak: Sub-menu Riwayat Pengajuan dinonaktifkan untuk akun Anda.');
        }

        $direksi = DireksiRequest::with(['requester:id,name', 'division:id,name', 'approver:id,name'])->findOrFail($id);

        return Inertia::render('Direksi/Show', [
            'direksiRequest' => $direksi,
            'viewMode' => 'riwayat',
            'canToggleApproval' => true,
            'canEdit' => false,
            'canDelete' => false,
        ]);
    }

    public function edit($id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan + Histori dinonaktifkan untuk akun Anda.');
        }

        $direksi = DireksiRequest::findOrFail($id);
        if (!$this->canModifySubmission($user, $direksi)) {
            abort(403, 'Pengajuan tidak dapat diubah karena sudah ada item yang disetujui atau bukan milik Anda.');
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
        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan + Histori dinonaktifkan untuk akun Anda.');
        }

        $direksi = DireksiRequest::findOrFail($id);
        if (!$this->canModifySubmission($user, $direksi)) {
            abort(403, 'Pengajuan tidak dapat diubah karena sudah ada item yang disetujui atau bukan milik Anda.');
        }

        $payload = $this->validateAndBuildPayload($request);
        $logs = is_array($direksi->approval_logs) ? $direksi->approval_logs : [];
        $logs[] = [
            'action' => 'updated',
            'actor_id' => $user->id,
            'actor_name' => $user->name,
            'notes' => 'Data pengajuan diperbarui.',
            'acted_at' => now()->toIso8601String(),
        ];
        $payload['status'] = 'pending';
        $payload['approval_logs'] = $logs;

        $direksi->update($payload);

        return redirect()
            ->route('direksi.show', $direksi->id)
            ->with('success', 'Pengajuan anggaran berhasil diperbarui.');
    }

    public function toggleItem(Request $request, $id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
            abort(403, 'Akses ditolak: Anda tidak memiliki akses persetujuan pada Riwayat Pengajuan.');
        }

        $validated = $request->validate([
            'section' => 'required|in:trading_cash,supplier_debt,expedition_debt,operational,cn,pabrikan',
            'index' => 'required|integer|min:0',
            'group_index' => 'nullable|integer|min:0',
            'approved' => 'required|boolean',
        ]);

        $section = $validated['section'];
        $index = (int) $validated['index'];
        $groupIndex = isset($validated['group_index']) ? (int) $validated['group_index'] : null;
        $newApproved = (bool) $validated['approved'];

        $updated = DB::transaction(function () use ($id, $section, $index, $groupIndex, $newApproved, $user) {
            $direksi = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            [$tradingCash, $supplierDebts, $expeditionDebts, $operationalGroups, $cnItems, $pabrikanItems] = $this->normalizeRecordItems($direksi);

            $label = '';
            $previous = null;

            if ($section === 'trading_cash') {
                if (!isset($tradingCash[$index])) {
                    abort(422, 'Baris Trading Cash tidak ditemukan.');
                }
                $row = &$tradingCash[$index];
                $previous = (bool) $row['approved'];
                $row['approved'] = $newApproved;
                $name = $row['nama_produk'] ?: ($row['nama_outlet'] ?: 'Baris ' . ($index + 1));
                $label = '[01 Trading Cash] ' . $name . ' (' . $this->formatRupiahPlain((float) ($row['total_pengajuan'] ?? 0)) . ')';
                unset($row);
            } elseif ($section === 'supplier_debt') {
                if (!isset($supplierDebts[$index])) {
                    abort(422, 'Baris Hutang Penyedia tidak ditemukan.');
                }
                $row = &$supplierDebts[$index];
                $previous = (bool) $row['approved'];
                $row['approved'] = $newApproved;
                $name = $row['nama_penyedia'] ?: 'Penyedia ' . ($index + 1);
                $label = '[02 Hutang Penyedia] ' . $name . ' (' . $this->formatRupiahPlain((float) ($row['rencana_realisasi'] ?? 0)) . ')';
                unset($row);
            } elseif ($section === 'expedition_debt') {
                if (!isset($expeditionDebts[$index])) {
                    abort(422, 'Baris Hutang Ekspedisi tidak ditemukan.');
                }
                $row = &$expeditionDebts[$index];
                $previous = (bool) $row['approved'];
                $row['approved'] = $newApproved;
                $name = $row['nama_ekspedisi'] ?: 'Ekspedisi ' . ($index + 1);
                $label = '[03 Hutang Ekspedisi] ' . $name . ' (' . $this->formatRupiahPlain((float) ($row['total_hutang'] ?? 0)) . ')';
                unset($row);
            } elseif ($section === 'cn') {
                if (!isset($cnItems[$index])) {
                    abort(422, 'Baris Pengajuan CN tidak ditemukan.');
                }
                $row = &$cnItems[$index];
                $previous = (bool) $row['approved'];
                $row['approved'] = $newApproved;
                $name = $row['nama_tujuan'] ?: 'CN ' . ($index + 1);
                $label = '[05 Pengajuan CN] ' . $name . ' (' . $this->formatRupiahPlain((float) ($row['nilai_cn'] ?? 0)) . ')';
                unset($row);
            } elseif ($section === 'pabrikan') {
                if (!isset($pabrikanItems[$index])) {
                    abort(422, 'Baris Pengeluaran Pabrikan tidak ditemukan.');
                }
                $row = &$pabrikanItems[$index];
                $previous = (bool) $row['approved'];
                $row['approved'] = $newApproved;
                $name = $row['penyedia'] ?: 'Pabrikan ' . ($index + 1);
                $rowTotal = (float) ($row['dp'] ?? 0) + (float) ($row['pelunasan'] ?? 0);
                $label = '[06 Pabrikan] ' . $name . ' (' . $this->formatRupiahPlain($rowTotal) . ')';
                unset($row);
            } else {
                if ($groupIndex === null || !isset($operationalGroups[$groupIndex]['items'][$index])) {
                    abort(422, 'Baris Operasional tidak ditemukan.');
                }
                $groupTitle = $operationalGroups[$groupIndex]['title'] ?: 'OPERASIONAL';
                $row = &$operationalGroups[$groupIndex]['items'][$index];
                $previous = (bool) $row['approved'];
                $row['approved'] = $newApproved;
                $name = $row['keterangan'] ?: 'Baris ' . ($index + 1);
                $label = '[04 ' . $groupTitle . '] ' . $name . ' (' . $this->formatRupiahPlain((float) ($row['nominal'] ?? 0)) . ')';
                unset($row);
            }

            $direksi->trading_cash_items = $tradingCash;
            $direksi->supplier_debt_items = $supplierDebts;
            $direksi->expedition_debt_items = $expeditionDebts;
            $direksi->operational_groups = $operationalGroups;
            $direksi->cn_items = $cnItems;
            $direksi->pabrikan_items = $pabrikanItems;

            $metrics = $direksi->computeMetrics();
            $direksi->status = $metrics['derived_status'];
            $direksi->approver_id = $user->id;
            $direksi->approved_at = $metrics['approved_items'] > 0 ? now() : null;

            if ($previous !== $newApproved) {
                $logs = is_array($direksi->approval_logs) ? $direksi->approval_logs : [];
                $logs[] = [
                    'action' => $newApproved ? 'item_approved' : 'item_unapproved',
                    'actor_id' => $user->id,
                    'actor_name' => $user->name,
                    'notes' => $label . ' -> ' . ($newApproved ? 'ON (Disetujui)' : 'OFF (Belum Disetujui)'),
                    'acted_at' => now()->toIso8601String(),
                ];
                $direksi->approval_logs = $logs;
            }

            $direksi->save();

            return $direksi->fresh(['requester:id,name', 'division:id,name', 'approver:id,name']);
        });

        $message = $newApproved ? 'Item disetujui (ON).' : 'Persetujuan item dimatikan (OFF).';

        if ($request->expectsJson()) {
            return response()->json([
                'direksiRequest' => $updated,
                'message' => $message,
            ]);
        }

        return redirect()->back()->with('success', $message);
    }

    public function toggleAll(Request $request, $id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_RIWAYAT)) {
            abort(403, 'Akses ditolak: Anda tidak memiliki akses persetujuan pada Riwayat Pengajuan.');
        }

        $validated = $request->validate([
            'section' => 'required|in:all,trading_cash,supplier_debt,expedition_debt,operational,cn,pabrikan',
            'approved' => 'required|boolean',
        ]);

        $section = $validated['section'];
        $newApproved = (bool) $validated['approved'];

        $sectionLabels = [
            'all' => 'seluruh seksi',
            'trading_cash' => 'seksi 01 Trading Cash',
            'supplier_debt' => 'seksi 02 Hutang Penyedia',
            'expedition_debt' => 'seksi 03 Hutang Ekspedisi',
            'operational' => 'seksi 04 Operasional',
            'cn' => 'seksi 05 Pengajuan CN',
            'pabrikan' => 'seksi 06 Pengeluaran Pabrikan',
        ];

        $updated = DB::transaction(function () use ($id, $section, $newApproved, $user, $sectionLabels) {
            $direksi = DireksiRequest::where('id', $id)->lockForUpdate()->firstOrFail();
            [$tradingCash, $supplierDebts, $expeditionDebts, $operationalGroups, $cnItems, $pabrikanItems] = $this->normalizeRecordItems($direksi);
            $changedCount = 0;

            if ($section === 'all' || $section === 'trading_cash') {
                foreach ($tradingCash as &$row) {
                    if ((bool) $row['approved'] !== $newApproved) {
                        $row['approved'] = $newApproved;
                        $changedCount++;
                    }
                }
                unset($row);
            }

            if ($section === 'all' || $section === 'supplier_debt') {
                foreach ($supplierDebts as &$row) {
                    if ((bool) $row['approved'] !== $newApproved) {
                        $row['approved'] = $newApproved;
                        $changedCount++;
                    }
                }
                unset($row);
            }

            if ($section === 'all' || $section === 'expedition_debt') {
                foreach ($expeditionDebts as &$row) {
                    if ((bool) $row['approved'] !== $newApproved) {
                        $row['approved'] = $newApproved;
                        $changedCount++;
                    }
                }
                unset($row);
            }

            if ($section === 'all' || $section === 'operational') {
                foreach ($operationalGroups as &$group) {
                    foreach ($group['items'] as &$row) {
                        if ((bool) $row['approved'] !== $newApproved) {
                            $row['approved'] = $newApproved;
                            $changedCount++;
                        }
                    }
                    unset($row);
                }
                unset($group);
            }

            if ($section === 'all' || $section === 'cn') {
                foreach ($cnItems as &$row) {
                    if ((bool) $row['approved'] !== $newApproved) {
                        $row['approved'] = $newApproved;
                        $changedCount++;
                    }
                }
                unset($row);
            }

            if ($section === 'all' || $section === 'pabrikan') {
                foreach ($pabrikanItems as &$row) {
                    if ((bool) $row['approved'] !== $newApproved) {
                        $row['approved'] = $newApproved;
                        $changedCount++;
                    }
                }
                unset($row);
            }

            $direksi->trading_cash_items = $tradingCash;
            $direksi->supplier_debt_items = $supplierDebts;
            $direksi->expedition_debt_items = $expeditionDebts;
            $direksi->operational_groups = $operationalGroups;
            $direksi->cn_items = $cnItems;
            $direksi->pabrikan_items = $pabrikanItems;

            $metrics = $direksi->computeMetrics();
            $direksi->status = $metrics['derived_status'];
            $direksi->approver_id = $user->id;
            $direksi->approved_at = $metrics['approved_items'] > 0 ? now() : null;

            if ($changedCount > 0) {
                $logs = is_array($direksi->approval_logs) ? $direksi->approval_logs : [];
                $logs[] = [
                    'action' => $newApproved ? 'all_approved' : 'all_unapproved',
                    'actor_id' => $user->id,
                    'actor_name' => $user->name,
                    'notes' => 'Semua item ' . $sectionLabels[$section] . ' (' . $changedCount . ' diubah) -> ' . ($newApproved ? 'ON (Disetujui)' : 'OFF (Belum Disetujui)'),
                    'acted_at' => now()->toIso8601String(),
                ];
                $direksi->approval_logs = $logs;
            }

            $direksi->save();

            return $direksi->fresh(['requester:id,name', 'division:id,name', 'approver:id,name']);
        });

        $message = $newApproved
            ? 'Semua item ' . $sectionLabels[$section] . ' disetujui (ON).'
            : 'Semua item ' . $sectionLabels[$section] . ' dimatikan (OFF).';

        if ($request->expectsJson()) {
            return response()->json([
                'direksiRequest' => $updated,
                'message' => $message,
            ]);
        }

        return redirect()->back()->with('success', $message);
    }

    public function destroy($id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        if (!$this->userHasToggle($user, self::FEATURE_PENGAJUAN)) {
            abort(403, 'Akses ditolak: Sub-menu Pengajuan + Histori dinonaktifkan untuk akun Anda.');
        }

        $direksi = DireksiRequest::findOrFail($id);
        if (!$this->canModifySubmission($user, $direksi)) {
            abort(403, 'Pengajuan tidak dapat dihapus karena sudah ada item yang disetujui atau bukan milik Anda.');
        }

        $direksi->delete();

        return redirect()
            ->route('direksi.pengajuan')
            ->with('success', 'Pengajuan anggaran berhasil dihapus.');
    }

    public function downloadPdf(Request $request, $id)
    {
        $this->ensureSchemaAndToggle();
        $user = Auth::user();
        $hasPengajuan = $this->userHasToggle($user, self::FEATURE_PENGAJUAN);
        $hasRiwayat = $this->userHasToggle($user, self::FEATURE_RIWAYAT);

        $direksi = DireksiRequest::with(['requester:id,name', 'division:id,name', 'approver:id,name'])->findOrFail($id);
        $isOwner = (int) $direksi->requester_id === (int) $user->id;

        if (!$hasRiwayat && !($hasPengajuan && $isOwner)) {
            abort(403, 'Anda tidak memiliki akses untuk mengunduh PDF pengajuan ini.');
        }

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
        $metrics = $direksi->computeMetrics();

        $paperParam = strtolower((string) $request->query('paper', 'a4'));
        $paper = $paperParam === 'f4' ? [0, 0, 609.4488, 935.433] : $paperParam;
        $orientation = in_array($request->query('orientation'), ['portrait', 'landscape'], true)
            ? $request->query('orientation')
            : 'landscape';

        $pdf = Pdf::setOptions(['isRemoteEnabled' => true, 'isHtml5ParserEnabled' => true])
            ->loadView('pdf.direksi_request', [
                'direksi' => $direksi,
                'metrics' => $metrics,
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
