<?php

namespace App\Support;

use Illuminate\Support\Str;

/**
 * What authors put on their page: boxes in a narrow and in a wide column. As with the text of a post, everything that is
 * not listed here stays out.
 *
 * @phpstan-type Item array{text: string, href?: string}
 * @phpstan-type Box array{kind: string, title?: string, text?: string, color?: string, marker?: string, items?: list<Item>, pictures?: list<int>, song?: string, artist?: string, href?: string}
 * @phpstan-type Columns array{side: list<Box>, main: list<Box>}
 */
final class Boxes
{
    /** The page of somebody who has not changed anything yet. */
    public const array USUAL = ['side' => [], 'main' => [['kind' => 'stories']]];

    private const int MAX_BOXES = 12;

    private const int MAX_ITEMS = 20;

    private const int MAX_PICTURES = 12;

    /** Nobody needs two of these. */
    private const array ONLY_ONCE = ['stories', 'guestbook', 'friends'];

    /**
     * Builds a copy of what somebody has sent, from nothing but what is allowed.
     *
     * @return Columns
     *
     * @throws MalformedPage
     */
    public static function from(mixed $input): array
    {
        $columns = ['side' => self::column($input, 'side'), 'main' => self::column($input, 'main')];
        $kinds = array_count_values(array_column([...$columns['side'], ...$columns['main']], 'kind'));

        if (array_sum($kinds) > self::MAX_BOXES) {
            throw MalformedPage::because('there are too many boxes');
        }

        foreach (self::ONLY_ONCE as $kind) {
            if (($kinds[$kind] ?? 0) > 1) {
                throw MalformedPage::because("there can only be one box for the $kind");
            }
        }

        // Without them, a page would be a dead end.
        if (! isset($kinds['stories'])) {
            $columns['main'][] = ['kind' => 'stories'];
        }

        return $columns;
    }

    /**
     * The ids of all pictures on a page.
     *
     * @param  Columns  $columns
     * @return list<int>
     */
    public static function pictures(array $columns): array
    {
        $ids = array_column([...$columns['side'], ...$columns['main']], 'pictures');

        return array_values(array_unique(array_merge(...$ids)));
    }

    /**
     * @param  Columns  $columns
     */
    public static function has(string $kind, array $columns): bool
    {
        return in_array($kind, array_column([...$columns['side'], ...$columns['main']], 'kind'), true);
    }

    /**
     * @return list<Box>
     */
    private static function column(mixed $input, string $name): array
    {
        $boxes = is_array($input) ? ($input[$name] ?? null) : null;

        if (! is_array($boxes) || ! array_is_list($boxes)) {
            throw MalformedPage::because('a column is missing');
        }

        return array_map(self::box(...), $boxes);
    }

    /**
     * @return Box
     */
    private static function box(mixed $box): array
    {
        if (! is_array($box)) {
            throw MalformedPage::because('something is not a box');
        }

        $kind = $box['kind'] ?? null;

        return match ($kind) {
            'stories', 'guestbook', 'friends' => ['kind' => $kind, ...self::title($box)],
            'note' => ['kind' => $kind, 'text' => self::required($box, 'text', 500), 'color' => self::color($box)],
            'list' => ['kind' => $kind, ...self::title($box), ...self::marker($box), 'items' => self::items($box)],
            'photos' => ['kind' => $kind, ...self::title($box), 'pictures' => self::picturesOf($box)],
            'music' => [
                'kind' => $kind,
                ...self::title($box),
                'song' => self::required($box, 'song', 100),
                ...self::artist($box),
                ...self::address($box),
            ],
            default => throw MalformedPage::because('there is an unknown kind of box'),
        };
    }

    /**
     * @param  array<mixed>  $box
     * @return array{title?: string}
     */
    private static function title(array $box): array
    {
        $title = self::optional($box, 'title', 40);

        return $title === null ? [] : ['title' => $title];
    }

    /**
     * @param  array<mixed>  $box
     * @return array{artist?: string}
     */
    private static function artist(array $box): array
    {
        $artist = self::optional($box, 'artist', 100);

        return $artist === null ? [] : ['artist' => $artist];
    }

    /**
     * @param  array<mixed>  $box
     */
    private static function color(array $box): string
    {
        $color = $box['color'] ?? null;

        return is_string($color) && in_array($color, Document::COLORS, true)
            ? $color
            : throw MalformedPage::because('a note has an unknown color');
    }

    /**
     * What is in front of every item of a list. Without it, they are numbered.
     *
     * @param  array<mixed>  $box
     * @return array{marker?: string}
     */
    private static function marker(array $box): array
    {
        $marker = $box['marker'] ?? null;

        if ($marker === null) {
            return [];
        }

        return is_string($marker) && Emoji::isOne($marker)
            ? ['marker' => $marker]
            : throw MalformedPage::because('the sign of a list is not an emoji');
    }

    /**
     * @param  array<mixed>  $box
     * @return non-empty-list<Item>
     */
    private static function items(array $box): array
    {
        $items = $box['items'] ?? null;

        if (! is_array($items) || ! array_is_list($items) || $items === [] || count($items) > self::MAX_ITEMS) {
            throw MalformedPage::because('a list is empty, or too long');
        }

        return array_map(fn (mixed $item) => is_array($item)
            ? ['text' => self::required($item, 'text', 100), ...self::address($item)]
            : throw MalformedPage::because('a part of a list is missing'), $items);
    }

    /**
     * @param  array<mixed>  $box
     * @return non-empty-list<int>
     */
    private static function picturesOf(array $box): array
    {
        $ids = $box['pictures'] ?? null;

        if (! is_array($ids) || $ids === [] || count($ids) > self::MAX_PICTURES) {
            throw MalformedPage::because('there are no photos in a box, or too many of them');
        }

        return array_map(fn (mixed $id) => is_int($id)
            ? $id
            : throw MalformedPage::because('one of the photos is missing'), array_values(array_unique($ids, SORT_REGULAR)));
    }

    /**
     * @param  array<mixed>  $from
     * @return array{href?: string}
     */
    private static function address(array $from): array
    {
        $address = $from['href'] ?? null;

        if ($address === null) {
            return [];
        }

        return is_string($address) && strlen($address) <= 500 && preg_match(Document::WEB_ADDRESS, $address) === 1
            ? ['href' => $address]
            : throw MalformedPage::because('one of the links is not a web address');
    }

    /**
     * @param  array<mixed>  $from
     */
    private static function optional(array $from, string $name, int $max): ?string
    {
        $text = $from[$name] ?? '';

        if (! is_string($text) || mb_strlen($text) > $max) {
            throw MalformedPage::because("a $name is too long");
        }

        return Str::squish($text) ?: null;
    }

    /**
     * @param  array<mixed>  $from
     */
    private static function required(array $from, string $name, int $max): string
    {
        $text = $from[$name] ?? null;

        // Unlike the others, a note can have several lines.
        $text = is_string($text) ? trim($text) : '';

        if ($text === '' || mb_strlen($text) > $max) {
            throw MalformedPage::because("a $name is empty, or too long");
        }

        return $text;
    }
}
