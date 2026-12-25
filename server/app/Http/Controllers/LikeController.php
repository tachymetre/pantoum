<?php

namespace App\Http\Controllers;

use App\Models\Like;
use App\Models\Post;
use Illuminate\Http\Request;

/**
 * Both actions can be repeated without harm, and answer with the current state.
 */
class LikeController
{
    /**
     * @return array{likes: int, liked: bool}
     */
    public function store(Request $request, Post $post): array
    {
        Like::query()->insertOrIgnore(['post_id' => $post->id, 'user_id' => $request->user()?->id]);

        return ['likes' => $post->likes()->count(), 'liked' => true];
    }

    /**
     * @return array{likes: int, liked: bool}
     */
    public function destroy(Request $request, Post $post): array
    {
        $post->likes()->where('user_id', $request->user()?->id)->delete();

        return ['likes' => $post->likes()->count(), 'liked' => false];
    }
}
