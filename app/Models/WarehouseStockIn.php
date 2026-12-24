<?php

namespace App\Models;

use App\Traits\LogsActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class WarehouseStockIn extends Model
{
    use LogsActivity;

    protected $table = 'warehouse_stock_ins';

    protected $fillable = [
        'warehouse_stock_id',
        'incoming_date',
        'po_date',
        'reference_no',
        'item_name',
        'item_code',
        'category',
        'quantity',
        'unit',
        'unit_price',
        'total_price',
        'provider_id',
        'provider_name',
        'notes',
        'created_by',
    ];

    protected $casts = [
        'warehouse_stock_id' => 'integer',
        'incoming_date' => 'date:Y-m-d',
        'po_date' => 'date:Y-m-d',
        'quantity' => 'integer',
        'unit_price' => 'decimal:2',
        'total_price' => 'decimal:2',
        'provider_id' => 'integer',
        'created_by' => 'integer',
    ];

    public function warehouseStock()
    {
        return $this->belongsTo(WarehouseStock::class, 'warehouse_stock_id');
    }

    public function provider()
    {
        return $this->belongsTo(Provider::class, 'provider_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * Ensure tables and columns required for stock-in / sales stock sync exist.
     * Safe to invoke on first request in FTP hosting deployments without running migrations manually.
     */
    public static function ensureSchema(): void
    {
        static $checked = false;
        if ($checked) {
            return;
        }
        $checked = true;

        try {
            if (!Schema::hasTable('warehouse_stock_ins')) {
                Schema::create('warehouse_stock_ins', function (Blueprint $table) {
                    $table->id();
                    $table->unsignedBigInteger('warehouse_stock_id')->nullable()->index();
                    $table->date('incoming_date')->index();
                    $table->date('po_date')->nullable();
                    $table->string('reference_no', 120)->nullable()->index();
                    $table->string('item_name', 255)->index();
                    $table->string('item_code', 120)->nullable();
                    $table->string('category', 120)->nullable();
                    $table->integer('quantity')->default(0);
                    $table->string('unit', 60)->nullable();
                    $table->decimal('unit_price', 15, 2)->nullable();
                    $table->decimal('total_price', 18, 2)->default(0);
                    $table->unsignedBigInteger('provider_id')->nullable()->index();
                    $table->string('provider_name', 255)->nullable();
                    $table->text('notes')->nullable();
                    $table->unsignedBigInteger('created_by')->nullable()->index();
                    $table->timestamps();
                });
            }

            if (Schema::hasTable('warehouse_stocks') && !Schema::hasColumn('warehouse_stocks', 'price')) {
                Schema::table('warehouse_stocks', function (Blueprint $table) {
                    $table->decimal('price', 15, 2)->nullable()->after('quantity');
                });
            }

            if (Schema::hasTable('logistic_reports') && !Schema::hasColumn('logistic_reports', 'warehouse_stock_id')) {
                Schema::table('logistic_reports', function (Blueprint $table) {
                    $table->unsignedBigInteger('warehouse_stock_id')->nullable()->after('outlet_id')->index();
                });
            }

            if (Schema::hasTable('logistic_reports') && !Schema::hasColumn('logistic_reports', 'metode_pembayaran')) {
                Schema::table('logistic_reports', function (Blueprint $table) {
                    $table->string('metode_pembayaran', 30)->nullable()->after('jenis_barang')->index();
                });
            }
        } catch (\Throwable $e) {
            // Allow read-only or offline checks to fail gracefully
        }
    }

    public static function parseAmount($value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }
        if (is_int($value) || is_float($value)) {
            return round((float) $value, 2);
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

        return round((float) $str, 2);
    }
}
