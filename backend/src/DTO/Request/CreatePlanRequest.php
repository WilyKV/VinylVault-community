<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class CreatePlanRequest
{
    #[Assert\NotBlank]
    #[Assert\Length(max: 50)]
    public string $slug;

    #[Assert\NotBlank]
    #[Assert\Length(max: 100)]
    public string $name;

    #[Assert\Length(max: 5000)]
    public ?string $description = null;

    #[Assert\PositiveOrZero]
    public int $collectionLimit = 5;

    #[Assert\PositiveOrZero]
    public int $wishlistLimit = 5;

    #[Assert\PositiveOrZero]
    public int $shareLinkLimit = 0;

    #[Assert\Count(max: 50)]
    #[Assert\All([
        new Assert\NotBlank(),
        new Assert\Type('string'),
        new Assert\Length(max: 200),
    ])]
    public array $features = [];

    public ?string $stripePriceId = null;

    public bool $isPublic = true;

    public bool $isActive = true;

    public ?float $price = null;

    #[Assert\PositiveOrZero]
    public int $sortOrder = 0;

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
