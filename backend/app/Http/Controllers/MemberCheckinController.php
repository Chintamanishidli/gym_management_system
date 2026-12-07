<?php

namespace App\Http\Controllers;

use App\Models\GymCheckin;
use App\Models\Member;
use Illuminate\Http\JsonResponse;

class MemberCheckinController extends Controller
{
    public function store(Member $member): JsonResponse
    {
        $checkin = GymCheckin::firstOrCreate([
            'member_id' => $member->id,
            'checked_on' => now('Asia/Kolkata')->toDateString(),
        ]);

        $created = $checkin->wasRecentlyCreated;
        $checkin->refresh();

        return response()->json([
            'message' => $created
                ? 'Check-in recorded.'
                : 'Already checked in today.',
            'member_id' => $checkin->member_id,
            'checked_on' => $checkin->checked_on,
            'checked_in_at' => $checkin->checked_in_at,
        ], $created ? 201 : 200);
    }
}