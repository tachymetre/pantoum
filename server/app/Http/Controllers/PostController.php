<?php

namespace App\Http\Controllers;

use App\Http\Requests\PostRequest;
use App\Http\Resources\PostResource;
use App\Http\Resources\PostSummaryResource;
use App\Models\Post;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class PostController
{
    private const int PER_PAGE = 10;

    /**
     * Lists posts from new to old. The next page starts before the id in "next", which stays right when new posts are
     * published in the meantime, and is as fast for the last page as for the first.
     *
     * @return array<string, mixed>
     */
    public function index(Request $request): array
    {
        $request->validate([
            'before' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string', 'max:100'],
            'tag' => ['nullable', 'string', 'max:30'],
            'author' => ['nullable', 'string', 'max:40'],
        ]);

        $before = $request->integer('before');
        $search = $request->string('search')->value();
        $tag = $request->string('tag')->value();
        $author = $request->string('author')->value();

        $posts = Post::query()
            ->select(['id', 'user_id', 'title', 'excerpt', 'words', 'cover_id', 'theme', 'created_at'])
            ->withDetailsFor($request->user())
            ->when($before > 0, fn (Builder $query) => $query->where('id', '<', $before))
            ->when($search !== '', fn (Builder $query) => $query->matching($search))
            ->when($tag !== '', fn (Builder $query) => $query->whereRelation('tags', 'slug', $tag))
            ->when($author !== '', fn (Builder $query) => $query->whereRelation('author', 'handle', $author))
            ->orderByDesc('id')
            ->limit(self::PER_PAGE + 1)
            ->get();

        $page = $posts->take(self::PER_PAGE);

        return [
            'posts' => PostSummaryResource::collection($page),
            'next' => $posts->count() > self::PER_PAGE ? $page->last()?->id : null,
        ];
    }

    public function show(Request $request, int $post): PostResource
    {
        return new PostResource(Post::query()->withDetailsFor($request->user())->findOrFail($post));
    }

    public function store(PostRequest $request): JsonResponse
    {
        /** @var User $author */
        $author = $request->user();

        return $this->save($author->posts()->make(), $request)->response()->setStatusCode(201);
    }

    public function update(PostRequest $request, Post $post): PostResource
    {
        Gate::authorize('update', $post);

        return $this->save($post, $request);
    }

    public function destroy(Post $post): Response
    {
        Gate::authorize('delete', $post);

        $post->delete();

        return response()->noContent();
    }

    private function save(Post $post, PostRequest $request): PostResource
    {
        DB::transaction(function () use ($post, $request): void {
            $post->fill([
                ...$request->safe(['title']),
                'body' => $request->document(),
                'theme' => $request->theme(),
            ])->save();
            $post->tags()->sync(Tag::idsFor($request->tags()));
        });

        return $this->show($request, $post->id);
    }
}
