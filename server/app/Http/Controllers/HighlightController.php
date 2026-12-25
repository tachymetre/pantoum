<?php

namespace App\Http\Controllers;

use App\Http\Resources\AuthorResource;
use App\Models\Post;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Support\Facades\Cache;

/**
 * What is going on at Pantoum: the tags with the most posts, the posts with the most likes, and the latest blasts.
 */
class HighlightController
{
    /**
     * @return array<string, mixed>
     */
    public function __invoke(): array
    {
        // Fresh for half a minute. After that, one request still gets the old answer while the new one is prepared.
        return Cache::flexible('highlights', [30, 300], fn () => [
            'tags' => Tag::query()
                ->has('posts')
                ->withCount('posts')
                ->orderByDesc('posts_count')
                ->orderBy('name')
                ->limit(12)
                ->get()
                ->map(fn (Tag $tag) => ['name' => $tag->name, 'slug' => $tag->slug])
                ->all(),
            'posts' => Post::query()
                ->has('likes')
                ->withCount('likes')
                ->orderByDesc('likes_count')
                ->orderByDesc('id')
                ->limit(5)
                ->get(['id', 'title'])
                ->map(fn (Post $post) => ['id' => $post->id, 'title' => $post->title, 'likes' => $post->likes_count])
                ->all(),
            'blasts' => User::query()
                ->whereNotNull('blast')
                ->orderByDesc('blast_at')
                ->limit(4)
                ->get()
                ->map(fn (User $user) => [
                    'text' => $user->blast,
                    'at' => $user->blast_at?->toIso8601ZuluString(),
                    'author' => (new AuthorResource($user))->resolve(),
                ])
                ->all(),
        ]);
    }
}
