<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class CreateUserRequest
{
    public function __construct(
        #[Assert\NotBlank(message: 'Email is required')]
        #[Assert\Email(message: 'Invalid email address')]
        public readonly string $email,

        #[Assert\NotBlank(message: 'Password is required')]
        #[Assert\Length(
            min: 8,
            max: 128,
            minMessage: 'Password must be at least {{ limit }} characters',
            maxMessage: 'Password cannot exceed {{ limit }} characters',
        )]
        public readonly string $password,

        #[Assert\Length(max: 100, maxMessage: 'Display name cannot exceed {{ limit }} characters')]
        public readonly ?string $displayName = null,
    ) {
    }
}
