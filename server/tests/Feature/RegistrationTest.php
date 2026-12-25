<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    private const array KATE = ['name' => 'Kate Hill', 'email' => 'kate@example.com', 'password' => 'correct horse'];

    public function test_a_new_user_is_logged_in_right_away(): void
    {
        $this->postJson(self::API.'/users', self::KATE)
            ->assertCreated()
            ->assertJsonPath('user.name', 'Kate Hill')
            ->assertJsonPath('user.handle', 'kate-hill')
            ->assertJsonStructure(['user' => ['avatar' => ['emoji', 'color']]])
            ->assertJsonMissingPath('user.email')
            ->assertJsonMissingPath('user.password');

        $this->assertAuthenticated();
        $this->assertNotSame('correct horse', User::sole()->password);
    }

    public function test_people_with_the_same_name_get_different_addresses(): void
    {
        User::factory()->create(['name' => 'Kate Hill']);
        User::factory()->create(['name' => 'Kate Hill']);

        $this->postJson(self::API.'/users', self::KATE)->assertJsonPath('user.handle', 'kate-hill-3');
    }

    #[TestWith(['somebody@example.com', 201, 'kate-hill-2'])]
    #[TestWith(['kate@example.com', 422, null])]
    public function test_somebody_else_can_be_faster_by_the_blink_of_an_eye(string $email, int $status, ?string $handle): void
    {
        // The other one arrives after this one has looked for a free address (which the model does as soon as it has been
        // booted), and before it is taken.
        User::query();
        $isFirst = true;
        User::creating(function (User $user) use (&$isFirst, $email): void {
            if ($isFirst) {
                $isFirst = false;
                User::withoutEvents(fn () => User::factory()->create([
                    'name' => $user->name,
                    'email' => $email,
                    'handle' => $user->handle,
                    'avatar_emoji' => '🐝',
                    'avatar_color' => '#ffffff',
                ]));
            }
        });

        $this->postJson(self::API.'/users', self::KATE)->assertStatus($status)->assertJsonPath('user.handle', $handle);
    }

    #[TestWith(['Đặng Thị Ánh', 'dang-thi-anh'])]
    #[TestWith(['🌸🌸', 'writer'])]
    public function test_the_address_is_readable_for_every_name(string $name, string $handle): void
    {
        $this->postJson(self::API.'/users', [...self::KATE, 'name' => $name])->assertJsonPath('user.handle', $handle);
    }

    #[TestWith(['name', ''])]
    #[TestWith(['name', ['an', 'array']])]
    #[TestWith(['email', 'not an address'])]
    #[TestWith(['email', 'taken@example.com'])]
    #[TestWith(['password', 'short'])]
    public function test_bad_input_is_refused(string $field, mixed $value): void
    {
        User::factory()->create(['email' => 'taken@example.com']);

        $this->postJson(self::API.'/users', [...self::KATE, $field => $value])
            ->assertUnprocessable()
            ->assertJsonValidationErrors($field);

        $this->assertGuest();
        $this->assertDatabaseCount('users', 1);
    }

    public function test_nobody_can_create_accounts_without_end(): void
    {
        foreach (range(1, 10) as $i) {
            $this->postJson(self::API.'/users', [...self::KATE, 'email' => "kate$i@example.com"])->assertCreated();
        }

        $this->postJson(self::API.'/users', self::KATE)->assertTooManyRequests();
        $this->travel(1)->hours();
        $this->postJson(self::API.'/users', self::KATE)->assertCreated();
    }
}
