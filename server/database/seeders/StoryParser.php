<?php

namespace Database\Seeders;

use App\Support\Document;
use Closure;

/**
 * Reads the sample stories in `stories/`. They have a simple markup, so that they can be read and changed as text:
 *
 *     ## Heading        - item   1. item        > quote        --- stars
 *     ![picture] width=50 tilt=-3 frame=tape align=left caption="…" alt="…"
 *     %[youtube/…] look=television width=80 title="…" artist="…"
 *
 *     @🦄 90 20 96 -12        (a sticker on the block above: x, y, size and tilt)
 *     **bold**  _italic_  {marker-yellow|highlighted}  {huge rainbow bold|all at once}
 */
final class StoryParser
{
    private const array COLORS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'gray'];

    /**
     * @param  Closure(string): int  $pictureId  Finds a picture by its name.
     */
    public function __construct(private readonly Closure $pictureId) {}

    /**
     * @return array{meta: array<string, string>, body: Document}
     */
    public function parse(string $story): array
    {
        [$head, $body] = explode("\n\n", $story, 2);

        preg_match_all('/^(\w+): (.+)$/m', $head, $lines, PREG_SET_ORDER);

        $blocks = array_map($this->block(...), explode("\n\n", trim($body)));

        return [
            'meta' => array_column($lines, 2, 1),
            'body' => Document::from(['type' => 'doc', 'content' => $blocks]),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function block(string $text): array
    {
        preg_match_all('/^@(\S+) (-?\d+) (-?\d+) (\d+) (-?\d+)$/m', $text, $stickers, PREG_SET_ORDER);

        $block = $this->plainBlock(trim((string) preg_replace('/^@.+$/m', '', $text)));

        if ($stickers !== []) {
            $block['attrs']['stickers'] = array_map(fn (array $sticker) => [
                'emoji' => $sticker[1],
                'x' => (int) $sticker[2],
                'y' => (int) $sticker[3],
                'size' => (int) $sticker[4],
                'tilt' => (int) $sticker[5],
            ], $stickers);
        }

        return $block;
    }

    /**
     * @return array{type: string, attrs?: array<string, mixed>, content?: list<mixed>}
     */
    private function plainBlock(string $text): array
    {
        return match (true) {
            str_starts_with($text, '## ') => $this->line('heading', substr($text, 3), ['level' => 2]),
            str_starts_with($text, '> ') => $this->line('quote', substr($text, 2)),
            str_starts_with($text, '---') => ['type' => 'divider', 'attrs' => ['look' => trim(substr($text, 3)) ?: null]],
            str_starts_with($text, '- ') => $this->list('bulletList', $text),
            str_starts_with($text, '1. ') => $this->list('orderedList', $text),
            preg_match('/^!\[(\w+)\]/', $text, $name) === 1 => $this->figure('picture', ['id' => ($this->pictureId)($name[1])], $text),
            preg_match('/^%\[(\S+)\]/', $text, $name) === 1 => $this->figure('player', ['source' => $name[1]], $text),
            default => $this->line('paragraph', $text),
        };
    }

    /**
     * @param  array<string, int|string>  $attributes
     * @return array{type: string, attrs?: array<string, mixed>, content?: list<mixed>}
     */
    private function line(string $type, string $text, array $attributes = []): array
    {
        if (str_contains($text, 'center')) {
            $attributes['align'] = 'center';
            $text = str_replace(' center', '', $text);
        }

        return ['type' => $type, 'attrs' => $attributes, 'content' => $this->inline($text)];
    }

    /**
     * @return array{type: string, attrs?: array<string, mixed>, content?: list<mixed>}
     */
    private function list(string $type, string $text): array
    {
        $items = preg_split('/^(?:-|\d+\.) /m', $text, flags: PREG_SPLIT_NO_EMPTY) ?: [];

        return ['type' => $type, 'content' => array_map(
            fn (string $item) => ['type' => 'listItem', 'content' => [$this->line('paragraph', trim($item))]],
            $items,
        )];
    }

    /**
     * @param  array<string, int|string>  $attributes
     * @return array{type: string, attrs?: array<string, mixed>, content?: list<mixed>}
     */
    private function figure(string $type, array $attributes, string $text): array
    {
        preg_match_all('/(\w+)=(?:"([^"]*)"|(\S+))/', $text, $pairs, PREG_SET_ORDER);

        foreach ($pairs as $pair) {
            $value = $pair[3] ?? $pair[2] ?? '';
            $attributes[$pair[1]] = is_numeric($value) ? (int) $value : $value;
        }

        return ['type' => $type, 'attrs' => $attributes];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function inline(string $text): array
    {
        $parts = preg_split('/(\*\*.+?\*\*|_[^_]+_|`.+?`|\{[^{}|]+\|[^{}]+\})/u', $text, flags: PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY) ?: [];

        return array_map(fn (string $part) => match (true) {
            preg_match('/^\*\*(.+)\*\*$/u', $part, $found) === 1 => $this->text($found[1], ['bold']),
            preg_match('/^_(.+)_$/u', $part, $found) === 1 => $this->text($found[1], ['italic']),
            preg_match('/^`(.+)`$/u', $part, $found) === 1 => $this->text($found[1], ['box-gray']),
            preg_match('/^\{([^|]+)\|(.+)\}$/u', $part, $found) === 1 => $this->text($found[2], explode(' ', $found[1])),
            default => $this->text($part, []),
        }, $parts);
    }

    /**
     * @param  list<string>  $formats
     * @return array<string, mixed>
     */
    private function text(string $text, array $formats): array
    {
        return ['type' => 'text', 'text' => $text, 'marks' => array_map(fn (string $format) => match (true) {
            in_array($format, ['bold', 'italic', 'underline', 'strike'], true) => ['type' => $format],
            in_array($format, self::COLORS, true) => ['type' => 'color', 'attrs' => ['color' => $format]],
            in_array($format, ['small', 'large', 'huge'], true) => ['type' => 'size', 'attrs' => ['size' => $format]],
            str_contains($format, '-') => ['type' => 'highlight', 'attrs' => array_combine(['look', 'color'], explode('-', $format, 2))],
            default => ['type' => 'effect', 'attrs' => ['effect' => $format]],
        }, $formats)];
    }
}
