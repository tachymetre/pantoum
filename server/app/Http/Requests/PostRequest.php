<?php

namespace App\Http\Requests;

use App\Models\Picture;
use App\Support\Document;
use App\Support\MalformedDocument;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\In;

class PostRequest extends FormRequest
{
    private const string COLOR = 'regex:/^#[0-9a-f]{6}$/i';

    private const array FONTS = [
        'lora', 'playfair', 'hand', 'script', 'round', 'comic', 'poster', 'typewriter', 'pixel',
    ];

    private Document $document;

    /**
     * What is chosen for a theme ends up in styles, so nothing gets through that is not on these lists.
     *
     * @return array<string, list<string|Closure|In>>
     */
    public function rules(): array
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
            'title' => ['required', 'string', 'max:120'],
            'body' => ['required', $this->checkDocument(...)],
            'tags' => ['array', 'max:5'],
            'tags.*' => ['required', 'string', 'max:30'],
        ];
    }

    public function document(): Document
    {
        return $this->document;
    }

    /**
     * @return array<string, string>|null
     */
    public function theme(): ?array
    {
        $theme = array_filter($this->array('theme'), is_string(...));

        return $theme === [] ? null : $theme;
    }

    /**
     * @return list<string>
     */
    public function tags(): array
    {
        return array_values(array_filter($this->array('tags'), is_string(...)));
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['body' => 'text', 'tags.*' => 'tag'];
    }

    private function checkDocument(string $attribute, mixed $value, Closure $fail): void
    {
        try {
            $this->document = Document::from($value);
        } catch (MalformedDocument $e) {
            $fail($e->getMessage());

            return;
        }

        if ($this->document->isBlank()) {
            $fail('There is nothing to read yet.');
        }

        // Nobody can use the pictures of others, or find out which ones there are.
        $pictures = $this->document->pictures();
        $own = Picture::query()->whereKey($pictures)->where('user_id', $this->user()?->id)->count();

        if ($own !== count($pictures)) {
            $fail('One of the pictures is not there any more.');
        }
    }
}
