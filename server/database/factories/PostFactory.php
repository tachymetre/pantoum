<?php

namespace Database\Factories;

use App\Models\Post;
use App\Models\Tag;
use App\Models\User;
use App\Support\Document;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Post>
 */
class PostFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'title' => fake()->sentence(5),
            'body' => Document::fromText(fake()->text(600)),
        ];
    }

    public function saying(string $text): static
    {
        return $this->state(['body' => Document::fromText($text)]);
    }

    public function tagged(string ...$names): static
    {
        return $this->afterCreating(fn (Post $post) => $post->tags()->sync(Tag::idsFor(array_values($names))));
    }

    /**
     * @param  iterable<User>  $users
     */
    public function likedBy(iterable $users): static
    {
        return $this->afterCreating(function (Post $post) use ($users): void {
            foreach ($users as $user) {
                $post->likes()->create(['user_id' => $user->id]);
            }
        });
    }
}
