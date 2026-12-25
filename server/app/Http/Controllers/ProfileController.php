<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProfileResource;
use App\Models\User;
use App\Support\Emoji;
use App\Support\Look;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class ProfileController
{
    public function show(User $user): ProfileResource
    {
        return new ProfileResource($user);
    }

    /**
     * Changes the profile of whoever is logged in, but only what is in the request.
     */
    public function update(Request $request): ProfileResource
    {
        $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:50'],
            'bio' => ['nullable', 'string', 'max:300'],
            'blast' => ['nullable', 'string', 'max:140'],
            'avatar' => ['sometimes', 'required', 'array:emoji,color'],
            'avatar.emoji' => ['required_with:avatar', function (string $attribute, mixed $value, Closure $fail): void {
                if (! Emoji::isOne($value)) {
                    $fail('The avatar has to be an emoji.');
                }
            }],
            'avatar.color' => ['required_with:avatar', 'string', Look::COLOR],
            ...Look::rules(),
        ]);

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

        $user->save();

        return new ProfileResource($user);
    }
}
