<?php

namespace App\Http\Resources;

use App\Models\Comment;
use App\Models\Post;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A part of what people say about a post, from old to new.
 *
 * @property Post $resource
 */
class ConversationResource extends JsonResource
{
    private const int PER_PAGE = 20;

    /**
     * @param  int  $after  Continue after the comment with this id.
     */
    public function __construct(Post $post, private readonly int $after = 0)
    {
        parent::__construct($post);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $comments = $this->resource->comments()
            ->with('author:id,name,handle,avatar_emoji,avatar_color')
            ->where('id', '>', $this->after)
            ->orderBy('id')
            ->limit(self::PER_PAGE + 1)
            ->get()
            ->each(fn (Comment $comment) => $comment->setRelation('post', $this->resource));

        $page = $comments->take(self::PER_PAGE);

        return [
            'comments' => CommentResource::collection($page),
            'next' => $comments->count() > self::PER_PAGE ? $page->last()?->id : null,
        ];
    }
}
