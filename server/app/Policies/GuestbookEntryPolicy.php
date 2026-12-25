<?php

namespace App\Policies;

use App\Models\GuestbookEntry;
use App\Models\User;

class GuestbookEntryPolicy
{
    /**
     * Guests can take back what they wrote, and everybody decides what stays in their own guestbook.
     */
    public function delete(User $user, GuestbookEntry $entry): bool
    {
        return $entry->author_id === $user->id || $entry->user_id === $user->id;
    }
}
