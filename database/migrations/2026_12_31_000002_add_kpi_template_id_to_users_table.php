<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('users') && !Schema::hasColumn('users', 'kpi_template_id')) {
            Schema::table('users', function (Blueprint $table) {
                $table->unsignedBigInteger('kpi_template_id')->nullable()->index();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('users') && Schema::hasColumn('users', 'kpi_template_id')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('kpi_template_id');
            });
        }
    }
};
