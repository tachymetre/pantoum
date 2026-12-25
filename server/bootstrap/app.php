<?php

use App\Http\Middleware\UseSession;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        apiPrefix: 'api/v1',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // The only client is our own web app on the same origin. So the API relies on Laravel's session cookie, which
        // scripts cannot read, instead of handing out tokens that a script could steal.
        $middleware->group('api', [
            EncryptCookies::class,
            AddQueuedCookiesToResponse::class,
            UseSession::class,
            SubstituteBindings::class,
            'cache.headers:private;no_cache;etag',
        ]);

        // In formatted text, the spaces between the parts matter.
        $middleware->trimStrings(except: ['body.*']);

        // There is no login page here: guests get an error, not a redirect.
        $middleware->redirectGuestsTo(fn () => null);

        // The web app's server passes requests on from the same machine.
        $middleware->trustProxies(at: ['127.0.0.1', '::1']);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn () => true);

        // Laravel's own message names the model class.
        $exceptions->render(fn (NotFoundHttpException $e) => response()->json(['message' => 'Not found.'], 404));
    })->create();
