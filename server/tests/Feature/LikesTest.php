<?php

namespace Tests\Feature;

use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LikesTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_post_can_be_liked_once_per_person(): void
    {
        $post = Post::factory()->likedBy(User::factory(2)->create())->create();
        $url = self::API.'/posts/'.$post->id.'/like';
        $this->actingAs(User::factory()->create());

        $this->putJson($url)->assertOk()->assertExactJson(['likes' => 3, 'liked' => true]);
        $this->putJson($url)->assertOk()->assertExactJson(['likes' => 3, 'liked' => true]);

        $this->getJson(self::API.'/posts')->assertJsonPath('posts.0.likes', 3)->assertJsonPath('posts.0.liked', true);
    }

    public function test_a_like_can_be_taken_back_without_touching_the_likes_of_others(): void
    {
        $user = User::factory()->create();
        $post = Post::factory()->likedBy([$user, User::factory()->create()])->create();
        $url = self::API.'/posts/'.$post->id.'/like';
        $this->actingAs($user);

        $this->deleteJson($url)->assertOk()->assertExactJson(['likes' => 1, 'liked' => false]);
        $this->deleteJson($url)->assertOk()->assertExactJson(['likes' => 1, 'liked' => false]);
    }

    public function test_the_number_of_likes_cannot_be_set_from_outside(): void
    {
        $post = Post::factory()->create();

        $this->actingAs(User::factory()->create())
            ->putJson(self::API.'/posts/'.$post->id.'/like', ['likes' => 1000, 'user_id' => 1])
            ->assertExactJson(['likes' => 1, 'liked' => true]);
    }

    public function test_guests_and_missing_posts_are_refused(): void
    {
        $post = Post::factory()->create();

        $this->putJson(self::API.'/posts/'.$post->id.'/like')->assertUnauthorized();
        $this->actingAs(User::factory()->create())->putJson(self::API.'/posts/999/like')->assertNotFound();
    }
}
