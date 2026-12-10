<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;

class DireksiRequest extends Model
{
    use SoftDeletes;

    public const DEFAULT_OPERATIONAL_GROUPS = [
        'PEMELIHARAAN KENDARAAN DAN ASET',
        'LEGAL DAN PROFESIONAL',
    ];

    protected $guarded = ['id'];

    protected $casts = [
        'budget_date' => 'date:Y-m-d',
        'trading_cash_items' => 'array',
        'supplier_debt_items' => 'array',
        'expedition_debt_items' => 'array',
        'operational_groups' => 'array',
        'approval_logs' => 'array',
        'total_trading_cash' => 'float',
        'total_supplier_debt' => 'float',
        'total_supplier_realization' => 'float',
        'total_expedition_debt' => 'float',
        'total_operational' => 'float',
        'current_balance' => 'float',
        'grand_total' => 'float',
        'remaining_balance' => 'float',
        'approved_at' => 'datetime',
    ];

    public function requester()
    {
        return $this->belongsTo(User::class, 'requester_id');
    }

    public function division()
    {
        return $this->belongsTo(Division::class);
    }

    public function approver()
    {
        return $this->belongsTo(User::class, 'approver_id');
    }

    public static function generateReferenceNumber(?string $date = null): string
    {
        $parsed = $date ? Carbon::parse($date) : now();
        $prefix = 'DIR/' . $parsed->format('Y') . '/' . $parsed->format('m') . '/';

        return DB::transaction(function () use ($prefix) {
            $last = self::withTrashed()
                ->where('reference_number', 'like', $prefix . '%')
                ->lockForUpdate()
                ->orderBy('reference_number', 'desc')
                ->first();

            $sequence = 1;
            if ($last) {
                $tail = (int) substr((string) $last->reference_number, -4);
                $sequence = $tail + 1;
            }

            return $prefix . str_pad((string) $sequence, 4, '0', STR_PAD_LEFT);
        });
    }
}
