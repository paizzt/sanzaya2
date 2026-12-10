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

    protected $appends = ['metrics'];

    protected $casts = [
        'budget_date' => 'date:Y-m-d',
        'trading_cash_items' => 'array',
        'supplier_debt_items' => 'array',
        'expedition_debt_items' => 'array',
        'operational_groups' => 'array',
        'cn_items' => 'array',
        'pabrikan_items' => 'array',
        'approval_logs' => 'array',
        'total_trading_cash' => 'float',
        'total_supplier_debt' => 'float',
        'total_supplier_realization' => 'float',
        'total_expedition_debt' => 'float',
        'total_operational' => 'float',
        'total_cn_invoice' => 'float',
        'total_cn' => 'float',
        'total_pabrikan_dp' => 'float',
        'total_pabrikan_pelunasan' => 'float',
        'total_pabrikan' => 'float',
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

    public static function itemIsApproved($row, string $recordStatus = 'pending'): bool
    {
        if (is_array($row) && array_key_exists('approved', $row)) {
            return (bool) $row['approved'];
        }

        return $recordStatus === 'approved';
    }

    public function computeMetrics(): array
    {
        $recordStatus = (string) ($this->status ?? 'pending');

        $tcRows = is_array($this->trading_cash_items) ? $this->trading_cash_items : [];
        $tcTotal = count($tcRows);
        $tcApproved = 0;
        $tcSubmittedAmt = 0.0;
        $tcApprovedAmt = 0.0;
        foreach ($tcRows as $row) {
            $amt = (float) ($row['total_pengajuan'] ?? 0);
            $tcSubmittedAmt += $amt;
            if (self::itemIsApproved($row, $recordStatus)) {
                $tcApproved++;
                $tcApprovedAmt += $amt;
            }
        }

        $sdRows = is_array($this->supplier_debt_items) ? $this->supplier_debt_items : [];
        $sdTotal = count($sdRows);
        $sdApproved = 0;
        $sdSubmittedDebt = 0.0;
        $sdApprovedDebt = 0.0;
        $sdSubmittedReal = 0.0;
        $sdApprovedReal = 0.0;
        foreach ($sdRows as $row) {
            $debt = (float) ($row['total_hutang'] ?? 0);
            $real = (float) ($row['rencana_realisasi'] ?? 0);
            $sdSubmittedDebt += $debt;
            $sdSubmittedReal += $real;
            if (self::itemIsApproved($row, $recordStatus)) {
                $sdApproved++;
                $sdApprovedDebt += $debt;
                $sdApprovedReal += $real;
            }
        }

        $edRows = is_array($this->expedition_debt_items) ? $this->expedition_debt_items : [];
        $edTotal = count($edRows);
        $edApproved = 0;
        $edSubmittedAmt = 0.0;
        $edApprovedAmt = 0.0;
        foreach ($edRows as $row) {
            $amt = (float) ($row['total_hutang'] ?? 0);
            $edSubmittedAmt += $amt;
            if (self::itemIsApproved($row, $recordStatus)) {
                $edApproved++;
                $edApprovedAmt += $amt;
            }
        }

        $opGroups = is_array($this->operational_groups) ? $this->operational_groups : [];
        $opTotal = 0;
        $opApproved = 0;
        $opSubmittedAmt = 0.0;
        $opApprovedAmt = 0.0;
        foreach ($opGroups as $group) {
            foreach ((array) ($group['items'] ?? []) as $row) {
                $opTotal++;
                $amt = (float) ($row['nominal'] ?? 0);
                $opSubmittedAmt += $amt;
                if (self::itemIsApproved($row, $recordStatus)) {
                    $opApproved++;
                    $opApprovedAmt += $amt;
                }
            }
        }

        $cnRows = is_array($this->cn_items) ? $this->cn_items : [];
        $cnTotal = count($cnRows);
        $cnApproved = 0;
        $cnSubmittedInv = 0.0;
        $cnApprovedInv = 0.0;
        $cnSubmittedAmt = 0.0;
        $cnApprovedAmt = 0.0;
        foreach ($cnRows as $row) {
            $inv = (float) ($row['nilai_inv'] ?? 0);
            $cn = (float) ($row['nilai_cn'] ?? 0);
            $cnSubmittedInv += $inv;
            $cnSubmittedAmt += $cn;
            if (self::itemIsApproved($row, $recordStatus)) {
                $cnApproved++;
                $cnApprovedInv += $inv;
                $cnApprovedAmt += $cn;
            }
        }

        $pabRows = is_array($this->pabrikan_items) ? $this->pabrikan_items : [];
        $pabTotal = count($pabRows);
        $pabApproved = 0;
        $pabSubmittedDp = 0.0;
        $pabApprovedDp = 0.0;
        $pabSubmittedPel = 0.0;
        $pabApprovedPel = 0.0;
        foreach ($pabRows as $row) {
            $dp = (float) ($row['dp'] ?? 0);
            $pel = (float) ($row['pelunasan'] ?? 0);
            $pabSubmittedDp += $dp;
            $pabSubmittedPel += $pel;
            if (self::itemIsApproved($row, $recordStatus)) {
                $pabApproved++;
                $pabApprovedDp += $dp;
                $pabApprovedPel += $pel;
            }
        }

        $totalItems = $tcTotal + $sdTotal + $edTotal + $opTotal + $cnTotal + $pabTotal;
        $approvedItems = $tcApproved + $sdApproved + $edApproved + $opApproved + $cnApproved + $pabApproved;

        $tcSubmittedAmt = round($tcSubmittedAmt, 2);
        $tcApprovedAmt = round($tcApprovedAmt, 2);
        $sdSubmittedDebt = round($sdSubmittedDebt, 2);
        $sdApprovedDebt = round($sdApprovedDebt, 2);
        $sdSubmittedReal = round($sdSubmittedReal, 2);
        $sdApprovedReal = round($sdApprovedReal, 2);
        $edSubmittedAmt = round($edSubmittedAmt, 2);
        $edApprovedAmt = round($edApprovedAmt, 2);
        $opSubmittedAmt = round($opSubmittedAmt, 2);
        $opApprovedAmt = round($opApprovedAmt, 2);
        $cnSubmittedInv = round($cnSubmittedInv, 2);
        $cnApprovedInv = round($cnApprovedInv, 2);
        $cnSubmittedAmt = round($cnSubmittedAmt, 2);
        $cnApprovedAmt = round($cnApprovedAmt, 2);
        $pabSubmittedDp = round($pabSubmittedDp, 2);
        $pabApprovedDp = round($pabApprovedDp, 2);
        $pabSubmittedPel = round($pabSubmittedPel, 2);
        $pabApprovedPel = round($pabApprovedPel, 2);
        $pabSubmittedAmt = round($pabSubmittedDp + $pabSubmittedPel, 2);
        $pabApprovedAmt = round($pabApprovedDp + $pabApprovedPel, 2);

        $submittedGrand = round($tcSubmittedAmt + $sdSubmittedReal + $edSubmittedAmt + $opSubmittedAmt + $cnSubmittedAmt + $pabSubmittedAmt, 2);
        $approvedGrand = round($tcApprovedAmt + $sdApprovedReal + $edApprovedAmt + $opApprovedAmt + $cnApprovedAmt + $pabApprovedAmt, 2);
        $balance = round((float) ($this->current_balance ?? 0), 2);

        if ($totalItems > 0 && $approvedItems === $totalItems) {
            $derivedStatus = 'approved';
        } elseif ($approvedItems > 0) {
            $derivedStatus = 'partial';
        } else {
            $derivedStatus = 'pending';
        }

        return [
            'total_items' => $totalItems,
            'approved_items' => $approvedItems,
            'sections' => [
                'trading_cash' => [
                    'total' => $tcTotal,
                    'approved' => $tcApproved,
                    'submitted_amount' => $tcSubmittedAmt,
                    'approved_amount' => $tcApprovedAmt,
                ],
                'supplier_debt' => [
                    'total' => $sdTotal,
                    'approved' => $sdApproved,
                    'submitted_debt' => $sdSubmittedDebt,
                    'approved_debt' => $sdApprovedDebt,
                    'submitted_amount' => $sdSubmittedReal,
                    'approved_amount' => $sdApprovedReal,
                ],
                'expedition_debt' => [
                    'total' => $edTotal,
                    'approved' => $edApproved,
                    'submitted_amount' => $edSubmittedAmt,
                    'approved_amount' => $edApprovedAmt,
                ],
                'operational' => [
                    'total' => $opTotal,
                    'approved' => $opApproved,
                    'submitted_amount' => $opSubmittedAmt,
                    'approved_amount' => $opApprovedAmt,
                ],
                'cn' => [
                    'total' => $cnTotal,
                    'approved' => $cnApproved,
                    'submitted_invoice' => $cnSubmittedInv,
                    'approved_invoice' => $cnApprovedInv,
                    'submitted_amount' => $cnSubmittedAmt,
                    'approved_amount' => $cnApprovedAmt,
                ],
                'pabrikan' => [
                    'total' => $pabTotal,
                    'approved' => $pabApproved,
                    'submitted_dp' => $pabSubmittedDp,
                    'approved_dp' => $pabApprovedDp,
                    'submitted_pelunasan' => $pabSubmittedPel,
                    'approved_pelunasan' => $pabApprovedPel,
                    'submitted_amount' => $pabSubmittedAmt,
                    'approved_amount' => $pabApprovedAmt,
                ],
            ],
            'submitted_grand_total' => $submittedGrand,
            'approved_grand_total' => $approvedGrand,
            'current_balance' => $balance,
            'submitted_remaining_balance' => round($balance - $submittedGrand, 2),
            'approved_remaining_balance' => round($balance - $approvedGrand, 2),
            'derived_status' => $derivedStatus,
        ];
    }

    public function getMetricsAttribute(): array
    {
        return $this->computeMetrics();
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
