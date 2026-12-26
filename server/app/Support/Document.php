<?php

namespace App\Support;

use Illuminate\Contracts\Database\Eloquent\Castable;
use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Database\Eloquent\Model;
use JsonSerializable;

/**
 * The text of a post: a tree of blocks and formatted text, as the editor of the web app describes it. It never contains
 * HTML, and nothing that is not listed here. So nobody has to trust an author to show a post safely.
 *
 * @phpstan-type Sticker array{emoji: string, x: int, y: int, size: int, tilt: int}
 * @phpstan-type Node array{type: string, attrs?: array<string, int|string|list<Sticker>>, content?: list<mixed>, text?: string, marks?: list<mixed>}
 */
final readonly class Document implements Castable, JsonSerializable
{
    private const int MAX_CHARACTERS = 100_000;

    private const int MAX_NODES = 10_000;

    private const int MAX_DEPTH = 12;

    /** What may be inside of what. */
    private const array CHILDREN = [
        'doc' => ['paragraph', 'heading', 'quote', 'bulletList', 'orderedList', 'divider', 'picture', 'player'],
        'paragraph' => ['text', 'break'],
        'heading' => ['text', 'break'],
        'quote' => ['text', 'break'],
        'bulletList' => ['listItem'],
        'orderedList' => ['listItem'],
        'listItem' => ['paragraph', 'bulletList', 'orderedList'],
        'divider' => [],
        'picture' => [],
        'player' => [],
        'text' => [],
        'break' => [],
    ];

    /** The attributes that something cannot do without. */
    private const array REQUIRED = [
        'heading' => ['level'],
        'picture' => ['id'],
        'player' => ['source', 'look'],
        'link' => ['href'],
        'color' => ['color'],
        'highlight' => ['color', 'look'],
        'size' => ['size'],
        'effect' => ['effect'],
    ];

    private const array MARKS = [
        'bold', 'italic', 'underline', 'strike', 'link', 'color', 'highlight', 'size', 'effect',
    ];

    public const array COLORS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'gray'];

    /** Stickers belong to a block, wherever it moves. Dividers have no room for them. */
    private const array CAN_HAVE_STICKERS = [
        'paragraph', 'heading', 'quote', 'bulletList', 'orderedList', 'picture', 'player',
    ];

    private const int MAX_STICKERS = 12;

    public const string WEB_ADDRESS = '~^(https?://|mailto:)[^\s<>"]+$~i';

    /**
     * What can be played in a story: a service, and what it is called there. This is not an address, so it cannot lead
     * anywhere else. The web app knows where these services are.
     */
    public const string RECORDING = 'youtube/[A-Za-z0-9_-]{11}|spotify/(?:track|album|playlist|artist|show|episode)/[A-Za-z0-9]{22}';

    /**
     * @param  list<Node>  $blocks
     */
    private function __construct(private array $blocks) {}

    /**
     * Checks a document that somebody has sent.
     *
     * @throws MalformedDocument
     */
    public static function from(mixed $input): self
    {
        $nodes = 0;
        $characters = 0;
        $document = self::check($input, ['doc'], 0, $nodes, $characters);

        /** @var list<Node> $blocks */
        $blocks = $document['content'] ?? [];

        return new self($blocks);
    }

    /**
     * Turns plain text into a document. Empty lines separate paragraphs.
     */
    public static function fromText(string $text): self
    {
        $paragraphs = preg_split('/\R\s*\R/u', trim($text), flags: PREG_SPLIT_NO_EMPTY) ?: [];

        return new self(array_map(fn (string $paragraph) => [
            'type' => 'paragraph',
            'content' => [['type' => 'text', 'text' => trim((string) preg_replace('/\s+/u', ' ', $paragraph))]],
        ], $paragraphs));
    }

    /**
     * All that is written, without any formatting. Every block is a line.
     */
    public function text(): string
    {
        return trim(self::textOf($this->blocks));
    }

    /**
     * Only the paragraphs, for a preview: headings and lists make no sense without their looks. If nothing is written,
     * at least there is something below the pictures, or on the records.
     */
    public function prose(): string
    {
        $paragraphs = array_filter($this->blocks, fn (array $block) => $block['type'] === 'paragraph');

        return trim(self::textOf(array_values($paragraphs))) ?: $this->text() ?: $this->captions();
    }

    /**
     * What is written below the pictures, and on the records.
     */
    public function captions(): string
    {
        $captions = array_map(fn (array $block) => implode(' – ', array_filter([
            $block['attrs']['caption'] ?? null,
            $block['attrs']['title'] ?? null,
            $block['attrs']['artist'] ?? null,
        ], is_string(...))), $this->blocks);

        return implode("\n", array_filter($captions));
    }

    /**
     * A picture or a song alone can be a story, too.
     */
    public function isBlank(): bool
    {
        return $this->text() === '' && array_intersect(['picture', 'player'], array_column($this->blocks, 'type')) === [];
    }

    /**
     * The ids of all pictures, from top to bottom.
     *
     * @return list<int>
     */
    public function pictures(): array
    {
        $ids = [];

        foreach ($this->blocks as $block) {
            if ($block['type'] === 'picture') {
                $ids[] = (int) ($block['attrs']['id'] ?? 0);
            }
        }

        return array_values(array_unique($ids));
    }

    /**
     * @return array{type: 'doc', content: list<Node>}
     */
    public function jsonSerialize(): array
    {
        return ['type' => 'doc', 'content' => $this->blocks];
    }

    /**
     * Stores documents as JSON.
     *
     * @param  array<int, string>  $arguments
     * @return CastsAttributes<Document, Document>
     */
    public static function castUsing(array $arguments): CastsAttributes
    {
        return new class implements CastsAttributes
        {
            public function get(Model $model, string $key, mixed $value, array $attributes): Document
            {
                return Document::stored(is_string($value) ? $value : '');
            }

            public function set(Model $model, string $key, mixed $value, array $attributes): string
            {
                return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
            }
        };
    }

    /**
     * Reads a document from the database. It was checked before it got there.
     *
     * @internal
     */
    public static function stored(string $json): self
    {
        /** @var array{content?: list<Node>} $document */
        $document = json_decode($json, associative: true, flags: JSON_THROW_ON_ERROR);

        return new self($document['content'] ?? []);
    }

    /**
     * Builds a copy of a node from nothing but what is allowed.
     *
     * @param  list<string>  $allowed
     * @return Node
     *
     * @throws MalformedDocument
     */
    private static function check(mixed $node, array $allowed, int $depth, int &$nodes, int &$characters): array
    {
        $type = is_array($node) ? ($node['type'] ?? null) : null;

        if (! is_array($node) || ! is_string($type) || ! in_array($type, $allowed, true)) {
            throw MalformedDocument::because('something is where it does not belong');
        }

        if (++$nodes > self::MAX_NODES || $depth > self::MAX_DEPTH) {
            throw MalformedDocument::because('it is too complicated');
        }

        $attributes = is_array($node['attrs'] ?? null) ? $node['attrs'] : [];
        $stickers = $depth === 1 ? self::stickers($type, $attributes['stickers'] ?? []) : [];

        if ($stickers !== []) {
            unset($attributes['stickers']);
        }

        $result = ['type' => $type, ...self::attributes($type, $attributes)];

        if ($stickers !== []) {
            $result['attrs']['stickers'] = $stickers;
        }

        if ($type === 'text') {
            $text = $node['text'] ?? null;

            if (! is_string($text) || $text === '') {
                throw MalformedDocument::because('a part of the text is missing');
            }

            if (($characters += mb_strlen($text)) > self::MAX_CHARACTERS) {
                throw MalformedDocument::because('it is too long');
            }

            return [...$result, 'text' => $text, ...self::marks($node['marks'] ?? [])];
        }

        $content = $node['content'] ?? [];

        if (! is_array($content) || ! array_is_list($content)) {
            throw MalformedDocument::because('something is where it does not belong');
        }

        foreach ($content as $child) {
            $result['content'][] = self::check($child, self::CHILDREN[$type], $depth + 1, $nodes, $characters);
        }

        return $result;
    }

    /**
     * @return list<array{emoji: string, x: int, y: int, size: int, tilt: int}>
     *
     * @throws MalformedDocument
     */
    private static function stickers(string $type, mixed $stickers): array
    {
        if ($stickers === [] || $stickers === null) {
            return [];
        }

        if (! is_array($stickers) || ! in_array($type, self::CAN_HAVE_STICKERS, true) || count($stickers) > self::MAX_STICKERS) {
            throw MalformedDocument::because('there are too many stickers, or they are in a strange place');
        }

        return array_values(array_map(self::sticker(...), $stickers));
    }

    /**
     * The place is in percent of the block, the size in pixels, and the tilt in degrees.
     *
     * @return array{emoji: string, x: int, y: int, size: int, tilt: int}
     *
     * @throws MalformedDocument
     */
    private static function sticker(mixed $sticker): array
    {
        $emoji = is_array($sticker) ? ($sticker['emoji'] ?? null) : null;

        if (! is_array($sticker) || ! is_string($emoji) || ! Emoji::isOne($emoji)) {
            throw MalformedDocument::because('a sticker is not an emoji');
        }

        return [
            'emoji' => $emoji,
            'x' => self::number($sticker, 'x', -20, 120),
            // A line of text is not high, so there is more room above and below.
            'y' => self::number($sticker, 'y', -200, 300),
            'size' => self::number($sticker, 'size', 24, 160),
            'tilt' => self::number($sticker, 'tilt', -180, 180),
        ];
    }

    /**
     * @param  array<mixed>  $sticker
     *
     * @throws MalformedDocument
     */
    private static function number(array $sticker, string $name, int $min, int $max): int
    {
        $number = $sticker[$name] ?? null;

        if (! is_int($number) || $number < $min || $number > $max) {
            throw MalformedDocument::because("a sticker has a strange \"$name\"");
        }

        return $number;
    }

    /**
     * @return array{marks?: list<array{type: string, attrs?: array<string, int|string>}>}
     *
     * @throws MalformedDocument
     */
    private static function marks(mixed $marks): array
    {
        $result = [];

        foreach (is_array($marks) ? $marks : [$marks] as $mark) {
            $type = is_array($mark) ? ($mark['type'] ?? null) : null;

            if (! is_array($mark) || ! is_string($type) || ! in_array($type, self::MARKS, true) || isset($result[$type])) {
                throw MalformedDocument::because('some text has an unknown format');
            }

            $result[$type] = ['type' => $type, ...self::attributes($type, $mark['attrs'] ?? [])];
        }

        return $result === [] ? [] : ['marks' => array_values($result)];
    }

    /**
     * @return array{attrs?: array<string, int|string>}
     *
     * @throws MalformedDocument
     */
    private static function attributes(string $type, mixed $attributes): array
    {
        $result = [];

        foreach (is_array($attributes) ? $attributes : [$attributes] as $name => $value) {
            // The editor says "null" where something is as usual.
            if ($value === null) {
                continue;
            }

            if ((! is_string($value) && ! is_int($value)) || ! self::isAllowed($type.'.'.$name, $value)) {
                throw MalformedDocument::because("\"$type\" has a strange \"$name\"");
            }

            $result[(string) $name] = $value;
        }

        foreach (self::REQUIRED[$type] ?? [] as $name) {
            if (! isset($result[$name])) {
                throw MalformedDocument::because("\"$type\" has no \"$name\"");
            }
        }

        return $result === [] ? [] : ['attrs' => $result];
    }

    private static function isAllowed(string $attribute, int|string $value): bool
    {
        return match ($attribute) {
            'paragraph.align', 'heading.align', 'quote.align' => in_array($value, ['center', 'right'], true),
            'heading.level' => in_array($value, [2, 3], true),
            'picture.id' => is_int($value) && $value > 0,
            'picture.frame' => in_array($value, ['polaroid', 'tape', 'rounded', 'circle', 'stamp'], true),
            'picture.width' => is_int($value) && $value >= 20 && $value <= 100,
            'picture.tilt', 'player.tilt' => is_int($value) && abs($value) <= 15,
            'picture.align', 'player.align' => in_array($value, ['left', 'right'], true),
            'picture.caption', 'picture.alt' => is_string($value) && mb_strlen($value) <= 300,
            'player.source' => preg_match('~^(?:'.self::RECORDING.')\z~', (string) $value) === 1,
            // In seconds. Nothing is as long as a day.
            'player.start' => is_int($value) && $value > 0 && $value < 86_400,
            'player.look' => in_array($value, ['television', 'turntable', 'cassette'], true),
            // Smaller ones would have no room for their buttons.
            'player.width' => is_int($value) && $value >= 40 && $value <= 100,
            'player.title', 'player.artist' => is_string($value) && mb_strlen($value) <= 100,
            'divider.look' => in_array($value, ['dots', 'wave', 'stars', 'hearts', 'flowers'], true),
            'link.href' => strlen((string) $value) <= 2000 && preg_match(self::WEB_ADDRESS, (string) $value) === 1,
            'color.color', 'highlight.color' => in_array($value, self::COLORS, true),
            'highlight.look' => in_array($value, ['marker', 'box', 'line', 'wavy', 'circle'], true),
            'size.size' => in_array($value, ['small', 'large', 'huge'], true),
            'effect.effect' => in_array($value, ['rainbow', 'glow', 'shadow', 'outline', 'bounce'], true),
            default => false,
        };
    }

    /**
     * @param  list<mixed>  $nodes
     */
    private static function textOf(array $nodes): string
    {
        $text = '';

        foreach ($nodes as $node) {
            /** @var Node $node */
            $text .= match ($node['type']) {
                'text' => $node['text'] ?? '',
                'break' => ' ',
                default => self::textOf($node['content'] ?? [])."\n",
            };
        }

        return $text;
    }
}
