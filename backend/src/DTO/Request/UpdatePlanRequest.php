<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class UpdatePlanRequest
{
    #[Assert\Length(max: 100)]
    public ?string $name = null;

    #[Assert\Length(max: 5000)]
    public ?string $description = null;

    #[Assert\PositiveOrZero]
    public ?int $collectionLimit = null;

    #[Assert\PositiveOrZero]
    public ?int $wishlistLimit = null;

    #[Assert\PositiveOrZero]
    public ?int $shareLinkLimit = null;

    #[Assert\Count(max: 50)]
    #[Assert\All([
        new Assert\NotBlank(),
        new Assert\Type('string'),
        new Assert\Length(max: 200),
    ])]
    public ?array $features = null;

    public ?string $stripePriceId = null;

    public ?bool $isPublic = null;

    public ?bool $isActive = null;

    public ?float $price = null;

    #[Assert\PositiveOrZero]
    public ?int $sortOrder = null;

    #[Assert\Length(max: 7)]
    public ?string $color = null;

    #[Assert\PositiveOrZero]
    public ?int $diggerNotebookLimit = null;

    #[Assert\PositiveOrZero]
    public ?int $blindTestWeeklyLimit = null;

    #[Assert\PositiveOrZero]
    public ?int $votePollWeeklyLimit = null;

    #[Assert\PositiveOrZero]
    public ?int $aiMonthlyBudgetCents = null;
}
