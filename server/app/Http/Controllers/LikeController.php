<?php

namespace App\Http\Controllers;

use App\Models\Like;
use App\Models\Notification;
use App\Models\Post;
use App\Models\User;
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
        /** @var User $user */
        $user = $request->user();

        if (Like::query()->insertOrIgnore(['post_id' => $post->id, 'user_id' => $user->id]) > 0) {
            Notification::aboutLike($post, $user);
        }

        return ['likes' => $post->likes()->count(), 'liked' => true];
    }

    /**
     * @return array{likes: int, liked: bool}
     */
    public function destroy(Request $request, Post $post): array
    {
        /** @var User $user */
        $user = $request->user();

        $post->likes()->where('user_id', $user->id)->delete();
        Notification::forgetLike($post, $user);

        return ['likes' => $post->likes()->count(), 'liked' => false];
    }
}
