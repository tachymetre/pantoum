<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * Identified by post and user together, so nobody can like a post twice.
 *
 * @property int $post_id
 * @property int $user_id
 */
#[Fillable(['post_id', 'user_id'])]
class Like extends Model
{
    public const UPDATED_AT = null;

    public $incrementing = false;

    protected $primaryKey = null;
}
