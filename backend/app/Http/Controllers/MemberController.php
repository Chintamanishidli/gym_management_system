<?php

namespace App\Http\Controllers;

use App\Models\Member;
use Illuminate\Http\Request;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class MemberController extends Controller
{
    public function index()
{
    $members = Member::orderBy('id')->get();
    $zone = 'Asia/Kolkata';
    $today = CarbonImmutable::today($zone)->toDateString();

    $termsByMember = DB::table('member_plan_terms')
        ->whereIn('member_id', $members->modelKeys())
        ->orderBy('starts_on')
       ->get([
    'id',          // Membership term ID used by the renewal button
    'member_id',
    'plan_name',
    'duration_months',
    'starts_on',
    'valid_through',
])
        ->groupBy('member_id');

        $renewalsByMember = DB::table('renewal_requests')
    ->leftJoin('member_plan_terms as renewed', 'renewed.id', '=', 'renewal_requests.new_term_id')
    ->whereIn('renewal_requests.member_id', $members->modelKeys())
    ->orderByDesc('renewal_requests.id')
    ->get([
        'renewal_requests.id',
        'renewal_requests.member_id',
        'renewal_requests.status',
        'renewal_requests.payment_status',
        'renewal_requests.amount',
        'renewal_requests.payment_method',
        'renewal_requests.payment_reference',
        'renewal_requests.paid_at',
        'renewed.starts_on as renewal_starts_on',
    ])
    ->groupBy('member_id');

    foreach ($members as $member) {
        $terms = $termsByMember->get($member->id, collect());
        $member->latest_term_id = $terms->last()?->id;
        $member->renewals = $renewalsByMember->get($member->id, collect())->values();

        $active = $terms->first(fn ($term) =>
            $term->starts_on <= $today && $term->valid_through >= $today
        );

        $upcoming = $terms->first(fn ($term) => $term->starts_on > $today);
        $display = $active ?? $upcoming ?? $terms->last();

        $member->membership = null;

        if (!$display) {
            continue;
        }

        $latest = $terms->last();
        $dayAfterExpiry = CarbonImmutable::parse($latest->valid_through, $zone)
            ->addDay()
            ->toDateString();

        $member->membership = [
            'plan_name' => $display->plan_name,
            'duration_months' => $display->duration_months,
            'valid_through' => $display->valid_through,
            'status' => $active ? 'Active' : ($upcoming ? 'Upcoming' : 'Expired'),
            'renewal_date' => max($today, $dayAfterExpiry),
            'next_booked_term' => $active && $upcoming ? [
                'plan_name' => $upcoming->plan_name,
                'starts_on' => $upcoming->starts_on,
            ] : null,
        ];
    }

    return response()->json($members);
}

    public function store(Request $request)
    {
        $member = Member::create($this->validatedDetails($request));

        return response()->json($member, 201);
    }

    public function update(Request $request, Member $member)
    {
        $member->update($this->validatedDetails($request));

        return response()->json($member);
    }

    public function destroy(Member $member)
{
    abort_unless(request()->user()->role === 'owner', 403);

    $member->delete();

    return response()->noContent();
}

    private function validatedDetails(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:255'],
        ]);
    }
}
