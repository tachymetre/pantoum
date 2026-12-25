<?php

namespace App\Policies;

use App\Models\Comment;
use App\Models\User;

class CommentPolicy
{
    /**
     * People can take back what they said, and keep order below their own posts.
     */
    public function delete(User $user, Comment $comment): bool
    {
        return $comment->user_id === $user->id || $comment->post->user_id === $user->id;
    }
}
