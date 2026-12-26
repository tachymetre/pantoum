<?php

namespace App\Support;

/**
 * Titles on YouTube are made for searching: "Rick Astley - Never Gonna Give You Up (Official Video)", on the channel
 * "RickAstleyVEVO". This finds the name of the song in there, and whose it is.
 */
final class VideoTitle
{
    /** "(Official Video)" and "[4K Remaster]", but not "(Live Video)", which is something else. */
    private const string IN_BRACKETS = '~\s*[(\[]'
        .'(?=[^)\]]*\b(?:official|video|audio|lyrics?|visuali[sz]er|remaster(?:ed)?|hd|hq|4k|m/?v)\b)'
        .'(?![^)\]]*\b(?:live|remix|acoustic|cover)\b)[^)\]]*[)\]]~iu';

    /** The same without brackets. A song can be called "Video", so that alone does not count. */
    private const string AT_THE_END = '~(?:^|\s+)(?:official(?:\s+(?:music|lyrics?|hd|4k))*\s+(?:video|audio|visuali[sz]er|m/?v)'
        .'|(?:music|lyrics?)\s+video|m/?v)$~iu';

    /**
     * @return array{title: string, artist: string}
     */
    public static function tidy(string $title, string $channel): array
    {
        $parts = preg_split('~\s+[-–—|]\s+~u', (string) preg_replace(self::IN_BRACKETS, '', $title)) ?: [];
        $parts = array_map(fn (string $part) => trim((string) preg_replace(self::AT_THE_END, '', $part)), $parts);
        $parts = array_filter($parts, fn (string $part) => $part !== '');

        foreach ($parts as $i => $part) {
            if (count($parts) > 1 && self::isOwner($part, $channel)) {
                unset($parts[$i]);

                return ['title' => implode(' - ', $parts), 'artist' => $part];
            }
        }

        return [
            'title' => implode(' - ', $parts) ?: $title,
            // YouTube has made channels of its own for songs, such as "Gorillaz - Topic".
            'artist' => (string) preg_replace('~\s*(?:- Topic|VEVO)$~i', '', $channel),
        ];
    }

    /**
     * Whether a channel belongs to somebody, such as "RickAstleyVEVO" and "Rick Astley Official" to Rick Astley.
     */
    private static function isOwner(string $name, string $channel): bool
    {
        $letters = fn (string $text) => (string) preg_replace('~[^\p{L}\p{N}]+~u', '', Search::fold($text));
        [$name, $channel] = [$letters($name), $letters($channel)];

        return $name !== '' && (str_starts_with($channel, $name) || str_ends_with($channel, $name));
    }
}
