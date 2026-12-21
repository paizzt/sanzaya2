<?php

namespace App\Models;

use App\Traits\LogsActivity;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class FinanceTransaction extends Model
{
    use LogsActivity;

    public const TYPE_INCOME = 'income';
    public const TYPE_EXPENSE = 'expense';

    public const DEFAULT_INCOME_CATEGORIES = [
        'Penjualan',
        'Pelunasan Piutang',
        'Pembayaran Proyek / Tender',
        'Pengembalian Dana / Refund',
        'Setoran Modal',
        'Pendapatan Lainnya',
    ];

    public const DEFAULT_EXPENSE_CATEGORIES = [
        'Pembayaran Supplier / Hutang',
        'Operasional Kantor',
        'Gaji & Tunjangan',
        'Transportasi & Logistik',
        'Pembelian Barang / Trading Cash',
        'Pajak & Administrasi',
        'Marketing & Sales',
        'Pengeluaran Lainnya',
    ];

    public const PAYMENT_METHODS = [
        'Kas',
        'Transfer Bank',
        'QRIS',
        'Giro / Cek',
        'Lainnya',
    ];

    public const DEFAULT_ACCOUNTS = [
        'Kas Utama',
        'Kas Kecil',
        'Bank BRI',
        'Bank BCA',
        'Bank Mandiri',
        'Bank BNI',
    ];

    protected $table = 'finance_transactions';

    protected $fillable = [
        'type',
        'transaction_date',
        'company_id',
        'category',
        'description',
        'amount',
        'payment_method',
        'account_name',
        'reference_no',
        'attachment_path',
        'attachment_name',
        'created_by',
    ];

    protected $casts = [
        'transaction_date' => 'date:Y-m-d',
        'company_id' => 'integer',
        'amount' => 'decimal:2',
        'created_by' => 'integer',
    ];

    public function company()
    {
        return $this->belongsTo(Company::class, 'company_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * Idempotent table setup so FTP deployments work without running manual migrations.
     */
    public static function ensureSchema(): void
    {
        static $checked = false;
        if ($checked) {
            return;
        }
        $checked = true;

        try {
            if (!Schema::hasTable('finance_transactions')) {
                Schema::create('finance_transactions', function (Blueprint $table) {
                    $table->id();
                    $table->string('type', 20)->index();
                    $table->date('transaction_date')->index();
                    $table->unsignedBigInteger('company_id')->nullable()->index();
                    $table->string('category', 120)->nullable()->index();
                    $table->text('description');
                    $table->decimal('amount', 18, 2)->default(0);
                    $table->string('payment_method', 80)->nullable()->index();
                    $table->string('account_name', 120)->nullable();
                    $table->string('reference_no', 120)->nullable()->index();
                    $table->text('attachment_path')->nullable();
                    $table->string('attachment_name', 255)->nullable();
                    $table->unsignedBigInteger('created_by')->nullable()->index();
                    $table->timestamps();

                    $table->index(['type', 'transaction_date']);
                    $table->index(['type', 'company_id']);
                });
            }
        } catch (\Throwable $e) {
            // Ignore when DB connection is offline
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
