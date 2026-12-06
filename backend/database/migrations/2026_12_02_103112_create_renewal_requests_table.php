<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
{
    Schema::create('renewal_requests', function (Blueprint $table) {
        $table->id();
        $table->foreignId('member_id')->constrained()->cascadeOnDelete();
        $table->foreignId('previous_term_id')->constrained('member_plan_terms');
        $table->foreignId('plan_option_id')->constrained();
        $table->foreignId('requested_by')->constrained('users');
        $table->foreignId('approved_by')->nullable()->constrained('users');
        $table->foreignId('paid_by')->nullable()->constrained('users');

        $table->string('plan_name');
        $table->text('description')->nullable();
        $table->unsignedTinyInteger('duration_months');
        $table->decimal('amount', 10, 2);
        $table->string('status')->default('pending');
        $table->string('payment_status')->default('pending');

        $table->foreignId('new_term_id')->nullable()->constrained('member_plan_terms');
        $table->timestamp('approved_at')->nullable();
        $table->string('payment_method')->nullable();
        $table->string('payment_reference')->nullable();
        $table->timestamp('paid_at')->nullable();
        $table->timestamps();

        // Two staff clicks for the same expiring term create one request.
        $table->unique('previous_term_id');
    });
}

public function down(): void
{
    Schema::dropIfExists('renewal_requests');
}
};
