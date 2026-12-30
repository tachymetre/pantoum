<?php

namespace Tests\Unit;

use App\Support\Boxes;
use App\Support\MalformedPage;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class BoxesTest extends TestCase
{
    public function test_a_page_can_have_all_of_these(): void
    {
        $page = [
            'side' => [
                ['kind' => 'music', 'title' => 'On repeat', 'song' => 'Clair de lune', 'artist' => 'Claude Debussy', 'href' => 'https://example.com/moon'],
                ['kind' => 'note', 'text' => "Buy milk.\n\nAnd a boat.", 'color' => 'yellow'],
                ['kind' => 'list', 'title' => 'Films', 'marker' => '🎬', 'items' => [
                    ['text' => 'Amélie', 'href' => 'https://example.com/amelie'],
                    ['text' => 'Spirited Away'],
                ]],
            ],
            'main' => [
                ['kind' => 'guestbook', 'title' => 'Say hi'],
                ['kind' => 'photos', 'title' => 'Last summer', 'pictures' => [3, 1, 2]],
                ['kind' => 'stories', 'title' => 'All my stories'],
                ['kind' => 'photos', 'pictures' => [2, 9]],
                ['kind' => 'friends', 'title' => 'My crew'],
            ],
        ];

        $this->assertSame($page, Boxes::from($page));
        $this->assertSame([3, 1, 2, 9], Boxes::pictures($page));
        $this->assertTrue(Boxes::has('guestbook', $page));
        $this->assertFalse(Boxes::has('guestbook', Boxes::USUAL));
        $this->assertSame([], Boxes::pictures(Boxes::USUAL));
    }

    public function test_only_what_is_allowed_is_kept(): void
    {
        $page = Boxes::from([
            'side' => [
                ['kind' => 'note', 'text' => '  Hello  ', 'color' => 'pink', 'style' => 'position:fixed', 'onclick' => 'alert(1)'],
                ['kind' => 'list', 'title' => '   ', 'items' => [['text' => 'One', 'class' => 'x']]],
                ['kind' => 'photos', 'title' => " My \n desk ", 'pictures' => [4, 4]],
            ],
            'main' => [['kind' => 'stories', 'title' => null]],
            'top' => [['kind' => 'note']],
        ]);

        $this->assertSame([
            'side' => [
                ['kind' => 'note', 'text' => 'Hello', 'color' => 'pink'],
                ['kind' => 'list', 'items' => [['text' => 'One']]],
                ['kind' => 'photos', 'title' => 'My desk', 'pictures' => [4]],
            ],
            'main' => [['kind' => 'stories']],
        ], $page);
    }

    public function test_there_is_always_a_way_to_the_stories(): void
    {
        $this->assertSame(Boxes::USUAL, Boxes::from(['side' => [], 'main' => []]));
        $this->assertSame(
            ['side' => [['kind' => 'stories']], 'main' => []],
            Boxes::from(['side' => [['kind' => 'stories']], 'main' => []]),
        );
    }

    public function test_everything_can_be_as_long_as_it_says(): void
    {
        // These are characters, not bytes.
        $text = fn (int $length) => str_repeat('é', $length);
        $note = ['kind' => 'note', 'text' => $text(500), 'color' => 'blue'];
        $page = [
            'side' => [
                ['kind' => 'list', 'title' => $text(40), 'items' => array_fill(0, 20, ['text' => $text(100)])],
                ['kind' => 'music', 'song' => $text(100), 'artist' => $text(100)],
                ['kind' => 'photos', 'pictures' => range(1, 12)],
                ...array_fill(0, 8, $note),
            ],
            'main' => [['kind' => 'stories']],
        ];

        $this->assertSame($page, Boxes::from($page));
    }

    #[DataProvider('malformedPages')]
    public function test_everything_else_is_refused(mixed $page): void
    {
        $this->expectException(MalformedPage::class);

        Boxes::from($page);
    }

    /**
     * @return iterable<string, array{mixed}>
     */
    public static function malformedPages(): iterable
    {
        $with = fn (mixed ...$boxes) => [['side' => $boxes, 'main' => []]];
        $note = ['kind' => 'note', 'text' => 'Hi', 'color' => 'blue'];
        $list = ['kind' => 'list', 'items' => [['text' => 'One']]];
        $music = ['kind' => 'music', 'song' => 'La La La'];

        yield 'nothing' => [null];
        yield 'text' => ['<b>Hi</b>'];
        yield 'only one column' => [['main' => []]];
        yield 'columns that are none' => [['side' => 'left', 'main' => []]];
        yield 'names instead of an order' => [['side' => ['a' => $note], 'main' => []]];
        yield 'something that is not a box' => $with('note');
        yield 'a box without a kind' => $with(['text' => 'Hi']);
        yield 'an unknown kind' => $with(['kind' => 'script']);
        yield 'two guestbooks' => [['side' => [['kind' => 'guestbook']], 'main' => [['kind' => 'guestbook']]]];
        yield 'friends twice' => $with(['kind' => 'friends'], ['kind' => 'friends', 'title' => 'And more']);
        yield 'the stories twice' => $with(['kind' => 'stories'], ['kind' => 'stories']);
        yield 'too many boxes' => $with(...array_fill(0, 13, $note));
        yield 'a title that is a story' => $with(['kind' => 'stories', 'title' => str_repeat('a', 41)]);
        yield 'a title that is a list' => $with(['kind' => 'stories', 'title' => ['a']]);
        yield 'an empty note' => $with([...$note, 'text' => " \n "]);
        yield 'an endless note' => $with([...$note, 'text' => str_repeat('a', 501)]);
        yield 'a note without a color' => $with(['kind' => 'note', 'text' => 'Hi']);
        yield 'a note with a strange color' => $with([...$note, 'color' => 'url(https://evil.example/)']);
        yield 'an empty list' => $with([...$list, 'items' => []]);
        yield 'a list without an end' => $with([...$list, 'items' => array_fill(0, 21, ['text' => 'One'])]);
        yield 'a list of texts' => $with([...$list, 'items' => ['One']]);
        yield 'a list with a gap' => $with([...$list, 'items' => [['text' => '']]]);
        yield 'a list with a novel' => $with([...$list, 'items' => [['text' => str_repeat('a', 101)]]]);
        yield 'a link to a script' => $with([...$list, 'items' => [['text' => 'One', 'href' => 'javascript:alert(1)']]]);
        yield 'an endless link' => $with([...$list, 'items' => [['text' => 'One', 'href' => 'https://example.com/'.str_repeat('a', 500)]]]);
        yield 'a word as the sign of a list' => $with([...$list, 'marker' => 'film']);
        yield 'photos without photos' => $with(['kind' => 'photos', 'pictures' => []]);
        yield 'an album' => $with(['kind' => 'photos', 'pictures' => range(1, 13)]);
        yield 'photos from somewhere' => $with(['kind' => 'photos', 'pictures' => ['https://evil.example/photo.png']]);
        yield 'an endless artist' => $with([...$music, 'artist' => str_repeat('a', 101)]);
        yield 'music without a song' => $with(['kind' => 'music', 'artist' => 'Nobody']);
        yield 'music from a script' => $with([...$music, 'href' => 'javascript:alert(1)']);
        yield 'music from a list' => $with([...$music, 'href' => ['https://example.com']]);
    }
}
