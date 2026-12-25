<?php

namespace Tests\Unit;

use App\Support\Search;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\TestCase;

class SearchTest extends TestCase
{
    #[TestWith(['Đà Lạt', 'da lat'])]
    #[TestWith(['Crème BRÛLÉE', 'creme brulee'])]
    #[TestWith(["  two\n\n  words ", 'two words'])]
    #[TestWith(['Straße', 'strasse'])]
    #[TestWith(['日本 🌸', '日本 🌸'])]
    #[TestWith(['', ''])]
    public function test_folding_ignores_case_accents_and_extra_space(string $text, string $folded): void
    {
        $this->assertSame($folded, Search::fold($text));
    }

    public function test_words_are_unique_and_limited(): void
    {
        $this->assertSame(['one', 'two'], Search::words('One two  ONE'));
        $this->assertSame([], Search::words("  \t "));
        $this->assertCount(8, Search::words('a b c d e f g h i j k'));
    }
}
