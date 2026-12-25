<?php

namespace Tests\Feature;

use App\Models\Picture;
use App\Models\Post;
use App\Models\User;
use App\Support\Document;
use App\Support\PictureMaker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class PicturesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('pictures', config('filesystems.disks.pictures'));
    }

    private function upload(UploadedFile $file): TestResponse
    {
        return $this->actingAs(User::factory()->create())
            ->post(self::API.'/pictures', ['picture' => $file], ['Accept' => 'application/json']);
    }

    /**
     * @return array{int, int, string}
     */
    private function sizeOf(string $path): array
    {
        $size = getimagesizefromstring((string) Storage::disk('pictures')->get($path));

        return [$size[0], $size[1], $size['mime']];
    }

    public function test_a_picture_is_stored_in_all_sizes_up_to_its_own(): void
    {
        $response = $this->upload(UploadedFile::fake()->image('beach.jpg', 1200, 900))->assertCreated();

        $picture = Picture::firstOrFail();
        $folder = '/storage/pictures/'.$picture->folder;
        $response->assertExactJson([
            'id' => $picture->id,
            'width' => 1200,
            'height' => 900,
            'placeholder' => $picture->placeholder,
            'src' => $folder.'/1200.webp',
            'srcset' => "$folder/480.webp 480w, $folder/960.webp 960w, $folder/1200.webp 1200w",
        ]);
        $this->assertCount(3, Storage::disk('pictures')->allFiles());
        $this->assertSame([480, 360, 'image/webp'], $this->sizeOf($picture->folder.'/480.webp'));
        $this->assertSame([1200, 900, 'image/webp'], $this->sizeOf($picture->folder.'/1200.webp'));
    }

    public function test_the_page_can_show_a_tiny_preview_at_once(): void
    {
        $this->upload(UploadedFile::fake()->image('beach.jpg', 1200, 900));

        $placeholder = Picture::firstOrFail()->placeholder;
        $this->assertStringStartsWith('data:image/webp;base64,', $placeholder);
        $this->assertLessThan(600, strlen($placeholder));
        $this->assertSame([20, 15], array_slice((array) getimagesize($placeholder), 0, 2));
    }

    public function test_huge_pictures_become_smaller_and_small_ones_do_not_become_larger(): void
    {
        $this->upload(UploadedFile::fake()->image('wall.jpg', 3200, 1000))->assertJsonPath('width', 1600)->assertJsonPath('height', 500);
        $this->upload(UploadedFile::fake()->image('icon.png', 32, 32))->assertJsonPath('width', 32);

        $this->assertSame([32, 32, 'image/webp'], $this->sizeOf(Picture::latest('id')->firstOrFail()->folder.'/32.webp'));
    }

    public function test_nothing_that_is_hidden_in_a_photo_is_published(): void
    {
        $photo = (string) UploadedFile::fake()->image('home.jpg', 600, 400)->getContent();
        $secret = "\xFF\xE1".pack('n', 2 + strlen('Exif 52.5200 N 13.4050 E')).'Exif 52.5200 N 13.4050 E';
        $file = UploadedFile::fake()->createWithContent('home.jpg', substr($photo, 0, 2).$secret.substr($photo, 2));

        $this->upload($file)->assertCreated();

        foreach (Storage::disk('pictures')->allFiles() as $path) {
            $this->assertStringNotContainsString('52.5200', (string) Storage::disk('pictures')->get($path));
        }
    }

    public function test_transparent_pictures_stay_transparent(): void
    {
        $image = imagecreatetruecolor(100, 100);
        imagesavealpha($image, true);
        imagefill($image, 0, 0, (int) imagecolorallocatealpha($image, 0, 0, 0, 127));
        ob_start();
        imagepng($image);

        $this->upload(UploadedFile::fake()->createWithContent('star.png', (string) ob_get_clean()))->assertCreated();

        $stored = Storage::disk('pictures')->get(Picture::firstOrFail()->folder.'/100.webp');
        $color = imagecolorat(imagecreatefromstring((string) $stored) ?: $image, 50, 50);
        $this->assertSame(127, ($color >> 24) & 0x7F);
    }

    public function test_animated_pictures_keep_moving_unless_somebody_does_not_like_that(): void
    {
        $frame = "\x21\xF9\x04\x00\x0A\x00\x00\x00\x2C\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02\x44\x01\x00";
        $gif = "GIF89a\x01\x00\x01\x00\x80\x00\x00\xFF\x00\x00\x00\x00\xFF".$frame.$frame."\x3B";

        $response = $this->upload(UploadedFile::fake()->createWithContent('party.gif', $gif))->assertCreated();

        $folder = Picture::firstOrFail()->folder;
        $response->assertJsonPath('src', "/storage/pictures/$folder/picture.gif")
            ->assertJsonPath('still', "/storage/pictures/$folder/still.webp")
            ->assertJsonMissingPath('srcset');
        $this->assertSame($gif, Storage::disk('pictures')->get($folder.'/picture.gif'));
        $this->assertSame([1, 1, 'image/webp'], $this->sizeOf($folder.'/still.webp'));
    }

    public function test_a_gif_that_does_not_move_is_a_picture_like_any_other(): void
    {
        $frame = "\x21\xF9\x04\x00\x0A\x00\x00\x00\x2C\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02\x44\x01\x00";
        $gif = "GIF89a\x01\x00\x01\x00\x80\x00\x00\xFF\x00\x00\x00\x00\xFF".$frame."\x3B";

        $this->upload(UploadedFile::fake()->createWithContent('dot.gif', $gif))
            ->assertCreated()
            ->assertJsonMissingPath('still')
            ->assertJsonPath('src', fn (string $src) => str_ends_with($src, '.webp'));
    }

    public function test_other_files_are_refused(): void
    {
        $files = [
            UploadedFile::fake()->create('story.pdf', 10, 'application/pdf'),
            UploadedFile::fake()->createWithContent('evil.jpg', '<?php echo "Hi";'),
            UploadedFile::fake()->createWithContent('evil.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
            UploadedFile::fake()->image('heavy.jpg')->size(2049),
        ];

        foreach ($files as $file) {
            $this->upload($file)->assertUnprocessable()->assertJsonValidationErrors('picture');
        }

        $this->assertDatabaseEmpty('pictures');
        $this->assertSame([], Storage::disk('pictures')->allFiles());
    }

    public function test_guests_cannot_upload_anything(): void
    {
        $this->post(self::API.'/pictures', ['picture' => UploadedFile::fake()->image('a.jpg')])->assertUnauthorized();
    }

    public function test_a_post_comes_with_its_pictures_and_a_cover(): void
    {
        $author = User::factory()->create();
        [$first, $second] = Picture::factory(2)->for($author)->create()->all();
        $body = $this->bodyWith($second, $first);

        $post = $this->actingAs($author)->postJson(self::API.'/posts', ['title' => 'Pictures', 'body' => $body])
            ->assertCreated()
            ->assertJsonPath('body', $body)
            ->assertJsonPath('cover.id', $second->id)
            ->assertJsonCount(2, 'pictures')
            ->json('id');

        $this->getJson(self::API.'/posts')->assertJsonPath('posts.0.cover.id', $second->id)->assertJsonMissingPath('posts.0.pictures');

        $this->putJson(self::API.'/posts/'.$post, ['title' => 'Pictures', 'body' => $this->bodyWith($first)])
            ->assertOk()
            ->assertJsonPath('cover.id', $first->id)
            ->assertJsonPath('pictures.*.id', [$first->id]);
    }

    public function test_posts_are_found_by_their_captions_but_do_not_begin_with_them(): void
    {
        $author = User::factory()->create();
        $picture = Picture::factory()->for($author)->create();
        $body = ['type' => 'doc', 'content' => [
            ['type' => 'picture', 'attrs' => ['id' => $picture->id, 'caption' => 'A penguin']],
            ['type' => 'paragraph', 'content' => [['type' => 'text', 'text' => 'It was cold.']]],
        ]];

        $this->actingAs($author)->postJson(self::API.'/posts', ['title' => 'South', 'body' => $body])
            ->assertCreated()
            ->assertJsonPath('excerpt', 'It was cold.');
        $this->getJson(self::API.'/posts?search=penguin')->assertJsonCount(1, 'posts');
    }

    public function test_nobody_can_use_the_pictures_of_others(): void
    {
        $picture = Picture::factory()->create();

        $this->actingAs(User::factory()->create())
            ->postJson(self::API.'/posts', ['title' => 'Not mine', 'body' => $this->bodyWith($picture)])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['body' => 'One of the pictures is not there any more.']);
    }

    public function test_pictures_that_nobody_uses_are_deleted_after_a_month(): void
    {
        $author = User::factory()->create();
        $upload = fn () => $author->pictures()->create(PictureMaker::store((string) UploadedFile::fake()->image('a.png', 10, 10)->getContent()));
        [$used, $unused] = [$upload(), $upload()];
        Post::factory()->for($author, 'author')->create(['body' => Document::from($this->bodyWith($used))]);

        $this->travel(29)->days();
        $new = $upload();
        $this->travel(3)->days();
        $this->artisan('model:prune')->assertSuccessful();

        $this->assertModelExists($used);
        $this->assertModelMissing($unused);
        $this->assertModelExists($new);
        Storage::disk('pictures')->assertExists([$used->folder.'/10.webp', $new->folder.'/10.webp']);
        Storage::disk('pictures')->assertMissing($unused->folder);
    }

    /**
     * @return array<string, mixed>
     */
    private function bodyWith(Picture ...$pictures): array
    {
        return ['type' => 'doc', 'content' => array_map(
            fn (Picture $picture) => ['type' => 'picture', 'attrs' => ['id' => $picture->id]],
            $pictures,
        )];
    }
}
