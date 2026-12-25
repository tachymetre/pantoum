<?php

namespace Tests\Feature;

use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * What holds for the whole API.
 */
class ApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_reading_guests_get_no_cookies(): void
    {
        $post = Post::factory()->create();

        foreach (['/posts', '/posts/'.$post->id, '/highlights'] as $path) {
            $this->assertSame([], $this->getJson(self::API.$path)->assertOk()->headers->getCookies(), $path);
        }
    }

    public function test_asking_for_the_session_prepares_the_browser_for_logging_in(): void
    {
        $cookies = $this->getJson(self::API.'/session')->assertOk()->headers->getCookies();

        $this->assertEqualsCanonicalizing(
            [config('session.cookie'), 'XSRF-TOKEN'],
            array_map(fn ($cookie) => $cookie->getName(), $cookies),
        );
    }

    public function test_an_unchanged_answer_is_not_sent_again(): void
    {
        $post = Post::factory()->create();
        $url = self::API.'/posts/'.$post->id;

        $etag = $this->getJson($url)->assertOk()->headers->get('ETag');
        $this->getJson($url, ['If-None-Match' => $etag])->assertStatus(304)->assertContent('');

        $post->update(['title' => 'Changed']);
        $this->getJson($url, ['If-None-Match' => $etag])->assertOk()->assertJsonPath('title', 'Changed');
    }

    public function test_requests_from_other_websites_are_refused(): void
    {
        // Laravel skips this protection while testing.
        $this->app['env'] = 'production';
        $this->actingAs(User::factory()->create());
        $post = Post::factory()->create();
        $url = self::API.'/posts/'.$post->id.'/like';

        $this->withHeader('Sec-Fetch-Site', 'cross-site')->putJson($url)->assertStatus(419);
        $this->withHeader('Sec-Fetch-Site', 'same-site')->putJson($url)->assertStatus(419);
        $this->withHeader('Sec-Fetch-Site', 'same-origin')->putJson($url)->assertOk();
    }

    public function test_errors_are_json_and_keep_internals_to_themselves(): void
    {
        $this->get(self::API.'/posts/999')->assertNotFound()->assertExactJson(['message' => 'Not found.']);
        $this->get(self::API.'/nothing/here')->assertNotFound()->assertExactJson(['message' => 'Not found.']);
        $this->get('/')->assertNotFound()->assertExactJson(['message' => 'Not found.']);
        $this->post(self::API.'/posts')->assertUnauthorized()->assertExactJson(['message' => 'Unauthenticated.']);
    }
}
