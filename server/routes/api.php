<?php

use App\Http\Controllers\HighlightController;
use App\Http\Controllers\LikeController;
use App\Http\Controllers\PostController;
use App\Http\Controllers\SessionController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

Route::singleton('session', SessionController::class)->only('show');
Route::post('session', [SessionController::class, 'store'])->middleware('throttle:login');
Route::delete('session', [SessionController::class, 'destroy']);

Route::post('users', [UserController::class, 'store'])->middleware('throttle:registration');

Route::get('highlights', HighlightController::class);

Route::apiResource('posts', PostController::class)->only('index', 'show');

Route::middleware('auth')->group(function (): void {
    Route::apiResource('posts', PostController::class)->except('index', 'show');

    Route::put('posts/{post}/like', [LikeController::class, 'store']);
    Route::delete('posts/{post}/like', [LikeController::class, 'destroy']);
});
