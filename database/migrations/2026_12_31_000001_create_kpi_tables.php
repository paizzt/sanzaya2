<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('kpi_templates')) {
            Schema::create('kpi_templates', function (Blueprint $table) {
                $table->id();
                $table->string('code', 120)->unique();
                $table->string('division', 120)->index();
                $table->string('position_name', 180);
                $table->string('sheet_label', 120)->nullable();
                $table->string('default_employees', 255)->nullable();
                $table->text('description')->nullable();
                $table->unsignedInteger('sort_order')->default(0);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('kpi_template_items')) {
            Schema::create('kpi_template_items', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('kpi_template_id')->index();
                $table->unsignedInteger('sort_order')->default(1);
                $table->string('indicator', 500);
                $table->text('definition')->nullable();
                $table->decimal('weight', 6, 2)->default(0);
                $table->decimal('target_value', 18, 2)->default(0);
                $table->string('target_label', 100)->nullable();
                $table->string('unit_type', 20)->default('percent');
                $table->text('formula_text')->nullable();
                $table->string('calc_type', 40)->default('standard');
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('kpi_assessments')) {
            Schema::create('kpi_assessments', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('kpi_template_id')->nullable()->index();
                $table->string('division', 120)->index();
                $table->string('position_name', 180);
                $table->unsignedBigInteger('user_id')->nullable()->index();
                $table->string('employee_name', 180);
                $table->unsignedTinyInteger('month');
                $table->unsignedSmallInteger('year');
                $table->string('status', 20)->default('draft');
                $table->decimal('total_weight', 6, 2)->default(0);
                $table->decimal('total_score', 8, 2)->default(0);
                $table->string('grade', 60)->nullable();
                $table->text('notes')->nullable();
                $table->unsignedBigInteger('evaluated_by')->nullable();
                $table->timestamp('evaluated_at')->nullable();
                $table->timestamps();

                $table->index(['year', 'month']);
            });
        }

        if (!Schema::hasTable('kpi_assessment_items')) {
            Schema::create('kpi_assessment_items', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('kpi_assessment_id')->index();
                $table->unsignedInteger('sort_order')->default(1);
                $table->string('indicator', 500);
                $table->text('definition')->nullable();
                $table->decimal('weight', 6, 2)->default(0);
                $table->decimal('target_value', 18, 2)->default(0);
                $table->string('target_label', 100)->nullable();
                $table->string('unit_type', 20)->default('percent');
                $table->decimal('realization_value', 18, 2)->nullable();
                $table->text('formula_text')->nullable();
                $table->string('calc_type', 40)->default('standard');
                $table->decimal('score', 8, 2)->default(0);
                $table->decimal('weighted_score', 8, 2)->default(0);
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('kpi_assessment_items');
        Schema::dropIfExists('kpi_assessments');
        Schema::dropIfExists('kpi_template_items');
        Schema::dropIfExists('kpi_templates');
    }
};
