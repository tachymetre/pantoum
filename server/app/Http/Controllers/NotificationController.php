<?php

namespace App\Http\Controllers;

use App\Http\Resources\AuthorResource;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

class NotificationController
{
    /**
     * The latest news for whoever is logged in.
     *
     * @return array{notifications: mixed}
     */
    public function index(Request $request): array
    {
        /** @var User $user */
        $user = $request->user();

        return [
            'notifications' => $user->notifications()
                ->with([
                    'actor:id,name,handle,avatar_emoji,avatar_color',
                    'post:id,title',
                    'comment:id,body',
                    'guestbookEntry:id,body',
                ])
                ->orderByDesc('id')
                ->limit(20)
                ->get()
                ->map(fn (Notification $notification) => [
                    'id' => $notification->id,
                    'actor' => new AuthorResource($notification->actor),
                    // Without a post, it is about the guestbook.
                    'post' => $notification->post?->only(['id', 'title']),
                    'comment' => $this->shorten($notification->message()),
                    'at' => $notification->created_at->toIso8601ZuluString(),
                    'isNew' => $notification->read_at === null,
                ]),
        ];
    }

    /**
     * Marks everything up to the latest one that was shown as read. What has come in since is still new.
     */
    public function read(Request $request): Response
    {
        $request->validate(['until' => ['required', 'integer']]);

        /** @var User $user */
        $user = $request->user();
        $user->notifications()->whereNull('read_at')->where('id', '<=', $request->integer('until'))->update(['read_at' => now()]);

        return response()->noContent();
    }

    private function shorten(?string $text): ?string
    {
        return $text === null ? null : Str::limit($text, 100, '…', preserveWords: true);
    }
}
