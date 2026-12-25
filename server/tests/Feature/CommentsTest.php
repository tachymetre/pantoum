<?php

namespace Tests\Feature;

use App\Models\Comment;
use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class CommentsTest extends TestCase
{
    use RefreshDatabase;

    public function test_everybody_can_read_a_conversation_from_the_beginning(): void
    {
        $this->travelTo('2026-12-24 18:30:00');
        $author = User::factory()->create(['name' => 'Kate Hill', 'avatar_emoji' => '🦋', 'avatar_color' => '#a0c4ff']);
        $post = Post::factory()->create();
        $first = Comment::factory()->for($post)->for($author, 'author')->create(['body' => "Hello\nthere"]);
        $second = Comment::factory()->for($post)->create();
        Comment::factory()->create();

        $this->getJson(self::API."/posts/$post->id/comments")
            ->assertOk()
            ->assertJsonPath('comments.*.id', [$first->id, $second->id])
            ->assertJsonPath('comments.0', [
                'id' => $first->id,
                'body' => "Hello\nthere",
                'createdAt' => '2026-12-24T18:30:00Z',
                'author' => ['name' => 'Kate Hill', 'handle' => 'kate-hill', 'avatar' => ['emoji' => '🦋', 'color' => '#a0c4ff']],
                'removable' => false,
            ])
            ->assertJsonPath('next', null);
        $this->getJson(self::API.'/posts/999/comments')->assertNotFound();
    }

    public function test_a_post_comes_with_the_beginning_of_its_conversation(): void
    {
        $post = Post::factory()->create();
        Comment::factory(21)->for($post)->create();

        $this->getJson(self::API.'/posts/'.$post->id)
            ->assertJsonPath('comments', 21)
            ->assertJsonCount(20, 'conversation.comments')
            ->assertJsonPath('conversation', $this->getJson(self::API."/posts/$post->id/comments")->json());
    }

    public function test_long_conversations_come_in_pages_and_with_few_queries(): void
    {
        $post = Post::factory()->create();
        $ids = Comment::factory(21)->for($post)->create()->pluck('id');
        $this->actingAs(User::factory()->create());

        DB::enableQueryLog();
        $first = $this->getJson(self::API."/posts/$post->id/comments")
            ->assertJsonPath('comments.*.id', $ids->take(20)->all())
            ->assertJsonPath('next', $ids[19]);
        $this->assertLessThanOrEqual(3, count(DB::getQueryLog()));

        $this->getJson(self::API."/posts/$post->id/comments?after=".$first->json('next'))
            ->assertJsonPath('comments.*.id', [$ids[20]])
            ->assertJsonPath('next', null);
    }

    public function test_a_comment_counts_on_the_post(): void
    {
        $user = User::factory()->create();
        $post = Post::factory()->create();

        $this->actingAs($user)->postJson(self::API."/posts/$post->id/comments", ['body' => ' Nice! 🎉 ', 'user_id' => 999])
            ->assertCreated()
            ->assertJsonPath('body', 'Nice! 🎉')
            ->assertJsonPath('author.handle', $user->handle)
            ->assertJsonPath('removable', true);

        $this->getJson(self::API.'/posts')->assertJsonPath('posts.0.comments', 1);
        $this->getJson(self::API.'/posts/'.$post->id)->assertJsonPath('comments', 1);
    }

    #[TestWith([''])]
    #[TestWith(["  \n "])]
    #[TestWith([['a']])]
    #[TestWith([null])]
    public function test_empty_comments_are_refused(mixed $body): void
    {
        $post = Post::factory()->create();

        $this->actingAs(User::factory()->create())
            ->postJson(self::API."/posts/$post->id/comments", ['body' => $body])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('body');
        $this->postJson(self::API."/posts/$post->id/comments", ['body' => str_repeat('a', 2001)])->assertUnprocessable();
    }

    public function test_guests_cannot_say_anything(): void
    {
        $comment = Comment::factory()->create();

        $this->postJson(self::API."/posts/$comment->post_id/comments", ['body' => 'Hi'])->assertUnauthorized();
        $this->deleteJson(self::API."/comments/$comment->id")->assertUnauthorized();
        $this->assertDatabaseCount('comments', 1);
    }

    public function test_only_its_author_and_the_host_can_remove_a_comment(): void
    {
        $post = Post::factory()->create();
        [$first, $second] = Comment::factory(2)->for($post)->create()->all();

        $this->actingAs(User::factory()->create())->deleteJson(self::API."/comments/$first->id")->assertForbidden();

        $this->actingAs($first->author)->getJson(self::API."/posts/$post->id/comments")
            ->assertJsonPath('comments.*.removable', [true, false]);
        $this->deleteJson(self::API."/comments/$first->id")->assertNoContent();

        $this->actingAs($post->author)->getJson(self::API."/posts/$post->id/comments")
            ->assertJsonPath('comments.*.removable', [true]);
        $this->deleteJson(self::API."/comments/$second->id")->assertNoContent();
        $this->assertDatabaseEmpty('comments');
    }

    public function test_comments_go_with_their_post(): void
    {
        $comment = Comment::factory()->create();

        $this->actingAs($comment->post->author)->deleteJson(self::API."/posts/$comment->post_id")->assertNoContent();

        $this->assertDatabaseEmpty('comments');
    }

    public function test_nobody_can_flood_a_conversation(): void
    {
        $post = Post::factory()->create();
        $this->actingAs(User::factory()->create());

        for ($i = 0; $i < 20; $i++) {
            $this->postJson(self::API."/posts/$post->id/comments", ['body' => 'Hi'])->assertCreated();
        }

        $this->postJson(self::API."/posts/$post->id/comments", ['body' => 'Hi'])->assertTooManyRequests();
    }
}
