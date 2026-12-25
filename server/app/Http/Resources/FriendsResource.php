<?php

namespace App\Http\Resources;

use App\Models\Friendship;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A part of the friends of a user, with the latest ones first.
 *
 * @property User $resource
 */
class FriendsResource extends JsonResource
{
    private const int PER_PAGE = 12;

    /**
     * @param  int  $before  Continue before the friendship with this id.
     */
    public function __construct(User $user, private readonly int $before = 0)
    {
        parent::__construct($user);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $friendships = $this->resource->friendships()
            ->with('friend:id,name,handle,avatar_emoji,avatar_color')
            ->when($this->before > 0, fn ($query) => $query->where('id', '<', $this->before))
            ->orderByDesc('id')
            ->limit(self::PER_PAGE + 1)
            ->get();
        $page = $friendships->take(self::PER_PAGE);

        return [
            'people' => $page->map(fn (Friendship $friendship) => new AuthorResource($friendship->friend)),
            'next' => $friendships->count() > self::PER_PAGE ? $page->last()?->id : null,
        ];
    }
}
