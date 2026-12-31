<?php

namespace Tests\Feature;

use App\Models\Picture;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BoxesTest extends TestCase
{
    use RefreshDatabase;

    public function test_authors_arrange_their_page_and_everybody_sees_it(): void
    {
        $user = User::factory()->create(['name' => 'Kate Hill']);
        $desk = Picture::factory()->for($user)->create();
        $boxes = [
            'side' => [['kind' => 'note', 'text' => 'Buy milk', 'color' => 'yellow']],
            'main' => [['kind' => 'photos', 'title' => 'My desk', 'pictures' => [$desk->id]], ['kind' => 'stories']],
        ];

        $this->actingAs($user)->patchJson(self::API.'/profile', ['boxes' => $boxes])->assertOk()->assertJsonPath('boxes', $boxes);

        $this->actingAs(User::factory()->create())->getJson(self::API.'/users/kate-hill')
            ->assertJsonPath('boxes', $boxes)
            ->assertJsonPath('pictures.*.id', [$desk->id])
            ->assertJsonPath('mine', false);

        // What is not mentioned stays as it is.
        $this->actingAs($user)->patchJson(self::API.'/profile', ['name' => 'Kate'])->assertJsonPath('boxes', $boxes);
    }

    public function test_strange_pages_are_refused(): void
    {
        $user = User::factory()->create();
        $theirs = Picture::factory()->create();
        $this->actingAs($user);

        foreach ([
            null,
            ['side' => []],
            ['side' => [], 'main' => [['kind' => 'script']]],
            ['side' => [['kind' => 'photos', 'pictures' => [$theirs->id]]], 'main' => []],
            ['side' => [['kind' => 'photos', 'pictures' => [999]]], 'main' => []],
        ] as $boxes) {
            $this->patchJson(self::API.'/profile', ['name' => 'New', 'boxes' => $boxes])->assertJsonValidationErrors('boxes');
        }

        $this->assertNull($user->refresh()->boxes);
        $this->assertNotSame('New', $user->name);
    }

    public function test_pictures_on_a_page_are_not_taken_for_forgotten_ones(): void
    {
        $user = User::factory()->create();
        [$shown, $forgotten] = Picture::factory(2)->for($user)->create(['created_at' => now()->subMonths(2)]);
        $this->actingAs($user)->patchJson(self::API.'/profile', [
            'boxes' => ['side' => [], 'main' => [['kind' => 'photos', 'pictures' => [$shown->id]]]],
        ])->assertOk();

        $this->artisan('model:prune', ['--model' => Picture::class]);
        $this->assertModelExists($shown);
        $this->assertModelMissing($forgotten);

        // Now nobody needs it any more.
        $this->patchJson(self::API.'/profile', ['boxes' => ['side' => [], 'main' => []]])->assertOk();
        $this->artisan('model:prune', ['--model' => Picture::class]);
        $this->assertModelMissing($shown);
    }
}
