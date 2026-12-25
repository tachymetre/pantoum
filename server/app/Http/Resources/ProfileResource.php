<?php

namespace App\Http\Resources;

use App\Models\Like;
use App\Models\User;
use App\Support\Boxes;
use Illuminate\Http\Request;

/**
 * The page of a user.
 *
 * @mixin User
 */
class ProfileResource extends AuthorResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        /** @var User $user */
        $user = $this->resource;

        return [
            ...parent::toArray($request),
            'bio' => $this->bio,
            'theme' => $this->theme,
            'blast' => $this->blast === null ? null : ['text' => $this->blast, 'at' => $this->blast_at?->toIso8601ZuluString()],
            'joinedAt' => $this->created_at->toIso8601ZuluString(),
            'stories' => $this->posts()->count(),
            'likes' => Like::query()->whereIn('post_id', $this->posts()->select('id'))->count(),
            'boxes' => $this->boxes ?? Boxes::USUAL,
            'pictures' => PictureResource::collection($this->pagePictures),
            'guestbook' => $user->hasGuestbook() ? new GuestbookResource($user) : null,
            'mine' => $this->id === $request->user()?->id,
        ];
    }
}
