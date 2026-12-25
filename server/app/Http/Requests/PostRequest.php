<?php

namespace App\Http\Requests;

use App\Models\Picture;
use App\Support\Document;
use App\Support\Look;
use App\Support\MalformedDocument;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\In;

class PostRequest extends FormRequest
{
    private Document $document;

    /**
     * @return array<string, list<string|Closure|In>>
     */
    public function rules(): array
    {
        return [
            ...Look::rules(),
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
        return Look::from($this->array('theme'));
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
