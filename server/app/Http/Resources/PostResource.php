<?php

namespace App\Http\Resources;

use App\Models\Post;
use Illuminate\Http\Request;

/**
 * A post on its own page.
 *
 * @property Post $resource
 *
 * @mixin Post
 */
class PostResource extends PostSummaryResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...parent::toArray($request),
            'body' => $this->body,
            'pictures' => PictureResource::collection($this->pictures),
            // Most conversations are short, so this saves readers another request.
            'conversation' => new ConversationResource($this->resource),
            'mine' => $this->user_id === $request->user()?->id,
            'isByFriend' => $request->user()?->hasFriend($this->author) ?? false,
            'older' => $this->neighbour('<', 'desc'),
            'newer' => $this->neighbour('>', 'asc'),
        ];
    }

    /**
     * The next post of the same author in one direction.
     *
     * @param  'asc'|'desc'  $direction
     */
    private function neighbour(string $operator, string $direction): ?Post
    {
        return Post::query()
            ->where('user_id', $this->user_id)
            ->where('id', $operator, $this->id)
            ->orderBy('id', $direction)
            ->first(['id', 'title']);
    }
}
