<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class CreateMaintenanceLogRequest
{
    public function __construct(
        #[Assert\NotBlank]
        #[Assert\Choice(choices: ['cleaning', 'sleeve_change', 'repair', 'inspection', 'other'])]
        public string $type,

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
