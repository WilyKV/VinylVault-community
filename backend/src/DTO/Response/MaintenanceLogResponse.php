<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\MaintenanceLog;

final readonly class MaintenanceLogResponse
{
    public function __construct(
        public int $id,
        public int $vinylId,
        public string $type,
        public string $typeLabel,
        public string $typeIcon,
        public ?string $description,
        public string $performedAt,
        public ?string $nextDueAt,
        public ?float $cost,
        public string $createdAt,
    ) {
    }

    public static function fromEntity(MaintenanceLog $log): self
    {
        return new self(
            id: $log->getId(),
            vinylId: $log->getVinyl()->getId(),
            type: $log->getType()->value,
            typeLabel: $log->getType()->getLabel(),
            typeIcon: $log->getType()->getIcon(),
            description: $log->getDescription(),
            performedAt: $log->getPerformedAt()->format('c'),
            nextDueAt: $log->getNextDueAt()?->format('c'),
            cost: $log->getCost(),
            createdAt: $log->getCreatedAt()->format('c'),
        );
    }
}
