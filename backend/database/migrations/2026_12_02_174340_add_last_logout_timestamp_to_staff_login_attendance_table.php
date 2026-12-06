<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('staff_login_attendance', function (Blueprint $table) {
            $table->unsignedBigInteger('first_login_timestamp')->nullable()->change();
            $table->unsignedBigInteger('last_logout_timestamp')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('staff_login_attendance', function (Blueprint $table) {
            $table->dropColumn('last_logout_timestamp');
        });
    }
};