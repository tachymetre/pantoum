<?php

namespace App\Http\Resources;

use App\Models\Post;
use App\Models\Tag;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A post in a list.
 *
 * @mixin Post
 */
class PostSummaryResource extends JsonResource
{
    private const int WORDS_PER_MINUTE = 230;

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'excerpt' => $this->excerpt,
            'minutes' => max(1, (int) round($this->words / self::WORDS_PER_MINUTE)),
            'publishedAt' => $this->created_at->toIso8601ZuluString(),
            'likes' => $this->likes_count,
            'liked' => $this->liked,
            'comments' => $this->comments_count,
            'tags' => $this->tags->map(fn (Tag $tag) => ['name' => $tag->name, 'slug' => $tag->slug]),
            'author' => new AuthorResource($this->author),
            'cover' => $this->cover === null ? null : new PictureResource($this->cover),
            'theme' => $this->theme,
        ];
    }
}
