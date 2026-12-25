<?php

namespace Tests\Feature;

use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HighlightsTest extends TestCase
{
    use RefreshDatabase;

    public function test_highlights_are_the_most_used_tags_and_the_most_liked_posts(): void
    {
        $users = User::factory(3)->create();
        Post::factory()->tagged('film', 'music')->create(['title' => 'Not liked']);
        $second = Post::factory()->tagged('music')->likedBy($users->take(1))->create(['title' => 'Second']);
        $first = Post::factory()->tagged('music', 'art')->likedBy($users)->create(['title' => 'First']);

        $this->getJson(self::API.'/highlights')->assertOk()->assertExactJson([
            'tags' => [
                ['name' => 'music', 'slug' => 'music'],
                ['name' => 'art', 'slug' => 'art'],
                ['name' => 'film', 'slug' => 'film'],
            ],
            'posts' => [
                ['id' => $first->id, 'title' => 'First', 'likes' => 3],
                ['id' => $second->id, 'title' => 'Second', 'likes' => 1],
            ],
            'blasts' => [],
        ]);
    }

    public function test_an_empty_pantoum_has_no_highlights(): void
    {
        $this->getJson(self::API.'/highlights')->assertOk()->assertExactJson(['tags' => [], 'posts' => [], 'blasts' => []]);
    }

    public function test_the_latest_blasts_come_first(): void
    {
        foreach ([3, 1, 5, 2, 4] as $hours) {
            User::factory()->create(['blast' => "$hours hours ago", 'blast_at' => now()->subHours($hours)]);
        }

        $this->getJson(self::API.'/highlights')
            ->assertJsonPath('blasts.*.text', ['1 hours ago', '2 hours ago', '3 hours ago', '4 hours ago']);
    }
}
