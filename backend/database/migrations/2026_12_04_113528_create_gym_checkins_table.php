<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{

public function up(): void
{
    Schema::create('gym_checkins', function (Blueprint $table) {
        $table->id();
        $table->foreignId('member_id')->constrained('members')->cascadeOnDelete();
        $table->date('checked_on')->index();
        $table->timestamp('checked_in_at')->useCurrent();

        $table->unique(['member_id', 'checked_on']);
    });
}

public function down(): void
{
    Schema::dropIfExists('gym_checkins');
}
};
