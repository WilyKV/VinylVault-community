<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\TicketReply;

final readonly class TicketReplyResponse
{
    public function __construct(
        public int $id,
        public ?int $authorId,
        public ?string $authorEmail,
        public ?string $authorDisplayName,
        public string $message,
        public bool $isAdminReply,
        public string $createdAt,
    ) {
    }

    public static function fromEntity(TicketReply $reply): self
    {
        $author = $reply->getAuthor();

        return new self(
            id: $reply->getId(),
            authorId: $author?->getId(),
            authorEmail: $author?->getEmail(),
            authorDisplayName: $author?->getDisplayName(),
            message: $reply->getMessage(),
            isAdminReply: $reply->isAdminReply(),
            createdAt: $reply->getCreatedAt()->format('c'),
        );
    }
}
