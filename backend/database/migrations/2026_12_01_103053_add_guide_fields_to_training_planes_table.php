<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('training_planes', function (Blueprint $table) {
            $table->string('name')->unique();
            $table->string('movement');
            $table->text('description');
            $table->text('exercises');
        });

        DB::table('training_planes')->insert([
            [
                'name' => 'Sagittal',
                'movement' => 'Forward and backward',
                'description' => 'During a squat, your hips and knees bend as you lower and straighten as you stand.',
                'exercises' => 'Squats, deadlifts, forward lunges and biceps curls.',
            ],
            [
                'name' => 'Frontal',
                'movement' => 'Side to side',
                'description' => 'During a lateral raise, your arms move out to your sides and back toward your body.',
                'exercises' => 'Lateral raises, lateral lunges and banded lateral walks.',
            ],
            [
                'name' => 'Transverse',
                'movement' => 'Rotation',
                'description' => 'During a standing cable rotation, your torso turns around a vertical axis.',
                'exercises' => 'Cable rotations, Russian twists and rotational medicine-ball throws.',
            ],
        ]);
    }

    public function down(): void
    {
        DB::table('training_planes')
            ->whereIn('name', ['Sagittal', 'Frontal', 'Transverse'])
            ->delete();

        Schema::table('training_planes', function (Blueprint $table) {
            $table->dropUnique(['name']);
            $table->dropColumn(['name', 'movement', 'description', 'exercises']);
        });
    }
};