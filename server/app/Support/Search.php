<?php

namespace App\Support;

use Normalizer;

final class Search
{
    /**
     * Reduces a text to what matters when searching: "Đà Lạt" and "da lat" become the same.
     */
    public static function fold(string $text): string
    {
        $decomposed = Normalizer::normalize($text, Normalizer::FORM_D) ?: $text;
        $withoutMarks = (string) preg_replace('/\p{Mn}+/u', '', $decomposed);
        $lower = strtr(mb_strtolower($withoutMarks), ['đ' => 'd', 'ø' => 'o', 'ł' => 'l', 'ß' => 'ss']);

        return trim((string) preg_replace('/\s+/u', ' ', $lower));
    }

    /**
     * The folded words of a search, at most eight of them.
     *
     * @return list<string>
     */
    public static function words(string $search): array
    {
        $words = array_filter(explode(' ', self::fold($search)), fn (string $word) => $word !== '');

        return array_slice(array_values(array_unique($words)), 0, 8);
    }
}
