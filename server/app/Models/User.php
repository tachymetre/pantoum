<?php

namespace App\Models;

use App\Support\Boxes;
use Carbon\CarbonImmutable;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property string $name
 * @property string $handle
 * @property string $email
 * @property string $avatar_emoji
 * @property string $avatar_color
 * @property string|null $bio
 * @property array<string, string>|null $theme
 * @property string|null $blast
 * @property CarbonImmutable|null $blast_at
 * @property Columns|null $boxes
 * @property CarbonImmutable $created_at
 * @property-read Collection<int, Picture> $pagePictures
 *
 * @phpstan-import-type Columns from Boxes
 */
#[Fillable(['name', 'email', 'password', 'bio'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory;

    private const array AVATAR_EMOJI = ['🦊', '🐼', '🐸', '🦉', '🐙', '🦋', '🐢', '🦄', '🐳', '🐝', '🌵', '🍄'];

    private const array AVATAR_COLORS = ['#ffd6a5', '#fdffb6', '#caffbf', '#9bf6ff', '#a0c4ff', '#bdb2ff', '#ffc6ff'];

    /**
     * New users have not said anything about themselves yet.
     *
     * @var array<string, null>
     */
    protected $attributes = ['bio' => null, 'theme' => null, 'blast' => null, 'blast_at' => null, 'boxes' => null];

    protected static function booted(): void
    {
        static::creating(function (User $user): void {
            $user->handle ??= self::freeHandle($user->name);
            $user->avatar_emoji ??= collect(self::AVATAR_EMOJI)->random();
            $user->avatar_color ??= collect(self::AVATAR_COLORS)->random();
        });
    }

    /**
     * @return HasMany<Post, $this>
     */
    public function posts(): HasMany
    {
        return $this->hasMany(Post::class);
    }

    /**
     * @return HasMany<Picture, $this>
     */
    public function pictures(): HasMany
    {
        return $this->hasMany(Picture::class);
    }

    /**
     * The pictures in the boxes on the page of the user.
     *
     * @return BelongsToMany<Picture, $this>
     */
    public function pagePictures(): BelongsToMany
    {
        return $this->belongsToMany(Picture::class, 'page_picture');
    }

    /**
     * What guests have written on the page of the user.
     *
     * @return HasMany<GuestbookEntry, $this>
     */
    public function guestbook(): HasMany
    {
        return $this->hasMany(GuestbookEntry::class);
    }

    /**
     * Whether a certain kind of box is on the page of the user.
     */
    public function hasBox(string $kind): bool
    {
        return Boxes::has($kind, $this->boxes ?? Boxes::USUAL);
    }

    /**
     * Whom the user has added as a friend.
     *
     * @return HasMany<Friendship, $this>
     */
    public function friendships(): HasMany
    {
        return $this->hasMany(Friendship::class);
    }

    public function hasFriend(User $user): bool
    {
        return $this->friendships()->where('friend_id', $user->id)->exists();
    }

    /**
     * @return HasMany<Notification, $this>
     */
    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class);
    }

    /**
     * Turns a name into the part of the web address that nobody else has: "Kate Hill" → "kate-hill", "kate-hill-2", …
     */
    private static function freeHandle(string $name): string
    {
        $base = Str::limit(Str::slug($name), 30, '') ?: 'writer';
        $taken = self::query()->where('handle', $base)->orWhereLike('handle', $base.'-%')->pluck('handle')->flip();

        for ($handle = $base, $n = 2; $taken->has($handle); $n++) {
            $handle = $base.'-'.$n;
        }

        return $handle;
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['password' => 'hashed', 'theme' => 'array', 'boxes' => 'array', 'blast_at' => 'immutable_datetime'];
    }
}
