<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property string $name
 * @property string $slug
 */
#[Fillable(['name', 'slug'])]
class Tag extends Model
{
    public $timestamps = false;

    /**
     * Finds the tags with these names, and creates the ones that do not exist yet.
     *
     * @param  array<int, string>  $names
     * @return list<int>
     */
    public static function idsFor(array $names): array
    {
        $ids = [];

        foreach ($names as $name) {
            $name = trim(ltrim(trim($name), '#'));

            // A tag of symbols only has no slug: "🌸" stays what it is.
            $slug = Str::slug($name) ?: mb_strtolower($name);

            if ($slug !== '') {
                $ids[] = self::firstOrCreate(['slug' => $slug], ['name' => $name])->id;
            }
        }

        return array_values(array_unique($ids));
    }

    /**
     * @return BelongsToMany<Post, $this>
     */
    public function posts(): BelongsToMany
    {
        return $this->belongsToMany(Post::class);
    }
}
