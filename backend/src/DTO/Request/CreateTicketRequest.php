<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class CreateTicketRequest
{
    public function __construct(
        #[Assert\NotBlank(message: 'Le sujet est requis')]
        #[Assert\Length(min: 3, max: 255, minMessage: 'Le sujet doit faire au moins 3 caractères')]
        public string $subject,

        #[Assert\NotBlank(message: 'Le message est requis')]
        #[Assert\Length(min: 10, minMessage: 'Le message doit faire au moins 10 caractères')]
        public string $message,

        #[Assert\NotBlank(message: 'La catégorie est requise')]
        #[Assert\Choice(choices: ['bug', 'question', 'subscription', 'other'], message: 'Catégorie invalide')]
        public string $category,
    ) {
    }
}
