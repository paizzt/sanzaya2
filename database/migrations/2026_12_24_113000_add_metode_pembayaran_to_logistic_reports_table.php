<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('warehouse_stocks') && !Schema::hasColumn('warehouse_stocks', 'price')) {
            Schema::table('warehouse_stocks', function (Blueprint $table) {
                $table->decimal('price', 15, 2)->nullable()->after('quantity');
            });
        }

        if (Schema::hasTable('logistic_reports') && !Schema::hasColumn('logistic_reports', 'metode_pembayaran')) {
            Schema::table('logistic_reports', function (Blueprint $table) {
                $table->string('metode_pembayaran', 30)->nullable()->after('jenis_barang')->index();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('logistic_reports') && Schema::hasColumn('logistic_reports', 'metode_pembayaran')) {
            Schema::table('logistic_reports', function (Blueprint $table) {
                $table->dropColumn('metode_pembayaran');
            });
        }
    }
};
