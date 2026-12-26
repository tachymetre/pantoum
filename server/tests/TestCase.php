<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Http;

abstract class TestCase extends BaseTestCase
{
    protected const API = '/api/v1';

    protected function setUp(): void
    {
        parent::setUp();
        // Whatever other services have to say, a test has to bring it along.
        Http::preventStrayRequests();
    }
}
