<?php

namespace App\Http\Controllers;

use App\Models\Member;
use App\Models\PlanOption;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class MemberPlanController extends Controller
{
    public function index(Member $member)
    {
        return response()->json(
            DB::table('member_plan_terms')
                ->where('member_id', $member->id)
                ->orderByDesc('starts_on')
                ->get()
        );
    }

    public function store(Request $request, Member $member)
    {
        abort_unless($request->user()->role === 'owner', 403, 'Only the owner can assign a membership plan.');
        $data = $request->validate([
            'plan_option_id' => ['required', 'integer', 'exists:plan_options,id'],
            'previous_term_id' => ['present', 'nullable', 'in:null'],
            'start_date' => [
                Rule::requiredIf($request->input('previous_term_id') === null),
                'nullable',
                'date_format:Y-m-d',
            ],
            'expected_price' => ['required', 'numeric', 'decimal:0,2'],
        ]);

        return DB::transaction(function () use ($member, $data) {
            // Serialize assignments and renewals for this member.
            Member::lockForUpdate()->findOrFail($member->id);

            $latest = DB::table('member_plan_terms')
                ->where('member_id', $member->id)
                ->orderByDesc('starts_on')
                ->first();

            abort_if($latest !== null, 409, 'Use Request renewal in the customer list.');

            $plan = PlanOption::lockForUpdate()->findOrFail($data['plan_option_id']);

            abort_if($plan->price === null, 422, 'The owner must save a price first.');
            abort_if(
                number_format((float) $data['expected_price'], 2, '.', '') !== (string) $plan->price,
                409,
                'The plan price changed. Reload the form to see the new price.'
            );
            abort_if(
    $data['previous_term_id'] !== null,
    422,
    'For an existing membership, ask gym staff to submit a renewal request.'
);

            $start = CarbonImmutable::parse($data['start_date'], 'Asia/Kolkata');
            $today = CarbonImmutable::today('Asia/Kolkata');

            if ($latest) {
                $dayAfterExpiry = CarbonImmutable::parse($latest->valid_through, 'Asia/Kolkata')->addDay();
                $start = $today->max($dayAfterExpiry);
            } else {
                $start = CarbonImmutable::parse($data['start_date'], 'Asia/Kolkata');
            }

            $expiry = $start->addMonthsNoOverflow($plan->duration_months);
            $now = now();

            $id = DB::table('member_plan_terms')->insertGetId([
                'member_id' => $member->id,
                'plan_option_id' => $plan->id,
                'plan_name' => $plan->name,
                'description' => $plan->description,
                'duration_months' => $plan->duration_months,
                'price' => $plan->price,
                'starts_on' => $start->toDateString(),
                'valid_through' => $expiry->toDateString(),
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            return response()->json(
                DB::table('member_plan_terms')->find($id),
                201
            );
        });
    }
}