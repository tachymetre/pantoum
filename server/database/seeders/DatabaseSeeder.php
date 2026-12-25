<?php

namespace Database\Seeders;

use App\Models\Comment;
use App\Models\Post;
use App\Models\User;
use App\Support\Document;
use App\Support\PictureMaker;
use Illuminate\Database\Seeder;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    private const array LOOK = ['page', 'backdrop', 'paper', 'texture', 'accent', 'font', 'titleFont', 'weather'];

    /**
     * Five people with something to say. All of them log in with the password "secret".
     */
    public function run(): void
    {
        fake()->seed(360);
        mt_srand(360);

        /** @var Collection<string, User> $people */
        $people = collect([
            ['Sandra Dang', '🦊', '#ffd6a5'],
            ['Jonas Berg', '🐻', '#caffbf'],
            ['Kate Hill', '🦋', '#a0c4ff'],
            ['Carla Alonso', '🐙', '#ffc6ff'],
            ['Anna Jansen', '🦉', '#fdffb6'],
        ])->mapWithKeys(fn (array $person) => [$person[0] => User::factory()->create([
            'name' => $person[0],
            'email' => Str::of($person[0])->before(' ')->lower().'@example.com',
            'avatar_emoji' => $person[1],
            'avatar_color' => $person[2],
        ])]);

        $this->writeOldStories($people);
        $this->writeStories($people);
    }

    /**
     * The stories that a visitor sees first.
     *
     * @param  Collection<string, User>  $people
     */
    private function writeStories(Collection $people): void
    {
        // The first file is the newest story.
        foreach (array_reverse(File::glob(__DIR__.'/stories/[0-9]*.txt')) as $n => $file) {
            $text = File::get($file);
            preg_match('/^author: (.+)$/m', $text, $match);
            $author = $people->get($match[1] ?? '') ?? $people->firstOrFail();

            $parser = new StoryParser(fn (string $name) => $author->pictures()
                ->create(PictureMaker::store(File::get(__DIR__."/pictures/$name.webp")))->id);
            ['meta' => $meta, 'body' => $body] = $parser->parse($text);

            $post = Post::factory()
                ->for($author, 'author')
                ->tagged(...explode(', ', $meta['tags']))
                ->likedBy($people->random(mt_rand(1, 5)))
                ->create([
                    'title' => $meta['title'],
                    'body' => $body,
                    'theme' => Arr::only($meta, self::LOOK) ?: null,
                    'created_at' => now()->subHours((11 - $n) * 5 + 1)->subMinutes(mt_rand(0, 59)),
                ]);

            $this->discuss($post, $people->except([$author->name]), $meta['comments'] ?? '');
        }
    }

    /**
     * @param  Collection<string, User>  $people
     */
    private function discuss(Post $post, Collection $people, string $comments): void
    {
        $time = $post->created_at;

        foreach (array_filter(explode(' | ', $comments)) as $comment) {
            $time = $time->addMinutes(mt_rand(2, 12));

            Comment::factory()->for($post)->for($people->random(), 'author')->create([
                'body' => $comment,
                'created_at' => $time,
            ]);
        }
    }

    /**
     * Enough to scroll for a while.
     *
     * @param  Collection<string, User>  $people
     */
    private function writeOldStories(Collection $people): void
    {
        $titles = explode("\n", trim(File::get(__DIR__.'/stories/titles.txt')));
        $tags = ['travel', 'food', 'music', 'books', 'photography', 'film', 'javascript', 'angular', 'laravel', 'family', 'writing'];

        foreach ($titles as $n => $title) {
            $paragraphs = array_map(fn () => fake()->realTextBetween(200, 600), range(1, mt_rand(2, 6)));

            Post::factory()
                ->for($people->random(), 'author')
                ->tagged(...array_map(fn ($key) => $tags[$key], (array) array_rand($tags, mt_rand(1, 3))))
                ->likedBy($people->random(mt_rand(0, 4)))
                ->create([
                    'title' => $title,
                    'body' => Document::fromText(implode("\n\n", $paragraphs)),
                    'created_at' => now()->subDays(count($titles) - $n + 3)->subMinutes(mt_rand(0, 900)),
                ]);
        }
    }
}
