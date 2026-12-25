<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Contracts\Session\Session;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Http\Request;
use Illuminate\Routing\Pipeline;
use Illuminate\Session\Middleware\StartSession;
use Symfony\Component\HttpFoundation\Response;

/**
 * Starts a session for requests that change something. Those that only read neither write the session back nor set
 * cookies. This is faster, and a slow one cannot undo what happened in the meantime, such as logging out.
 */
class UseSession
{
    public function __construct(private Pipeline $pipeline, private Session $session) {}

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): mixed
    {
        if (! $request->isMethodSafe() || $request->routeIs('csrf-cookie')) {
            return $this->pipeline
                ->send($request)
                ->through([StartSession::class, PreventRequestForgery::class])
                ->then($next);
        }

        if ($request->cookies->count() > 0) {
            $this->session->setId((string) $request->cookies->get($this->session->getName()));
            $this->session->start();
            $request->setLaravelSession($this->session);
        }

        return $next($request);
    }
}
