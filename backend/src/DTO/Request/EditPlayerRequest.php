<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class EditPlayerRequest
{
    #[Assert\NotBlank(message: 'Le nouveau nom est requis')]
    #[Assert\Length(max: 50)]
    public string $newName;
}
