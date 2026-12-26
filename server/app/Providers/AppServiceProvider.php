<?php

namespace App\Providers;

use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        // Among others, this turns queries in a loop (N+1) into errors, so that the tests find them.
        Model::shouldBeStrict(! $this->app->isProduction());

        Date::use(CarbonImmutable::class);
        JsonResource::withoutWrapping();
        Password::defaults(fn () => Password::min(8));

        RateLimiter::for('login', fn (Request $request) => Limit::perMinute(6)
            ->by(mb_strtolower($request->string('email')).'|'.$request->ip()));
        RateLimiter::for('comments', fn (Request $request) => Limit::perMinute(20)->by($request->user()?->id));
        RateLimiter::for('friends', fn (Request $request) => Limit::perMinute(30)->by($request->user()?->id));
        RateLimiter::for('recordings', fn (Request $request) => Limit::perMinute(30)->by($request->user()?->id));
        RateLimiter::for('uploads', fn (Request $request) => Limit::perHour(200)->by($request->user()?->id));
        RateLimiter::for('registration', fn (Request $request) => Limit::perHour(10)->by($request->ip()));
    }
}
