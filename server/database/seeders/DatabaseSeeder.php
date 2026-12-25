<?php

namespace Database\Seeders;

use App\Models\Comment;
use App\Models\Notification;
use App\Models\Post;
use App\Models\User;
use App\Support\Document;
use App\Support\PictureMaker;
use Closure;
use Illuminate\Database\Seeder;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    private const array PEOPLE = [
        'Sandra Dang' => [
            'avatar' => ['🦊', '#ffd6a5'],
            'bio' => 'I write code during the week, and look at the sky on weekends. Sometimes the other way round.',
            'blast' => 'Clear sky tonight! Who is coming? 🔭',
            'theme' => ['page' => '#0b1033', 'backdrop' => 'stars', 'paper' => '#1a1d45', 'accent' => '#ffd166', 'font' => 'lora', 'titleFont' => 'playfair', 'weather' => 'stars'],
        ],
        'Jonas Berg' => [
            'avatar' => ['🐻', '#caffbf'],
            'bio' => 'Cooks for twelve, lives alone. The neighbours do not complain.',
            'blast' => 'There is soup. 🍜',
            'theme' => ['page' => '#c9a97c', 'backdrop' => 'checks', 'paper' => '#fffdf4', 'accent' => '#1b63bd', 'font' => 'hand', 'titleFont' => 'hand'],
        ],
        'Kate Hill' => [
            'avatar' => ['🦋', '#a0c4ff'],
            'bio' => 'Reads the last page first. Owned by a cat.',
            'blast' => 'The cat is typing thisssssssssss',
            'theme' => ['page' => '#ffa3cf', 'backdrop' => 'dots', 'paper' => '#fff0f7', 'accent' => '#c2226f', 'font' => 'round', 'titleFont' => 'poster', 'weather' => 'hearts'],
        ],
        'Carla Alonso' => [
            'avatar' => ['🐙', '#ffc6ff'],
            'bio' => 'Up early, out late. If I do not answer, there is no signal, or there is a view.',
            'blast' => 'Looking for somebody who can fix a boat engine and keep a secret.',
            'theme' => ['page' => '#ff7a5c', 'backdrop' => 'sunset', 'paper' => '#fff7ee', 'accent' => '#b8432a', 'font' => 'lora', 'titleFont' => 'poster'],
        ],
        'Anna Jansen' => [
            'avatar' => ['🦉', '#fdffb6'],
            'bio' => 'Records, letters, and very long walks.',
            'blast' => 'Side B. That is the blast.',
            'theme' => null,
        ],
    ];

    private const array LOOK = ['page', 'backdrop', 'paper', 'texture', 'accent', 'font', 'titleFont', 'weather'];

    /**
     * Five people with something to say. All of them log in with the password "secret".
     */
    public function run(): void
    {
        fake()->seed(360);
        mt_srand(360);

        /** @var Collection<string, User> $people */
        $people = collect(self::PEOPLE)->mapWithKeys(fn (array $person, string $name) => [$name => User::factory()->create([
            'name' => $name,
            'email' => Str::of($name)->before(' ')->lower().'@example.com',
            'avatar_emoji' => $person['avatar'][0],
            'avatar_color' => $person['avatar'][1],
            'bio' => $person['bio'],
            'theme' => $person['theme'],
            'blast' => $person['blast'],
            'blast_at' => now()->subMinutes(mt_rand(10, 600)),
            'created_at' => now()->subDays(mt_rand(60, 900)),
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
                ->create([
                    'title' => $meta['title'],
                    'body' => $body,
                    'theme' => Arr::only($meta, self::LOOK) ?: null,
                    'created_at' => now()->subHours((11 - $n) * 5 + 1)->subMinutes(mt_rand(0, 59)),
                ]);

            $readers = $this->some($people->except([$author->name]), 4)->values();
            $this->react($post, $readers, mt_rand(1, 4), array_filter(explode(' | ', $meta['comments'] ?? '')));
        }

        // Nobody has looked since yesterday.
        Notification::query()->where('created_at', '<', now()->subDay())->update(['read_at' => now()->subDay()]);
    }

    /**
     * Likes and comments come in one after the other, from everybody in turn.
     *
     * @param  Collection<int, User>  $readers
     * @param  array<string>  $comments
     */
    private function react(Post $post, Collection $readers, int $likes, array $comments): void
    {
        $time = $post->created_at;
        $later = function (Closure $reaction) use (&$time): void {
            $time = $time->addMinutes(mt_rand(2, 7));
            Date::withTestNow($time, $reaction);
        };

        foreach ($readers->take($likes) as $reader) {
            $later(function () use ($post, $reader): void {
                $post->likes()->create(['user_id' => $reader->id]);
                Notification::aboutLike($post, $reader);
            });
        }

        foreach (array_values($comments) as $n => $body) {
            $author = $readers->get($n % $readers->count()) ?? $readers->firstOrFail();
            $later(fn () => Notification::aboutComment(
                Comment::factory()->for($post)->for($author, 'author')->create(['body' => $body]),
            ));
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
                ->for($this->some($people, 1)->firstOrFail(), 'author')
                ->tagged(...array_map(fn ($key) => $tags[$key], (array) array_rand($tags, mt_rand(1, 3))))
                ->likedBy($this->some($people, mt_rand(0, 3)))
                ->create([
                    'title' => $title,
                    'body' => Document::fromText(implode("\n\n", $paragraphs)),
                    'created_at' => now()->subDays(count($titles) - $n + 3)->subMinutes(mt_rand(0, 900)),
                ]);
        }
    }

    /**
     * Chooses people at random, but the same ones every time. Laravel's own methods would not do that.
     *
     * @param  Collection<string, User>  $people
     * @return Collection<string, User>
     */
    private function some(Collection $people, int $count): Collection
    {
        return $people->sortBy(fn () => mt_rand())->take($count);
    }
}
