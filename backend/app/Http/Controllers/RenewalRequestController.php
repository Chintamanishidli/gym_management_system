<?php

namespace App\Http\Controllers;

use App\Models\Member;
use App\Models\PlanOption;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RenewalRequestController extends Controller
{
    public function index(Request $request)
    {
        abort_unless($request->user()->role === 'owner', 403);

        $requests = DB::table('renewal_requests as r')
            ->join('members as m', 'm.id', '=', 'r.member_id')
            ->join('users as staff', 'staff.id', '=', 'r.requested_by')
            ->join('member_plan_terms as term', 'term.id', '=', 'r.previous_term_id')
            ->where('r.status', 'pending')
            ->orderBy('r.created_at')
            ->orderBy('r.id')
            ->get([
                'r.id',
                'r.member_id',
                'm.name as member_name',
                'staff.name as requested_by_name',
                'term.valid_through as current_expiry',
                'r.plan_name',
                'r.duration_months',
                'r.amount',
                'r.status',
                'r.created_at as requested_at',
            ]);

        return response()->json($requests);
    }
    public function store(Request $request, Member $member)
    {
        abort_unless($request->user()->role === 'staff', 403, 'Only gym staff can submit a renewal request.');
        $data = $request->validate([
            'previous_term_id' => ['required', 'integer'],
        ]);

        return DB::transaction(function () use ($request, $member, $data) {
            Member::lockForUpdate()->findOrFail($member->id);

            $term = DB::table('member_plan_terms')
                ->where('member_id', $member->id)
                ->where('id', $data['previous_term_id'])
                ->first();

            abort_unless($term, 422, 'Choose a membership belonging to this member.');

            $existing = DB::table('renewal_requests')
                ->where('previous_term_id', $term->id)
                ->first();

            if ($existing) {
                return response()->json($existing);
            }
            $todayInIndia = CarbonImmutable::today('Asia/Kolkata');
            $appTimezone = config('app.timezone', 'UTC');

            $dayStart = $todayInIndia->setTimezone($appTimezone);
            $dayEnd = $todayInIndia->addDay()->setTimezone($appTimezone);

            $alreadyHandledToday = DB::table('renewal_requests')
                ->where('member_id', $member->id)
                ->where(function ($query) use ($dayStart, $dayEnd) {
                    $query->where(function ($requested) use ($dayStart, $dayEnd) {
                        $requested->where('created_at', '>=', $dayStart)
                            ->where('created_at', '<', $dayEnd);
                    })->orWhere(function ($approved) use ($dayStart, $dayEnd) {
                        $approved->where('approved_at', '>=', $dayStart)
                            ->where('approved_at', '<', $dayEnd);
                    });
                })
                ->exists();

            abort_if(
                $alreadyHandledToday,
                409,
                'A renewal was already requested or approved for this member today. Try again tomorrow.'
            );

            $latestId = DB::table('member_plan_terms')
                ->where('member_id', $member->id)
                ->orderByDesc('starts_on')
                ->value('id');

            abort_if((int) $latestId !== (int) $term->id, 409, 'Refresh the customer list.');

            $plan = PlanOption::findOrFail($term->plan_option_id);
            abort_if($plan->price === null, 422, 'Set a price for this plan first.');

            $now = now();
            $id = DB::table('renewal_requests')->insertGetId([
                'member_id' => $member->id,
                'previous_term_id' => $term->id,
                'plan_option_id' => $plan->id,
                'requested_by' => $request->user()->id,
                'plan_name' => $plan->name,
                'description' => $plan->description,
                'duration_months' => $plan->duration_months,
                'amount' => $plan->price,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            return response()->json(DB::table('renewal_requests')->find($id), 201);
        });
    }

    public function approve(Request $request, Member $member, int $renewal)
    {
        abort_unless($request->user()->role === 'owner', 403);

        return DB::transaction(function () use ($request, $member, $renewal) {
            Member::lockForUpdate()->findOrFail($member->id);

            $query = DB::table('renewal_requests')
                ->where('member_id', $member->id)
                ->where('id', $renewal);

            $row = $query->lockForUpdate()->first();
            abort_unless($row, 404);

            if ($row->status === 'approved') {
                return response()->json($row);
            }

            $latest = DB::table('member_plan_terms')
                ->where('member_id', $member->id)
                ->orderByDesc('starts_on')
                ->first();

            abort_if(
                !$latest || (int) $latest->id !== (int) $row->previous_term_id,
                409,
                'Membership history changed. Review the member before approving.'
            );

            $zone = 'Asia/Kolkata';
            $afterExpiry = CarbonImmutable::parse($latest->valid_through, $zone)->addDay();
            $start = CarbonImmutable::today($zone)->max($afterExpiry);
            $now = now();

            $termId = DB::table('member_plan_terms')->insertGetId([
                'member_id' => $member->id,
                'plan_option_id' => $row->plan_option_id,
                'plan_name' => $row->plan_name,
                'description' => $row->description,
                'duration_months' => $row->duration_months,
                'price' => $row->amount,
                'starts_on' => $start->toDateString(),
                'valid_through' => $start->addMonthsNoOverflow($row->duration_months)->toDateString(),
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            $query->update([
                'status' => 'approved',
                'new_term_id' => $termId,
                'approved_by' => $request->user()->id,
                'approved_at' => $now,
                'updated_at' => $now,
            ]);

            return response()->json($query->first());
        });
    }

    public function recordPayment(Request $request, Member $member, int $renewal)
    {
        abort_unless($request->user()->role === 'owner', 403);

        $data = $request->validate([
            'payment_method' => ['required', 'in:cash,upi,card'],
            'payment_reference' => ['required', 'string', 'max:120'],
        ]);

        return DB::transaction(function () use ($request, $member, $renewal, $data) {
            $query = DB::table('renewal_requests')
                ->where('member_id', $member->id)
                ->where('id', $renewal);

            $row = $query->lockForUpdate()->first();
            abort_unless($row, 404);
            abort_unless($row->status === 'approved', 422, 'Approve the renewal first.');

            if ($row->payment_status !== 'paid') {
                $now = now();

                $query->update([
                    'payment_status' => 'paid',
                    'payment_method' => $data['payment_method'],
                    'payment_reference' => $data['payment_reference'],
                    'paid_by' => $request->user()->id,
                    'paid_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            return response()->json($query->first());
        });
    }
}
