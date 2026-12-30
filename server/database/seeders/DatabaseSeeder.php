<?php

namespace Database\Seeders;

use App\Models\Comment;
use App\Models\GuestbookEntry;
use App\Models\Notification;
use App\Models\Post;
use App\Models\User;
use App\Support\Boxes;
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
            'bio' => 'Reads the last page first. Writes it first, too.',
            'blast' => 'I am writing today. Please disturb me.',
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

    /** What is on their pages. Photos are in the folder "pictures". Anna has not changed anything yet. */
    private const array PAGES = [
        'Sandra Dang' => [
            'side' => [
                ['kind' => 'music', 'title' => 'While I wait for the clouds', 'song' => 'Clair de lune', 'artist' => 'Claude Debussy'],
                ['kind' => 'note', 'text' => 'Buy batteries! Last time I had a million stars, and no light to find the car.', 'color' => 'yellow'],
                ['kind' => 'list', 'title' => 'Seen so far', 'marker' => '🔭', 'items' => [
                    ['text' => 'The rings of Saturn'],
                    ['text' => 'Four moons of Jupiter'],
                    ['text' => 'Andromeda, on a very good night'],
                    ['text' => 'A UFO (it was a satellite)'],
                ]],
            ],
            'main' => [['kind' => 'stories'], ['kind' => 'guestbook']],
        ],
        'Jonas Berg' => [
            'side' => [
                ['kind' => 'list', 'title' => 'Always in my kitchen', 'marker' => '🥕', 'items' => [
                    ['text' => 'Star anise'],
                    ['text' => 'Too many onions'],
                    ['text' => 'A pot for twelve'],
                    ['text' => 'Somebody who says “just a little”'],
                ]],
                ['kind' => 'note', 'text' => "The key is under the mat.\nThe soup is on the stove.", 'color' => 'orange'],
                ['kind' => 'guestbook', 'title' => 'Complaints about the soup'],
                ['kind' => 'friends', 'title' => 'They never leave hungry'],
            ],
            'main' => [['kind' => 'stories']],
        ],
        'Kate Hill' => [
            'side' => [
                ['kind' => 'photos', 'title' => 'My desk, and my excuses', 'pictures' => ['desk', 'books']],
                ['kind' => 'music', 'title' => 'My favourite love song', 'song' => 'Never Gonna Give You Up', 'artist' => 'Rick Astley', 'href' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
                ['kind' => 'list', 'title' => 'The last pages I read first', 'items' => [
                    ['text' => 'Pride and Prejudice', 'href' => 'https://en.wikipedia.org/wiki/Pride_and_Prejudice'],
                    ['text' => 'Dracula', 'href' => 'https://en.wikipedia.org/wiki/Dracula'],
                    ['text' => 'The manual of the washing machine'],
                ]],
                ['kind' => 'friends', 'title' => 'They still read my drafts'],
            ],
            'main' => [['kind' => 'guestbook', 'title' => 'Write something in my book'], ['kind' => 'stories']],
        ],
        'Carla Alonso' => [
            'side' => [
                ['kind' => 'note', 'text' => 'If you read this, I am probably on a boat.', 'color' => 'teal'],
                ['kind' => 'friends', 'title' => 'My crew'],
                ['kind' => 'guestbook'],
            ],
            'main' => [
                ['kind' => 'photos', 'title' => 'Mornings', 'pictures' => ['mountains', 'sea', 'city', 'camp']],
                ['kind' => 'stories'],
            ],
        ],
    ];

    /** From old to new */
    private const array GUESTBOOKS = [
        'Sandra Dang' => [
            ['Anna Jansen', '⭐⭐⭐⭐⭐ Would look at the sky again.'],
            ['Carla Alonso', 'Next time on the boat! There are no street lamps out there.'],
            ['Jonas Berg', 'I brought soup to the last star party. Nobody noticed. Everybody was looking up.'],
        ],
        'Jonas Berg' => [
            ['Kate Hill', 'I burned the onion, as you said. Then I burned the pot.'],
            ['Sandra Dang', 'A table for one please, every evening.'],
            ['Anna Jansen', 'No complaints. Is there more?'],
        ],
        'Kate Hill' => [
            ['Jonas Berg', 'I have made room for your novel on my shelf. No hurry!'],
            ['Carla Alonso', 'I clicked on your favourite song. Never again. 😂'],
            ['Sandra Dang', 'Same, Carla. Same.'],
        ],
        'Carla Alonso' => [
            ['Anna Jansen', 'Send a postcard!'],
            ['Jonas Berg', 'Have you eaten?'],
        ],
    ];

    /** Whom they have added, from old to new. Nobody has to add anybody back. */
    private const array FRIENDS = [
        'Sandra Dang' => ['Anna Jansen', 'Jonas Berg', 'Carla Alonso'],
        'Jonas Berg' => ['Kate Hill', 'Sandra Dang', 'Carla Alonso', 'Anna Jansen'],
        'Kate Hill' => ['Sandra Dang', 'Carla Alonso'],
        'Carla Alonso' => ['Jonas Berg', 'Kate Hill', 'Sandra Dang'],
        'Anna Jansen' => ['Sandra Dang'],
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
        $this->arrangePages($people);
        $this->makeFriends($people);
    }

    /**
     * @param  Collection<string, User>  $people
     */
    private function makeFriends(Collection $people): void
    {
        foreach (self::FRIENDS as $name => $friends) {
            foreach ($friends as $friend) {
                $people->firstOrFail('name', $name)->friendships()->create(['friend_id' => $people->firstOrFail('name', $friend)->id]);
            }
        }

        // The others have known each other for so long that this is no news.
        Notification::aboutFriendship($people->firstOrFail('name', 'Carla Alonso')->friendships()->latest('id')->firstOrFail());
    }

    /**
     * @param  Collection<string, User>  $people
     */
    private function arrangePages(Collection $people): void
    {
        foreach (self::PAGES as $name => $columns) {
            $host = $people->firstOrFail('name', $name);
            $host->boxes = Boxes::from(array_map(fn (array $boxes) => array_map(fn (array $box) => [
                ...$box,
                ...isset($box['pictures']) ? ['pictures' => $this->picturesOf($host, $box['pictures'])] : [],
            ], $boxes), $columns));
            $host->save();
            $host->pagePictures()->sync(Boxes::pictures($host->boxes));

            foreach (self::GUESTBOOKS[$name] as $n => [$guest, $message]) {
                GuestbookEntry::factory()->for($host, 'host')->for($people->firstOrFail('name', $guest), 'author')->create([
                    'body' => $message,
                    'created_at' => now()->subDays(count(self::GUESTBOOKS[$name]) - $n)->addMinutes(mt_rand(60, 900)),
                ]);
            }
        }
    }

    /**
     * @param  list<string>  $names
     * @return list<int>
     */
    private function picturesOf(User $user, array $names): array
    {
        return array_map(fn (string $name) => $user->pictures()
            ->create(PictureMaker::store(File::get(__DIR__."/pictures/$name.webp")))->id, $names);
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
            ['author' => $author, 'meta' => $meta, 'body' => $body] = $this->read(File::get($file), $people);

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
     * @param  Collection<string, User>  $people
     * @return array{author: User, meta: array<string, string>, body: Document}
     */
    private function read(string $story, Collection $people): array
    {
        preg_match('/^author: (.+)$/m', $story, $match);
        $author = $people->get($match[1] ?? '') ?? $people->firstOrFail();
        $parser = new StoryParser(fn (string $name) => $this->picturesOf($author, [$name])[0]);

        return ['author' => $author, ...$parser->parse($story)];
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
     * Enough to scroll for a while. All of them are in one file, from old to new.
     *
     * @param  Collection<string, User>  $people
     */
    private function writeOldStories(Collection $people): void
    {
        $stories = explode("\n===\n", File::get(__DIR__.'/stories/older.txt'));

        foreach ($stories as $n => $story) {
            ['author' => $author, 'meta' => $meta, 'body' => $body] = $this->read(trim($story), $people);

            Post::factory()
                ->for($author, 'author')
                ->tagged(...explode(', ', $meta['tags']))
                ->likedBy($this->some($people, mt_rand(0, 3)))
                ->create([
                    'title' => $meta['title'],
                    'body' => $body,
                    'created_at' => now()->subDays(count($stories) - $n + 3)->subMinutes(mt_rand(0, 900)),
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
