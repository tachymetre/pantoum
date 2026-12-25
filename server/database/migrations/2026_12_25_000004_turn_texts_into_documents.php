<?php

use App\Support\Document;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Posts used to be plain text. Now they have formats, which are stored as JSON in the same column.
 */
return new class extends Migration
{
    public function up(): void
    {
        $this->convert(fn (string $text): string => json_encode(Document::fromText($text), JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
    }

    public function down(): void
    {
        $this->convert(fn (string $json): string => str_replace("\n", "\n\n", Document::stored($json)->text()));
    }

    /**
     * @param  Closure(string): string  $change
     */
    private function convert(Closure $change): void
    {
        DB::table('posts')->select(['id', 'body'])->lazyById()->each(function (object $post) use ($change): void {
            /** @var object{id: int, body: string} $post */
            DB::table('posts')->where('id', $post->id)->update(['body' => $change($post->body)]);
        });
    }
};
