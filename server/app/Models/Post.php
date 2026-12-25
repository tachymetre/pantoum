<?php

namespace App\Models;

use App\Support\Document;
use App\Support\Search;
use Carbon\CarbonImmutable;
use Database\Factories\PostFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property int $user_id
 * @property string $title
 * @property Document $body
 * @property string $excerpt
 * @property int $words
 * @property int|null $cover_id
 * @property array<string, string>|null $theme
 * @property CarbonImmutable $created_at
 * @property int $likes_count
 * @property bool $liked
 * @property int $comments_count
 * @property-read User $author
 * @property-read Collection<int, Tag> $tags
 * @property-read Collection<int, Picture> $pictures
 * @property-read Picture|null $cover
 */
#[Fillable(['title', 'body', 'theme'])]
class Post extends Model
{
    /** @use HasFactory<PostFactory> */
    use HasFactory;

    protected static function booted(): void
    {
        static::saving(function (Post $post): void {
            $text = Str::squish($post->body->text());

            $post->excerpt = self::shorten(Str::squish($post->body->prose()));
            $post->words = $text === '' ? 0 : substr_count($text, ' ') + 1;
            $post->search = Search::fold($post->title.' '.$text.' '.$post->body->captions());
            $post->cover_id = $post->body->pictures()[0] ?? null;
        });

        static::saved(function (Post $post): void {
            $post->pictures()->sync($post->body->pictures());
        });
    }

    /**
     * Ends in the middle of a sentence, but never with "word.…".
     */
    private static function shorten(string $text): string
    {
        $short = Str::limit($text, 200, '', preserveWords: true);

        return $short === $text ? $text : rtrim($short, ' .,;:!?-–—').'…';
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * @return HasMany<Like, $this>
     */
    public function likes(): HasMany
    {
        return $this->hasMany(Like::class);
    }

    /**
     * @return HasMany<Comment, $this>
     */
    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    /**
     * @return BelongsToMany<Tag, $this>
     */
    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class)->orderBy('name');
    }

    /**
     * @return BelongsToMany<Picture, $this>
     */
    public function pictures(): BelongsToMany
    {
        return $this->belongsToMany(Picture::class);
    }

    /**
     * The first picture stands for the whole post.
     *
     * @return BelongsTo<Picture, $this>
     */
    public function cover(): BelongsTo
    {
        return $this->belongsTo(Picture::class);
    }

    /**
     * Adds what is shown along with every post: author, tags, likes, and whether the reader is among those who like it.
     *
     * @param  Builder<Post>  $query
     */
    #[Scope]
    protected function withDetailsFor(Builder $query, ?User $reader): void
    {
        $query
            ->with(['author:id,name,handle,avatar_emoji,avatar_color', 'tags:id,name,slug', 'cover'])
            ->withCount(['likes', 'comments'])
            ->withExists(['likes as liked' => fn (Builder $likes) => $likes->where('user_id', $reader?->id)]);
    }

    /**
     * Keeps the posts of an author. The database can go straight to them, no matter how many others there are.
     *
     * @param  Builder<Post>  $query
     */
    #[Scope]
    protected function by(Builder $query, string $handle): void
    {
        $query->where('user_id', User::query()->select('id')->where('handle', $handle));
    }

    /**
     * Keeps the posts of everybody whom a user has added as a friend.
     *
     * @param  Builder<Post>  $query
     */
    #[Scope]
    protected function byFriendsOf(Builder $query, User $user): void
    {
        $query->whereIn('user_id', $user->friendships()->select('friend_id'));
    }

    /**
     * Keeps the posts with a tag, in the same way.
     *
     * @param  Builder<Post>  $query
     */
    #[Scope]
    protected function about(Builder $query, string $slug): void
    {
        $query->whereIn('posts.id', DB::table('post_tag')
            ->select('post_id')
            ->where('tag_id', Tag::query()->select('id')->where('slug', $slug)));
    }

    /**
     * Keeps the posts that contain every word of the search, in the title, in the text or as a tag.
     *
     * @param  Builder<Post>  $query
     */
    #[Scope]
    protected function matching(Builder $query, string $search): void
    {
        foreach (Search::words($search) as $word) {
            $pattern = '%'.strtr($word, ['!' => '!!', '%' => '!%', '_' => '!_']).'%';

            $query->where(fn (Builder $either) => $either
                ->whereRaw("search like ? escape '!'", [$pattern])
                ->orWhereRelation('tags', 'slug', $word));
        }
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['body' => Document::class, 'theme' => 'array', 'liked' => 'boolean'];
    }
}
