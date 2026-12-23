<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('marketing_areas') && !Schema::hasColumn('marketing_areas', 'province')) {
            Schema::table('marketing_areas', function (Blueprint $table) {
                $table->string('province', 120)->nullable()->after('name')->index();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('marketing_areas') && Schema::hasColumn('marketing_areas', 'province')) {
            Schema::table('marketing_areas', function (Blueprint $table) {
                $table->dropColumn('province');
            });
        }
    }
};
