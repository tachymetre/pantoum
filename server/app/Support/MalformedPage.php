<?php

namespace App\Support;

use InvalidArgumentException;

final class MalformedPage extends InvalidArgumentException
{
    public static function because(string $reason): self
    {
        return new self("Pantoum cannot save this page: $reason.");
    }
}
