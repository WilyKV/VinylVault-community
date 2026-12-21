<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class UpdateMaintenanceLogRequest
{
    public function __construct(
        #[Assert\Choice(choices: ['cleaning', 'sleeve_change', 'repair', 'inspection', 'other'])]
        public ?string $type = null,

        #[Assert\Length(max: 2000)]
        public ?string $description = null,

        #[Assert\DateTime(format: 'Y-m-d\TH:i')]
        public ?string $performedAt = null,

        public ?string $nextDueAt = null,

        #[Assert\PositiveOrZero]
        public ?float $cost = null,
    ) {
    }
}
