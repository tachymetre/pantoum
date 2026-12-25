<?php

namespace App\Http\Resources;

use App\Models\Picture;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Picture
 */
class PictureResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'width' => $this->width,
            'height' => $this->height,
            'placeholder' => $this->placeholder,
            ...$this->is_animated
                ? ['src' => $this->url('picture.gif'), 'still' => $this->url('still.webp')]
                : ['src' => $this->url($this->width.'.webp'), 'srcset' => $this->srcset()],
        ];
    }
}
