<?php

namespace Tests\Feature;

use App\Models\Post;
use App\Models\User;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\TestCase;
use Illuminate\Support\Facades\DB;
use PDO;
use PDOException;

/**
 * What happens if somebody else writes at the worst moment. This needs a database that two can use at the same time, so it
 * is in a file, and not in memory.
 */
class BusyDatabaseTest extends TestCase
{
    private string $file;

    protected function setUp(): void
    {
        parent::setUp();

        $this->file = (string) tempnam(sys_get_temp_dir(), 'pantoum');
        config([
            'database.connections.file' => ['database' => $this->file] + (array) config('database.connections.sqlite'),
            'database.default' => 'file',
        ]);
        $this->artisan('migrate')->assertSuccessful();
    }

    protected function tearDown(): void
    {
        DB::purge('file');
        array_map(unlink(...), (array) glob($this->file.'*'));

        parent::tearDown();
    }

    /**
     * Lets somebody else write as soon as we have read from a table for the first time.
     */
    private function writeAfterReadingFrom(string $table): void
    {
        $other = new PDO('sqlite:'.$this->file, options: [PDO::ATTR_TIMEOUT => 0]);
        $isDone = false;

        DB::listen(function (QueryExecuted $query) use ($table, $other, &$isDone): void {
            if ($isDone || ! preg_match('/^select .* from "'.$table.'"/', $query->sql)) {
                return;
            }

            $isDone = true;

            try {
                $other->exec("update users set blast = 'Me first!'");
            } catch (PDOException) {
                // Even better: we were first, so they have to wait.
            }
        });

        $this->beforeApplicationDestroyed(function () use (&$isDone): void {
            $this->assertTrue($isDone, 'Nobody has interfered.');
        });
    }

    public function test_a_page_is_saved_all_the_same(): void
    {
        $user = User::factory()->create();
        $boxes = ['side' => [['kind' => 'guestbook']], 'main' => [['kind' => 'stories']]];
        $this->writeAfterReadingFrom('page_picture');

        $this->actingAs($user)->patchJson('/api/v1/profile', ['boxes' => $boxes])->assertOk();

        $this->assertSame($boxes, $user->refresh()->boxes);
    }

    public function test_the_tags_of_a_story_are_saved_all_the_same(): void
    {
        $post = Post::factory()->create();
        $story = ['title' => $post->title, 'body' => $post->body, 'theme' => null, 'tags' => ['New']];
        $this->writeAfterReadingFrom('tags');

        $this->actingAs($post->author)->putJson("/api/v1/posts/{$post->id}", $story)->assertOk();

        $this->assertSame(['New'], $post->tags()->pluck('name')->all());
    }
}
