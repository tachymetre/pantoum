<?php

namespace Database\Seeders;

use App\Models\Post;
use App\Models\User;
use App\Support\Document;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    /**
     * Five people with something to say. All of them log in with the password "secret".
     */
    public function run(): void
    {
        fake()->seed(360);
        mt_srand(360);

        $people = collect([
            ['Sandra Dang', '🦊', '#ffd6a5'],
            ['Jonas Berg', '🐻', '#caffbf'],
            ['Kate Hill', '🦋', '#a0c4ff'],
            ['Carla Alonso', '🐙', '#ffc6ff'],
            ['Anna Jansen', '🦉', '#fdffb6'],
        ])->map(fn (array $person) => User::factory()->create([
            'name' => $person[0],
            'email' => Str::of($person[0])->before(' ')->lower().'@example.com',
            'avatar_emoji' => $person[1],
            'avatar_color' => $person[2],
        ]));

        $tags = ['travel', 'food', 'music', 'books', 'photography', 'film', 'javascript', 'angular', 'laravel', 'family'];
        $now = now();

        foreach (range(1, 45) as $n) {
            Post::factory()
                ->for($people[mt_rand(0, 4)], 'author')
                ->tagged(...array_map(fn ($key) => $tags[$key], (array) array_rand($tags, mt_rand(1, 3))))
                ->likedBy($people->random(mt_rand(0, 5)))
                ->create([
                    'title' => rtrim(fake()->realTextBetween(20, 50), '.,;:-!?'),
                    'body' => Document::fromText(
                        implode("\n\n", array_map(fn () => fake()->realTextBetween(200, 600), range(1, mt_rand(2, 6)))),
                    ),
                    'created_at' => $now->subHours((45 - $n) * 7 + mt_rand(0, 5)),
                ]);
        }
    }
}
