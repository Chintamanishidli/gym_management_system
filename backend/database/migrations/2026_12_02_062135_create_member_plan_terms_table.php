<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
{
    Schema::create('member_plan_terms', function (Blueprint $table) {
        $table->id();
        $table->foreignId('member_id')->constrained()->cascadeOnDelete();
        $table->foreignId('plan_option_id')->constrained()->restrictOnDelete();

        $table->string('plan_name');
        $table->text('description')->nullable();
        $table->unsignedTinyInteger('duration_months');
        $table->decimal('price', 10, 2);

        $table->date('starts_on');
        $table->date('valid_through');
        $table->timestamps();

        $table->unique(['member_id', 'starts_on']);
    });
}

public function down(): void
{
    Schema::dropIfExists('member_plan_terms');
}
};
