<?php

namespace App\Http\Controllers;

use App\Http\Resources\GuestbookEntryResource;
use App\Http\Resources\GuestbookResource;
use App\Models\GuestbookEntry;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class GuestbookController
{
    public function index(Request $request, User $user): GuestbookResource
    {
        $request->validate(['before' => ['nullable', 'integer', 'min:1']]);

        return new GuestbookResource($this->withGuestbook($user), $request->integer('before'));
    }

    public function store(Request $request, User $user): JsonResponse
    {
        $input = $request->validate(['body' => ['required', 'string', 'max:500']], attributes: ['body' => 'message']);
        /** @var User $guest */
        $guest = $request->user();

        $entry = $this->withGuestbook($user)->guestbook()->create([...$input, 'author_id' => $guest->id]);

        Notification::aboutGuestbookEntry($entry);

        return (new GuestbookEntryResource($entry->setRelation('author', $guest)))->response()->setStatusCode(201);
    }

    public function destroy(GuestbookEntry $entry): Response
    {
        Gate::authorize('delete', $entry);

        $entry->delete();

        return response()->noContent();
    }

    /**
     * Nobody can write to people who do not want a guestbook on their page.
     */
    private function withGuestbook(User $user): User
    {
        abort_unless($user->hasBox('guestbook'), 404);

        return $user;
    }
}
