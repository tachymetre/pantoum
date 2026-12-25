<?php

namespace App\Models;

use App\Support\PictureMaker;
use Carbon\CarbonImmutable;
use Database\Factories\PictureFactory;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Facades\Storage;

/**
 * @property int $id
 * @property int $user_id
 * @property string $folder
 * @property int $width
 * @property int $height
 * @property bool $is_animated
 * @property string $placeholder
 * @property CarbonImmutable $created_at
 */
#[Fillable(['folder', 'width', 'height', 'is_animated', 'placeholder'])]
class Picture extends Model
{
    /** @use HasFactory<PictureFactory> */
    use HasFactory;

    use Prunable;

    public const UPDATED_AT = null;

    protected static function booted(): void
    {
        static::deleted(fn (Picture $picture) => self::disk()->deleteDirectory($picture->folder));
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public static function disk(): Filesystem
    {
        return Storage::disk('pictures');
    }

    /**
     * @return BelongsToMany<Post, $this>
     */
    public function posts(): BelongsToMany
    {
        return $this->belongsToMany(Post::class);
    }

    /**
     * The users who show it on their page.
     *
     * @return BelongsToMany<User, $this>
     */
    public function pages(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'page_picture');
    }

    /**
     * Whether somebody may use these pictures. Nobody can use those of others, or find out which ones there are.
     *
     * @param  list<int>  $ids
     */
    public static function areAllOf(?User $user, array $ids): bool
    {
        return self::query()->whereKey($ids)->where('user_id', $user?->id)->count() === count($ids);
    }

    public function url(string $file): string
    {
        return Storage::disk('pictures')->url($this->folder.'/'.$file);
    }

    /**
     * The address of every size, for the browser to choose from.
     */
    public function srcset(): string
    {
        $sizes = array_map(fn (int $width) => $this->url($width.'.webp').' '.$width.'w', PictureMaker::widths($this->width));

        return implode(', ', $sizes);
    }

    /**
     * Pictures that nobody uses. They may still be in a draft on the computer of their author, so this takes some time.
     *
     * @return Builder<Picture>
     */
    public function prunable(): Builder
    {
        return self::query()
            ->whereDoesntHave('posts')
            ->whereDoesntHave('pages')
            ->where('created_at', '<', now()->subMonth());
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['is_animated' => 'boolean', 'created_at' => 'immutable_datetime'];
    }
}
