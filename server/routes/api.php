<?php

use App\Http\Controllers\CommentController;
use App\Http\Controllers\FriendController;
use App\Http\Controllers\GuestbookController;
use App\Http\Controllers\HighlightController;
use App\Http\Controllers\LikeController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PictureController;
use App\Http\Controllers\PostController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\RecordingController;
use App\Http\Controllers\SessionController;
use App\Http\Controllers\UserController;
use App\Support\Document;
use Illuminate\Support\Facades\Route;

// For browsers that do not say where a request comes from. All others need no token.
Route::get('csrf-cookie', fn () => response()->noContent())->name('csrf-cookie');

Route::singleton('session', SessionController::class)->only('show');
Route::post('session', [SessionController::class, 'store'])->middleware('throttle:login');
Route::delete('session', [SessionController::class, 'destroy']);

Route::post('users', [UserController::class, 'store'])->middleware('throttle:registration');

Route::get('users/{user:handle}', [ProfileController::class, 'show']);
Route::get('users/{user:handle}/guestbook', [GuestbookController::class, 'index']);
Route::get('users/{user:handle}/friends', [FriendController::class, 'index']);

Route::get('highlights', HighlightController::class);

Route::apiResource('posts', PostController::class)->only('index', 'show');
Route::apiResource('posts.comments', CommentController::class)->only('index');

Route::middleware('auth')->group(function (): void {
    Route::patch('profile', [ProfileController::class, 'update']);

    Route::post('users/{user:handle}/guestbook', [GuestbookController::class, 'store'])->middleware('throttle:comments');
    Route::delete('guestbook/{entry}', [GuestbookController::class, 'destroy']);

    Route::put('friends/{user:handle}', [FriendController::class, 'store'])->middleware('throttle:friends');
    Route::delete('friends/{user:handle}', [FriendController::class, 'destroy']);

    Route::get('notifications', [NotificationController::class, 'index']);
    Route::post('notifications/read', [NotificationController::class, 'read']);

    Route::apiResource('posts', PostController::class)->except('index', 'show');

    Route::put('posts/{post}/like', [LikeController::class, 'store']);
    Route::delete('posts/{post}/like', [LikeController::class, 'destroy']);

    Route::apiResource('posts.comments', CommentController::class)->shallow()->only('store', 'destroy')
        ->middlewareFor('store', 'throttle:comments');

    Route::post('pictures', [PictureController::class, 'store'])->middleware('throttle:uploads');

    Route::get('recordings/{source}', RecordingController::class)
        ->where('source', Document::RECORDING)
        ->middleware('throttle:recordings');
});
