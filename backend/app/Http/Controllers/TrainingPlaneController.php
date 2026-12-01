<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class TrainingPlaneController extends Controller
{
    public function index(): JsonResponse
    {
        $planes = DB::table('training_planes')
            ->orderBy('id')
            ->get(['id', 'name', 'movement', 'description', 'exercises']);

        return response()->json($planes);
    }
}
