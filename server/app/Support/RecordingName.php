<?php

namespace App\Support;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;

/**
 * Asks YouTube and Spotify what a song or a video is called, so that nobody has to type it. All that they get to know is
 * which one it is.
 *
 * @phpstan-type Name array{title: string, artist: string|null}
 */
final class RecordingName
{
    /** In seconds. Somebody is waiting for the answer, but can do without it. */
    private const int PATIENCE = 5;

    /** As in `Document.php`. */
    private const int MAX_LENGTH = 100;

    /**
     * @param  string  $source  What to look for, as in `Document::RECORDING`
     * @return Name|null Without a name, it cannot be played on other pages: maybe it is private, or gone.
     *
     * @throws ConnectionException|RequestException if there is no answer
     */
    public static function find(string $source): ?array
    {
        [$service, $id] = explode('/', $source, 2);

        return $service === 'youtube' ? self::onYouTube($id) : self::onSpotify($id);
    }

    /**
     * @return Name|null
     */
    private static function onYouTube(string $id): ?array
    {
        $url = config()->string('services.youtube.url').'/oembed';
        $answer = Http::timeout(self::PATIENCE)->get($url, ['url' => "https://www.youtube.com/watch?v=$id", 'format' => 'json']);

        if (! self::isPlayable($answer)) {
            return null;
        }

        ['title' => $title, 'artist' => $artist] = VideoTitle::tidy(self::text($answer, 'title'), self::text($answer, 'author_name'));

        return self::name($title, $artist);
    }

    /**
     * @return Name|null
     */
    private static function onSpotify(string $id): ?array
    {
        $url = config()->string('services.spotify.url');
        // Spotify's official answer leaves out the artist, but the page of its player has it.
        [$answer, $player] = Http::pool(fn (Pool $pool) => [
            $pool->timeout(self::PATIENCE)->get("$url/oembed", ['url' => "https://open.spotify.com/$id"]),
            $pool->timeout(self::PATIENCE)->get("$url/embed/$id"),
        ]);

        if ($answer instanceof Throwable) {
            throw $answer;
        }

        if (! self::isPlayable($answer)) {
            return null;
        }

        $title = self::text($answer, 'title');
        $kind = Str::before($id, '/');
        $artist = $player instanceof Response ? self::artistOn($player->body(), $kind) : '';

        // The title of a podcast is that of its latest episode, but next week there is another one.
        return $kind === 'show' && $artist !== '' ? self::name($artist) : self::name($title, $artist);
    }

    /**
     * Nobody has promised that this page stays as it is. If it changes, authors have to write the artist themselves.
     */
    private static function artistOn(string $page, string $kind): string
    {
        preg_match('~<script id="__NEXT_DATA__"[^>]*>(.+?)</script>~s', $page, $found);
        $data = json_decode($found[1] ?? '', true);
        $entity = 'props.pageProps.state.data.entity';
        $names = match ($kind) {
            'track' => data_get($data, "$entity.artists.*.name"),
            // Here, it says "Top tracks".
            'artist' => null,
            default => data_get($data, "$entity.subtitle"),
        };

        return implode(', ', array_filter(Arr::wrap($names), is_string(...)));
    }

    /**
     * @throws RequestException if there is no answer
     */
    private static function isPlayable(Response $answer): bool
    {
        if (in_array($answer->status(), [400, 401, 403, 404], true)) {
            return false;
        }

        $answer->throw();

        return true;
    }

    private static function text(Response $answer, string $key): string
    {
        $text = $answer->json($key);

        return is_string($text) ? $text : '';
    }

    /**
     * @return Name|null
     */
    private static function name(string $title, string $artist = ''): ?array
    {
        [$title, $artist] = array_map(function (string $text) {
            $line = Str::squish($text);

            return mb_strlen($line) > self::MAX_LENGTH ? mb_substr($line, 0, self::MAX_LENGTH - 1).'…' : $line;
        }, [$title, $artist]);

        return $title === '' ? null : ['title' => $title, 'artist' => $artist ?: null];
    }
}
