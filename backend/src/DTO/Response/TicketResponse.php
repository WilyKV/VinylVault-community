<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\SupportTicket;

final readonly class TicketResponse
{
    /**
     * @param TicketReplyResponse[] $replies
     */
    public function __construct(
        public int $id,
        public int $userId,
        public string $userEmail,
        public string $subject,
        public string $message,
        public string $status,
        public string $category,
        public array $replies,
        public string $createdAt,
        public string $updatedAt,
    ) {
    }

    public static function fromEntity(SupportTicket $ticket): self
    {
        return new self(
            id: $ticket->getId(),
            userId: $ticket->getUser()->getId(),
            userEmail: $ticket->getUser()->getEmail(),
            subject: $ticket->getSubject(),
            message: $ticket->getMessage(),
            status: $ticket->getStatus(),
            category: $ticket->getCategory(),
            replies: array_map(
                static fn ($reply) => TicketReplyResponse::fromEntity($reply),
                $ticket->getReplies()->toArray(),
            ),
            createdAt: $ticket->getCreatedAt()->format('c'),
            updatedAt: $ticket->getUpdatedAt()->format('c'),
        );
    }
}
