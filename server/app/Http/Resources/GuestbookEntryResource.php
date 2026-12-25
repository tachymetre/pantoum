<?php

namespace App\Http\Resources;

use App\Models\GuestbookEntry;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin GuestbookEntry
 */
class GuestbookEntryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'body' => $this->body,
            'createdAt' => $this->created_at->toIso8601ZuluString(),
            'author' => new AuthorResource($this->author),
            'removable' => $request->user()?->can('delete', $this->resource) ?? false,
        ];
    }
}
