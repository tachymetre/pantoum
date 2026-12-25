<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class SessionTest extends TestCase
{
    use RefreshDatabase;

    public function test_logging_in_starts_a_session(): void
    {
        $user = User::factory()->create(['name' => 'Kate Hill', 'email' => 'kate@example.com']);

        $this->postJson(self::API.'/session', ['email' => 'kate@example.com', 'password' => 'secret'])
            ->assertOk()
            ->assertExactJson(['user' => [
                'name' => 'Kate Hill',
                'handle' => 'kate-hill',
                'avatar' => ['emoji' => $user->avatar_emoji, 'color' => $user->avatar_color],
            ]]);

        $this->assertAuthenticatedAs($user);
        $this->getJson(self::API.'/session')->assertOk()->assertJsonPath('user.handle', 'kate-hill');
    }

    public function test_remember_me_sets_a_long_lived_cookie(): void
    {
        User::factory()->create(['email' => 'kate@example.com']);
        $credentials = ['email' => 'kate@example.com', 'password' => 'secret'];
        $remember = fn (array $input) => collect($this->postJson(self::API.'/session', $input)->headers->getCookies())
            ->contains(fn ($cookie) => str_starts_with($cookie->getName(), 'remember_') && $cookie->isHttpOnly());

        $this->assertFalse($remember($credentials));
        $this->assertTrue($remember([...$credentials, 'remember' => true]));
    }

    #[TestWith(['kate@example.com', 'wrong'])]
    #[TestWith(['nobody@example.com', 'secret'])]
    public function test_wrong_credentials_are_refused_without_saying_what_is_wrong(string $email, string $password): void
    {
        User::factory()->create(['email' => 'kate@example.com']);

        $this->postJson(self::API.'/session', compact('email', 'password'))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => 'These credentials do not match our records.']);

        $this->assertGuest();
    }

    public function test_guessing_passwords_is_slowed_down(): void
    {
        $attempt = fn (string $email) => $this->postJson(self::API.'/session', ['email' => $email, 'password' => 'guess']);

        for ($i = 0; $i < 6; $i++) {
            $attempt('kate@example.com')->assertUnprocessable();
        }

        $attempt('KATE@example.com')->assertTooManyRequests()->assertHeader('Retry-After');
        $attempt('jonas@example.com')->assertUnprocessable();
    }

    public function test_logging_out_ends_the_session(): void
    {
        User::factory()->create(['email' => 'kate@example.com']);
        $this->postJson(self::API.'/session', ['email' => 'kate@example.com', 'password' => 'secret'])->assertOk();

        $this->deleteJson(self::API.'/session')->assertNoContent();

        $this->assertGuest();
        $this->getJson(self::API.'/session')->assertOk()->assertExactJson(['user' => null]);
    }
}
