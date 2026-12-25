<?php

namespace App\Support;

use App\Models\Picture;
use GdImage;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Prepares pictures for the web: in several sizes, so that a phone does not have to load what a large screen needs. All
 * of them are painted anew, so nothing that was hidden in the original gets out, such as the place where it was taken.
 */
final class PictureMaker
{
    /** The largest one is for the full width of a story on a screen with high resolution. */
    private const array WIDTHS = [480, 960, 1600];

    private const int QUALITY = 80;

    /**
     * Stores the files of a picture, and answers with what the database should know.
     *
     * @return array{folder: string, width: int, height: int, is_animated: bool, placeholder: string}
     */
    public static function store(string $contents): array
    {
        $image = imagecreatefromstring($contents);

        if ($image === false) {
            throw new RuntimeException('This is not a picture.');
        }

        // GIFs and some PNGs only have a palette, which cannot be scaled well.
        imagepalettetotruecolor($image);

        $isAnimated = self::isAnimated($contents);
        $folder = (string) Str::ulid();
        $largest = self::scale($image, min(imagesx($image), max(self::WIDTHS)));
        $width = imagesx($largest);

        if ($isAnimated) {
            // GD only knows the first frame. It is for people who do not want to see things move.
            Picture::disk()->put($folder.'/picture.gif', $contents);
            Picture::disk()->put($folder.'/still.webp', self::encode($largest));
        } else {
            $next = $largest;

            foreach (array_reverse(self::widths($width)) as $size) {
                $next = self::scale($next, $size);
                Picture::disk()->put($folder.'/'.$size.'.webp', self::encode($next));
            }
        }

        return [
            'folder' => $folder,
            'width' => $isAnimated ? imagesx($image) : $width,
            'height' => $isAnimated ? imagesy($image) : imagesy($largest),
            'is_animated' => $isAnimated,
            'placeholder' => self::placeholder($largest),
        ];
    }

    /**
     * The sizes of a picture whose largest one has this width.
     *
     * @return list<int>
     */
    public static function widths(int $width): array
    {
        return [...array_values(array_filter(self::WIDTHS, fn (int $size) => $size < $width)), $width];
    }

    /**
     * A blurry preview that is small enough to come along with the page.
     */
    private static function placeholder(GdImage $image): string
    {
        return 'data:image/webp;base64,'.base64_encode(self::encode(self::scale($image, min(20, imagesx($image))), 30));
    }

    private static function scale(GdImage $image, int $width): GdImage
    {
        if ($width === imagesx($image)) {
            return $image;
        }

        $height = max(1, (int) round(imagesy($image) * $width / imagesx($image)));

        return imagescale($image, $width, $height, IMG_BICUBIC_FIXED) ?: throw new RuntimeException('Out of memory.');
    }

    private static function encode(GdImage $image, int $quality = self::QUALITY): string
    {
        imagesavealpha($image, true);
        ob_start();
        imagewebp($image, null, $quality);

        return (string) ob_get_clean();
    }

    /**
     * A GIF is animated if it has more than one frame.
     */
    private static function isAnimated(string $contents): bool
    {
        return str_starts_with($contents, 'GIF')
            && preg_match_all('/\x21\xF9\x04.{4}\x00[\x2C\x21]/s', $contents) > 1;
    }
}
