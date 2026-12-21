<?php

declare(strict_types=1);

namespace App\DTO\Request;

final class UpdateAutoSettingsRequest
{
    public ?bool $autoReveal = null;

    public ?bool $autoAdvance = null;

    public ?int $autoAdvanceSeconds = null;
}
