<?php

namespace Tests\Feature;

use App\Models\Friendship;
use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FriendsTest extends TestCase
{
    use RefreshDatabase;

    private const array WITH_FRIENDS = ['side' => [['kind' => 'friends']], 'main' => [['kind' => 'stories']]];

    private User $kate;

    private User $jonas;

    protected function setUp(): void
    {
        parent::setUp();

        $this->kate = User::factory()->create(['name' => 'Kate Hill', 'avatar_emoji' => '🦋', 'avatar_color' => '#a0c4ff']);
        $this->jonas = User::factory()->create(['name' => 'Jonas Berg', 'avatar_emoji' => '🐻', 'avatar_color' => '#caffbf']);
    }

    /**
     * @return array{name: string, handle: string, avatar: array{emoji: string, color: string}}
     */
    private static function jonas(): array
    {
        return ['name' => 'Jonas Berg', 'handle' => 'jonas-berg', 'avatar' => ['emoji' => '🐻', 'color' => '#caffbf']];
    }

    public function test_adding_a_friend_needs_nobodys_permission(): void
    {
        $this->actingAs($this->kate);
        $this->getJson(self::API.'/users/jonas-berg')->assertJsonPath('isFriend', false);

        $this->putJson(self::API.'/friends/jonas-berg')->assertNoContent();

        $this->getJson(self::API.'/users/jonas-berg')->assertJsonPath('isFriend', true);
        // It only goes in one direction.
        $this->actingAs($this->jonas)->getJson(self::API.'/users/kate-hill')->assertJsonPath('isFriend', false);
    }

    public function test_adding_and_removing_can_be_repeated(): void
    {
        $this->actingAs($this->kate);

        $this->putJson(self::API.'/friends/jonas-berg')->assertNoContent();
        $this->putJson(self::API.'/friends/jonas-berg')->assertNoContent();
        $this->assertDatabaseCount('friendships', 1);
        $this->assertDatabaseCount('notifications', 1);

        $this->deleteJson(self::API.'/friends/jonas-berg')->assertNoContent();
        $this->deleteJson(self::API.'/friends/jonas-berg')->assertNoContent();
        $this->assertDatabaseEmpty('friendships');
    }

    public function test_removing_somebody_does_not_change_what_others_have(): void
    {
        $sandra = User::factory()->create(['name' => 'Sandra Dang']);
        $this->befriend($this->kate, $this->jonas, $sandra);
        $this->befriend($sandra, $this->jonas);

        $this->actingAs($this->kate)->deleteJson(self::API.'/friends/jonas-berg');

        $this->assertTrue($this->kate->hasFriend($sandra));
        $this->assertTrue($sandra->hasFriend($this->jonas));
        $this->assertFalse($this->kate->hasFriend($this->jonas));
    }

    public function test_nobody_can_add_themselves(): void
    {
        $this->actingAs($this->kate)->putJson(self::API.'/friends/kate-hill')
            ->assertUnprocessable()
            ->assertJsonPath('message', 'You cannot add yourself as a friend.');

        $this->assertDatabaseEmpty('friendships');
    }

    public function test_guests_have_no_friends(): void
    {
        $this->putJson(self::API.'/friends/jonas-berg')->assertUnauthorized();
        $this->deleteJson(self::API.'/friends/jonas-berg')->assertUnauthorized();
        $this->getJson(self::API.'/posts?from=friends')->assertUnauthorized();
        $this->getJson(self::API.'/users/jonas-berg')->assertJsonPath('isFriend', false);
    }

    public function test_nobody_can_add_everybody_at_once(): void
    {
        $this->actingAs($this->kate);

        for ($i = 0; $i < 30; $i++) {
            $this->putJson(self::API.'/friends/jonas-berg')->assertNoContent();
        }

        $this->putJson(self::API.'/friends/jonas-berg')->assertTooManyRequests();
    }

    public function test_friends_hear_about_it_until_somebody_changes_their_mind(): void
    {
        $this->travelTo('2026-12-24 18:30:00');
        $this->actingAs($this->jonas)->putJson(self::API.'/friends/kate-hill');

        $this->actingAs($this->kate)->getJson(self::API.'/session')->assertJsonPath('news', 1);
        $this->getJson(self::API.'/notifications')->assertExactJson(['notifications' => [
            ['id' => 1, 'about' => 'friend', 'actor' => self::jonas(), 'post' => null, 'comment' => null, 'at' => '2026-12-24T18:30:00Z', 'isNew' => true],
        ]]);

        $this->actingAs($this->jonas)->deleteJson(self::API.'/friends/kate-hill');
        $this->actingAs($this->kate)->getJson(self::API.'/notifications')->assertExactJson(['notifications' => []]);
    }

    public function test_the_stories_of_friends_come_first(): void
    {
        $this->befriend($this->kate, $this->jonas);
        $theirs = Post::factory(4)->for($this->jonas, 'author')->create();
        $others = Post::factory(2)->create();

        $this->getJson(self::API.'/posts')->assertJsonPath('fromFriends', []);

        $everything = [...$others->modelKeys(), ...$theirs->modelKeys()];
        rsort($everything);
        $this->actingAs($this->kate)->getJson(self::API.'/posts')
            ->assertJsonPath('fromFriends.*.id', array_slice(array_reverse($theirs->modelKeys()), 0, 3))
            ->assertJsonPath('fromFriends.0.author.handle', 'jonas-berg')
            ->assertJsonPath('posts.*.id', $everything);

        // Whoever is looking for something else is not interrupted.
        foreach (['?before='.$others->last()?->id, '?search=a', '?tag=travel', '?author=jonas-berg', '?from=friends'] as $filter) {
            $this->getJson(self::API.'/posts'.$filter)->assertOk()->assertJsonPath('fromFriends', []);
        }

        $this->actingAs($this->jonas)->getJson(self::API.'/posts')->assertJsonPath('fromFriends', []);
    }

    public function test_what_is_older_than_two_weeks_is_not_new_any_more(): void
    {
        $this->befriend($this->kate, $this->jonas);
        Post::factory()->for($this->jonas, 'author')->create(['created_at' => now()->subWeeks(2)->subMinute()]);
        $this->actingAs($this->kate)->getJson(self::API.'/posts')->assertJsonPath('fromFriends', []);

        $new = Post::factory()->for($this->jonas, 'author')->create(['created_at' => now()->subWeeks(2)->addMinute()]);
        $this->getJson(self::API.'/posts')->assertJsonPath('fromFriends.*.id', [$new->id]);
    }

    public function test_there_is_a_list_with_nothing_else(): void
    {
        $this->befriend($this->kate, $this->jonas);
        $theirs = Post::factory(12)->for($this->jonas, 'author')->create()->modelKeys();
        Post::factory(2)->create();
        rsort($theirs);
        $this->actingAs($this->kate);

        $this->getJson(self::API.'/posts?from=friends')
            ->assertJsonPath('posts.*.id', array_slice($theirs, 0, 10))
            ->assertJsonPath('next', $theirs[9]);
        $this->getJson(self::API.'/posts?from=friends&before='.$theirs[9])
            ->assertJsonPath('posts.*.id', array_slice($theirs, 10))
            ->assertJsonPath('next', null);
        $this->getJson(self::API.'/posts?from=enemies')->assertUnprocessable();
    }

    public function test_readers_of_a_story_see_whether_it_is_by_a_friend(): void
    {
        $url = self::API.'/posts/'.Post::factory()->for($this->jonas, 'author')->create()->id;

        $this->getJson($url)->assertJsonPath('isByFriend', false);
        $this->actingAs($this->kate)->getJson($url)->assertJsonPath('isByFriend', false);
        $this->befriend($this->kate, $this->jonas);
        $this->getJson($url)->assertJsonPath('isByFriend', true);
    }

    public function test_only_those_who_want_to_show_their_friends(): void
    {
        $this->befriend($this->kate, $this->jonas);
        $page = self::API.'/users/kate-hill';
        $list = ['people' => [self::jonas()], 'next' => null];

        $this->getJson($page)->assertJsonPath('friends', null);
        $this->getJson($page.'/friends')->assertNotFound();

        // They see them, though. Otherwise, they could not know what the box is going to look like.
        $this->actingAs($this->kate)->getJson($page)->assertJsonPath('friends', $list);
        $this->getJson($page.'/friends')->assertExactJson($list);

        $this->patchJson(self::API.'/profile', ['boxes' => self::WITH_FRIENDS])->assertOk();
        $this->actingAs($this->jonas)->getJson($page)->assertJsonPath('friends', $list);
        $this->getJson($page.'/friends')->assertExactJson($list);
    }

    public function test_the_latest_friends_come_first_and_the_others_in_pages(): void
    {
        $friends = User::factory(25)->create();
        $this->befriend($this->kate, ...$friends);
        $this->kate->forceFill(['boxes' => self::WITH_FRIENDS])->save();
        $handles = $friends->reverse()->pluck('handle')->all();
        $url = self::API.'/users/kate-hill/friends';

        $this->getJson($url)->assertJsonPath('people.*.handle', array_slice($handles, 0, 12))->assertJsonPath('next', 14);
        $this->getJson($url.'?before=14')->assertJsonPath('people.*.handle', array_slice($handles, 12, 12))->assertJsonPath('next', 2);
        $this->getJson($url.'?before=2')->assertJsonPath('people.*.handle', array_slice($handles, 24))->assertJsonPath('next', null);
        // After exactly twelve, there is nothing to look for either.
        $this->getJson($url.'?before=13')->assertJsonCount(12, 'people')->assertJsonPath('next', null);
        $this->getJson($url.'?before=x')->assertUnprocessable();
    }

    private function befriend(User $user, User ...$friends): void
    {
        foreach ($friends as $friend) {
            Friendship::query()->forceCreate(['user_id' => $user->id, 'friend_id' => $friend->id]);
        }
    }
}
