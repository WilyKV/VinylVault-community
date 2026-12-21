<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class UpdateUserProfileRequest
{
    #[Assert\Length(min: 2, max: 50)]
    public ?string $displayName = null;

    #[Assert\Email]
    #[Assert\Length(max: 180)]
    public ?string $email = null;
}
