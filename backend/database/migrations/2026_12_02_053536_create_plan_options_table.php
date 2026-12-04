<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('plan_options', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->unsignedTinyInteger('duration_months')->unique();
            $table->decimal('price', 10, 2)->nullable();
            $table->timestamps();
        });

        $now = now();

        foreach ([1 => '1 Month', 3 => '3 Months', 6 => '6 Months', 12 => '1 Year'] as $months => $name) {
            DB::table('plan_options')->insert([
                'name' => $name,
                'duration_months' => $months,
                'price' => null,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('plan_options');
    }
};