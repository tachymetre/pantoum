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
        $reader = $request->user();
        $isMine = $user->is($reader);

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
            // While authors arrange their page, they can see what is in a box before others can.
            'guestbook' => $isMine || $user->hasBox('guestbook') ? new GuestbookResource($user) : null,
            'friends' => $isMine || $user->hasBox('friends') ? new FriendsResource($user) : null,
            'isFriend' => $reader?->hasFriend($user) ?? false,
            'mine' => $isMine,
        ];
    }
}
