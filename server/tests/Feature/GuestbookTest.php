<?php

namespace Tests\Feature;

use App\Models\GuestbookEntry;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GuestbookTest extends TestCase
{
    use RefreshDatabase;

    private const array WITH_GUESTBOOK = ['side' => [['kind' => 'guestbook']], 'main' => [['kind' => 'stories']]];

    private User $host;

    private User $guest;

    protected function setUp(): void
    {
        parent::setUp();

        $this->host = User::factory()->create(['name' => 'Kate Hill', 'boxes' => self::WITH_GUESTBOOK]);
        $this->guest = User::factory()->create(['name' => 'Jonas Berg', 'avatar_emoji' => '🐻', 'avatar_color' => '#caffbf']);
    }

    public function test_guests_write_and_everybody_can_read_it(): void
    {
        $this->travelTo('2026-12-24 18:30:00');
        $this->actingAs($this->guest);
        $entry = [
            'id' => 1,
            'body' => "Hello!\nNice page.",
            'createdAt' => '2026-12-24T18:30:00Z',
            'author' => ['name' => 'Jonas Berg', 'handle' => 'jonas-berg', 'avatar' => ['emoji' => '🐻', 'color' => '#caffbf']],
            'removable' => true,
        ];

        $this->postJson(self::API.'/users/kate-hill/guestbook', ['body' => "Hello!\nNice page."])->assertCreated()->assertExactJson($entry);
        $this->getJson(self::API.'/users/kate-hill')->assertJsonPath('guestbook', ['entries' => [$entry], 'next' => null]);

        $this->actingAs(User::factory()->create())->getJson(self::API.'/users/kate-hill/guestbook')
            ->assertExactJson(['entries' => [[...$entry, 'removable' => false]], 'next' => null]);
    }

    public function test_the_latest_entries_come_first_and_the_others_in_pages(): void
    {
        GuestbookEntry::factory(23)->for($this->host, 'host')->create();
        $url = self::API.'/users/kate-hill/guestbook';

        $this->getJson($url)->assertJsonPath('entries.*.id', range(23, 14))->assertJsonPath('next', 14);
        $this->getJson($url.'?before=14')->assertJsonPath('entries.*.id', range(13, 4))->assertJsonPath('next', 4);
        $this->getJson($url.'?before=4')->assertJsonPath('entries.*.id', [3, 2, 1])->assertJsonPath('next', null);
        // After exactly ten, there is nothing to look for either.
        $this->getJson($url.'?before=11')->assertJsonPath('entries.*.id', range(10, 1))->assertJsonPath('next', null);
    }

    public function test_the_writer_and_the_host_can_remove_an_entry_but_nobody_else(): void
    {
        [$first, $second] = GuestbookEntry::factory(2)->for($this->host, 'host')->for($this->guest, 'author')->create();

        $this->deleteJson(self::API.'/guestbook/'.$first->id)->assertUnauthorized();
        $this->actingAs(User::factory()->create())->deleteJson(self::API.'/guestbook/'.$first->id)->assertForbidden();
        $this->actingAs($this->guest)->deleteJson(self::API.'/guestbook/'.$first->id)->assertNoContent();
        $this->actingAs($this->host)->deleteJson(self::API.'/guestbook/'.$second->id)->assertNoContent();

        $this->assertDatabaseEmpty('guestbook_entries');
    }

    public function test_nobody_can_write_to_people_without_a_guestbook(): void
    {
        $this->actingAs($this->host)->postJson(self::API.'/users/jonas-berg/guestbook', ['body' => 'Hi'])->assertNotFound();
        $this->getJson(self::API.'/users/jonas-berg/guestbook')->assertNotFound();
        $this->getJson(self::API.'/users/jonas-berg')->assertJsonPath('guestbook', null);

        $this->assertDatabaseEmpty('guestbook_entries');
    }

    public function test_hosts_see_what_is_in_it_even_if_they_do_not_show_it(): void
    {
        GuestbookEntry::factory()->for($this->host, 'host')->create(['body' => 'Hello!']);
        $this->host->forceFill(['boxes' => null])->save();

        $this->actingAs($this->host)->getJson(self::API.'/users/kate-hill')->assertJsonPath('guestbook.entries.*.body', ['Hello!']);
        $this->actingAs($this->guest)->getJson(self::API.'/users/kate-hill')->assertJsonPath('guestbook', null);
    }

    public function test_senseless_entries_are_refused(): void
    {
        $this->postJson(self::API.'/users/kate-hill/guestbook', ['body' => 'Hi'])->assertUnauthorized();
        $this->actingAs($this->guest);

        foreach (['', '   ', ['Hi'], str_repeat('ă', 501)] as $body) {
            $this->postJson(self::API.'/users/kate-hill/guestbook', ['body' => $body])->assertJsonValidationErrors('body');
        }

        $this->postJson(self::API.'/users/kate-hill/guestbook', ['body' => str_repeat('ă', 500)])->assertCreated();
        $this->getJson(self::API.'/users/kate-hill/guestbook?before=now')->assertJsonValidationErrors('before');
    }

    public function test_hosts_hear_about_their_guests(): void
    {
        $this->actingAs($this->guest)->postJson(self::API.'/users/kate-hill/guestbook', ['body' => 'Hello!']);
        $this->actingAs($this->host)->postJson(self::API.'/users/kate-hill/guestbook', ['body' => 'Welcome!']);

        $this->getJson(self::API.'/session')->assertJsonPath('news', 1);
        $this->getJson(self::API.'/notifications')
            ->assertJsonCount(1, 'notifications')
            ->assertJsonPath('notifications.0.actor.handle', 'jonas-berg')
            ->assertJsonPath('notifications.0.post', null)
            ->assertJsonPath('notifications.0.comment', 'Hello!');

        // It goes together with the entry.
        $this->deleteJson(self::API.'/guestbook/1')->assertNoContent();
        $this->assertSame(0, Notification::count());
    }

    public function test_floods_are_stopped(): void
    {
        $this->actingAs($this->guest);

        for ($i = 0; $i < 20; $i++) {
            $this->postJson(self::API.'/users/kate-hill/guestbook', ['body' => 'Hi'])->assertCreated();
        }

        $this->postJson(self::API.'/users/kate-hill/guestbook', ['body' => 'Hi'])->assertTooManyRequests();
    }
}
