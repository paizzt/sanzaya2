<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class DireksiComparison extends Model
{
    public const CATEGORY_HUTANG = 'hutang';
    public const CATEGORY_CN = 'cn';

    protected $guarded = ['id'];

    protected $casts = [
        'company_id' => 'integer',
        'tanggal' => 'date:Y-m-d',
        'tahun' => 'integer',
        'nilai_inv' => 'float',
        'nilai' => 'float',
    ];

    public function company()
    {
        return $this->belongsTo(Company::class, 'company_id');
    }

    public static function ensureSchema(): void
    {
        static $checked = false;
        if ($checked) {
            return;
        }
        $checked = true;

        try {
            if (!Schema::hasTable('direksi_comparisons')) {
                Schema::create('direksi_comparisons', function (Blueprint $table) {
                    $table->id();
                    $table->string('category', 20)->default('hutang');
                    $table->unsignedBigInteger('company_id')->nullable();
                    $table->string('nama_penyedia', 255);
                    $table->date('tanggal')->nullable();
                    $table->smallInteger('tahun')->nullable();
                    $table->string('no_inv', 120)->nullable();
                    $table->decimal('nilai_inv', 20, 2)->default(0);
                    $table->decimal('nilai', 20, 2)->default(0);
                    $table->unsignedBigInteger('created_by')->nullable();
                    $table->timestamps();

                    $table->index(['category', 'nama_penyedia']);
                    $table->index('company_id');
                    $table->index('tanggal');
                    $table->index('tahun');
                });
                return;
            }

            $missingNilaiInv = !Schema::hasColumn('direksi_comparisons', 'nilai_inv');
            $missingCompanyId = !Schema::hasColumn('direksi_comparisons', 'company_id');
            $missingTahun = !Schema::hasColumn('direksi_comparisons', 'tahun');

            if ($missingNilaiInv || $missingCompanyId || $missingTahun) {
                Schema::table('direksi_comparisons', function (Blueprint $table) use ($missingNilaiInv, $missingCompanyId, $missingTahun) {
                    if ($missingCompanyId) {
                        $table->unsignedBigInteger('company_id')->nullable()->after('category');
                        $table->index('company_id');
                    }
                    if ($missingTahun) {
                        $table->smallInteger('tahun')->nullable()->after('tanggal');
                        $table->index('tahun');
                    }
                    if ($missingNilaiInv) {
                        $table->decimal('nilai_inv', 20, 2)->default(0)->after('no_inv');
                    }
                });
            }

            if ($missingTahun) {
                try {
                    DB::statement('UPDATE direksi_comparisons SET tahun = YEAR(tanggal) WHERE tanggal IS NOT NULL AND tahun IS NULL');
                } catch (\Throwable $e) {
                }
            }
        } catch (\Throwable $e) {
            Log::warning('DireksiComparison schema auto-check warning: ' . $e->getMessage());
        }
    }

    public static function resolveYear($tanggal, $explicitYear = null): ?int
    {
        if ($tanggal instanceof \DateTimeInterface) {
            return (int) $tanggal->format('Y');
        }

        if (is_string($tanggal) && trim($tanggal) !== '') {
            if (preg_match('/^(\d{4})-\d{2}-\d{2}/', trim($tanggal), $m)) {
                $y = (int) $m[1];
                if ($y >= 1900 && $y <= 2100) {
                    return $y;
                }
            }
            try {
                return (int) Carbon::parse($tanggal)->year;
            } catch (\Throwable $e) {
            }
        }

        if ($explicitYear !== null && $explicitYear !== '' && is_numeric($explicitYear)) {
            $y = (int) $explicitYear;
            if ($y >= 1900 && $y <= 2100) {
                return $y;
            }
        }

        return null;
    }

    public static function parseAmount($value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }
        if (is_int($value) || is_float($value)) {
            return round((float) $value, 2);
        }

        $s = trim((string) $value);
        $s = preg_replace('/[^0-9,.\-]/', '', $s) ?? '';
        if ($s === '' || $s === '-') {
            return 0.0;
        }

        $lastComma = strrpos($s, ',');
        $lastDot = strrpos($s, '.');

        if ($lastComma !== false && $lastDot !== false) {
            if ($lastComma > $lastDot) {
                $s = str_replace('.', '', $s);
                $s = str_replace(',', '.', $s);
            } else {
                $s = str_replace(',', '', $s);
            }
        } elseif ($lastComma !== false) {
            $after = strlen($s) - $lastComma - 1;
            if ($after === 3 && substr_count($s, ',') >= 1) {
                $s = str_replace(',', '', $s);
            } else {
                $s = str_replace(',', '.', $s);
            }
        } elseif ($lastDot !== false) {
            $dotCount = substr_count($s, '.');
            $after = strlen($s) - $lastDot - 1;
            if ($dotCount > 1 || $after === 3) {
                $s = str_replace('.', '', $s);
            }
        }

        return is_numeric($s) ? round((float) $s, 2) : 0.0;
    }
}
