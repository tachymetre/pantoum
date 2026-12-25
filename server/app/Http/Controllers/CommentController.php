<?php

namespace App\Http\Controllers;

use App\Http\Resources\CommentResource;
use App\Http\Resources\ConversationResource;
use App\Models\Comment;
use App\Models\Notification;
use App\Models\Post;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class CommentController
{
    public function index(Request $request, Post $post): ConversationResource
    {
        $request->validate(['after' => ['nullable', 'integer', 'min:1']]);

        return new ConversationResource($post, $request->integer('after'));
    }

    public function store(Request $request, Post $post): JsonResponse
    {
        /** @var array{body: string} $input */
        $input = $request->validate(['body' => ['required', 'string', 'max:2000']], attributes: ['body' => 'comment']);
        /** @var User $user */
        $user = $request->user();

        $comment = $post->comments()->make($input);
        $comment->author()->associate($user);
        $comment->setRelation('post', $post)->save();

        Notification::aboutComment($comment);

        return (new CommentResource($comment))->response()->setStatusCode(201);
    }

    public function destroy(Comment $comment): Response
    {
        Gate::authorize('delete', $comment);

        $comment->delete();

        return response()->noContent();
    }
}
