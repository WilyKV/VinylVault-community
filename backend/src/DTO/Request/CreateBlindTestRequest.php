<?php

declare(strict_types=1);

namespace App\DTO\Request;

use Symfony\Component\Validator\Constraints as Assert;

final class CreateBlindTestRequest
{
    #[Assert\NotBlank(message: 'Le nom du blind test est requis')]
    #[Assert\Length(
        min: 3,
        max: 255,
        minMessage: 'Le nom doit contenir au moins {{ limit }} caractères',
        maxMessage: 'Le nom ne peut pas dépasser {{ limit }} caractères',
    )]
    public string $name;

    /**
     * @var array<string> Team names
     */
    #[Assert\Count(
        max: 10,
        maxMessage: 'Maximum {{ limit }} équipes autorisées',
    )]
    #[Assert\All([
        new Assert\NotBlank(message: 'Le nom de l\'équipe ne peut pas être vide'),
        new Assert\Length(
            min: 1,
            max: 50,
            minMessage: 'Le nom de l\'équipe doit contenir au moins {{ limit }} caractère',
            maxMessage: 'Le nom de l\'équipe ne peut pas dépasser {{ limit }} caractères',
        ),
    ])]
    public array $teams = [];

    /**
     * @var array<int> Vinyl IDs to use in the blind test
     */
    #[Assert\Count(
        max: 50,
        maxMessage: 'Maximum {{ limit }} vinyles autorisés',
    )]
    public array $vinylIds = [];

    #[Assert\Choice(choices: ['solo', 'shared', 'freestyle'], message: 'Le mode de jeu doit être "solo", "shared" ou "freestyle"')]
    public string $gameMode = 'shared';

    #[Assert\Range(
        min: 10,
        max: 120,
        notInRangeMessage: 'Le timer doit être entre {{ min }} et {{ max }} secondes',
    )]
    public ?int $timerSeconds = null;

    /**
     * @var array<string, string[]> Team name => player names
     */
    public array $players = [];

    #[Assert\Range(
        min: 3,
        max: 30,
        notInRangeMessage: 'La durée de révélation doit être entre {{ min }} et {{ max }} secondes',
    )]
    public ?int $revealDurationSeconds = null;

    /**
     * Optional admin playlist ID to use for the blind test.
     */
    public ?int $playlistId = null;
}
