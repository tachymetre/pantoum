<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Tells an author that somebody likes a post, has commented on it, has written in the guestbook, or is a new friend.
 *
 * @property int $id
 * @property int|null $comment_id
 * @property int|null $guestbook_entry_id
 * @property int|null $friendship_id
 * @property CarbonImmutable $created_at
 * @property CarbonImmutable|null $read_at
 * @property-read User $actor
 * @property-read Post|null $post
 * @property-read Comment|null $comment
 * @property-read GuestbookEntry|null $guestbookEntry
 */
#[Fillable(['user_id', 'actor_id', 'post_id', 'comment_id', 'guestbook_entry_id', 'friendship_id'])]
class Notification extends Model
{
    public const UPDATED_AT = null;

    /**
     * Nobody needs to be told what they have done themselves, or the same thing twice.
     */
    public static function aboutLike(Post $post, User $actor): void
    {
        if ($post->user_id !== $actor->id) {
            self::firstOrCreate(self::like($post, $actor));
        }
    }

    public static function forgetLike(Post $post, User $actor): void
    {
        self::query()->where(self::like($post, $actor))->delete();
    }

    public static function aboutComment(Comment $comment): void
    {
        if ($comment->post->user_id !== $comment->user_id) {
            self::create([
                'user_id' => $comment->post->user_id,
                'actor_id' => $comment->user_id,
                'post_id' => $comment->post_id,
                'comment_id' => $comment->id,
            ]);
        }
    }

    public static function aboutGuestbookEntry(GuestbookEntry $entry): void
    {
        if ($entry->user_id !== $entry->author_id) {
            self::create([
                'user_id' => $entry->user_id,
                'actor_id' => $entry->author_id,
                'guestbook_entry_id' => $entry->id,
            ]);
        }
    }

    public static function aboutFriendship(Friendship $friendship): void
    {
        self::create([
            'user_id' => $friendship->friend_id,
            'actor_id' => $friendship->user_id,
            'friendship_id' => $friendship->id,
        ]);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    /**
     * @return BelongsTo<Post, $this>
     */
    public function post(): BelongsTo
    {
        return $this->belongsTo(Post::class);
    }

    /**
     * @return BelongsTo<Comment, $this>
     */
    public function comment(): BelongsTo
    {
        return $this->belongsTo(Comment::class);
    }

    /**
     * @return BelongsTo<GuestbookEntry, $this>
     */
    public function guestbookEntry(): BelongsTo
    {
        return $this->belongsTo(GuestbookEntry::class);
    }

    /**
     * @return 'comment'|'friend'|'guestbook'|'like'
     */
    public function about(): string
    {
        return match (true) {
            $this->comment_id !== null => 'comment',
            $this->guestbook_entry_id !== null => 'guestbook',
            $this->friendship_id !== null => 'friend',
            default => 'like',
        };
    }

    /**
     * What the actor has written, if this is about something written.
     */
    public function message(): ?string
    {
        return $this->comment->body ?? $this->guestbookEntry?->body;
    }

    /**
     * @return array{user_id: int, actor_id: int, post_id: int, comment_id: null}
     */
    private static function like(Post $post, User $actor): array
    {
        return ['user_id' => $post->user_id, 'actor_id' => $actor->id, 'post_id' => $post->id, 'comment_id' => null];
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['read_at' => 'immutable_datetime'];
    }
}
