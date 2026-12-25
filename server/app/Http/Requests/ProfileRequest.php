<?php

namespace App\Http\Requests;

use App\Models\Picture;
use App\Support\Boxes;
use App\Support\Emoji;
use App\Support\Look;
use App\Support\MalformedPage;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\In;

/**
 * Changes to one's own page. Whatever is not mentioned stays as it is.
 *
 * @phpstan-import-type Columns from Boxes
 */
class ProfileRequest extends FormRequest
{
    /** @var Columns */
    private array $boxes;

    /**
     * @return array<string, list<string|Closure|In>>
     */
    public function rules(): array
    {
        return [
            ...Look::rules(),
            'name' => ['sometimes', 'required', 'string', 'max:50'],
            'bio' => ['nullable', 'string', 'max:300'],
            'blast' => ['nullable', 'string', 'max:140'],
            'avatar' => ['sometimes', 'required', 'array:emoji,color'],
            'avatar.emoji' => ['required_with:avatar', function (string $attribute, mixed $value, Closure $fail): void {
                if (! Emoji::isOne($value)) {
                    $fail('The avatar has to be an emoji.');
                }
            }],
            'avatar.color' => ['required_with:avatar', 'string', Look::COLOR],
            'boxes' => ['sometimes', 'required', $this->checkBoxes(...)],
        ];
    }

    /**
     * @return Columns
     */
    public function boxes(): array
    {
        return $this->boxes;
    }

    private function checkBoxes(string $attribute, mixed $value, Closure $fail): void
    {
        try {
            $this->boxes = Boxes::from($value);
        } catch (MalformedPage $e) {
            $fail($e->getMessage());

            return;
        }

        if (! Picture::areAllOf($this->user(), Boxes::pictures($this->boxes))) {
            $fail('One of the pictures is not there any more.');
        }
    }
}
