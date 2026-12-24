<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Models\LogisticReport;
use App\Models\Provider;
use App\Models\ProviderMapping;
use App\Models\WarehouseStock;
use App\Models\WarehouseStockIn;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class WarehouseStockController extends Controller
{
    public function index(Request $request)
    {
        WarehouseStockIn::ensureSchema();

        $query = WarehouseStock::query();

        if ($request->search) {
            $search = trim((string) $request->search);
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhere('category', 'like', "%{$search}%")
                    ->orWhere('location', 'like', "%{$search}%")
                    ->orWhere('link', 'like', "%{$search}%");
            });
        }

        $stocks = $query->with('provider')->orderBy('name')->get();
        $stockIds = $stocks->pluck('id')->all();

        $masukSums = [];
        $keluarSums = [];
        $movementsByStock = [];

        if (!empty($stockIds)) {
            if (Schema::hasTable('warehouse_stock_ins')) {
                $stockInRows = WarehouseStockIn::query()
                    ->whereIn('warehouse_stock_id', $stockIds)
                    ->orderByDesc('incoming_date')
                    ->orderByDesc('id')
                    ->get([
                        'id',
                        'warehouse_stock_id',
                        'incoming_date',
                        'quantity',
                        'unit',
                        'reference_no',
                        'provider_name',
                        'notes',
                    ]);

                foreach ($stockInRows as $row) {
                    $sid = (int) $row->warehouse_stock_id;
                    $masukSums[$sid] = ($masukSums[$sid] ?? 0) + (int) $row->quantity;
                    $movementsByStock[$sid][] = [
                        'id' => 'in-' . $row->id,
                        'type' => 'in',
                        'date' => $row->incoming_date ? $row->incoming_date->format('Y-m-d') : '',
                        'qty' => (int) $row->quantity,
                        'unit' => (string) ($row->unit ?? ''),
                        'partner' => (string) ($row->provider_name ?? ''),
                        'reference' => (string) ($row->reference_no ?? ''),
                        'notes' => (string) ($row->notes ?? ''),
                        'sort_id' => (int) $row->id,
                    ];
                }
            }

            if (Schema::hasTable('logistic_reports') && Schema::hasColumn('logistic_reports', 'warehouse_stock_id')) {
                $salesRows = LogisticReport::query()
                    ->with('outlet:id,name')
                    ->whereIn('warehouse_stock_id', $stockIds)
                    ->orderByDesc('tanggal')
                    ->orderByDesc('id')
                    ->get([
                        'id',
                        'warehouse_stock_id',
                        'outlet_id',
                        'tanggal',
                        'qty',
                        'satuan',
                        'no_faktur',
                        'nama_sales',
                    ]);

                foreach ($salesRows as $row) {
                    $sid = (int) $row->warehouse_stock_id;
                    $qtyVal = max(0, (int) round(WarehouseStockIn::parseAmount($row->qty ?? 0)));
                    $keluarSums[$sid] = ($keluarSums[$sid] ?? 0) + $qtyVal;
                    $movementsByStock[$sid][] = [
                        'id' => 'out-' . $row->id,
                        'type' => 'out',
                        'date' => (string) ($row->tanggal ?? ''),
                        'qty' => $qtyVal,
                        'unit' => (string) ($row->satuan ?? ''),
                        'partner' => (string) ($row->outlet?->name ?? $row->nama_sales ?? ''),
                        'reference' => (string) ($row->no_faktur ?? ''),
                        'notes' => '',
                        'sort_id' => (int) $row->id,
                    ];
                }
            }
        }

        $items = $stocks->map(function (WarehouseStock $stock) use ($masukSums, $keluarSums, $movementsByStock) {
            $sid = (int) $stock->id;
            $movs = $movementsByStock[$sid] ?? [];
            usort($movs, function ($a, $b) {
                $cmp = strcmp((string) $b['date'], (string) $a['date']);
                if ($cmp !== 0) {
                    return $cmp;
                }
                return ((int) $b['sort_id']) <=> ((int) $a['sort_id']);
            });
            $recent = array_slice($movs, 0, 8);

            return [
                'id' => $sid,
                'name' => (string) $stock->name,
                'code' => (string) ($stock->code ?? ''),
                'category' => (string) ($stock->category ?? ''),
                'quantity' => (int) $stock->quantity,
                'unit' => (string) ($stock->unit ?? ''),
                'minimum_stock' => (int) ($stock->minimum_stock ?? 0),
                'location' => (string) ($stock->location ?? ''),
                'notes' => (string) ($stock->notes ?? ''),
                'link' => (string) ($stock->link ?? ''),
                'incoming_date' => $stock->incoming_date ? $stock->incoming_date->format('Y-m-d') : '',
                'po_date' => $stock->po_date ? $stock->po_date->format('Y-m-d') : '',
                'provider_id' => $stock->provider_id ? (int) $stock->provider_id : null,
                'provider' => $stock->provider ? [
                    'id' => (int) $stock->provider->id,
                    'name' => (string) $stock->provider->name,
                ] : null,
                'price' => $stock->price !== null ? round((float) $stock->price, 2) : null,
                'total_masuk' => (int) ($masukSums[$sid] ?? 0),
                'total_keluar' => (int) ($keluarSums[$sid] ?? 0),
                'recent_movements' => $recent,
            ];
        })->values()->all();

        $isShared = Cache::has('share_warehouse_stocks_active');
        $providers = Provider::orderBy('name')->get(['id', 'name']);

        return Inertia::render('WarehouseStocks/Index', [
            'items' => $items,
            'providers' => $providers,
            'filters' => $request->only('search'),
            'isShared' => $isShared,
        ]);
    }

    private function validateStockPayload(Request $request): array
    {
        $rawPrice = $request->input('price');
        if ($rawPrice !== null && $rawPrice !== '') {
            if (preg_match('/^\s*-/', (string) $rawPrice)) {
                throw ValidationException::withMessages(['price' => 'Harga barang tidak boleh negatif.']);
            }
            $request->merge(['price' => WarehouseStockIn::parseAmount($rawPrice)]);
        } else {
            $request->merge(['price' => null]);
        }

        if ($request->input('incoming_date') === '') {
            $request->merge(['incoming_date' => null]);
        }
        if ($request->input('po_date') === '') {
            $request->merge(['po_date' => null]);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'nullable|string|max:255',
            'category' => 'nullable|string|max:255',
            'quantity' => 'required|integer|min:0',
            'unit' => 'nullable|string|max:255',
            'minimum_stock' => 'nullable|integer|min:0',
            'location' => 'nullable|string|max:255',
            'notes' => 'nullable|string',
            'link' => 'nullable|string',
            'incoming_date' => 'nullable|date',
            'po_date' => 'nullable|date',
            'provider_name' => 'nullable|string|max:255',
            'price' => 'nullable|numeric|min:0',
        ], [
            'name.required' => 'Nama barang wajib diisi.',
            'quantity.required' => 'Jumlah stok wajib diisi.',
            'quantity.min' => 'Jumlah stok minimal 0.',
        ]);

        $validated['minimum_stock'] = $validated['minimum_stock'] ?? 0;

        if (!empty(trim((string) ($validated['provider_name'] ?? '')))) {
            $providerName = trim((string) $validated['provider_name']);
            $mapping = ProviderMapping::where('raw_name', $providerName)->with('provider')->first();
            if ($mapping && $mapping->provider) {
                $providerName = $mapping->provider->name;
            }
            $provider = Provider::firstOrCreate(['name' => $providerName]);
            $validated['provider_id'] = $provider->id;
        } else {
            $validated['provider_id'] = null;
        }
        unset($validated['provider_name']);

        return $validated;
    }

    public function store(Request $request)
    {
        WarehouseStockIn::ensureSchema();
        $validated = $this->validateStockPayload($request);
        if (!Schema::hasColumn('warehouse_stocks', 'price')) {
            unset($validated['price']);
        }
        WarehouseStock::create($validated);

        return redirect()->back()->with('success', 'Data stok gudang berhasil ditambahkan.');
    }

    public function update(Request $request, $id)
    {
        WarehouseStockIn::ensureSchema();
        $stock = WarehouseStock::findOrFail($id);
        $validated = $this->validateStockPayload($request);
        if (!Schema::hasColumn('warehouse_stocks', 'price')) {
            unset($validated['price']);
        }
        $stock->update($validated);

        return redirect()->back()->with('success', 'Data barang berhasil diperbarui.');
    }

    public function destroy($id)
    {
        $stock = WarehouseStock::findOrFail($id);
        $stock->delete();

        return redirect()->back()->with('success', 'Data stok gudang berhasil dihapus.');
    }

    public function exportPdf()
    {
        $items = WarehouseStock::orderBy('name')->get();
        if ($items->isEmpty()) {
            $headings = [];
            $rows = collect([]);
        } else {
            $allowed = ['name', 'code', 'category', 'location', 'price', 'quantity', 'unit', 'link'];
            $headings = ['No', 'Nama Barang', 'AKL/AKD', 'Kategori', 'Lokasi', 'Harga Satuan (Rp)', 'Stok', 'Satuan', 'Link E-Katalog'];

            $rows = $items->map(function ($item, $key) use ($allowed) {
                $row = [$key + 1];
                foreach ($allowed as $col) {
                    if ($col === 'price') {
                        $row[] = $item->price ? 'Rp ' . number_format($item->price, 0, ',', '.') : '-';
                    } else {
                        $row[] = $item->$col ?: '-';
                    }
                }
                return $row;
            });
        }

        $pdf = Pdf::loadView('pdf.generic_table', ['title' => 'Data Stok Gudang', 'headings' => $headings, 'rows' => $rows])
            ->setPaper(request()->query('paper') === 'f4' ? [0, 0, 609.4488, 935.433] : request()->query('paper', 'a4'), request()->query('orientation', 'landscape'));

        return request()->has('preview') ? $pdf->stream('Data_Stok_Gudang.pdf') : $pdf->download('Data_Stok_Gudang.pdf');
    }

    public function exportExcel()
    {
        $items = WarehouseStock::orderBy('name')->get();
        if ($items->isEmpty()) {
            $headings = [];
            $rows = collect([]);
        } else {
            $allowed = ['name', 'code', 'category', 'location', 'price', 'quantity', 'unit', 'link'];
            $headings = ['No', 'Nama Barang', 'AKL/AKD', 'Kategori', 'Lokasi', 'Harga Satuan (Rp)', 'Stok', 'Satuan', 'Link E-Katalog'];

            $rows = $items->map(function ($item, $key) use ($allowed) {
                $row = [$key + 1];
                foreach ($allowed as $col) {
                    if ($col === 'price') {
                        $row[] = $item->price ? (float) $item->price : 0;
                    } else {
                        $row[] = $item->$col ?: '-';
                    }
                }
                return $row;
            });
        }

        return request()->has('preview')
            ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($rows, $headings)))->header('Content-Type', 'text/html')
            : Excel::download(new GenericExport($rows, $headings), 'Data_Stok_Gudang.xlsx');
    }

    public function toggleShare(Request $request)
    {
        $request->validate([
            'is_active' => 'required|boolean',
        ]);

        $key = 'share_warehouse_stocks_active';

        if ($request->is_active) {
            Cache::forever($key, true);
        } else {
            Cache::forget($key);
        }

        return back()->with('success', $request->is_active ? 'Link bagikan diaktifkan.' : 'Link bagikan dimatikan.');
    }

    public function publicIndex(Request $request)
    {
        $key = 'share_warehouse_stocks_active';
        if (!Cache::has($key)) {
            abort(403, 'Link ini tidak aktif atau telah dimatikan.');
        }

        $query = WarehouseStock::query();

        if ($request->search) {
            $search = trim((string) $request->search);
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhere('category', 'like', "%{$search}%")
                    ->orWhere('link', 'like', "%{$search}%");
            });
        }

        $items = $query->orderBy('name')->get();

        return Inertia::render('Public/WarehouseStocks', [
            'items' => $items,
            'filters' => $request->only('search'),
        ]);
    }
}
