<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class RecordingsTest extends TestCase
{
    use RefreshDatabase;

    private const string VIDEO = 'youtube/dQw4w9WgXcQ';

    private const string TRACK = 'spotify/track/0q6LuUqGLUiCPP1cbdwFs3';

    private const array YOUTUBE = [
        'title' => 'Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)',
        'author_name' => 'Rick Astley',
    ];

    private ?User $user = null;

    private function ask(string $source): TestResponse
    {
        $this->user ??= User::factory()->create();

        return $this->actingAs($this->user)->getJson(self::API."/recordings/$source");
    }

    /**
     * @param  array<string, mixed>  $entity
     */
    private static function player(array $entity): string
    {
        $data = json_encode(['props' => ['pageProps' => ['state' => ['data' => ['entity' => $entity]]]]]);

        return "<!DOCTYPE html><body><script id=\"__NEXT_DATA__\" type=\"application/json\">$data</script><script>1</script></body>";
    }

    public function test_youtube_knows_what_a_video_is_called(): void
    {
        Http::fake(['www.youtube.com/oembed*' => Http::response(self::YOUTUBE)]);

        $this->ask(self::VIDEO)->assertOk()->assertExactJson([
            'title' => 'Never Gonna Give You Up',
            'artist' => 'Rick Astley',
        ]);
        Http::assertSent(fn (Request $request) => $request['url'] === 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    }

    /**
     * @return iterable<string, array{string, string, array<string, mixed>, string, string|null}>
     */
    public static function recordings(): iterable
    {
        $id = '/0q6LuUqGLUiCPP1cbdwFs3';
        $artists = [['name' => 'Gorillaz', 'uri' => 'spotify:artist:1'], ['name' => 'De La Soul']];

        yield 'a song' => ["track$id", 'Feel Good Inc.', ['artists' => $artists], 'Feel Good Inc.', 'Gorillaz, De La Soul'];
        yield 'an album' => ["album$id", 'Plastic Beach', ['subtitle' => 'Gorillaz'], 'Plastic Beach', 'Gorillaz'];
        yield 'a playlist' => ["playlist$id", 'Rain', ['subtitle' => "Somebody,\u{a0}Else"], 'Rain', 'Somebody, Else'];
        yield 'an artist' => ["artist$id", 'Gorillaz', ['subtitle' => 'Top tracks'], 'Gorillaz', null];
        yield 'an episode' => ["episode$id", 'Bells', ['subtitle' => '99% Invisible'], 'Bells', '99% Invisible'];
        yield 'a podcast, and not its latest episode' => ["show$id", 'Bells', ['subtitle' => '99% Invisible'], '99% Invisible', null];
        yield 'a song on a page that has changed' => ["track$id", 'Rain', ['performers' => $artists], 'Rain', null];
        yield 'a podcast on a page that has changed' => ["show$id", 'Bells', [], 'Bells', null];
    }

    /**
     * @param  array<string, mixed>  $entity
     */
    #[DataProvider('recordings')]
    public function test_spotify_knows_what_something_is_called(string $id, string $name, array $entity, string $title, ?string $artist): void
    {
        Http::fake([
            'open.spotify.com/oembed*' => Http::response(['title' => $name]),
            "open.spotify.com/embed/$id" => Http::response(self::player($entity)),
        ]);

        $this->ask("spotify/$id")->assertOk()->assertExactJson(['title' => $title, 'artist' => $artist]);
        Http::assertSent(fn (Request $request) => ($request->data()['url'] ?? null) === "https://open.spotify.com/$id");
    }

    public function test_a_song_has_no_artist_if_the_player_does_not_answer(): void
    {
        foreach ([Http::response('<p>New!</p>'), Http::response(status: 500), Http::failedConnection()] as $i => $page) {
            Http::swap(new Factory);
            Http::fake(['open.spotify.com/oembed*' => Http::response(['title' => 'Rain']), 'open.spotify.com/embed/*' => $page]);

            $this->ask("spotify/track/{$i}q6LuUqGLUiCPP1cbdwFs3")->assertOk()->assertExactJson(['title' => 'Rain', 'artist' => null]);
        }
    }

    public function test_names_are_not_longer_than_on_a_player(): void
    {
        $name = str_repeat('ă', 100);
        Http::fake(['*' => Http::sequence([
            Http::response(['title' => $name, 'author_name' => " Two \n words "]),
            Http::response(['title' => $name.'!', 'author_name' => $name.'!']),
        ])]);

        $this->ask(self::VIDEO)->assertExactJson(['title' => $name, 'artist' => 'Two words']);
        $short = str_repeat('ă', 99).'…';
        $this->ask('youtube/9bZkp7q19f0')->assertExactJson(['title' => $short, 'artist' => $short]);
    }

    #[TestWith([400])]
    #[TestWith([401])]
    #[TestWith([403])]
    #[TestWith([404])]
    public function test_some_things_cannot_be_played_here(int $status): void
    {
        Http::fake(['*/oembed*' => Http::response('Nothing here', $status), '*/embed/*' => Http::response(self::player([]))]);

        $this->ask(self::VIDEO)->assertNotFound();
        $this->ask(self::TRACK)->assertNotFound();
    }

    public function test_an_answer_without_a_title_is_worth_nothing(): void
    {
        Http::fake(['*' => Http::response(['title' => ['?']])]);

        $this->ask(self::VIDEO)->assertNotFound();
    }

    public function test_the_services_do_not_always_answer(): void
    {
        Http::fake(['*/embed/*' => Http::response(self::player([])), '*/oembed*' => Http::sequence([
            Http::response(status: 500), Http::response(status: 429), Http::failedConnection(),
            Http::response(status: 500), Http::response(status: 429), Http::failedConnection(),
            Http::response(self::YOUTUBE),
        ])]);

        foreach ([self::VIDEO, self::TRACK] as $source) {
            $this->ask($source)->assertStatus(502);
            $this->ask($source)->assertStatus(502);
            $this->ask($source)->assertStatus(502);
        }

        // The next one may have more luck.
        $this->ask(self::VIDEO)->assertOk();
    }

    public function test_nobody_is_asked_twice(): void
    {
        Http::fake(['*' => Http::response(self::YOUTUBE)]);

        $this->ask(self::VIDEO)->assertOk();
        $this->travel(6)->days();
        $this->ask(self::VIDEO)->assertOk()->assertJsonPath('title', 'Never Gonna Give You Up');
        Http::assertSentCount(1);

        // But titles can change.
        $this->travel(2)->days();
        $this->ask(self::VIDEO)->assertOk();
        Http::assertSentCount(2);
    }

    public function test_this_is_for_authors(): void
    {
        Http::fake();

        $this->getJson(self::API.'/recordings/'.self::VIDEO)->assertUnauthorized();
        Http::assertNothingSent();
    }

    #[TestWith(['youtube/short'])]
    #[TestWith(['youtube/dQw4w9WgXcQQ'])]
    #[TestWith(['youtube/dQw4w9WgXc%C3%A9'])]
    #[TestWith(['spotify/user/0q6LuUqGLUiCPP1cbdwFs3'])]
    #[TestWith(['spotify/track/../../0q6LuUqGLUiCPP'])]
    #[TestWith(['vimeo/dQw4w9WgXcQ'])]
    public function test_nobody_can_send_the_server_anywhere_else(string $source): void
    {
        Http::fake();

        $this->ask($source)->assertNotFound();
        Http::assertNothingSent();
    }

    public function test_nobody_can_ask_all_the_time(): void
    {
        Http::fake(['*' => Http::response(self::YOUTUBE)]);

        for ($i = 0; $i < 30; $i++) {
            $this->ask(self::VIDEO)->assertOk();
        }
        $this->ask(self::VIDEO)->assertTooManyRequests();
    }
}
