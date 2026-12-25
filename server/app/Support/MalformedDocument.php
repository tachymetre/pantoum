<?php

namespace App\Support;

use InvalidArgumentException;

final class MalformedDocument extends InvalidArgumentException
{
    public static function because(string $reason): self
    {
        return new self("Pantoum cannot save this text: $reason.");
    }
}
