<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('finance_transactions')) {
            Schema::create('finance_transactions', function (Blueprint $table) {
                $table->id();
                $table->string('type', 20)->index(); // 'income' | 'expense'
                $table->date('transaction_date')->index();
                $table->unsignedBigInteger('company_id')->nullable()->index();
                $table->string('category', 120)->nullable()->index();
                $table->text('description');
                $table->decimal('amount', 18, 2)->default(0);
                $table->string('payment_method', 80)->nullable()->index();
                $table->string('account_name', 120)->nullable();
                $table->string('reference_no', 120)->nullable()->index();
                $table->text('attachment_path')->nullable();
                $table->string('attachment_name', 255)->nullable();
                $table->unsignedBigInteger('created_by')->nullable()->index();
                $table->timestamps();

                $table->index(['type', 'transaction_date']);
                $table->index(['type', 'company_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('finance_transactions');
    }
};
