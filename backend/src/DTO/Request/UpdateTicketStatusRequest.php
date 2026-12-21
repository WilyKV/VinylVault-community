<?php

declare(strict_types=1);

namespace App\DTO\Request;

use App\Entity\SupportTicket;
use Symfony\Component\Validator\Constraints as Assert;

final readonly class UpdateTicketStatusRequest
{
    public function __construct(
        #[Assert\NotBlank(message: 'Status is required')]
        #[Assert\Choice(
            choices: [
                SupportTicket::STATUS_OPEN,
                SupportTicket::STATUS_IN_PROGRESS,
                SupportTicket::STATUS_RESOLVED,
                SupportTicket::STATUS_CLOSED,
            ],
            message: 'Invalid status',
        )]
        public string $status,
    ) {
    }
}
