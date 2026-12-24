<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Models\Provider;
use App\Models\ProviderMapping;
use App\Models\WarehouseStock;
use App\Models\WarehouseStockIn;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class WarehouseStockInController extends Controller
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
        'Tgl Masuk',
        'No. PO / Faktur',
        'Nama Barang',
        'AKL/AKD',
        'Qty',
        'Satuan',
        'Harga Beli',
        'Total Nilai',
        'Penyedia',
        'Tgl PO',
        'Keterangan',
    ];

    private function formatRpDisplay(float $value): string
    {
        $rounded = round($value, 2);
        $hasDecimals = abs($rounded - round($rounded)) > 0.00001;
        return 'Rp ' . number_format($rounded, $hasDecimals ? 2 : 0, ',', '.');
    }

    private function resolveProvider(?string $rawName): array
    {
        $clean = trim((string) ($rawName ?? ''));
        if ($clean === '') {
            return [null, null];
        }

        $mapping = ProviderMapping::where('raw_name', $clean)->with('provider')->first();
        if ($mapping && $mapping->provider) {
            $clean = trim((string) $mapping->provider->name);
        }

        $provider = Provider::firstOrCreate(['name' => $clean]);
        return [(int) $provider->id, (string) $provider->name];
    }

    private function buildFilteredQuery(Request $request)
    {
        $hasStockPrice = Schema::hasTable('warehouse_stocks') && Schema::hasColumn('warehouse_stocks', 'price');
        $stockCols = $hasStockPrice
            ? 'id,name,code,category,quantity,unit,price,location,minimum_stock'
            : 'id,name,code,category,quantity,unit,location,minimum_stock';

        $query = WarehouseStockIn::query()->with([
            'warehouseStock:' . $stockCols,
            'provider:id,name',
        ]);

        $search = trim((string) $request->input('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('item_name', 'like', "%{$search}%")
                    ->orWhere('item_code', 'like', "%{$search}%")
                    ->orWhere('reference_no', 'like', "%{$search}%")
                    ->orWhere('provider_name', 'like', "%{$search}%")
                    ->orWhere('notes', 'like', "%{$search}%")
                    ->orWhereHas('warehouseStock', function ($sq) use ($search) {
                        $sq->where('name', 'like', "%{$search}%")
                            ->orWhere('code', 'like', "%{$search}%");
                    })
                    ->orWhereHas('provider', fn($pq) => $pq->where('name', 'like', "%{$search}%"));
            });
        }

        $providerId = trim((string) $request->input('provider_id', ''));
        if ($providerId !== '' && is_numeric($providerId)) {
            $query->where('provider_id', (int) $providerId);
        }

        $bulan = trim((string) $request->input('bulan', ''));
        if ($bulan !== '' && is_numeric($bulan)) {
            $m = (int) $bulan;
            if ($m >= 1 && $m <= 12) {
                $query->whereMonth('incoming_date', $m);
            }
        }

        $tahun = trim((string) $request->input('tahun', ''));
        if ($tahun !== '' && is_numeric($tahun)) {
            $y = (int) $tahun;
            if ($y >= 1900 && $y <= 2100) {
                $query->whereYear('incoming_date', $y);
            }
        }

        return $query;
    }

    private function serializeRow(WarehouseStockIn $row): array
    {
        $stock = $row->relationLoaded('warehouseStock') ? $row->warehouseStock : null;
        $provider = $row->relationLoaded('provider') ? $row->provider : null;

        return [
            'id' => (int) $row->id,
            'warehouse_stock_id' => $row->warehouse_stock_id ? (int) $row->warehouse_stock_id : null,
            'stock_current_qty' => $stock ? (int) $stock->quantity : null,
            'incoming_date' => $row->incoming_date ? $row->incoming_date->format('Y-m-d') : null,
            'po_date' => $row->po_date ? $row->po_date->format('Y-m-d') : null,
            'reference_no' => (string) ($row->reference_no ?? ''),
            'item_name' => (string) ($stock?->name ?? $row->item_name ?? ''),
            'item_code' => (string) ($row->item_code ?? $stock?->code ?? ''),
            'category' => (string) ($row->category ?? $stock?->category ?? ''),
            'quantity' => (int) $row->quantity,
            'unit' => (string) ($row->unit ?? $stock?->unit ?? ''),
            'unit_price' => $row->unit_price !== null ? round((float) $row->unit_price, 2) : null,
            'total_price' => round((float) $row->total_price, 2),
            'provider_id' => $row->provider_id ? (int) $row->provider_id : null,
            'provider_name' => (string) ($provider?->name ?? $row->provider_name ?? ''),
            'notes' => (string) ($row->notes ?? ''),
            'created_at' => $row->created_at?->toIso8601String(),
        ];
    }

    private function loadAvailableYears(): array
    {
        $yearSet = [(int) date('Y') => true];
        try {
            $dates = WarehouseStockIn::query()
                ->whereNotNull('incoming_date')
                ->pluck('incoming_date');
            foreach ($dates as $d) {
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

    public function index(Request $request)
    {
        WarehouseStockIn::ensureSchema();

        $rows = $this->buildFilteredQuery($request)
            ->orderByDesc('incoming_date')
            ->orderByDesc('id')
            ->get();

        $items = $rows->map(fn($row) => $this->serializeRow($row))->values()->all();

        $uniqueItemKeys = [];
        $totalQty = 0;
        $totalNilai = 0.0;
        foreach ($items as $it) {
            $totalQty += (int) $it['quantity'];
            $totalNilai += (float) $it['total_price'];
            $key = $it['warehouse_stock_id']
                ? 'id:' . $it['warehouse_stock_id']
                : 'name:' . mb_strtolower(trim($it['item_name']));
            if ($key !== 'name:') {
                $uniqueItemKeys[$key] = true;
            }
        }

        $hasStockPrice = Schema::hasTable('warehouse_stocks') && Schema::hasColumn('warehouse_stocks', 'price');

        $warehouseStocks = WarehouseStock::query()
            ->with('provider:id,name')
            ->orderBy('name')
            ->get()
            ->map(fn($s) => [
                'id' => (int) $s->id,
                'name' => (string) $s->name,
                'code' => (string) ($s->code ?? ''),
                'category' => (string) ($s->category ?? ''),
                'quantity' => (int) $s->quantity,
                'unit' => (string) ($s->unit ?? ''),
                'price' => ($hasStockPrice && $s->price !== null) ? round((float) $s->price, 2) : null,
                'minimum_stock' => (int) ($s->minimum_stock ?? 0),
                'location' => (string) ($s->location ?? ''),
                'provider_id' => $s->provider_id ? (int) $s->provider_id : null,
                'provider_name' => (string) ($s->provider?->name ?? ''),
            ])
            ->values()
            ->all();

        $providers = Provider::orderBy('name')->get(['id', 'name']);

        return Inertia::render('StockIn/Index', [
            'items' => $items,
            'warehouseStocks' => $warehouseStocks,
            'providers' => $providers,
            'availableYears' => $this->loadAvailableYears(),
            'summary' => [
                'total_transaksi' => count($items),
                'total_qty' => $totalQty,
                'total_nilai' => round($totalNilai, 2),
                'unique_items' => count($uniqueItemKeys),
            ],
            'filters' => [
                'search' => (string) $request->input('search', ''),
                'provider_id' => (string) $request->input('provider_id', ''),
                'bulan' => (string) $request->input('bulan', ''),
                'tahun' => (string) $request->input('tahun', ''),
            ],
            'autoOpenCreate' => $request->boolean('create'),
            'prefillStockId' => $request->filled('stock_id') ? (string) $request->input('stock_id') : '',
        ]);
    }

    public function store(Request $request)
    {
        WarehouseStockIn::ensureSchema();

        $validated = $request->validate([
            'mode' => 'nullable|in:existing,new',
            'warehouse_stock_id' => 'nullable|integer|exists:warehouse_stocks,id',
            'item_name' => 'nullable|string|max:255',
            'item_code' => 'nullable|string|max:120',
            'category' => 'nullable|string|max:120',
            'location' => 'nullable|string|max:255',
            'minimum_stock' => 'nullable|integer|min:0',
            'incoming_date' => 'required|date',
            'po_date' => 'nullable|date',
            'reference_no' => 'nullable|string|max:120',
            'quantity' => 'required|integer|min:1',
            'unit' => 'nullable|string|max:60',
            'unit_price' => 'nullable',
            'provider_name' => 'nullable|string|max:255',
            'notes' => 'nullable|string',
        ], [
            'incoming_date.required' => 'Tanggal barang masuk wajib diisi.',
            'quantity.required' => 'Jumlah barang masuk wajib diisi.',
            'quantity.min' => 'Jumlah barang masuk minimal 1.',
        ]);

        $rawPrice = $request->input('unit_price');
        if ($rawPrice !== null && $rawPrice !== '' && preg_match('/^\s*-/', (string) $rawPrice)) {
            throw ValidationException::withMessages(['unit_price' => 'Harga beli tidak boleh negatif.']);
        }
        $unitPrice = ($rawPrice === null || $rawPrice === '') ? null : WarehouseStockIn::parseAmount($rawPrice);

        $mode = $validated['mode'] ?? (!empty($validated['warehouse_stock_id']) ? 'existing' : 'new');
        $qty = (int) $validated['quantity'];
        $incomingDate = Carbon::parse($validated['incoming_date'])->format('Y-m-d');
        $poDate = !empty($validated['po_date']) ? Carbon::parse($validated['po_date'])->format('Y-m-d') : null;
        $referenceNo = trim((string) ($validated['reference_no'] ?? '')) ?: null;
        $unitInput = trim((string) ($validated['unit'] ?? '')) ?: null;
        $notes = trim((string) ($validated['notes'] ?? '')) ?: null;

        if ($mode === 'existing' && empty($validated['warehouse_stock_id'])) {
            throw ValidationException::withMessages(['warehouse_stock_id' => 'Pilih barang dari Stok Gudang terlebih dahulu.']);
        }

        $itemNameInput = trim((string) ($validated['item_name'] ?? ''));
        if ($mode === 'new' && $itemNameInput === '') {
            throw ValidationException::withMessages(['item_name' => 'Nama barang wajib diisi untuk barang baru.']);
        }

        [$providerId, $providerName] = $this->resolveProvider($validated['provider_name'] ?? null);

        $hasStockPrice = Schema::hasTable('warehouse_stocks') && Schema::hasColumn('warehouse_stocks', 'price');

        DB::transaction(function () use (
            $mode,
            $validated,
            $qty,
            $incomingDate,
            $poDate,
            $referenceNo,
            $unitInput,
            $unitPrice,
            $providerId,
            $providerName,
            $notes,
            $itemNameInput,
            $hasStockPrice
        ) {
            if ($mode === 'existing') {
                $stock = WarehouseStock::lockForUpdate()->findOrFail((int) $validated['warehouse_stock_id']);
                $stock->quantity = (int) $stock->quantity + $qty;

                $currentIncoming = $stock->incoming_date ? $stock->incoming_date->format('Y-m-d') : null;
                if (!$currentIncoming || $incomingDate >= $currentIncoming) {
                    $stock->incoming_date = $incomingDate;
                }
                if ($poDate) {
                    $stock->po_date = $poDate;
                }
                if ($providerId) {
                    $stock->provider_id = $providerId;
                }
                if ($unitInput && empty($stock->unit)) {
                    $stock->unit = $unitInput;
                }
                if ($hasStockPrice && $unitPrice !== null && $unitPrice > 0 && ($stock->price === null || (float) $stock->price <= 0)) {
                    $stock->price = $unitPrice;
                }
                $stock->save();
            } else {
                $createPayload = [
                    'name' => $itemNameInput,
                    'code' => trim((string) ($validated['item_code'] ?? '')) ?: null,
                    'category' => trim((string) ($validated['category'] ?? '')) ?: null,
                    'quantity' => $qty,
                    'unit' => $unitInput,
                    'minimum_stock' => isset($validated['minimum_stock']) ? (int) $validated['minimum_stock'] : 0,
                    'location' => trim((string) ($validated['location'] ?? '')) ?: null,
                    'incoming_date' => $incomingDate,
                    'po_date' => $poDate,
                    'provider_id' => $providerId,
                    'notes' => null,
                ];
                if ($hasStockPrice) {
                    $createPayload['price'] = ($unitPrice !== null && $unitPrice > 0) ? $unitPrice : null;
                }
                $stock = WarehouseStock::create($createPayload);
            }

            $effectiveUnit = $unitInput ?? ($stock->unit ?: null);
            $effectivePrice = $unitPrice !== null
                ? $unitPrice
                : (($hasStockPrice && $stock->price !== null) ? (float) $stock->price : null);
            $totalPrice = $effectivePrice !== null ? round($qty * $effectivePrice, 2) : 0.0;

            WarehouseStockIn::create([
                'warehouse_stock_id' => $stock->id,
                'incoming_date' => $incomingDate,
                'po_date' => $poDate,
                'reference_no' => $referenceNo,
                'item_name' => $stock->name,
                'item_code' => $stock->code,
                'category' => $stock->category,
                'quantity' => $qty,
                'unit' => $effectiveUnit,
                'unit_price' => $effectivePrice,
                'total_price' => $totalPrice,
                'provider_id' => $providerId,
                'provider_name' => $providerName,
                'notes' => $notes,
                'created_by' => Auth::id(),
            ]);
        });

        return redirect()->back()->with('success', 'Barang masuk berhasil dicatat dan Stok Gudang otomatis bertambah.');
    }

    public function update(Request $request, $id)
    {
        WarehouseStockIn::ensureSchema();

        $validated = $request->validate([
            'warehouse_stock_id' => 'required|integer|exists:warehouse_stocks,id',
            'incoming_date' => 'required|date',
            'po_date' => 'nullable|date',
            'reference_no' => 'nullable|string|max:120',
            'quantity' => 'required|integer|min:1',
            'unit' => 'nullable|string|max:60',
            'unit_price' => 'nullable',
            'provider_name' => 'nullable|string|max:255',
            'notes' => 'nullable|string',
        ], [
            'warehouse_stock_id.required' => 'Barang gudang wajib dipilih.',
            'incoming_date.required' => 'Tanggal barang masuk wajib diisi.',
            'quantity.required' => 'Jumlah barang masuk wajib diisi.',
            'quantity.min' => 'Jumlah barang masuk minimal 1.',
        ]);

        $rawPrice = $request->input('unit_price');
        if ($rawPrice !== null && $rawPrice !== '' && preg_match('/^\s*-/', (string) $rawPrice)) {
            throw ValidationException::withMessages(['unit_price' => 'Harga beli tidak boleh negatif.']);
        }
        $unitPrice = ($rawPrice === null || $rawPrice === '') ? null : WarehouseStockIn::parseAmount($rawPrice);

        $newStockId = (int) $validated['warehouse_stock_id'];
        $newQty = (int) $validated['quantity'];
        $incomingDate = Carbon::parse($validated['incoming_date'])->format('Y-m-d');
        $poDate = !empty($validated['po_date']) ? Carbon::parse($validated['po_date'])->format('Y-m-d') : null;
        $referenceNo = trim((string) ($validated['reference_no'] ?? '')) ?: null;
        $unitInput = trim((string) ($validated['unit'] ?? '')) ?: null;
        $notes = trim((string) ($validated['notes'] ?? '')) ?: null;
        [$providerId, $providerName] = $this->resolveProvider($validated['provider_name'] ?? null);

        DB::transaction(function () use (
            $id,
            $newStockId,
            $newQty,
            $incomingDate,
            $poDate,
            $referenceNo,
            $unitInput,
            $unitPrice,
            $providerId,
            $providerName,
            $notes
        ) {
            $record = WarehouseStockIn::lockForUpdate()->findOrFail($id);
            $oldStockId = $record->warehouse_stock_id ? (int) $record->warehouse_stock_id : null;
            $oldQty = (int) $record->quantity;

            if ($oldStockId && $oldStockId === $newStockId) {
                $stock = WarehouseStock::lockForUpdate()->findOrFail($newStockId);
                $delta = $newQty - $oldQty;
                $stock->quantity = max(0, (int) $stock->quantity + $delta);
                if ($poDate) {
                    $stock->po_date = $poDate;
                }
                if ($providerId) {
                    $stock->provider_id = $providerId;
                }
                $stock->save();
            } else {
                if ($oldStockId) {
                    $oldStock = WarehouseStock::lockForUpdate()->find($oldStockId);
                    if ($oldStock) {
                        $oldStock->quantity = max(0, (int) $oldStock->quantity - $oldQty);
                        $oldStock->save();
                    }
                }

                $stock = WarehouseStock::lockForUpdate()->findOrFail($newStockId);
                $stock->quantity = (int) $stock->quantity + $newQty;
                $currentIncoming = $stock->incoming_date ? $stock->incoming_date->format('Y-m-d') : null;
                if (!$currentIncoming || $incomingDate >= $currentIncoming) {
                    $stock->incoming_date = $incomingDate;
                }
                if ($poDate) {
                    $stock->po_date = $poDate;
                }
                if ($providerId) {
                    $stock->provider_id = $providerId;
                }
                $stock->save();
            }

            $effectiveUnit = $unitInput ?? ($stock->unit ?: null);
            $totalPrice = $unitPrice !== null ? round($newQty * $unitPrice, 2) : 0.0;

            $record->update([
                'warehouse_stock_id' => $stock->id,
                'incoming_date' => $incomingDate,
                'po_date' => $poDate,
                'reference_no' => $referenceNo,
                'item_name' => $stock->name,
                'item_code' => $stock->code,
                'category' => $stock->category,
                'quantity' => $newQty,
                'unit' => $effectiveUnit,
                'unit_price' => $unitPrice,
                'total_price' => $totalPrice,
                'provider_id' => $providerId,
                'provider_name' => $providerName,
                'notes' => $notes,
            ]);
        });

        return redirect()->back()->with('success', 'Data barang masuk berhasil diperbarui dan Stok Gudang disesuaikan.');
    }

    public function destroy($id)
    {
        WarehouseStockIn::ensureSchema();

        DB::transaction(function () use ($id) {
            $record = WarehouseStockIn::lockForUpdate()->findOrFail($id);

            if ($record->warehouse_stock_id) {
                $stock = WarehouseStock::lockForUpdate()->find((int) $record->warehouse_stock_id);
                if ($stock) {
                    $stock->quantity = max(0, (int) $stock->quantity - (int) $record->quantity);
                    $stock->save();
                }
            }

            $record->delete();
        });

        return redirect()->back()->with('success', 'Data barang masuk dihapus dan Stok Gudang dikurangi kembali.');
    }

    private function prepareExport(Request $request): array
    {
        WarehouseStockIn::ensureSchema();

        $rows = $this->buildFilteredQuery($request)
            ->orderByDesc('incoming_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn($r) => $this->serializeRow($r))
            ->values();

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
        if ($request->filled('provider_id')) {
            $prov = Provider::find($request->input('provider_id'));
            if ($prov) {
                $activeFilters['Penyedia'] = $prov->name;
            }
        }
        if ($request->filled('bulan')) {
            $m = (int) $request->input('bulan');
            if (isset(self::MONTHS_INDO[$m])) {
                $activeFilters['Bulan'] = self::MONTHS_INDO[$m];
            }
        }
        if ($request->filled('tahun')) {
            $activeFilters['Tahun'] = (string) $request->input('tahun');
        }

        return [
            'rows' => $rows,
            'headings' => $headings,
            'activeFilters' => $activeFilters,
        ];
    }

    public function exportPdf(Request $request)
    {
        $prepared = $this->prepareExport($request);
        $headings = $prepared['headings'];

        $fmtDate = function (?string $d): string {
            if (!$d) {
                return '-';
            }
            try {
                return Carbon::parse($d)->locale('id')->translatedFormat('d M Y');
            } catch (\Throwable $e) {
                return $d;
            }
        };

        $tableRows = $prepared['rows']->map(function ($item, $idx) use ($headings, $fmtDate) {
            $full = [
                'No' => $idx + 1,
                'Tgl Masuk' => $fmtDate($item['incoming_date']),
                'No. PO / Faktur' => $item['reference_no'] ?: '-',
                'Nama Barang' => $item['item_name'] ?: '-',
                'AKL/AKD' => $item['item_code'] ?: '-',
                'Qty' => number_format((int) $item['quantity'], 0, ',', '.'),
                'Satuan' => $item['unit'] ?: '-',
                'Harga Beli' => $item['unit_price'] !== null ? $this->formatRpDisplay((float) $item['unit_price']) : '-',
                'Total Nilai' => $item['total_price'] > 0 ? $this->formatRpDisplay((float) $item['total_price']) : '-',
                'Penyedia' => $item['provider_name'] ?: '-',
                'Tgl PO' => $fmtDate($item['po_date']),
                'Keterangan' => $item['notes'] ?: '-',
            ];

            $out = [];
            foreach ($headings as $h) {
                $out[] = $full[$h] ?? '';
            }
            return $out;
        });

        $pdf = Pdf::loadView('pdf.generic_table', [
            'title' => 'Data Barang Masuk',
            'headings' => $headings,
            'rows' => $tableRows,
            'activeFilters' => $prepared['activeFilters'],
        ])->setPaper(
            request()->query('paper') === 'f4' ? [0, 0, 609.4488, 935.433] : request()->query('paper', 'a4'),
            request()->query('orientation', 'landscape')
        );

        return request()->has('preview')
            ? $pdf->stream('Data_Barang_Masuk.pdf')
            : $pdf->download('Data_Barang_Masuk.pdf');
    }

    public function exportExcel(Request $request)
    {
        $prepared = $this->prepareExport($request);
        $headings = $prepared['headings'];

        $tableRows = $prepared['rows']->map(function ($item, $idx) use ($headings) {
            $full = [
                'No' => $idx + 1,
                'Tgl Masuk' => $item['incoming_date'] ?: '-',
                'No. PO / Faktur' => $item['reference_no'] ?: '-',
                'Nama Barang' => $item['item_name'] ?: '-',
                'AKL/AKD' => $item['item_code'] ?: '-',
                'Qty' => (int) $item['quantity'],
                'Satuan' => $item['unit'] ?: '-',
                'Harga Beli' => $item['unit_price'] !== null ? (float) $item['unit_price'] : 0,
                'Total Nilai' => (float) $item['total_price'],
                'Penyedia' => $item['provider_name'] ?: '-',
                'Tgl PO' => $item['po_date'] ?: '-',
                'Keterangan' => $item['notes'] ?: '-',
            ];

            $out = [];
            foreach ($headings as $h) {
                $out[] = $full[$h] ?? '';
            }
            return $out;
        });

        return request()->has('preview')
            ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($tableRows, $headings)))->header('Content-Type', 'text/html')
            : Excel::download(new GenericExport($tableRows, $headings), 'Data_Barang_Masuk.xlsx');
    }
}
