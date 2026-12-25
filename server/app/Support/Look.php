<?php

namespace App\Support;

use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\In;

/**
 * What a post or a profile can look like. The web app turns this into styles, so nothing gets through that is not on
 * these lists.
 */
final class Look
{
    public const string COLOR = 'regex:/^#[0-9a-f]{6}$/i';

    private const array FONTS = [
        'lora', 'playfair', 'hand', 'script', 'round', 'comic', 'poster', 'typewriter', 'pixel',
    ];

    /**
     * @return array<string, list<string|In>>
     */
    public static function rules(): array
    {
        return [
            'theme' => ['nullable', 'array:page,backdrop,paper,texture,accent,font,titleFont,weather'],
            'theme.page' => ['required_with:theme', 'string', self::COLOR],
            'theme.paper' => ['required_with:theme', 'string', self::COLOR],
            'theme.accent' => ['required_with:theme', 'string', self::COLOR],
            'theme.backdrop' => ['nullable', Rule::in([
                'dots', 'stripes', 'checks', 'grid', 'waves', 'stars', 'hearts', 'flowers', 'sunset',
            ])],
            'theme.texture' => ['nullable', Rule::in(['lined', 'squared'])],
            'theme.font' => ['nullable', Rule::in(self::FONTS)],
            'theme.titleFont' => ['nullable', Rule::in(self::FONTS)],
            'theme.weather' => ['nullable', Rule::in(['snow', 'petals', 'hearts', 'stars', 'bubbles', 'confetti'])],
        ];
    }

    /**
     * Leaves out what is as usual.
     *
     * @param  array<mixed>  $theme
     * @return array<string, string>|null
     */
    public static function from(array $theme): ?array
    {
        $special = array_filter($theme, fn (mixed $value, int|string $name) => is_string($value) && is_string($name), ARRAY_FILTER_USE_BOTH);

        return $special === [] ? null : $special;
    }
}
