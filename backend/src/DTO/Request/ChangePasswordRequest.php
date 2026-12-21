<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class ChangePasswordRequest
{
    public function __construct(
        #[Assert\NotBlank(message: 'Current password is required')]
        public readonly string $currentPassword,

        #[Assert\NotBlank(message: 'New password is required')]
        #[Assert\Length(
            min: 8,
            max: 128,
            minMessage: 'Password must be at least {{ limit }} characters',
            maxMessage: 'Password cannot exceed {{ limit }} characters',
        )]
        #[Assert\Regex(
            pattern: '/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/',
            message: 'Password must contain at least one lowercase letter, one uppercase letter, and one number',
        )]
        public readonly string $newPassword,

        #[Assert\NotBlank(message: 'Password confirmation is required')]
        #[Assert\EqualTo(propertyPath: 'newPassword', message: 'Passwords do not match')]
        public readonly string $confirmPassword,
    ) {
    }
}
