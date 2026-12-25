<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A part of what guests have written on the page of a user, from new to old.
 *
 * @property User $resource
 */
class GuestbookResource extends JsonResource
{
    private const int PER_PAGE = 10;

    /**
     * @param  int  $before  Continue before the entry with this id.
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
        $entries = $this->resource->guestbook()
            ->with('author:id,name,handle,avatar_emoji,avatar_color')
            ->when($this->before > 0, fn ($query) => $query->where('id', '<', $this->before))
            ->orderByDesc('id')
            ->limit(self::PER_PAGE + 1)
            ->get();
        $page = $entries->take(self::PER_PAGE);

        return [
            'entries' => GuestbookEntryResource::collection($page),
            'next' => $entries->count() > self::PER_PAGE ? $page->last()?->id : null,
        ];
    }
}
