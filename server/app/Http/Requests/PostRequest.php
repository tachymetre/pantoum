<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PostRequest extends FormRequest
{
    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:120'],
            'body' => ['required', 'string', 'max:100000'],
            'tags' => ['array', 'max:5'],
            'tags.*' => ['required', 'string', 'max:30'],
        ];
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
}
