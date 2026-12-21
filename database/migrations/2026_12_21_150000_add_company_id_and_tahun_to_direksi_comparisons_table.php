<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('direksi_comparisons')) {
            return;
        }

        $missingCompany = !Schema::hasColumn('direksi_comparisons', 'company_id');
        $missingTahun = !Schema::hasColumn('direksi_comparisons', 'tahun');

        if ($missingCompany || $missingTahun) {
            Schema::table('direksi_comparisons', function (Blueprint $table) use ($missingCompany, $missingTahun) {
                if ($missingCompany) {
                    $table->unsignedBigInteger('company_id')->nullable()->after('category');
                    $table->index('company_id');
                }
                if ($missingTahun) {
                    $table->smallInteger('tahun')->nullable()->after('tanggal');
                    $table->index('tahun');
                }
            });
        }

        if ($missingTahun) {
            try {
                DB::statement('UPDATE direksi_comparisons SET tahun = YEAR(tanggal) WHERE tanggal IS NOT NULL AND tahun IS NULL');
            } catch (\Throwable $e) {
            }
        }
    }

    public function down(): void
    {
        if (!Schema::hasTable('direksi_comparisons')) {
            return;
        }

        Schema::table('direksi_comparisons', function (Blueprint $table) {
            if (Schema::hasColumn('direksi_comparisons', 'company_id')) {
                $table->dropColumn('company_id');
            }
            if (Schema::hasColumn('direksi_comparisons', 'tahun')) {
                $table->dropColumn('tahun');
            }
        });
    }
};
