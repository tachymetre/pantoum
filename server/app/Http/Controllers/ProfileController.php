<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProfileRequest;
use App\Http\Resources\ProfileResource;
use App\Models\User;
use App\Support\Boxes;
use App\Support\Look;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class ProfileController
{
    public function show(User $user): ProfileResource
    {
        return new ProfileResource($user);
    }

    /**
     * Changes the profile of whoever is logged in, but only what is in the request.
     */
    public function update(ProfileRequest $request): ProfileResource
    {
        /** @var User $user */
        $user = $request->user();
        $user->fill($request->only(['name', 'bio']));

        if ($request->has('avatar')) {
            $user->avatar_emoji = $request->string('avatar.emoji')->value();
            $user->avatar_color = $request->string('avatar.color')->value();
        }

        if ($request->has('theme')) {
            $user->theme = Look::from($request->array('theme'));
        }

        if ($request->has('blast')) {
            $user->blast = $request->string('blast')->value() ?: null;
            $user->blast_at = $user->isDirty('blast') ? now() : $user->blast_at;
            // Everybody should hear it at once.
            Cache::forget('highlights');
        }

        if ($request->has('boxes')) {
            $user->boxes = $request->boxes();
        }

        DB::transaction(function () use ($user): void {
            $user->save();

            if ($user->wasChanged('boxes')) {
                $user->pagePictures()->sync(Boxes::pictures($user->boxes ?? Boxes::USUAL));
            }
        }, attempts: 3);

        return new ProfileResource($user);
    }
}
