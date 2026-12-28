<?php

namespace App\Http\Controllers;


use App\Exports\GenericExport;
use Maatwebsite\Excel\Facades\Excel;
use Barryvdh\DomPDF\Facade\Pdf;
use App\Models\Outlet;
use App\Models\MarketingArea;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

class OutletController extends Controller
{
    private function applyExportFilters($query, Request $request)
    {
        $query->where(function ($q) {
            $q->whereNull('is_pending')->orWhere('is_pending', false);
        });

        if ($request->filled('type')) {
            $query->where('type', trim((string) $request->input('type')));
        }

        if ($request->filled('province')) {
            $prov = trim((string) $request->input('province'));
            $hasProvinceCol = Schema::hasTable('marketing_areas') && Schema::hasColumn('marketing_areas', 'province');
            $provinceCities = array_map(
                fn ($c) => strtoupper(trim((string) $c)),
                MarketingArea::PROVINCE_AREAS[$prov] ?? []
            );

            $query->where(function ($q) use ($prov, $hasProvinceCol, $provinceCities) {
                if ($hasProvinceCol) {
                    $q->whereHas('marketingArea', fn ($aq) => $aq->where('province', $prov));
                }
                if (!empty($provinceCities)) {
                    $method = $hasProvinceCol ? 'orWhere' : 'where';
                    $q->{$method}(function ($sub) use ($provinceCities) {
                        $sub->whereIn(\Illuminate\Support\Facades\DB::raw('UPPER(TRIM(COALESCE(city, "")))'), $provinceCities)
                            ->orWhereHas('marketingArea', function ($aq) use ($provinceCities) {
                                $aq->whereIn(\Illuminate\Support\Facades\DB::raw('UPPER(TRIM(COALESCE(name, "")))'), $provinceCities);
                            });
                    });
                } elseif (!$hasProvinceCol) {
                    $q->whereRaw('1 = 0');
                }
            });
        }

        if ($request->filled('city')) {
            $city = strtoupper(trim((string) $request->input('city')));
            $query->where(function ($q) use ($city) {
                $q->whereRaw('UPPER(TRIM(COALESCE(city, ""))) = ?', [$city])
                    ->orWhereHas('marketingArea', fn ($aq) => $aq->whereRaw('UPPER(TRIM(COALESCE(name, ""))) = ?', [$city]));
            });
        }

        if ($request->boolean('pareto')) {
            $query->where('is_pareto', true);
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $hasProvinceCol = Schema::hasTable('marketing_areas') && Schema::hasColumn('marketing_areas', 'province');
            $query->where(function ($q) use ($search, $hasProvinceCol) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('city', 'like', "%{$search}%")
                    ->orWhere('pic_name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhereHas('marketingArea', function ($aq) use ($search, $hasProvinceCol) {
                        $aq->where('name', 'like', "%{$search}%");
                        if ($hasProvinceCol) {
                            $aq->orWhere('province', 'like', "%{$search}%");
                        }
                    });
            });
        }

        return $query;
    }

    private function prepareExportRows(Request $request): array
    {
        MarketingArea::ensureCatalog();

        $items = $this->applyExportFilters(Outlet::with('marketingArea'), $request)
            ->orderBy('id', 'desc')
            ->get();

        $headings = ['No', 'Nama Outlet', 'Jenis', 'Provinsi', 'Kota/Kabupaten', 'Nama PIC', 'No. HP', 'Pareto'];

        $rows = $items->values()->map(function (Outlet $item, int $idx) {
            $cityName = $item->marketingArea?->name ?: ($item->city ?: '');
            $provinceName = $item->marketingArea?->province
                ?: ($cityName !== '' ? (MarketingArea::resolveProvinceForName($cityName) ?? '-') : '-');

            return [
                $idx + 1,
                $item->name ?: '-',
                $item->type ?: '-',
                $provinceName ?: '-',
                $cityName ?: '-',
                $item->pic_name ?: '-',
                $item->phone ?: '-',
                $item->is_pareto ? 'Ya' : 'Tidak',
            ];
        });

        return [$headings, $rows];
    }
    public function index(Request $request)
    {
        MarketingArea::ensureCatalog();

        $query = Outlet::with(['marketingArea', 'mappings'])
            ->where(function($q) {
                $q->whereNull('is_pending')->orWhere('is_pending', false);
            })
            ->orderBy('id', 'desc');

        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }

        if ($request->filled('city')) {
            $query->where('city', $request->city);
        }

        if ($request->filled('search')) {
            $query->where('name', 'like', '%' . $request->search . '%');
        }

        $outlets = $query->get();
        $areas = MarketingArea::orderBy('name')->get()->map(function ($area) {
            return [
                'id' => $area->id,
                'name' => $area->name,
                'province' => $area->province ?: (MarketingArea::resolveProvinceForName($area->name) ?? 'LAINNYA'),
            ];
        })->values();
        
        $types = Outlet::whereNotNull('type')->where('type', '!=', '')->select('type')->distinct()->orderBy('type')->pluck('type');
        $cities = Outlet::whereNotNull('city')->where('city', '!=', '')->select('city')->distinct()->orderBy('city')->pluck('city');

        return Inertia::render('Outlets/Index', [
            'outlets' => $outlets,
            'areas' => $areas,
            'areaProvinces' => array_keys(MarketingArea::PROVINCE_AREAS),
            'types' => $types,
            'cities' => $cities,
            'filters' => $request->only(['type', 'city', 'search']),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|string',
            'marketing_area_id' => 'required|exists:marketing_areas,id',
            'pic_name' => 'nullable|string|max:255',
            'pic_position' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:255',
            'coordinates' => 'nullable|string|max:255',
            'is_pareto' => 'nullable|boolean',
        ], [
            'name.required' => 'Nama outlet wajib diisi.',
            'type.required' => 'Jenis outlet wajib dipilih.',
            'marketing_area_id.required' => 'Provinsi dan Kota/Kabupaten wajib dipilih.',
        ]);

        $validated['name'] = mb_strtoupper(preg_replace('/\s+/', ' ', trim($validated['name'])));
        $area = MarketingArea::find($validated['marketing_area_id']);
        $validated['city'] = $area ? mb_strtoupper(trim($area->name)) : null;

        Outlet::create($validated);

        return redirect()->back()->with('success', 'Data outlet berhasil ditambahkan.');
    }

    public function update(Request $request, Outlet $outlet)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|string',
            'marketing_area_id' => 'required|exists:marketing_areas,id',
            'pic_name' => 'nullable|string|max:255',
            'pic_position' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:255',
            'coordinates' => 'nullable|string|max:255',
            'is_pareto' => 'nullable|boolean',
        ], [
            'name.required' => 'Nama outlet wajib diisi.',
            'type.required' => 'Jenis outlet wajib dipilih.',
            'marketing_area_id.required' => 'Provinsi dan Kota/Kabupaten wajib dipilih.',
        ]);

        $validated['name'] = mb_strtoupper(preg_replace('/\s+/', ' ', trim($validated['name'])));
        $area = MarketingArea::find($validated['marketing_area_id']);
        $validated['city'] = $area ? mb_strtoupper(trim($area->name)) : $outlet->city;

        $outlet->update($validated);

        return redirect()->back()->with('success', 'Data outlet berhasil diperbarui.');
    }

    public function destroy(Outlet $outlet)
    {
        $outlet->delete();
        return redirect()->back()->with('success', 'Data outlet berhasil dihapus.');
    }

    public function bulkDestroy(Request $request)
    {
        $request->validate([
            'ids' => 'required|array',
            'ids.*' => 'exists:outlets,id'
        ]);

        Outlet::whereIn('id', $request->ids)->delete();

        return redirect()->back()->with('success', 'Data outlet yang dipilih berhasil dihapus.');
    }

    public function exportPdf(Request $request)
    {
        [$headings, $rows] = $this->prepareExportRows($request);

        $pdf = Pdf::loadView('pdf.generic_table', [
            'title' => 'Data Outlet',
            'headings' => $headings,
            'rows' => $rows,
        ])->setPaper(
            $request->query('paper') === 'f4' ? [0, 0, 609.4488, 935.433] : $request->query('paper', 'a4'),
            $request->query('orientation', 'landscape')
        );

        return $request->has('preview')
            ? $pdf->stream('Data_Outlet.pdf')
            : $pdf->download('Data_Outlet.pdf');
    }

    public function exportExcel(Request $request)
    {
        [$headings, $rows] = $this->prepareExportRows($request);

        return $request->has('preview')
            ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($rows, $headings)))->header('Content-Type', 'text/html')
            : Excel::download(new GenericExport($rows, $headings), 'Data_Outlet.xlsx');
    }
}
