<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\AuditLog;

final readonly class AuditLogResponse
{
    public function __construct(
        public int $id,
        public ?int $userId,
        public ?string $userEmail,
        public string $action,
        public ?array $context,
        public ?string $ipAddress,
        public string $createdAt,
    ) {
    }

    public static function fromEntity(AuditLog $log): self
    {
        $user = $log->getUser();

        return new self(
            id: $log->getId(),
            userId: $user?->getId(),
            userEmail: $user?->getEmail(),
            action: $log->getAction(),
            context: $log->getContext(),
            ipAddress: $log->getIpAddress(),
            createdAt: $log->getCreatedAt()->format('Y-m-d H:i:s'),
        );
    }
}
