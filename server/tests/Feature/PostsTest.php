<?php

namespace Tests\Feature;

use App\Models\Post;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class PostsTest extends TestCase
{
    use RefreshDatabase;

    private const array BODY = ['type' => 'doc', 'content' => [
        ['type' => 'paragraph', 'content' => [
            ['type' => 'text', 'text' => 'We left '],
            ['type' => 'text', 'text' => 'early', 'marks' => [['type' => 'bold']]],
            ['type' => 'text', 'text' => '.'],
        ]],
    ]];

    private const array STORY = ['title' => 'A day at the sea', 'body' => self::BODY, 'tags' => ['Travel', '#family']];

    public function test_guests_read_posts_from_new_to_old(): void
    {
        $posts = Post::factory(3)->create();

        $this->getJson(self::API.'/posts')
            ->assertOk()
            ->assertJsonPath('posts.*.id', $posts->pluck('id')->reverse()->values()->all())
            ->assertJsonPath('next', null);
    }

    public function test_a_post_in_the_list_has_what_a_card_shows_and_not_the_whole_text(): void
    {
        $this->travelTo('2026-12-24 18:30:00');
        $author = User::factory()->create(['name' => 'Kate Hill', 'avatar_emoji' => '🦋', 'avatar_color' => '#a0c4ff']);
        $post = Post::factory()->for($author, 'author')->tagged('Slow food', 'Đà Lạt')->likedBy(User::factory(2)->create())
            ->saying(str_repeat('seven words are in this short sentence ', 100))->create(['title' => 'Dinner']);

        $response = $this->getJson(self::API.'/posts')->assertOk();

        $response->assertJsonPath('posts.0', [
            'id' => $post->id,
            'title' => 'Dinner',
            'excerpt' => $response->json('posts.0.excerpt'),
            'minutes' => 3,
            'publishedAt' => '2026-12-24T18:30:00Z',
            'likes' => 2,
            'liked' => false,
            'comments' => 0,
            'tags' => [['name' => 'Slow food', 'slug' => 'slow-food'], ['name' => 'Đà Lạt', 'slug' => 'da-lat']],
            'author' => ['name' => 'Kate Hill', 'handle' => 'kate-hill', 'avatar' => ['emoji' => '🦋', 'color' => '#a0c4ff']],
            'cover' => null,
            'theme' => null,
        ]);
        $this->assertLessThanOrEqual(201, mb_strlen($response->json('posts.0.excerpt')));
        $this->assertStringEndsWith('…', $response->json('posts.0.excerpt'));
    }

    public function test_an_excerpt_ends_neatly(): void
    {
        $long = str_repeat('a', 198);

        $this->assertSame('Short.', Post::factory()->saying('Short.')->create()->excerpt);
        $this->assertSame($long.'…', Post::factory()->saying("$long. And so on.")->create()->excerpt);
        $this->assertSame('One Two', Post::factory()->saying("One\n\nTwo")->create()->excerpt);
    }

    public function test_pages_continue_where_the_last_one_ended_even_if_something_is_published_in_between(): void
    {
        $posts = Post::factory(25)->create();
        $newestFirst = $posts->pluck('id')->reverse()->values();

        $first = $this->getJson(self::API.'/posts')->assertJsonPath('posts.*.id', $newestFirst->take(10)->all());
        Post::factory()->create();
        $second = $this->getJson(self::API.'/posts?before='.$first->json('next'))
            ->assertJsonPath('posts.*.id', $newestFirst->slice(10, 10)->values()->all());
        $this->getJson(self::API.'/posts?before='.$second->json('next'))
            ->assertJsonPath('posts.*.id', $newestFirst->slice(20)->values()->all())
            ->assertJsonPath('next', null);
    }

    public function test_exactly_one_full_page_has_no_next_page(): void
    {
        Post::factory(10)->create();

        $this->getJson(self::API.'/posts')->assertJsonCount(10, 'posts')->assertJsonPath('next', null);
    }

    public function test_the_number_of_queries_does_not_grow_with_the_number_of_posts(): void
    {
        $count = function (): int {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->getJson(self::API.'/posts')->assertOk();

            return count(DB::getQueryLog());
        };

        Post::factory()->tagged('one')->create();
        $forOne = $count();
        Post::factory(8)->tagged('one', 'two')->create();

        $this->assertSame($forOne, $count());
        $this->assertLessThanOrEqual(3, $forOne);
    }

    #[TestWith(['sea', ['A day at the sea']])]
    #[TestWith(['SEA early', ['A day at the sea']])]
    #[TestWith(['da lat', ['Đà Lạt in the rain']])]
    #[TestWith(['Đà Lạt', ['Đà Lạt in the rain']])]
    #[TestWith(['travel', ['Đà Lạt in the rain', 'A day at the sea']])]
    #[TestWith(['100%', ['100% cotton']])]
    #[TestWith(['a_day', []])]
    #[TestWith(['sea mountains', []])]
    #[TestWith(['   ', ['100% cotton', 'Đà Lạt in the rain', 'A day at the sea']])]
    public function test_search_finds_posts_that_contain_every_word(string $search, array $titles): void
    {
        Post::factory()->tagged('travel')->saying('We left early.')->create(['title' => 'A day at the sea']);
        Post::factory()->tagged('travel')->saying('Coffee.')->create(['title' => 'Đà Lạt in the rain']);
        Post::factory()->saying('Shirts.')->create(['title' => '100% cotton']);

        $this->getJson(self::API.'/posts?'.http_build_query(['search' => $search]))
            ->assertOk()
            ->assertJsonPath('posts.*.title', $titles);
    }

    public function test_posts_can_be_filtered_by_tag_and_author(): void
    {
        $kate = User::factory()->create(['name' => 'Kate Hill']);
        $byKate = Post::factory()->for($kate, 'author')->tagged('music')->create();
        $byOther = Post::factory()->tagged('music', 'film')->create();
        Post::factory()->create();

        $this->getJson(self::API.'/posts?tag=music')->assertJsonPath('posts.*.id', [$byOther->id, $byKate->id]);
        $this->getJson(self::API.'/posts?author=kate-hill')->assertJsonPath('posts.*.id', [$byKate->id]);
        $this->getJson(self::API.'/posts?tag=film&author=kate-hill')->assertJsonPath('posts', []);
        $this->getJson(self::API.'/posts?tag=nothing-has-this-tag')->assertOk()->assertJsonPath('posts', []);
    }

    #[TestWith(['before=0'])]
    #[TestWith(['before=soon'])]
    #[TestWith(['search[]=a'])]
    #[TestWith(['tag[]=a'])]
    public function test_a_senseless_list_request_is_refused(string $query): void
    {
        $this->getJson(self::API.'/posts?'.$query)->assertUnprocessable();
    }

    public function test_a_post_has_its_own_page_with_its_neighbours_by_the_same_author(): void
    {
        $author = User::factory()->create();
        [$older, $post, $newer] = Post::factory(3)->for($author, 'author')->create()->all();
        Post::factory()->create();

        $this->getJson(self::API.'/posts/'.$post->id)
            ->assertOk()
            ->assertJsonPath('id', $post->id)
            ->assertJsonPath('body', $post->body->jsonSerialize())
            ->assertJsonPath('mine', false)
            ->assertJsonPath('older', ['id' => $older->id, 'title' => $older->title])
            ->assertJsonPath('newer', ['id' => $newer->id, 'title' => $newer->title]);

        $this->actingAs($author)->getJson(self::API.'/posts/'.$newer->id)
            ->assertJsonPath('mine', true)
            ->assertJsonPath('newer', null);
    }

    public function test_writing_a_post(): void
    {
        $author = User::factory()->create();

        $response = $this->actingAs($author)->postJson(self::API.'/posts', [...self::STORY, 'user_id' => 999, 'likes' => 999])
            ->assertCreated()
            ->assertJsonPath('title', 'A day at the sea')
            ->assertJsonPath('body', self::BODY)
            ->assertJsonPath('tags.*.slug', ['travel', 'family'])
            ->assertJsonPath('likes', 0)
            ->assertJsonPath('mine', true);

        $this->assertDatabaseHas('posts', ['id' => $response->json('id'), 'user_id' => $author->id]);
    }

    public function test_a_post_can_have_its_own_look(): void
    {
        $theme = ['page' => '#0b1033', 'backdrop' => 'stars', 'paper' => '#1a1d45', 'accent' => '#FFD166', 'font' => 'lora', 'weather' => 'snow'];
        $this->actingAs(User::factory()->create());

        $id = $this->postJson(self::API.'/posts', [...self::STORY, 'theme' => [...$theme, 'texture' => null]])
            ->assertCreated()
            ->assertJsonPath('theme', $theme)
            ->json('id');
        $this->getJson(self::API.'/posts')->assertJsonPath('posts.0.theme', $theme);

        $this->putJson(self::API.'/posts/'.$id, [...self::STORY, 'theme' => null])->assertOk()->assertJsonPath('theme', null);
        $this->putJson(self::API.'/posts/'.$id, self::STORY)->assertOk()->assertJsonPath('theme', null);
    }

    #[TestWith([['page' => 'red']])]
    #[TestWith([['page' => '#fff']])]
    #[TestWith([['paper' => '#ffffff;position:fixed']])]
    #[TestWith([['accent' => null]])]
    #[TestWith([['backdrop' => 'url(https://evil.example/)']])]
    #[TestWith([['font' => 'Comic Sans']])]
    #[TestWith([['weather' => ['snow']]])]
    #[TestWith([['css' => 'body{display:none}']])]
    public function test_strange_looks_are_refused(array $change): void
    {
        $theme = ['page' => '#0b1033', 'paper' => '#1a1d45', 'accent' => '#ffd166', ...$change];

        $this->actingAs(User::factory()->create())
            ->postJson(self::API.'/posts', [...self::STORY, 'theme' => $theme])
            ->assertUnprocessable();

        $this->assertDatabaseEmpty('posts');
    }

    public function test_a_song_alone_is_a_story_and_can_be_found_by_its_title(): void
    {
        $user = User::factory()->create();
        $song = ['type' => 'player', 'attrs' => [
            'source' => 'youtube/dQw4w9WgXcQ', 'look' => 'cassette', 'title' => 'Never Gonna Give You Up', 'artist' => 'Rick Astley',
        ]];
        $post = ['title' => 'Song of the day', 'body' => ['type' => 'doc', 'content' => [$song]]];

        $this->actingAs($user)->postJson(self::API.'/posts', $post)
            ->assertCreated()
            ->assertJsonPath('body.content', [$song])
            ->assertJsonPath('excerpt', 'Never Gonna Give You Up – Rick Astley');
        $this->getJson(self::API.'/posts?search=astley+gonna')->assertJsonPath('posts.*.title', ['Song of the day']);
    }

    public function test_posts_from_the_time_before_there_were_formats_are_converted(): void
    {
        $post = Post::factory()->create();
        DB::table('posts')->update(['body' => "One\n\nTwo"]);
        $migration = require database_path('migrations/2026_12_25_000004_turn_texts_into_documents.php');

        $migration->up();
        $this->assertSame("One\nTwo", $post->refresh()->body->text());

        $migration->down();
        $this->assertDatabaseHas('posts', ['body' => "One\n\nTwo"]);
    }

    public function test_the_same_tag_is_only_stored_once(): void
    {
        $this->actingAs(User::factory()->create());

        $this->postJson(self::API.'/posts', [...self::STORY, 'tags' => ['Café', 'cafe', ' #CAFE ']])->assertJsonCount(1, 'tags');
        $this->postJson(self::API.'/posts', [...self::STORY, 'tags' => ['cafe']])->assertJsonPath('tags.0.name', 'Café');

        $this->assertSame(1, Tag::count());
    }

    public function test_editing_a_post(): void
    {
        $author = User::factory()->create();
        $post = Post::factory()->for($author, 'author')->tagged('old')->create();

        $this->actingAs($author)->putJson(self::API.'/posts/'.$post->id, self::STORY)
            ->assertOk()
            ->assertJsonPath('title', 'A day at the sea')
            ->assertJsonPath('excerpt', 'We left early.')
            ->assertJsonPath('tags.*.slug', ['travel', 'family']);

        $this->getJson(self::API.'/posts?search=early')->assertJsonPath('posts.*.id', [$post->id]);
    }

    public function test_deleting_a_post_takes_its_likes_along(): void
    {
        $author = User::factory()->create();
        $post = Post::factory()->for($author, 'author')->tagged('old')->likedBy([$author])->create();

        $this->actingAs($author)->deleteJson(self::API.'/posts/'.$post->id)->assertNoContent();

        $this->getJson(self::API.'/posts/'.$post->id)->assertNotFound();
        $this->assertDatabaseEmpty('likes');
        $this->assertDatabaseEmpty('post_tag');
    }

    public function test_nobody_can_change_the_posts_of_others(): void
    {
        $post = Post::factory()->create(['title' => 'Mine']);
        $this->actingAs(User::factory()->create());

        $this->putJson(self::API.'/posts/'.$post->id, self::STORY)->assertForbidden();
        $this->deleteJson(self::API.'/posts/'.$post->id)->assertForbidden();

        $this->assertDatabaseHas('posts', ['id' => $post->id, 'title' => 'Mine']);
    }

    public function test_guests_cannot_write(): void
    {
        $post = Post::factory()->create();

        $this->postJson(self::API.'/posts', self::STORY)->assertUnauthorized();
        $this->putJson(self::API.'/posts/'.$post->id, self::STORY)->assertUnauthorized();
        $this->deleteJson(self::API.'/posts/'.$post->id)->assertUnauthorized();

        $this->assertDatabaseCount('posts', 1);
    }

    #[TestWith([['title' => ''], 'title'])]
    #[TestWith([['title' => ['a']], 'title'])]
    #[TestWith([['body' => null], 'body'])]
    #[TestWith([['body' => '<b>Hello</b>'], 'body'])]
    #[TestWith([['body' => ['type' => 'doc', 'content' => []]], 'body'])]
    #[TestWith([['body' => ['type' => 'doc', 'content' => [['type' => 'script']]]], 'body'])]
    #[TestWith([['tags' => ['a', 'b', 'c', 'd', 'e', 'f']], 'tags'])]
    #[TestWith([['tags' => [['a']]], 'tags.0'])]
    public function test_incomplete_posts_are_refused(array $change, string $field): void
    {
        $this->actingAs(User::factory()->create())
            ->postJson(self::API.'/posts', [...self::STORY, ...$change])
            ->assertUnprocessable()
            ->assertJsonValidationErrors($field);

        $this->assertDatabaseEmpty('posts');
    }

    public function test_a_title_has_a_limit(): void
    {
        $this->actingAs(User::factory()->create());

        $this->postJson(self::API.'/posts', [...self::STORY, 'title' => str_repeat('ă', 120)])->assertCreated();
        $this->postJson(self::API.'/posts', [...self::STORY, 'title' => str_repeat('ă', 121)])
            ->assertJsonValidationErrors('title');
    }
}
