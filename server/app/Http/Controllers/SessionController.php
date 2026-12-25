<?php

namespace App\Http\Controllers;

use App\Http\Resources\AuthorResource;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class SessionController
{
    /**
     * @return array{user: AuthorResource|null}
     */
    public function show(Request $request): array
    {
        return self::describe($request->user());
    }

    /**
     * @return array{user: AuthorResource|null}
     */
    public function store(Request $request): array
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ]);

        if (! Auth::attempt($credentials, $request->boolean('remember'))) {
            throw ValidationException::withMessages(['email' => __('auth.failed')]);
        }

        // A new session id, in case somebody else knew the old one.
        $request->session()->regenerate();

        return self::describe($request->user());
    }

    public function destroy(Request $request): Response
    {
        Auth::logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }

    /**
     * @return array{user: AuthorResource|null}
     */
    public static function describe(?User $user): array
    {
        return ['user' => $user === null ? null : new AuthorResource($user)];
    }
}
