<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * What everybody may know about a user.
 *
 * @mixin User
 */
class AuthorResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'name' => $this->name,
            'handle' => $this->handle,
            'avatar' => ['emoji' => $this->avatar_emoji, 'color' => $this->avatar_color],
        ];
    }
}
