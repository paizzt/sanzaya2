<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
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

        if (Schema::hasTable('logistic_reports') && !Schema::hasColumn('logistic_reports', 'warehouse_stock_id')) {
            Schema::table('logistic_reports', function (Blueprint $table) {
                $table->unsignedBigInteger('warehouse_stock_id')->nullable()->after('outlet_id')->index();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('logistic_reports') && Schema::hasColumn('logistic_reports', 'warehouse_stock_id')) {
            Schema::table('logistic_reports', function (Blueprint $table) {
                $table->dropColumn('warehouse_stock_id');
            });
        }

        Schema::dropIfExists('warehouse_stock_ins');
    }
};
