<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class CreateVotePollRequest
{
    #[Assert\NotBlank(message: 'Le titre du sondage est requis')]
    #[Assert\Length(min: 3, max: 255)]
    public string $title;

    #[Assert\Length(max: 1000)]
    public ?string $description = null;

    /**
     * @var array<int> Vinyl IDs
     */
    #[Assert\NotBlank(message: 'Au moins 2 vinyles sont requis')]
    #[Assert\Count(min: 2, max: 20)]
    #[Assert\All([new Assert\Type('integer'), new Assert\Positive()])]
    public array $vinylIds;
}
