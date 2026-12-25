<?php

namespace Tests\Feature;

use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class ProfilesTest extends TestCase
{
    use RefreshDatabase;

    private const array THEME = ['page' => '#0b1033', 'paper' => '#1a1d45', 'accent' => '#ffd166', 'weather' => 'snow'];

    public function test_everybody_has_a_page(): void
    {
        $this->travelTo('2026-12-24 18:30:00');
        $kate = User::factory()->create(['name' => 'Kate Hill', 'avatar_emoji' => '🦋', 'avatar_color' => '#a0c4ff']);
        Post::factory()->for($kate, 'author')->likedBy(User::factory(2)->create())->create();
        Post::factory()->for($kate, 'author')->likedBy([$kate])->create();
        Post::factory()->likedBy([$kate])->create();

        $this->getJson(self::API.'/users/kate-hill')->assertOk()->assertExactJson([
            'name' => 'Kate Hill',
            'handle' => 'kate-hill',
            'avatar' => ['emoji' => '🦋', 'color' => '#a0c4ff'],
            'bio' => null,
            'theme' => null,
            'blast' => null,
            'joinedAt' => '2026-12-24T18:30:00Z',
            'stories' => 2,
            'likes' => 3,
            'mine' => false,
        ]);
        $this->getJson(self::API.'/users/nobody')->assertNotFound();
    }

    public function test_people_change_their_own_page(): void
    {
        $user = User::factory()->create(['name' => 'Kate Hill']);

        $this->actingAs($user)->patchJson(self::API.'/profile', [
            'name' => 'Kate Dale',
            'bio' => 'Cats, books, rain.',
            'avatar' => ['emoji' => '👩‍🚀', 'color' => '#112233'],
            'theme' => [...self::THEME, 'font' => null],
            'email' => 'new@example.com',
            'handle' => 'admin',
        ])
            ->assertOk()
            ->assertJsonPath('name', 'Kate Dale')
            // Links to the page still work.
            ->assertJsonPath('handle', 'kate-hill')
            ->assertJsonPath('bio', 'Cats, books, rain.')
            ->assertJsonPath('avatar', ['emoji' => '👩‍🚀', 'color' => '#112233'])
            ->assertJsonPath('theme', self::THEME)
            ->assertJsonPath('mine', true);

        $this->assertSame($user->email, $user->refresh()->email);

        // What is not mentioned stays as it is.
        $this->patchJson(self::API.'/profile', ['bio' => ''])
            ->assertJsonPath('bio', null)
            ->assertJsonPath('name', 'Kate Dale')
            ->assertJsonPath('theme', self::THEME);
        $this->patchJson(self::API.'/profile', ['theme' => null])->assertJsonPath('theme', null);
    }

    public function test_a_blast_is_heard_by_everybody_at_once(): void
    {
        $this->travelTo('2026-12-24 18:30:00');
        $user = User::factory()->create(['name' => 'Kate Hill', 'avatar_emoji' => '🦋', 'avatar_color' => '#a0c4ff']);
        $this->getJson(self::API.'/highlights')->assertJsonPath('blasts', []);

        $this->actingAs($user)->patchJson(self::API.'/profile', ['blast' => 'It is snowing!'])
            ->assertJsonPath('blast', ['text' => 'It is snowing!', 'at' => '2026-12-24T18:30:00Z']);

        $this->getJson(self::API.'/highlights')->assertJsonPath('blasts', [[
            'text' => 'It is snowing!',
            'at' => '2026-12-24T18:30:00Z',
            'author' => ['name' => 'Kate Hill', 'handle' => 'kate-hill', 'avatar' => ['emoji' => '🦋', 'color' => '#a0c4ff']],
        ]]);

        $this->travel(1)->hours();
        // Saying the same thing again makes it no newer.
        $this->patchJson(self::API.'/profile', ['blast' => 'It is snowing!'])->assertJsonPath('blast.at', '2026-12-24T18:30:00Z');
        $this->patchJson(self::API.'/profile', ['blast' => ' '])->assertJsonPath('blast', null);
        $this->getJson(self::API.'/highlights')->assertJsonPath('blasts', []);
    }

    #[TestWith([['name' => '']])]
    #[TestWith([['name' => null]])]
    #[TestWith([['bio' => ['a']]])]
    #[TestWith([['avatar' => ['emoji' => 'K', 'color' => '#112233']]])]
    #[TestWith([['avatar' => ['emoji' => '🦋']]])]
    #[TestWith([['avatar' => ['emoji' => '🦋', 'color' => 'url(x)']]])]
    #[TestWith([['theme' => ['page' => 'red']]])]
    public function test_strange_changes_are_refused(array $change): void
    {
        $this->actingAs(User::factory()->create())->patchJson(self::API.'/profile', $change)->assertUnprocessable();
    }

    public function test_long_texts_are_refused(): void
    {
        $this->actingAs(User::factory()->create());

        $this->patchJson(self::API.'/profile', ['bio' => str_repeat('ă', 301)])->assertJsonValidationErrors('bio');
        $this->patchJson(self::API.'/profile', ['blast' => str_repeat('ă', 141)])->assertJsonValidationErrors('blast');
        $this->patchJson(self::API.'/profile', ['blast' => str_repeat('ă', 140)])->assertOk();
    }

    public function test_guests_have_no_page_to_change(): void
    {
        $this->patchJson(self::API.'/profile', ['name' => 'Me'])->assertUnauthorized();
    }

    public function test_saying_the_same_again_is_no_news(): void
    {
        $this->travelTo('2026-12-24 18:00:00');
        $this->actingAs(User::factory()->create());
        $this->patchJson(self::API.'/profile', ['blast' => 'Soup!'])->assertJsonPath('blast.at', '2026-12-24T18:00:00Z');

        $this->travel(1)->hours();
        $this->patchJson(self::API.'/profile', ['blast' => 'Soup!'])->assertJsonPath('blast.at', '2026-12-24T18:00:00Z');
        $this->patchJson(self::API.'/profile', ['blast' => 'More soup!'])->assertJsonPath('blast.at', '2026-12-24T19:00:00Z');
    }
}
