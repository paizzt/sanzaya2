<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('logistic_reports')) {
            return;
        }

        $existing = collect(DB::select('SHOW INDEX FROM `logistic_reports`'))
            ->pluck('Key_name')
            ->unique()
            ->all();

        $indexes = [
            'idx_lr_tanggal_id' => ['tanggal', 'id'],
            'idx_lr_company_tanggal' => ['company_id', 'tanggal'],
            'idx_lr_outlet_tanggal' => ['outlet_id', 'tanggal'],
            'idx_lr_nama_sales' => ['nama_sales'],
            'idx_lr_jenis_barang' => ['jenis_barang'],
            'idx_lr_no_faktur' => ['no_faktur'],
        ];

        foreach ($indexes as $name => $cols) {
            if (!in_array($name, $existing, true)) {
                try {
                    Schema::table('logistic_reports', function (Blueprint $table) use ($cols, $name) {
                        $table->index($cols, $name);
                    });
                } catch (\Throwable $e) {}
            }
        }
    }

    public function down(): void
    {
        if (!Schema::hasTable('logistic_reports')) {
            return;
        }

        $names = [
            'idx_lr_tanggal_id',
            'idx_lr_company_tanggal',
            'idx_lr_outlet_tanggal',
            'idx_lr_nama_sales',
            'idx_lr_jenis_barang',
            'idx_lr_no_faktur',
        ];

        foreach ($names as $name) {
            try {
                Schema::table('logistic_reports', function (Blueprint $table) use ($name) {
                    $table->dropIndex($name);
                });
            } catch (\Throwable $e) {}
        }
    }
};
