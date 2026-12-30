<?php

namespace Tests\Unit;

use App\Support\Document;
use App\Support\MalformedDocument;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\TestCase;

class DocumentTest extends TestCase
{
    /**
     * The web app has a test with the same file. So both sides agree on what a document can be.
     */
    public function test_everything_that_the_editor_can_do_is_allowed(): void
    {
        $json = (string) file_get_contents(__DIR__.'/../fixtures/everything.json');

        $document = Document::from(json_decode($json, associative: true));

        $this->assertJsonStringEqualsJsonString($json, (string) json_encode($document));
    }

    public function test_the_text_has_a_line_for_every_block(): void
    {
        $json = (string) file_get_contents(__DIR__.'/../fixtures/everything.json');

        $document = Document::stored($json);
        $lines = preg_split('/\n+/', $document->text());

        $this->assertSame([
            'Everything at once',
            'Plain, bold, all of it, red, huge marked and bold and a link. Tiếng Việt 🦊',
            'Writing is a passion',
            'One',
            'Inside',
            'Two',
        ], $lines);
        $this->assertSame("My desk\nNever Gonna Give You Up – Rick Astley", $document->captions());
        $this->assertSame($lines[1], $document->prose());
    }

    public function test_a_story_without_text_is_introduced_by_its_captions(): void
    {
        $song = ['type' => 'player', 'attrs' => ['source' => 'youtube/dQw4w9WgXcQ', 'look' => 'cassette', 'artist' => 'Rick Astley']];

        $this->assertSame('Rick Astley', Document::from(self::doc($song))->prose());
        $this->assertSame('Rick', Document::from(self::doc($song, [
            'type' => 'heading', 'attrs' => ['level' => 2], 'content' => [['type' => 'text', 'text' => 'Rick']],
        ]))->prose());
    }

    #[TestWith(['youtube/dQw4w9WgXcQ'])]
    #[TestWith(['youtube/J---aiyznGQ'])]
    #[TestWith(['spotify/track/4cOdK2wGLETKBW3PvgPWqT'])]
    #[TestWith(['spotify/album/4cOdK2wGLETKBW3PvgPWqT'])]
    #[TestWith(['spotify/playlist/4cOdK2wGLETKBW3PvgPWqT'])]
    #[TestWith(['spotify/artist/4cOdK2wGLETKBW3PvgPWqT'])]
    #[TestWith(['spotify/show/4cOdK2wGLETKBW3PvgPWqT'])]
    #[TestWith(['spotify/episode/4cOdK2wGLETKBW3PvgPWqT'])]
    public function test_music_and_videos_can_be_a_story(string $source): void
    {
        foreach (['television', 'turntable', 'cassette'] as $look) {
            $player = ['type' => 'player', 'attrs' => [
                'source' => $source,
                'look' => $look,
                'width' => 40,
                'start' => 86_399,
                'title' => str_repeat('ă', 100),
                'stickers' => [['emoji' => '🎶', 'x' => 90, 'y' => 10, 'size' => 64, 'tilt' => 12]],
            ]];
            $document = Document::from(self::doc($player));

            $this->assertSame([$player], $document->jsonSerialize()['content']);
            $this->assertFalse($document->isBlank());
        }
    }

    public function test_pictures_are_found_in_their_order(): void
    {
        $picture = fn (int $id) => ['type' => 'picture', 'attrs' => ['id' => $id]];

        $document = Document::from(self::doc($picture(7), ['type' => 'paragraph'], $picture(3), $picture(7)));

        $this->assertSame([7, 3], $document->pictures());
        $this->assertFalse($document->isBlank());
    }

    public function test_plain_text_becomes_paragraphs(): void
    {
        $document = Document::fromText("  One\ntwo.\r\n\r\n \n\nThree  ");

        $this->assertSame("One two.\nThree", $document->text());
        $this->assertCount(2, $document->jsonSerialize()['content']);
        $this->assertTrue(Document::fromText(" \n ")->isBlank());
    }

    public function test_what_is_as_usual_does_not_have_to_be_stored(): void
    {
        $document = Document::from(self::doc(['type' => 'paragraph', 'attrs' => ['align' => null], 'content' => []]));

        $this->assertSame('{"type":"doc","content":[{"type":"paragraph"}]}', json_encode($document));
    }

    #[TestWith(['🦄'])]
    #[TestWith(['❤️'])]
    #[TestWith(['👩‍🚀'])]
    #[TestWith(['👍🏽'])]
    #[TestWith(['🇻🇳'])]
    #[TestWith(['1️⃣'])]
    public function test_every_emoji_can_be_a_sticker(string $emoji): void
    {
        $sticker = ['emoji' => $emoji, 'x' => 110, 'y' => -5, 'size' => 96, 'tilt' => -12];
        $document = Document::from(self::doc(['type' => 'quote', 'attrs' => ['stickers' => [[...$sticker, 'onclick' => 'alert(1)']]]]));

        $this->assertSame([$sticker], $document->jsonSerialize()['content'][0]['attrs']['stickers'] ?? null);
    }

    #[DataProvider('strangeDocuments')]
    public function test_everything_else_is_refused(mixed $input): void
    {
        $this->expectException(MalformedDocument::class);

        Document::from($input);
    }

    /**
     * @return iterable<string, array{mixed}>
     */
    public static function strangeDocuments(): iterable
    {
        $text = fn (mixed ...$changes) => self::doc(['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'a', ...$changes]]]);
        $marked = fn (mixed ...$marks) => $text(marks: $marks);
        $link = fn (mixed $href) => $marked(['type' => 'link', 'attrs' => ['href' => $href]]);

        yield 'nothing' => [null];
        yield 'text' => ['<p>Hi</p>'];
        yield 'a paragraph alone' => [['type' => 'paragraph']];
        yield 'an unknown block' => [self::doc(['type' => 'script'])];
        yield 'a block without a type' => [self::doc(['content' => []])];
        yield 'text outside of a block' => [self::doc(['type' => 'text', 'text' => 'a'])];
        yield 'a paragraph in a paragraph' => [self::doc(['type' => 'paragraph', 'content' => [['type' => 'paragraph']]])];
        yield 'a list without items' => [self::doc(['type' => 'bulletList', 'content' => [['type' => 'paragraph']]])];
        yield 'content that is not a list' => [self::doc(['type' => 'paragraph', 'content' => ['a' => ['type' => 'break']]])];
        yield 'empty text' => [$text(text: '')];
        yield 'text that is a number' => [$text(text: 1)];
        yield 'an unknown attribute' => [self::doc(['type' => 'paragraph', 'attrs' => ['onclick' => 'alert(1)']])];
        yield 'an unknown value' => [self::doc(['type' => 'paragraph', 'attrs' => ['align' => 'center;color:red']])];
        yield 'a value of the wrong type' => [self::doc(['type' => 'heading', 'attrs' => ['level' => '2']])];
        yield 'a value that is a list' => [self::doc(['type' => 'heading', 'attrs' => ['level' => [2]]])];
        yield 'the title of the page' => [self::doc(['type' => 'heading', 'attrs' => ['level' => 1]])];
        yield 'a heading without a level' => [self::doc(['type' => 'heading'])];
        yield 'an unknown mark' => [$marked(['type' => 'style', 'attrs' => ['css' => 'position:fixed']])];
        yield 'the same mark twice' => [$marked(['type' => 'bold'], ['type' => 'bold'])];
        yield 'a mark that is not one' => [$marked('bold')];
        yield 'an unknown color' => [$marked(['type' => 'color', 'attrs' => ['color' => 'url(//evil.example)']])];
        yield 'half a highlight' => [$marked(['type' => 'highlight', 'attrs' => ['color' => 'yellow']])];
        yield 'a link to a script' => [$link('javascript:alert(1)')];
        yield 'a link to a script in disguise' => [$link(" java\nscript:alert(1)")];
        yield 'a link to data' => [$link('data:text/html,<script>alert(1)</script>')];
        yield 'a link that breaks out' => [$link('https://example.com/" onclick="alert(1)')];
        yield 'a link without protocol' => [$link('//evil.example')];
        yield 'a link that never ends' => [$link('https://example.com/'.str_repeat('a', 2000))];
        $picture = fn (mixed ...$attrs) => self::doc(['type' => 'picture', 'attrs' => $attrs]);
        yield 'a picture from somewhere' => [$picture(id: 'https://evil.example/pixel.gif')];
        yield 'a picture without an id' => [$picture(frame: 'tape')];
        yield 'a picture that is too wide' => [$picture(id: 1, width: 101)];
        yield 'a picture that is upside down' => [$picture(id: 1, tilt: 180)];
        yield 'a picture with half a tilt' => [$picture(id: 1, tilt: 1.5)];
        yield 'a book below a picture' => [$picture(id: 1, caption: str_repeat('a', 301))];
        yield 'a picture in a paragraph' => [self::doc(['type' => 'paragraph', 'content' => [['type' => 'picture', 'attrs' => ['id' => 1]]]])];
        $player = fn (mixed ...$attrs) => self::doc(['type' => 'player', 'attrs' => ['source' => 'youtube/dQw4w9WgXcQ', 'look' => 'television', ...$attrs]]);
        yield 'a video from anywhere' => [$player(source: 'https://evil.example/embed/dQw4w9WgXcQ')];
        yield 'a video with an address' => [$player(source: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')];
        yield 'a video of a service that nobody knows' => [$player(source: 'vimeo/dQw4w9WgXcQ')];
        yield 'a video that leads somewhere else' => [$player(source: 'youtube/../../../evi')];
        yield 'a video with something behind it' => [$player(source: 'youtube/dQw4w9WgXcQ?a=1')];
        yield 'a video with a line behind it' => [$player(source: "youtube/dQw4w9WgXcQ\n")];
        yield 'a video with something in front of it' => [$player(source: '/youtube/dQw4w9WgXcQ')];
        yield 'a song that is a user' => [$player(source: 'spotify/user/4cOdK2wGLETKBW3PvgPWqT')];
        yield 'a song that is too short' => [$player(source: 'spotify/track/4cOdK2wGLETKBW3PvgPWq')];
        yield 'a video that is a number' => [$player(source: 1)];
        yield 'a video without a source' => [$player(source: null)];
        yield 'a video without a look' => [$player(look: null)];
        yield 'a video on a toaster' => [$player(look: 'toaster')];
        yield 'a video from the beginning' => [$player(start: 0)];
        yield 'a video that starts tomorrow' => [$player(start: 86_400)];
        yield 'a video that starts at a word' => [$player(start: '42')];
        yield 'a video for ants' => [$player(width: 39)];
        yield 'a video that is too wide' => [$player(width: 101)];
        yield 'a video that falls over' => [$player(tilt: 16)];
        yield 'a video in the middle of nowhere' => [$player(align: 'center')];
        yield 'an endless title' => [$player(title: str_repeat('ă', 101))];
        yield 'an endless artist' => [$player(artist: str_repeat('ă', 101))];
        yield 'a video in a list' => [self::doc(['type' => 'bulletList', 'content' => [['type' => 'listItem', 'content' => [$player()['content'][0]]]]])];
        $stuck = fn (mixed ...$changes) => self::doc(['type' => 'paragraph', 'attrs' => ['stickers' => [
            ['emoji' => '🦄', 'x' => 50, 'y' => 50, 'size' => 64, 'tilt' => 0, ...$changes],
        ]]]);
        yield 'a sticker that is a word' => [$stuck(emoji: 'Hi')];
        yield 'a sticker that is a letter' => [$stuck(emoji: 'a')];
        yield 'two emoji in one sticker' => [$stuck(emoji: '🦄🦄')];
        yield 'a sticker far away' => [$stuck(x: 121)];
        yield 'a sticker far below' => [$stuck(y: 301)];
        yield 'a sticker without a place' => [$stuck(y: null)];
        yield 'a sticker as large as a house' => [$stuck(size: 161)];
        yield 'a sticker with half a pixel' => [$stuck(size: 24.5)];
        yield 'a sticker on a divider' => [self::doc(['type' => 'divider', 'attrs' => ['stickers' => [['emoji' => '🦄', 'x' => 1, 'y' => 1, 'size' => 64, 'tilt' => 0]]]])];
        yield 'a sticker inside of a list' => [self::doc(['type' => 'bulletList', 'content' => [['type' => 'listItem', 'content' => [$stuck()['content'][0]]]]])];
        yield 'an album' => [self::doc(['type' => 'paragraph', 'attrs' => ['stickers' => array_fill(0, 13, ['emoji' => '🦄', 'x' => 1, 'y' => 1, 'size' => 64, 'tilt' => 0])]])];
        yield 'a book' => [$text(text: str_repeat('ă', 100_001))];
        yield 'too many parts' => [self::doc(...array_fill(0, 10_001, ['type' => 'paragraph']))];
        yield 'too deep a list' => [self::doc(self::nested(20))];
    }

    /**
     * @param  array<string, mixed>  ...$blocks
     * @return array<string, mixed>
     */
    private static function doc(array ...$blocks): array
    {
        return ['type' => 'doc', 'content' => $blocks];
    }

    /**
     * @return array<string, mixed>
     */
    private static function nested(int $levels): array
    {
        $inside = $levels > 0 ? self::nested($levels - 1) : ['type' => 'paragraph'];

        return ['type' => 'bulletList', 'content' => [['type' => 'listItem', 'content' => [$inside]]]];
    }
}
