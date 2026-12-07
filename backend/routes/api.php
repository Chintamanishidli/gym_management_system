<?php

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use App\Http\Controllers\MemberController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;
use App\Http\Controllers\TrainingPlaneController;
use App\Http\Controllers\PlanOptionController;
use App\Http\Controllers\MemberPlanController;
use App\Http\Controllers\RenewalRequestController;
use App\Http\Controllers\MemberCheckinController;

Route::middleware('web')->group(function () {
    Route::get('/session', function (Request $request) {
        $user = $request->user();

        return response()->json([
            'user' => $user && in_array($user->role, ['owner', 'staff'], true)
                ? $user->only('name', 'email', 'role')
                : null,
        ])->header('Cache-Control', 'no-store');
    });

    Route::post('/login', function (Request $request) {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'role' => ['required', 'in:owner,staff'],
        ]);

        $credentials['role'] = ['owner', 'staff'];

        if (!Auth::attempt($credentials)) {
            throw ValidationException::withMessages([
                'email' => 'The email or password is incorrect.',
            ]);
        }

        $request->session()->regenerate();

        $user = $request->user();

        if ($user->role === 'staff') {
            $now = CarbonImmutable::now('Asia/Kolkata');
            $key = [
                'user_id' => $user->id,
                'attendance_date' => $now->toDateString(),
            ];

            DB::transaction(function () use ($key, $now) {
                DB::table('staff_login_attendance')->insertOrIgnore(
                    $key + ['first_login_timestamp' => $now->timestamp]
                );

                DB::table('staff_login_attendance')
                    ->where($key)
                    ->whereNull('first_login_timestamp')
                    ->update(['first_login_timestamp' => $now->timestamp]);
            });
        }

        return response()->json([
            'user' => $request->user()->only('name', 'email', 'role'),
        ]);
    })->middleware('throttle:10,1');

    Route::get('/staff', function (Request $request) {
        abort_unless($request->user()->role === 'owner', 403);

        $today = CarbonImmutable::today('Asia/Kolkata')->toDateString();

        $staff = DB::table('users as u')
            ->leftJoin('staff_login_attendance as a', function ($join) use ($today) {
                $join->on('a.user_id', '=', 'u.id')
                    ->where('a.attendance_date', '=', $today);
            })
            ->where('u.role', 'staff')
            ->orderBy('u.name')
            ->orderBy('u.id')
            ->get([
                'u.id',
                'u.name',
                'u.email',
                'a.first_login_timestamp',
                'a.last_logout_timestamp',
            ]);

        return response()->json([
            'date' => $today,
            'total' => $staff->count(),
            'staff' => $staff,
        ])->header('Cache-Control', 'no-store');
    })->middleware('auth');

    Route::post('/staff', function (Request $request) {
        abort_unless($request->user()->role === 'owner', 403);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'max:72'],
        ]);

        $staff = new \App\Models\User();
        $staff->name = $data['name'];
        $staff->email = $data['email'];
        $staff->password = \Illuminate\Support\Facades\Hash::make($data['password']);
        $staff->role = 'staff';
        $staff->save();

        return response()->json(['message' => 'Staff account created.'], 201);
    })->middleware('auth');

    Route::post('/logout', function (Request $request) {
        $user = $request->user();

        if ($user->role === 'staff') {
            $now = CarbonImmutable::now('Asia/Kolkata');

            DB::table('staff_login_attendance')->upsert(
                [[
                    'user_id' => $user->id,
                    'attendance_date' => $now->toDateString(),
                    'last_logout_timestamp' => $now->timestamp,
                ]],
                ['attendance_date', 'user_id'],
                ['last_logout_timestamp']
            );
        }
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    })->middleware('auth');

    Route::get('/checkins/today', function () {
        $today = now('Asia/Kolkata')->toDateString();

        $arrivals = \Illuminate\Support\Facades\DB::table('gym_checkins')
        ->where('checked_on', $today)
        ->pluck('checked_in_at', 'member_id');

        return response()->json((object) $arrivals->all())
        ->header('Cache-Control', 'no-store');
    });

    Route::get('/member-plans/current', function () {
    $today = now('Asia/Kolkata')->toDateString();

    $plans = \Illuminate\Support\Facades\DB::table('member_plan_terms')
        ->where('starts_on', '<=', $today)
        ->where('valid_through', '>=', $today)
        ->orderByDesc('starts_on')
        ->get([
            'id',
            'member_id',
            'plan_name',
            'duration_months',
            'price',
            'starts_on',
            'valid_through',
        ])
        ->unique('member_id')
        ->keyBy('member_id');

    return response()->json((object) $plans->all())
        ->header('Cache-Control', 'no-store');
});

    Route::middleware(['auth', 'can:manage-members'])->group(function () {
        Route::get('/owner/dashboard', function (Request $request) {
            abort_unless($request->user()->role === 'owner', 403);

            $today = \Carbon\CarbonImmutable::today('Asia/Kolkata');
            $day = $today->toDateString();

            $memberAttendance = DB::table('gym_checkins as checkins')
    ->join('members', 'members.id', '=', 'checkins.member_id')
    ->where('checkins.checked_on', $day)
    ->orderBy('checkins.checked_in_at')
    ->orderBy('members.id')
    ->select('members.id', 'members.name')
    ->selectRaw('UNIX_TIMESTAMP(checkins.checked_in_at) as arrival_timestamp')
    ->get()
    ->map(function ($row) {
        return [
            'id' => $row->id,
            'name' => $row->name,
            'first_seen_at' => \Carbon\CarbonImmutable::createFromTimestamp(
                (int) $row->arrival_timestamp,
                'Asia/Kolkata'
            )->toIso8601String(),
        ];
    });

            $activeTerms = \Illuminate\Support\Facades\DB::table('member_plan_terms')
                ->where('starts_on', '<=', $day)
                ->where('valid_through', '>=', $day);

            $activeMembers = (clone $activeTerms)
                ->distinct()
                ->count('member_id');

            $expiringSoon = (clone $activeTerms)
                ->where('valid_through', '<', $today->addDays(7)->toDateString())
                ->whereNotExists(function ($query) {
                    $query->selectRaw('1')
                        ->from('member_plan_terms as next_term')
                        ->whereColumn('next_term.member_id', 'member_plan_terms.member_id')
                        ->whereColumn('next_term.starts_on', '>', 'member_plan_terms.valid_through');
                })
                ->distinct()
                ->count('member_id');

            $staffAttendance = DB::table('staff_login_attendance as attendance')
                ->join('users', 'users.id', '=', 'attendance.user_id')
                ->where('attendance.attendance_date', $day)
                ->orderBy('attendance.first_login_timestamp')
                ->get([
                    'users.id',
                    'users.name',
                    'attendance.first_login_timestamp',
                ])
                ->map(function ($row) {
                    return [
                        'id' => $row->id,
                        'name' => $row->name,
                        'first_seen_at' => CarbonImmutable::createFromTimestamp(
                            (int) $row->first_login_timestamp,
                            'Asia/Kolkata'
                        )->toIso8601String(),
                    ];
                });
                return response()->json([
                    'summary' => [
                        'active_members' => $activeMembers,
                        'expiring_soon' => $expiringSoon,
                        'member_checkins_today' => DB::table('gym_checkins')
                        ->where('checked_on', $day)
                        ->distinct()
                        ->count('member_id'),
                        'staff_logins_today' => $staffAttendance->count(),
                    ],
                'member_attendance' => $memberAttendance->values()->all(),
                'staff_attendance' => $staffAttendance,
            ]);
        });

        Route::get('/training-planes', [\App\Http\Controllers\TrainingPlaneController::class, 'index']);
        Route::get('/members', [MemberController::class, 'index']);
        Route::post('/members', [MemberController::class, 'store']);
        Route::put('/members/{member}', [MemberController::class, 'update']);
        Route::delete('/members/{member}', [MemberController::class, 'destroy']);
        Route::get('/plan-options', [PlanOptionController::class, 'index']);
        Route::patch('/plan-options/{planOption}/price', [PlanOptionController::class, 'updatePrice']);
        Route::patch('/plan-options/{planOption}', [PlanOptionController::class, 'update']);
        Route::get('/plan-options/{planOption}/preview', [PlanOptionController::class, 'preview']);
        Route::get('/members/{member}/plan-terms', [MemberPlanController::class, 'index']);
        Route::get('/renewal-requests', [RenewalRequestController::class, 'index']);
        Route::post('/members/{member}/plan-terms', [MemberPlanController::class, 'store']);
        Route::post('/members/{member}/renewal-requests', [RenewalRequestController::class, 'store']);
        Route::post('/members/{member}/renewal-requests/{renewal}/approve', [RenewalRequestController::class, 'approve']);
        Route::post('/members/{member}/renewal-requests/{renewal}/payment', [RenewalRequestController::class, 'recordPayment']);
        Route::post('/members/{member}/checkin', [MemberCheckinController::class, 'store']);
    });
});
