<?php

namespace App\Http\Controllers;

use App\Http\Resources\FriendsResource;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Whom somebody has added as a friend. This takes no permission, because it only changes what they see themselves, and
 * what is on their own page.
 */
class FriendController
{
    public function index(Request $request, User $user): FriendsResource
    {
        $request->validate(['before' => ['nullable', 'integer', 'min:1']]);

        // Nobody has to show their friends to others.
        abort_unless($user->hasBox('friends') || $user->is($request->user()), 404);

        return new FriendsResource($user, $request->integer('before'));
    }

    /**
     * Like removing somebody, this can be repeated without harm.
     */
    public function store(Request $request, User $user): Response
    {
        /** @var User $reader */
        $reader = $request->user();

        abort_if($user->is($reader), 422, 'You cannot add yourself as a friend.');

        $friendship = $reader->friendships()->createOrFirst(['friend_id' => $user->id]);

        if ($friendship->wasRecentlyCreated) {
            Notification::aboutFriendship($friendship);
        }

        return response()->noContent();
    }

    public function destroy(Request $request, User $user): Response
    {
        /** @var User $reader */
        $reader = $request->user();
        $reader->friendships()->where('friend_id', $user->id)->delete();

        return response()->noContent();
    }
}
