<?php

namespace App\Http\Controllers;

use App\Models\PlanOption;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;

class PlanOptionController extends Controller
{
    public function index(Request $request)
    {
        $options = PlanOption::query()->orderBy('duration_months');

        if ($request->user()->role !== 'owner') {
            $options->whereNotNull('price');
        }

       return response()->json(
        PlanOption::orderBy('duration_months')->get()
    );
    }

    public function updatePrice(Request $request, PlanOption $planOption)
    {
        abort_unless($request->user()->role === 'owner', 403);

        $data = $request->validate([
            'price' => ['required', 'numeric', 'decimal:0,2', 'between:0.01,99999999.99'],
        ]);

        $planOption->price = $data['price'];
        $planOption->save();

        return response()->json($planOption->fresh());
    }

    public function update(Request $request, PlanOption $planOption)
{
    abort_unless($request->user()->role === 'owner', 403);

    $data = $request->validate([
        'name' => ['required', 'string', 'max:255'],
        'description' => ['nullable', 'string', 'max:2000'],
        'price' => ['required', 'numeric', 'decimal:0,2', 'between:0.01,99999999.99'],
    ]);

    $planOption->name = $data['name'];
    $planOption->description = $data['description'] ?? null;
    $planOption->price = $data['price'];
    $planOption->save();

    return response()->json($planOption->fresh());
}

    public function preview(Request $request, PlanOption $planOption)
{
    abort_if($planOption->price === null, 422, 'The owner must set a price first.');

    $data = $request->validate([
        'start_date' => ['required', 'date_format:Y-m-d'],
    ]);

    $start = CarbonImmutable::parse($data['start_date'], 'Asia/Kolkata');
    $validThrough = $start->addMonthsNoOverflow($planOption->duration_months);

    return response()->json([
        'plan' => $planOption->name,
        'price' => $planOption->price,
        'starts_on' => $start->toDateString(),
        'valid_through' => $validThrough->toDateString(),
        'next_renewal_starts_on' => $validThrough->addDay()->toDateString(),
    ]);
}
}