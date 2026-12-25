<?php

namespace App\Http\Controllers;

use App\Http\Requests\PostRequest;
use App\Http\Resources\PostResource;
use App\Http\Resources\PostSummaryResource;
use App\Models\Post;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class PostController
{
    private const int PER_PAGE = 10;

    /** So many posts of friends come before all others, unless they are older than two weeks. */
    private const int FROM_FRIENDS = 3;

    /**
     * Lists posts from new to old. The next page starts before the id in "next", which stays right when new posts are
     * published in the meantime, and is as fast for the last page as for the first.
     *
     * @return array<string, mixed>
     */
    public function index(Request $request): array
    {
        $filter = array_filter($request->validate([
            'before' => ['nullable', 'integer', 'min:1'],
            'search' => ['nullable', 'string', 'max:100'],
            'tag' => ['nullable', 'string', 'max:30'],
            'author' => ['nullable', 'string', 'max:40'],
            'from' => ['nullable', 'in:friends'],
        ]));

        $reader = $request->user();
        // Guests have no friends.
        $friendsOf = $request->filled('from') ? $reader ?? throw new AuthenticationException : null;

        $before = $request->integer('before');
        $search = $request->string('search')->value();
        $tag = $request->string('tag')->value();
        $author = $request->string('author')->value();

        $posts = $this->summariesFor($reader)
            ->when($before > 0, fn (Builder $query) => $query->where('id', '<', $before))
            ->when($search !== '', fn (Builder $query) => $query->matching($search))
            ->when($tag !== '', fn (Builder $query) => $query->about($tag))
            ->when($author !== '', fn (Builder $query) => $query->by($author))
            ->when($friendsOf, fn (Builder $query, User $user) => $query->byFriendsOf($user))
            ->limit(self::PER_PAGE + 1)
            ->get();

        $page = $posts->take(self::PER_PAGE);

        return [
            // Only for those who look at everything, and only at the beginning
            'fromFriends' => $filter === [] && $reader !== null ? $this->newsFromFriends($reader) : [],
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

    /**
     * Everything that a list shows, from new to old.
     *
     * @return Builder<Post>
     */
    private function summariesFor(?User $reader): Builder
    {
        return Post::query()
            ->select(['id', 'user_id', 'title', 'excerpt', 'words', 'cover_id', 'theme', 'created_at'])
            ->withDetailsFor($reader)
            ->orderByDesc('id');
    }

    private function newsFromFriends(User $reader): AnonymousResourceCollection
    {
        $latest = $this->summariesFor($reader)->byFriendsOf($reader)->limit(self::FROM_FRIENDS)->get();
        $start = now()->subWeeks(2);

        // The database would have to look at the date of every post by every friend.
        return PostSummaryResource::collection($latest->takeWhile(fn (Post $post) => $post->created_at > $start));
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
        }, attempts: 3);

        return $this->show($request, $post->id);
    }
}
