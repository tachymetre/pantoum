<?php

namespace App\Support;

final class Emoji
{
    private const string PATTERN = '/^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[0-9#*]\x{FE0F}?\x{20E3})/u';

    /**
     * Whether a text is exactly one emoji. Some of them consist of many characters: "👩‍🚀" is an adult and a rocket.
     */
    public static function isOne(mixed $text): bool
    {
        return is_string($text) && strlen($text) <= 64 && grapheme_strlen($text) === 1 && preg_match(self::PATTERN, $text) === 1;
    }
}
