<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('gym:create-owner', function () {
    $details = [
        'name' => $this->ask('Owner name'),
        'email' => $this->ask('Owner email'),
        'password' => $this->secret('Choose a password (8 to 72 characters)'),
    ];

    $validator = validator($details, [
        'name' => ['required', 'string', 'max:255'],
        'email' => ['required', 'email', 'max:255', 'unique:users,email'],
        'password' => ['required', 'string', 'min:8', 'max:72'],
    ]);

    if ($validator->fails()) {
        $this->error($validator->errors()->first());
        return 1;
    }

    if ($details['password'] !== $this->secret('Enter the password again')) {
        $this->error('The passwords did not match. Run the command again.');
        return 1;
    }

    $owner = new \App\Models\User();
    $owner->name = $details['name'];
    $owner->email = $details['email'];
    $owner->password = \Illuminate\Support\Facades\Hash::make($details['password']);
    $owner->role = 'owner';
    $owner->save();

    $this->info('Owner account created for ' . $owner->email);
})->purpose('Create a gym owner account');
