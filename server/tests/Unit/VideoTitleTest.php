<?php

namespace Tests\Unit;

use App\Support\VideoTitle;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class VideoTitleTest extends TestCase
{
    /**
     * Most of these are what YouTube really says about some of its most popular videos.
     *
     * @return iterable<array{string, string, string, string}>
     */
    public static function titles(): iterable
    {
        yield ['Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)', 'Rick Astley', 'Never Gonna Give You Up', 'Rick Astley'];
        yield ['Queen – Bohemian Rhapsody (Official Video Remastered)', 'Queen Official', 'Bohemian Rhapsody', 'Queen'];
        yield ['a-ha - Take On Me (Official Video) [4K]', 'a-ha', 'Take On Me', 'a-ha'];
        yield ["Guns N' Roses - Sweet Child O' Mine (Official Music Video)", 'GunsNRosesVEVO', "Sweet Child O' Mine", "Guns N' Roses"];
        yield ['Luis Fonsi - Despacito ft. Daddy Yankee', 'LuisFonsiVEVO', 'Despacito ft. Daddy Yankee', 'Luis Fonsi'];
        yield ['Mark Ronson - Uptown Funk (Official Video) ft. Bruno Mars', 'MarkRonsonVEVO', 'Uptown Funk ft. Bruno Mars', 'Mark Ronson'];
        yield ['PSY - GANGNAM STYLE(강남스타일) M/V', 'officialpsy', 'GANGNAM STYLE(강남스타일)', 'PSY'];
        yield ['NƠI NÀY CÓ ANH | OFFICIAL MUSIC VIDEO | SƠN TÙNG M-TP', 'Sơn Tùng M-TP Official', 'NƠI NÀY CÓ ANH', 'SƠN TÙNG M-TP'];

        // A song from a record company
        yield ['On Melancholy Hill', 'Gorillaz - Topic', 'On Melancholy Hill', 'Gorillaz'];
        yield ['Someone Else - A Song', 'ImagineDragonsVEVO', 'Someone Else - A Song', 'ImagineDragons'];

        // No songs
        yield ['Me at the zoo', 'jawed', 'Me at the zoo', 'jawed'];
        yield ['Keyboard Cat', 'Keyboard Cat!', 'Keyboard Cat', 'Keyboard Cat!'];
        yield ['Charlie bit my finger - again !', 'HDCYT', 'Charlie bit my finger - again !', 'HDCYT'];
        yield [
            'Big Buck Bunny 60fps 4K - Official Blender Foundation Short Film', 'Blender',
            'Big Buck Bunny 60fps 4K - Official Blender Foundation Short Film', 'Blender',
        ];

        // Some songs are really called like that.
        yield ['Madonna - Music (Official Video)', 'Madonna', 'Music', 'Madonna'];
        yield ['India.Arie - Video', 'IndiaArieVEVO', 'Video', 'India.Arie'];
        yield ['Nirvana - Lithium (Live Video) [Official Audio]', 'Nirvana', 'Lithium (Live Video)', 'Nirvana'];
        yield ['!!! - Must Be the Moon', 'Warp Records', '!!! - Must Be the Moon', 'Warp Records'];
        yield ['(Official Video)', 'Nobody', '(Official Video)', 'Nobody'];
    }

    #[DataProvider('titles')]
    public function test_a_title_becomes_a_song_and_its_artist(string $title, string $channel, string $song, string $artist): void
    {
        $this->assertSame(['title' => $song, 'artist' => $artist], VideoTitle::tidy($title, $channel));
    }
}
