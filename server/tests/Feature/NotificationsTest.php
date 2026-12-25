<?php

namespace Tests\Feature;

use App\Models\Notification;
use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NotificationsTest extends TestCase
{
    use RefreshDatabase;

    private User $author;

    private User $reader;

    private Post $post;

    protected function setUp(): void
    {
        parent::setUp();

        $this->author = User::factory()->create();
        $this->reader = User::factory()->create(['name' => 'Kate Hill', 'avatar_emoji' => '🦋', 'avatar_color' => '#a0c4ff']);
        $this->post = Post::factory()->for($this->author, 'author')->create(['title' => 'Soup']);
    }

    public function test_authors_hear_about_likes_and_comments(): void
    {
        $this->travelTo('2026-12-24 18:30:00');
        $this->actingAs($this->reader);
        $this->putJson(self::API."/posts/{$this->post->id}/like")->assertOk();
        $this->postJson(self::API."/posts/{$this->post->id}/comments", ['body' => 'So good!'])->assertCreated();

        $kate = ['name' => 'Kate Hill', 'handle' => 'kate-hill', 'avatar' => ['emoji' => '🦋', 'color' => '#a0c4ff']];
        $soup = ['id' => $this->post->id, 'title' => 'Soup'];
        $time = '2026-12-24T18:30:00Z';
        $this->actingAs($this->author);
        $this->getJson(self::API.'/session')->assertJsonPath('news', 2);
        $this->getJson(self::API.'/notifications')->assertOk()->assertExactJson(['notifications' => [
            ['id' => 2, 'about' => 'comment', 'actor' => $kate, 'post' => $soup, 'comment' => 'So good!', 'at' => $time, 'isNew' => true],
            ['id' => 1, 'about' => 'like', 'actor' => $kate, 'post' => $soup, 'comment' => null, 'at' => $time, 'isNew' => true],
        ]]);
    }

    public function test_reading_them_leaves_what_has_come_in_since(): void
    {
        $this->actingAs($this->reader);
        $this->putJson(self::API."/posts/{$this->post->id}/like");
        $this->postJson(self::API."/posts/{$this->post->id}/comments", ['body' => 'Late']);

        $this->actingAs($this->author)->postJson(self::API.'/notifications/read', ['until' => 1])->assertNoContent();

        $this->getJson(self::API.'/session')->assertJsonPath('news', 1);
        $this->getJson(self::API.'/notifications')->assertJsonPath('notifications.*.isNew', [true, false]);
    }

    public function test_nobody_is_told_what_they_did_themselves(): void
    {
        $this->actingAs($this->author);
        $this->putJson(self::API."/posts/{$this->post->id}/like");
        $this->postJson(self::API."/posts/{$this->post->id}/comments", ['body' => 'My own']);

        $this->assertDatabaseEmpty('notifications');
    }

    public function test_changing_ones_mind_is_no_news(): void
    {
        $this->actingAs($this->reader);
        $url = self::API."/posts/{$this->post->id}/like";

        $this->putJson($url);
        $this->putJson($url);
        $this->assertDatabaseCount('notifications', 1);
        $this->deleteJson($url);
        $this->assertDatabaseEmpty('notifications');

        $comment = $this->postJson(self::API."/posts/{$this->post->id}/comments", ['body' => 'Oops'])->json('id');
        $this->deleteJson(self::API."/comments/$comment");
        $this->assertDatabaseEmpty('notifications');
    }

    public function test_they_go_with_the_post(): void
    {
        $this->actingAs($this->reader)->putJson(self::API."/posts/{$this->post->id}/like");
        $this->actingAs($this->author)->deleteJson(self::API."/posts/{$this->post->id}")->assertNoContent();

        $this->getJson(self::API.'/notifications')->assertExactJson(['notifications' => []]);
    }

    public function test_nobody_sees_the_news_of_others(): void
    {
        $this->actingAs($this->reader)->putJson(self::API."/posts/{$this->post->id}/like");

        $this->getJson(self::API.'/notifications')->assertExactJson(['notifications' => []]);
        $this->postJson(self::API.'/notifications/read', ['until' => 99])->assertNoContent();
        $this->assertNull(Notification::sole()->read_at);
    }

    public function test_guests_have_no_news(): void
    {
        $this->getJson(self::API.'/notifications')->assertUnauthorized();
        $this->postJson(self::API.'/notifications/read', ['until' => 1])->assertUnauthorized();
    }
}
