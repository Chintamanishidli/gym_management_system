<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('staff_login_attendance', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->date('attendance_date');
            $table->unsignedBigInteger('first_login_timestamp');

            $table->unique(['attendance_date', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('staff_login_attendance');
    }
};