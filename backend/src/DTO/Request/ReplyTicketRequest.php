<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class ReplyTicketRequest
{
    public function __construct(
        #[Assert\NotBlank(message: 'Le message est requis')]
        #[Assert\Length(min: 3, minMessage: 'Le message doit faire au moins 3 caractères')]
        public string $message,
    ) {
    }
}
