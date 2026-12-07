<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GymCheckin extends Model
{
    protected $table = 'gym_checkins';

    public $timestamps = false;

    protected $fillable = ['member_id', 'checked_on'];
}