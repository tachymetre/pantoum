<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Http\Request;
use Illuminate\Routing\Pipeline;
use Illuminate\Session\Middleware\StartSession;
use Symfony\Component\HttpFoundation\Response;

/**
 * Starts a session, except for guests who are only reading: they get no cookies, and nothing is written for them.
 */
class UseSession
{
    public function __construct(private Pipeline $pipeline) {}

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): mixed
    {
        $isReadingGuest = $request->isMethodSafe()
            && $request->cookies->count() === 0
            && ! $request->routeIs('session.show');

        if ($isReadingGuest) {
            return $next($request);
        }

        return $this->pipeline
            ->send($request)
            ->through([StartSession::class, PreventRequestForgery::class])
            ->then($next);
    }
}
