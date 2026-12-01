<?php

use App\Http\Controllers\MemberController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;
use App\Http\Controllers\TrainingPlaneController;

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
        ]);

        $credentials['role'] = ['owner', 'staff'];

        if (!Auth::attempt($credentials)) {
            throw ValidationException::withMessages([
                'email' => 'The email or password is incorrect.',
            ]);
        }

        $request->session()->regenerate();

        return response()->json([
            'user' => $request->user()->only('name', 'email', 'role'),
        ]);
    })->middleware('throttle:10,1');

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
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    })->middleware('auth');

    Route::middleware(['auth', 'can:manage-members'])->group(function () {
        Route::get('/training-planes', [\App\Http\Controllers\TrainingPlaneController::class, 'index']);
        Route::get('/members', [MemberController::class, 'index']);
        Route::post('/members', [MemberController::class, 'store']);
        Route::put('/members/{member}', [MemberController::class, 'update']);
        Route::delete('/members/{member}', [MemberController::class, 'destroy']);
    });
});