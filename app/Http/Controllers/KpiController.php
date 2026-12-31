<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Models\FeatureToggle;
use App\Models\KpiAssessment;
use App\Models\KpiAssessmentItem;
use App\Models\KpiTemplate;
use App\Models\KpiTemplateItem;
use App\Models\User;
use App\Support\KpiTemplateDefaults;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class KpiController extends Controller
{
    public static function ensureKpiTablesStatic(): void
    {
        try {
            if (!Schema::hasTable('kpi_templates')) {
                Schema::create('kpi_templates', function (Blueprint $table) {
                    $table->id();
                    $table->string('code', 120)->unique();
                    $table->string('division', 120)->index();
                    $table->string('position_name', 180);
                    $table->string('sheet_label', 120)->nullable();
                    $table->string('default_employees', 255)->nullable();
                    $table->text('description')->nullable();
                    $table->unsignedInteger('sort_order')->default(0);
                    $table->boolean('is_active')->default(true);
                    $table->timestamps();
                });
            }
        } catch (\Throwable $e) {}

        try {
            if (!Schema::hasTable('kpi_template_items')) {
                Schema::create('kpi_template_items', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('kpi_template_id')->index();
                    $table->unsignedInteger('sort_order')->default(1);
                    $table->string('indicator', 500);
                    $table->text('definition')->nullable();
                    $table->decimal('weight', 6, 2)->default(0);
                    $table->decimal('target_value', 18, 2)->default(0);
                    $table->string('target_label', 100)->nullable();
                    $table->string('unit_type', 20)->default('percent');
                    $table->text('formula_text')->nullable();
                    $table->string('calc_type', 40)->default('standard');
                    $table->timestamps();
                });
            }
        } catch (\Throwable $e) {}

        try {
            if (!Schema::hasTable('kpi_assessments')) {
                Schema::create('kpi_assessments', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('kpi_template_id')->nullable()->index();
                    $table->string('division', 120)->index();
                    $table->string('position_name', 180);
                    $table->unsignedBigInteger('user_id')->nullable()->index();
                    $table->string('employee_name', 180);
                    $table->unsignedTinyInteger('month');
                    $table->unsignedSmallInteger('year');
                    $table->string('status', 20)->default('draft');
                    $table->decimal('total_weight', 6, 2)->default(0);
                    $table->decimal('total_score', 8, 2)->default(0);
                    $table->string('grade', 60)->nullable();
                    $table->text('notes')->nullable();
                    $table->unsignedBigInteger('evaluated_by')->nullable();
                    $table->timestamp('evaluated_at')->nullable();
                    $table->timestamps();

                    $table->index(['year', 'month']);
                });
            }
        } catch (\Throwable $e) {}

        try {
            if (!Schema::hasTable('kpi_assessment_items')) {
                Schema::create('kpi_assessment_items', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('kpi_assessment_id')->index();
                    $table->unsignedInteger('sort_order')->default(1);
                    $table->string('indicator', 500);
                    $table->text('definition')->nullable();
                    $table->decimal('weight', 6, 2)->default(0);
                    $table->decimal('target_value', 18, 2)->default(0);
                    $table->string('target_label', 100)->nullable();
                    $table->string('unit_type', 20)->default('percent');
                    $table->decimal('realization_value', 18, 2)->nullable();
                    $table->text('formula_text')->nullable();
                    $table->string('calc_type', 40)->default('standard');
                    $table->decimal('score', 8, 2)->default(0);
                    $table->decimal('weighted_score', 8, 2)->default(0);
                    $table->text('notes')->nullable();
                    $table->timestamps();
                });
            }
        } catch (\Throwable $e) {}

        try {
            if (Schema::hasTable('users') && !Schema::hasColumn('users', 'kpi_template_id')) {
                Schema::table('users', function (Blueprint $table) {
                    $table->unsignedBigInteger('kpi_template_id')->nullable()->index();
                });
            }
        } catch (\Throwable $e) {}

        self::seedDefaultTemplatesIfEmpty();
    }

    public static function seedDefaultTemplatesIfEmpty(bool $forceRestoreMissing = false): void
    {
        try {
            if (!Schema::hasTable('kpi_templates') || !Schema::hasTable('kpi_template_items')) {
                return;
            }

            $canonicalDefs = KpiTemplateDefaults::templates();
            $canonicalByCode = [];
            foreach ($canonicalDefs as $def) {
                $canonicalByCode[$def['code']] = $def;
            }

            // Consolidate legacy person-named templates into clean role-based templates without losing links
            $legacyMap = [
                'logistik-driver-haerul' => 'logistik-driver-helper',
                'logistik-driver-egi' => 'logistik-driver-helper',
                'sales-marketing-alamsyah' => 'sales-marketing',
                'sales-marketing-fadly' => 'sales-marketing',
                'sales-marketing-robby' => 'sales-marketing',
                'sales-marketing-ida' => 'sales-marketing',
                'sales-marketing-darma' => 'sales-marketing',
                'security-emba' => 'security-staff',
                'security-ilyas' => 'security-staff',
                'security-ride' => 'security-staff',
            ];

            $legacyRows = KpiTemplate::whereIn('code', array_keys($legacyMap))->get();
            if ($legacyRows->isNotEmpty()) {
                // Ensure target canonical templates exist first
                foreach (array_unique(array_values($legacyMap)) as $targetCode) {
                    if (!KpiTemplate::where('code', $targetCode)->exists() && isset($canonicalByCode[$targetCode])) {
                        $tplData = $canonicalByCode[$targetCode];
                        $created = KpiTemplate::create([
                            'code' => $tplData['code'],
                            'division' => $tplData['division'],
                            'position_name' => $tplData['position_name'],
                            'sheet_label' => $tplData['sheet_label'] ?? null,
                            'default_employees' => $tplData['default_employees'] ?? null,
                            'description' => $tplData['description'] ?? null,
                            'sort_order' => (int) ($tplData['sort_order'] ?? 0),
                            'is_active' => true,
                        ]);
                        foreach ($tplData['items'] as $idx => $item) {
                            KpiTemplateItem::create([
                                'kpi_template_id' => $created->id,
                                'sort_order' => $idx + 1,
                                'indicator' => $item['indicator'],
                                'definition' => $item['definition'] ?? null,
                                'weight' => (float) ($item['weight'] ?? 0),
                                'target_value' => (float) ($item['target_value'] ?? 0),
                                'target_label' => $item['target_label'] ?? null,
                                'unit_type' => $item['unit_type'] ?? 'percent',
                                'formula_text' => $item['formula_text'] ?? null,
                                'calc_type' => $item['calc_type'] ?? 'standard',
                            ]);
                        }
                    }
                }

                $hasUserKpiCol = Schema::hasTable('users') && Schema::hasColumn('users', 'kpi_template_id');
                $hasAssessmentsTbl = Schema::hasTable('kpi_assessments');

                foreach ($legacyRows as $leg) {
                    $targetCode = $legacyMap[$leg->code] ?? null;
                    $targetTpl = $targetCode ? KpiTemplate::where('code', $targetCode)->first() : null;
                    if ($targetTpl) {
                        if ($hasUserKpiCol) {
                            User::where('kpi_template_id', $leg->id)->update(['kpi_template_id' => $targetTpl->id]);
                        }
                        if ($hasAssessmentsTbl) {
                            KpiAssessment::where('kpi_template_id', $leg->id)->update([
                                'kpi_template_id' => $targetTpl->id,
                                'position_name' => $targetTpl->position_name,
                            ]);
                        }
                    }
                    $leg->items()->delete();
                    $leg->delete();
                }
            }

            // Strip any personal names in parentheses from canonical default template titles
            $legacyTitlesToClean = [
                'driver-pribadi-driver-pimpinan' => 'DRIVER PIMPINAN',
                'driver-pribadi-driver-keluarga-pimpinan' => 'DRIVER KELUARGA PIMPINAN',
                'sales-spv-sales-marketing' => 'SPV SALES MARKETING',
                'sales-marketing-support' => 'MARKETING SUPPORT',
            ];
            foreach ($legacyTitlesToClean as $cCode => $cleanTitle) {
                $row = KpiTemplate::where('code', $cCode)->first();
                if ($row && preg_match('/\((ARI|REZA|ILHAM|FAUZIA)\)/i', (string) $row->position_name)) {
                    $row->position_name = $cleanTitle;
                    $row->sheet_label = $cleanTitle;
                    $row->default_employees = null;
                    $row->sort_order = (int) ($canonicalByCode[$cCode]['sort_order'] ?? $row->sort_order);
                    $row->save();
                }
            }

            if (!$forceRestoreMissing && KpiTemplate::count() > 0) {
                return;
            }

            foreach ($canonicalDefs as $tplData) {
                $existing = KpiTemplate::where('code', $tplData['code'])->first();
                if ($existing) {
                    $existing->sort_order = (int) ($tplData['sort_order'] ?? $existing->sort_order);
                    $existing->save();
                    continue;
                }

                $template = KpiTemplate::create([
                    'code' => $tplData['code'],
                    'division' => $tplData['division'],
                    'position_name' => $tplData['position_name'],
                    'sheet_label' => $tplData['sheet_label'] ?? null,
                    'default_employees' => $tplData['default_employees'] ?? null,
                    'description' => $tplData['description'] ?? null,
                    'sort_order' => (int) ($tplData['sort_order'] ?? 0),
                    'is_active' => true,
                ]);

                foreach ($tplData['items'] as $idx => $item) {
                    KpiTemplateItem::create([
                        'kpi_template_id' => $template->id,
                        'sort_order' => $idx + 1,
                        'indicator' => $item['indicator'],
                        'definition' => $item['definition'] ?? null,
                        'weight' => (float) ($item['weight'] ?? 0),
                        'target_value' => (float) ($item['target_value'] ?? 0),
                        'target_label' => $item['target_label'] ?? null,
                        'unit_type' => $item['unit_type'] ?? 'percent',
                        'formula_text' => $item['formula_text'] ?? null,
                        'calc_type' => $item['calc_type'] ?? 'standard',
                    ]);
                }
            }
        } catch (\Throwable $e) {}
    }

    private function authorizeKpiAccess(): void
    {
        $user = Auth::user();
        if (!FeatureToggle::userHasFeatureStrict($user, 'KPI')) {
            abort(403, 'Anda tidak memiliki akses ke menu KPI. Aktifkan saklar fitur KPI pada Data Pengguna.');
        }
    }

    public function index(Request $request)
    {
        $this->authorizeKpiAccess();
        self::ensureKpiTablesStatic();

        $monthParam = $request->input('month');
        $yearParam = $request->input('year');
        $month = (int) ($monthParam ?: now()->month);
        if ($month < 1 || $month > 12) {
            $month = (int) now()->month;
        }
        $year = (int) ($yearParam ?: now()->year);
        if ($year < 2020 || $year > 2100) {
            $year = (int) now()->year;
        }

        $divisionFilter = trim((string) $request->input('division', ''));
        $statusFilter = trim((string) $request->input('status', ''));
        $search = trim((string) $request->input('search', ''));

        $templates = KpiTemplate::with('items')
            ->orderBy('sort_order')
            ->orderBy('division')
            ->orderBy('position_name')
            ->get();

        $divisions = $templates->pluck('division')
            ->merge(KpiAssessment::distinct()->pluck('division'))
            ->filter()
            ->unique()
            ->values()
            ->all();

        $assessments = KpiAssessment::with(['items', 'user:id,name,division_id,position_id', 'evaluator:id,name'])
            ->where('year', $year)
            ->where('month', $month)
            ->orderBy('division')
            ->orderBy('position_name')
            ->orderBy('employee_name')
            ->get();

        $users = User::with(['division:id,name', 'position:id,name', 'kpiTemplate:id,division,position_name'])
            ->where(function ($q) {
                if (Schema::hasColumn('users', 'is_active')) {
                    $q->where('is_active', true)->orWhereNull('is_active');
                }
            })
            ->orderBy('name')
            ->get(['id', 'name', 'division_id', 'position_id', 'kpi_template_id', 'monthly_target']);

        $availableYears = KpiAssessment::select('year')
            ->distinct()
            ->orderByDesc('year')
            ->pluck('year')
            ->map(fn ($y) => (int) $y)
            ->push((int) now()->year)
            ->push((int) now()->year - 1)
            ->unique()
            ->sortDesc()
            ->values()
            ->all();

        $summary = [
            'total_assessments' => $assessments->count(),
            'final_count' => $assessments->where('status', 'final')->count(),
            'draft_count' => $assessments->where('status', 'draft')->count(),
            'avg_score' => $assessments->count() > 0 ? round((float) $assessments->avg('total_score'), 1) : 0.0,
            'total_templates' => $templates->count(),
            'total_divisions' => count($divisions),
        ];

        return Inertia::render('Kpi/Index', [
            'assessments' => $assessments,
            'templates' => $templates,
            'divisions' => $divisions,
            'users' => $users,
            'availableYears' => $availableYears,
            'calcTypes' => KpiTemplateDefaults::CALC_TYPES,
            'summary' => $summary,
            'filters' => [
                'month' => $month,
                'year' => $year,
                'division' => $divisionFilter,
                'status' => $statusFilter,
                'search' => $search,
            ],
        ]);
    }

    public function storeTemplate(Request $request)
    {
        $this->authorizeKpiAccess();
        self::ensureKpiTablesStatic();

        $validated = $request->validate([
            'division' => 'required|string|max:120',
            'position_name' => 'required|string|max:180',
            'sheet_label' => 'nullable|string|max:120',
            'default_employees' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.indicator' => 'required|string|max:500',
            'items.*.definition' => 'nullable|string',
            'items.*.weight' => 'required|numeric|min:0|max:100',
            'items.*.target_value' => 'required|numeric|min:0',
            'items.*.target_label' => 'nullable|string|max:100',
            'items.*.unit_type' => 'required|in:percent,currency,number',
            'items.*.formula_text' => 'nullable|string',
            'items.*.calc_type' => 'required|in:standard,pelanggaran_driver,temuan_acc,temuan_it,pelanggan_aktif,akuisisi_baru,manual',
        ]);

        $division = strtoupper(trim($validated['division']));
        $position = strtoupper(trim($validated['position_name']));
        $baseCode = Str::slug($division . '-' . $position);
        $code = $baseCode ?: 'kpi-template-' . time();
        $counter = 1;
        while (KpiTemplate::where('code', $code)->exists()) {
            $code = $baseCode . '-' . $counter;
            $counter++;
        }

        DB::transaction(function () use ($validated, $division, $position, $code) {
            $maxOrder = (int) KpiTemplate::max('sort_order');
            $template = KpiTemplate::create([
                'code' => $code,
                'division' => $division,
                'position_name' => $position,
                'sheet_label' => $validated['sheet_label'] ?? null,
                'default_employees' => $validated['default_employees'] ?? null,
                'description' => $validated['description'] ?? null,
                'sort_order' => $maxOrder + 1,
                'is_active' => true,
            ]);

            foreach ($validated['items'] as $idx => $item) {
                KpiTemplateItem::create([
                    'kpi_template_id' => $template->id,
                    'sort_order' => $idx + 1,
                    'indicator' => trim($item['indicator']),
                    'definition' => $item['definition'] ?? null,
                    'weight' => round((float) $item['weight'], 2),
                    'target_value' => round((float) $item['target_value'], 2),
                    'target_label' => isset($item['target_label']) && trim((string) $item['target_label']) !== '' ? trim((string) $item['target_label']) : null,
                    'unit_type' => $item['unit_type'],
                    'formula_text' => $item['formula_text'] ?? null,
                    'calc_type' => $item['calc_type'],
                ]);
            }
        });

        return redirect()->back()->with('success', 'Template KPI berhasil ditambahkan.');
    }

    public function updateTemplate(Request $request, KpiTemplate $template)
    {
        $this->authorizeKpiAccess();
        self::ensureKpiTablesStatic();

        $validated = $request->validate([
            'division' => 'required|string|max:120',
            'position_name' => 'required|string|max:180',
            'sheet_label' => 'nullable|string|max:120',
            'default_employees' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.indicator' => 'required|string|max:500',
            'items.*.definition' => 'nullable|string',
            'items.*.weight' => 'required|numeric|min:0|max:100',
            'items.*.target_value' => 'required|numeric|min:0',
            'items.*.target_label' => 'nullable|string|max:100',
            'items.*.unit_type' => 'required|in:percent,currency,number',
            'items.*.formula_text' => 'nullable|string',
            'items.*.calc_type' => 'required|in:standard,pelanggaran_driver,temuan_acc,temuan_it,pelanggan_aktif,akuisisi_baru,manual',
        ]);

        DB::transaction(function () use ($template, $validated) {
            $template->update([
                'division' => strtoupper(trim($validated['division'])),
                'position_name' => strtoupper(trim($validated['position_name'])),
                'sheet_label' => $validated['sheet_label'] ?? null,
                'default_employees' => $validated['default_employees'] ?? null,
                'description' => $validated['description'] ?? null,
            ]);

            $template->items()->delete();
            foreach ($validated['items'] as $idx => $item) {
                KpiTemplateItem::create([
                    'kpi_template_id' => $template->id,
                    'sort_order' => $idx + 1,
                    'indicator' => trim($item['indicator']),
                    'definition' => $item['definition'] ?? null,
                    'weight' => round((float) $item['weight'], 2),
                    'target_value' => round((float) $item['target_value'], 2),
                    'target_label' => isset($item['target_label']) && trim((string) $item['target_label']) !== '' ? trim((string) $item['target_label']) : null,
                    'unit_type' => $item['unit_type'],
                    'formula_text' => $item['formula_text'] ?? null,
                    'calc_type' => $item['calc_type'],
                ]);
            }
        });

        return redirect()->back()->with('success', 'Template KPI berhasil diperbarui.');
    }

    public function destroyTemplate(KpiTemplate $template)
    {
        $this->authorizeKpiAccess();
        self::ensureKpiTablesStatic();

        DB::transaction(function () use ($template) {
            $template->items()->delete();
            $template->delete();
        });

        return redirect()->back()->with('success', 'Template KPI berhasil dihapus.');
    }

    public function restoreDefaultTemplates()
    {
        $this->authorizeKpiAccess();
        self::ensureKpiTablesStatic();
        self::seedDefaultTemplatesIfEmpty(true);

        return redirect()->back()->with('success', 'Template KPI bawaan dari folder KPI berhasil disinkronkan.');
    }

    public function saveWorksheet(Request $request)
    {
        $this->authorizeKpiAccess();
        self::ensureKpiTablesStatic();

        $validated = $request->validate([
            'assessment_id' => 'nullable|integer|exists:kpi_assessments,id',
            'kpi_template_id' => 'nullable|integer|exists:kpi_templates,id',
            'division' => 'required|string|max:120',
            'position_name' => 'required|string|max:180',
            'user_id' => 'nullable|integer|exists:users,id',
            'employee_name' => 'required|string|max:180',
            'month' => 'required|integer|min:1|max:12',
            'year' => 'required|integer|min:2020|max:2100',
            'status' => 'required|in:draft,final',
            'notes' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.indicator' => 'required|string|max:500',
            'items.*.definition' => 'nullable|string',
            'items.*.weight' => 'required|numeric|min:0|max:100',
            'items.*.target_value' => 'required|numeric|min:0',
            'items.*.target_label' => 'nullable|string|max:100',
            'items.*.unit_type' => 'required|in:percent,currency,number',
            'items.*.realization_value' => 'nullable|numeric',
            'items.*.formula_text' => 'nullable|string',
            'items.*.calc_type' => 'required|in:standard,pelanggaran_driver,temuan_acc,temuan_it,pelanggan_aktif,akuisisi_baru,manual',
            'items.*.score' => 'nullable|numeric|min:0',
            'items.*.notes' => 'nullable|string',
        ]);

        DB::transaction(function () use ($validated) {
            $computed = $this->computeAssessmentItems($validated['items']);

            $assessment = null;
            if (!empty($validated['assessment_id'])) {
                $assessment = KpiAssessment::find($validated['assessment_id']);
            }
            if (!$assessment && !empty($validated['user_id']) && !empty($validated['kpi_template_id'])) {
                $assessment = KpiAssessment::where('user_id', (int) $validated['user_id'])
                    ->where('kpi_template_id', (int) $validated['kpi_template_id'])
                    ->where('month', (int) $validated['month'])
                    ->where('year', (int) $validated['year'])
                    ->first();
            }
            if (!$assessment && empty($validated['user_id']) && !empty($validated['kpi_template_id'])) {
                $assessment = KpiAssessment::whereNull('user_id')
                    ->where('kpi_template_id', (int) $validated['kpi_template_id'])
                    ->where('month', (int) $validated['month'])
                    ->where('year', (int) $validated['year'])
                    ->first();
            }

            $attrs = [
                'kpi_template_id' => $validated['kpi_template_id'] ?? null,
                'division' => strtoupper(trim($validated['division'])),
                'position_name' => strtoupper(trim($validated['position_name'])),
                'user_id' => $validated['user_id'] ?? null,
                'employee_name' => trim($validated['employee_name']),
                'month' => (int) $validated['month'],
                'year' => (int) $validated['year'],
                'status' => $validated['status'],
                'total_weight' => $computed['total_weight'],
                'total_score' => $computed['total_score'],
                'grade' => $computed['grade'],
                'notes' => $validated['notes'] ?? null,
                'evaluated_by' => Auth::id(),
                'evaluated_at' => now(),
            ];

            if ($assessment) {
                $assessment->update($attrs);
                $assessment->items()->delete();
            } else {
                $assessment = KpiAssessment::create($attrs);
            }

            foreach ($computed['rows'] as $row) {
                KpiAssessmentItem::create(array_merge($row, [
                    'kpi_assessment_id' => $assessment->id,
                ]));
            }
        });

        $label = $validated['status'] === 'final' ? 'disimpan & difinalkan' : 'disimpan sebagai draft';

        return redirect()->back()->with('success', "KPI {$validated['employee_name']} berhasil {$label}.");
    }

    public function storeAssessment(Request $request)
    {
        $this->authorizeKpiAccess();
        self::ensureKpiTablesStatic();

        $validated = $request->validate([
            'kpi_template_id' => 'nullable|integer|exists:kpi_templates,id',
            'division' => 'required|string|max:120',
            'position_name' => 'required|string|max:180',
            'user_id' => 'nullable|integer|exists:users,id',
            'employee_name' => 'required|string|max:180',
            'month' => 'required|integer|min:1|max:12',
            'year' => 'required|integer|min:2020|max:2100',
            'status' => 'required|in:draft,final',
            'notes' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.indicator' => 'required|string|max:500',
            'items.*.definition' => 'nullable|string',
            'items.*.weight' => 'required|numeric|min:0|max:100',
            'items.*.target_value' => 'required|numeric|min:0',
            'items.*.target_label' => 'nullable|string|max:100',
            'items.*.unit_type' => 'required|in:percent,currency,number',
            'items.*.realization_value' => 'nullable|numeric',
            'items.*.formula_text' => 'nullable|string',
            'items.*.calc_type' => 'required|in:standard,pelanggaran_driver,temuan_acc,temuan_it,pelanggan_aktif,akuisisi_baru,manual',
            'items.*.score' => 'nullable|numeric|min:0',
            'items.*.notes' => 'nullable|string',
        ]);

        DB::transaction(function () use ($validated) {
            $computed = $this->computeAssessmentItems($validated['items']);

            $assessment = KpiAssessment::create([
                'kpi_template_id' => $validated['kpi_template_id'] ?? null,
                'division' => strtoupper(trim($validated['division'])),
                'position_name' => strtoupper(trim($validated['position_name'])),
                'user_id' => $validated['user_id'] ?? null,
                'employee_name' => trim($validated['employee_name']),
                'month' => (int) $validated['month'],
                'year' => (int) $validated['year'],
                'status' => $validated['status'],
                'total_weight' => $computed['total_weight'],
                'total_score' => $computed['total_score'],
                'grade' => $computed['grade'],
                'notes' => $validated['notes'] ?? null,
                'evaluated_by' => Auth::id(),
                'evaluated_at' => now(),
            ]);

            foreach ($computed['rows'] as $row) {
                KpiAssessmentItem::create(array_merge($row, [
                    'kpi_assessment_id' => $assessment->id,
                ]));
            }
        });

        return redirect()->back()->with('success', 'Penilaian KPI berhasil disimpan.');
    }

    public function updateAssessment(Request $request, KpiAssessment $assessment)
    {
        $this->authorizeKpiAccess();
        self::ensureKpiTablesStatic();

        $validated = $request->validate([
            'division' => 'required|string|max:120',
            'position_name' => 'required|string|max:180',
            'user_id' => 'nullable|integer|exists:users,id',
            'employee_name' => 'required|string|max:180',
            'month' => 'required|integer|min:1|max:12',
            'year' => 'required|integer|min:2020|max:2100',
            'status' => 'required|in:draft,final',
            'notes' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.indicator' => 'required|string|max:500',
            'items.*.definition' => 'nullable|string',
            'items.*.weight' => 'required|numeric|min:0|max:100',
            'items.*.target_value' => 'required|numeric|min:0',
            'items.*.target_label' => 'nullable|string|max:100',
            'items.*.unit_type' => 'required|in:percent,currency,number',
            'items.*.realization_value' => 'nullable|numeric',
            'items.*.formula_text' => 'nullable|string',
            'items.*.calc_type' => 'required|in:standard,pelanggaran_driver,temuan_acc,temuan_it,pelanggan_aktif,akuisisi_baru,manual',
            'items.*.score' => 'nullable|numeric|min:0',
            'items.*.notes' => 'nullable|string',
        ]);

        DB::transaction(function () use ($assessment, $validated) {
            $computed = $this->computeAssessmentItems($validated['items']);

            $assessment->update([
                'division' => strtoupper(trim($validated['division'])),
                'position_name' => strtoupper(trim($validated['position_name'])),
                'user_id' => $validated['user_id'] ?? null,
                'employee_name' => trim($validated['employee_name']),
                'month' => (int) $validated['month'],
                'year' => (int) $validated['year'],
                'status' => $validated['status'],
                'total_weight' => $computed['total_weight'],
                'total_score' => $computed['total_score'],
                'grade' => $computed['grade'],
                'notes' => $validated['notes'] ?? null,
                'evaluated_by' => Auth::id(),
                'evaluated_at' => now(),
            ]);

            $assessment->items()->delete();
            foreach ($computed['rows'] as $row) {
                KpiAssessmentItem::create(array_merge($row, [
                    'kpi_assessment_id' => $assessment->id,
                ]));
            }
        });

        return redirect()->back()->with('success', 'Penilaian KPI berhasil diperbarui.');
    }

    public function destroyAssessment(KpiAssessment $assessment)
    {
        $this->authorizeKpiAccess();
        self::ensureKpiTablesStatic();

        DB::transaction(function () use ($assessment) {
            $assessment->items()->delete();
            $assessment->delete();
        });

        return redirect()->back()->with('success', 'Penilaian KPI berhasil dihapus.');
    }

    public function exportAssessmentPdf(KpiAssessment $assessment)
    {
        $this->authorizeKpiAccess();
        self::ensureKpiTablesStatic();

        $assessment->load(['items', 'user', 'evaluator']);
        $monthName = KpiTemplateDefaults::monthName((int) $assessment->month);

        $pdf = Pdf::loadView('pdf.kpi_assessment', [
            'assessment' => $assessment,
            'monthName' => $monthName,
        ])->setPaper('a4', 'landscape');

        $filename = 'KPI_' . Str::slug($assessment->employee_name) . '_' . Str::slug($monthName) . '_' . $assessment->year . '.pdf';

        return $pdf->stream($filename, ['Attachment' => false]);
    }

    public function exportRecapPdf(Request $request)
    {
        $this->authorizeKpiAccess();
        self::ensureKpiTablesStatic();

        $monthParam = $request->input('month');
        $month = ($monthParam === 'all') ? null : (int) ($monthParam ?: now()->month);
        $year = (int) ($request->input('year') ?: now()->year);
        $divisionFilter = trim((string) $request->input('division', ''));

        $query = KpiAssessment::with(['evaluator:id,name'])
            ->where('year', $year);
        if ($month !== null) {
            $query->where('month', $month);
        }
        if ($divisionFilter !== '') {
            $query->where('division', $divisionFilter);
        }

        $assessments = $query
            ->orderBy('division')
            ->orderBy('position_name')
            ->orderBy('employee_name')
            ->get();

        $periodLabel = $month !== null
            ? KpiTemplateDefaults::monthName($month) . ' ' . $year
            : 'Tahun ' . $year;

        $pdf = Pdf::loadView('pdf.kpi_recap', [
            'assessments' => $assessments,
            'periodLabel' => $periodLabel,
            'divisionFilter' => $divisionFilter ?: 'Semua Divisi',
            'avgScore' => $assessments->count() > 0 ? round((float) $assessments->avg('total_score'), 2) : 0.0,
        ])->setPaper('a4', 'landscape');

        $filename = 'Rekap_KPI_' . Str::slug($periodLabel) . '.pdf';

        return $pdf->stream($filename, ['Attachment' => false]);
    }

    public function exportExcel(Request $request)
    {
        $this->authorizeKpiAccess();
        self::ensureKpiTablesStatic();

        $monthParam = $request->input('month');
        $month = ($monthParam === 'all') ? null : (int) ($monthParam ?: now()->month);
        $year = (int) ($request->input('year') ?: now()->year);
        $divisionFilter = trim((string) $request->input('division', ''));

        $query = KpiAssessment::with(['evaluator:id,name'])
            ->where('year', $year);
        if ($month !== null) {
            $query->where('month', $month);
        }
        if ($divisionFilter !== '') {
            $query->where('division', $divisionFilter);
        }

        $assessments = $query
            ->orderBy('division')
            ->orderBy('position_name')
            ->orderBy('employee_name')
            ->get();

        $headings = [
            'No',
            'Periode',
            'Divisi',
            'Jabatan',
            'Nama Karyawan',
            'Total Bobot (%)',
            'Total Score (%)',
            'Predikat',
            'Status',
            'Penilai',
            'Catatan',
        ];

        $rows = [];
        foreach ($assessments as $idx => $a) {
            $rows[] = [
                $idx + 1,
                KpiTemplateDefaults::monthName((int) $a->month) . ' ' . $a->year,
                $a->division,
                $a->position_name,
                $a->employee_name,
                number_format((float) $a->total_weight, 1, ',', '.'),
                number_format((float) $a->total_score, 2, ',', '.'),
                $a->grade ?: 'Belum Dinilai',
                $a->status === 'final' ? 'Final' : 'Draft',
                $a->evaluator->name ?? '-',
                $a->notes ?? '-',
            ];
        }

        $periodSlug = $month !== null ? KpiTemplateDefaults::monthName($month) . '_' . $year : 'Tahun_' . $year;
        return Excel::download(new GenericExport($rows, $headings), 'Rekap_KPI_' . $periodSlug . '.xlsx');
    }

    private function computeAssessmentItems(array $items): array
    {
        $rows = [];
        $totalWeight = 0.0;
        $totalScore = 0.0;
        $hasAnyRealization = false;

        foreach ($items as $idx => $item) {
            $weight = round((float) ($item['weight'] ?? 0), 2);
            $target = round((float) ($item['target_value'] ?? 0), 2);
            $calcType = (string) ($item['calc_type'] ?? 'standard');
            $rawReal = $item['realization_value'] ?? null;
            $realization = ($rawReal !== null && $rawReal !== '') ? round((float) $rawReal, 2) : null;
            $rawManualScore = $item['score'] ?? null;
            $manualScore = ($rawManualScore !== null && $rawManualScore !== '') ? (float) $rawManualScore : null;

            if ($realization !== null || ($calcType === 'manual' && $manualScore !== null)) {
                $hasAnyRealization = true;
            }

            $score = KpiTemplateDefaults::calculateItemScore($calcType, $realization, $target, $manualScore);
            $weighted = KpiTemplateDefaults::calculateWeightedScore($score, $weight);

            $totalWeight += $weight;
            $totalScore += $weighted;

            $rows[] = [
                'sort_order' => $idx + 1,
                'indicator' => trim((string) $item['indicator']),
                'definition' => $item['definition'] ?? null,
                'weight' => $weight,
                'target_value' => $target,
                'target_label' => isset($item['target_label']) && trim((string) $item['target_label']) !== '' ? trim((string) $item['target_label']) : null,
                'unit_type' => (string) ($item['unit_type'] ?? 'percent'),
                'realization_value' => $realization,
                'formula_text' => $item['formula_text'] ?? null,
                'calc_type' => $calcType,
                'score' => $score,
                'weighted_score' => $weighted,
                'notes' => $item['notes'] ?? null,
            ];
        }

        $totalWeight = round($totalWeight, 2);
        $totalScore = round($totalScore, 2);

        return [
            'rows' => $rows,
            'total_weight' => $totalWeight,
            'total_score' => $totalScore,
            'grade' => KpiTemplateDefaults::resolveGrade($totalScore, $hasAnyRealization),
        ];
    }
}
