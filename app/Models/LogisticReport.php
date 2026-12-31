<?php

namespace App\Models;

use App\Traits\LogsActivity;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class LogisticReport extends Model
{
    use LogsActivity;

    protected $guarded = [];

    protected static function booted(): void
    {
        static::saved(fn () => self::bumpCacheVersion());
        static::deleted(fn () => self::bumpCacheVersion());
    }

    public static function cacheVersion(): int
    {
        try {
            return (int) Cache::get('logistic_reports:cache_ver', 1);
        } catch (\Throwable $e) {
            return 1;
        }
    }

    public static function bumpCacheVersion(): void
    {
        try {
            $next = self::cacheVersion() + 1;
            Cache::forever('logistic_reports:cache_ver', $next);
        } catch (\Throwable $e) {}
    }

    public function outlet()
    {
        return $this->belongsTo(Outlet::class);
    }

    public function company()
    {
        return $this->belongsTo(Company::class);
    }

    public function warehouseStock()
    {
        return $this->belongsTo(WarehouseStock::class, 'warehouse_stock_id');
    }
}
