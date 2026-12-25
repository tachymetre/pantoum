<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Database\Factories\GuestbookEntryFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * What a visitor has left on the page of somebody.
 *
 * @property int $id
 * @property int $user_id
 * @property int $author_id
 * @property string $body
 * @property CarbonImmutable $created_at
 * @property-read User $host
 * @property-read User $author
 */
#[Fillable(['author_id', 'body'])]
class GuestbookEntry extends Model
{
    /** @use HasFactory<GuestbookEntryFactory> */
    use HasFactory;

    public const UPDATED_AT = null;

    /**
     * The one whose guestbook it is.
     *
     * @return BelongsTo<User, $this>
     */
    public function host(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['created_at' => 'immutable_datetime'];
    }
}
