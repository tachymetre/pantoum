<?php

namespace App\Http\Controllers;

use App\Http\Resources\PictureResource;
use App\Models\User;
use App\Support\PictureMaker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;

class PictureController
{
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'picture' => [
                'required',
                'file',
                'mimetypes:image/jpeg,image/png,image/webp,image/gif',
                'max:2048',
                Rule::dimensions()->maxWidth(6000)->maxHeight(6000),
            ],
        ]);

        /** @var User $user */
        $user = $request->user();
        /** @var UploadedFile $file */
        $file = $request->file('picture');

        $picture = $user->pictures()->create(PictureMaker::store($file->getContent()));

        return (new PictureResource($picture))->response()->setStatusCode(201);
    }
}
