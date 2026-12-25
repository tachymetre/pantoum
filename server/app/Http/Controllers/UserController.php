<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rules\Password;
use Throwable;

class UserController
{
    public function store(Request $request): JsonResponse
    {
        // Somebody with the same name can be faster by the blink of an eye. Then everything is checked again, and the next
        // handle is taken.
        $user = retry(5, fn () => User::create($request->validate([
            'name' => ['required', 'string', 'max:50'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users'],
            'password' => ['required', 'string', 'max:255', Password::defaults()],
        ])), when: fn (Throwable $e) => $e instanceof UniqueConstraintViolationException);

        Auth::login($user);
        $request->session()->regenerate();

        return response()->json(SessionController::describe($user), 201);
    }
}
