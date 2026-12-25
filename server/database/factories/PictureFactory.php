<?php

namespace Database\Factories;

use App\Models\Picture;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Picture>
 */
class PictureFactory extends Factory
{
    /**
     * Without any files. Those who need them can use the PictureMaker.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'folder' => (string) Str::ulid(),
            'width' => 1200,
            'height' => 800,
            'is_animated' => false,
            'placeholder' => 'data:image/webp;base64,UklGRg==',
        ];
    }
}
