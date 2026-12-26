<?php

namespace App\Http\Controllers;

use App\Support\RecordingName;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Cache;

class RecordingController
{
    /**
     * What a song or a video is called.
     *
     * @return array{title: string, artist: string|null}
     */
    public function __invoke(string $source): array
    {
        try {
            $name = Cache::remember("recording:$source", now()->addWeek(), fn () => RecordingName::find($source));
        } catch (ConnectionException|RequestException) {
            abort(502);
        }

        return $name ?? abort(404);
    }
}
