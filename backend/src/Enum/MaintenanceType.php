<?php

declare(strict_types=1);

namespace App\Enum;

enum MaintenanceType: string
{
    case CLEANING = 'cleaning';
    case SLEEVE_CHANGE = 'sleeve_change';
    case REPAIR = 'repair';
    case INSPECTION = 'inspection';
    case OTHER = 'other';

    public function getLabel(): string
    {
        return match ($this) {
            self::CLEANING => 'Nettoyage',
            self::SLEEVE_CHANGE => 'Changement de pochette',
            self::REPAIR => 'Réparation',
            self::INSPECTION => 'Inspection',
            self::OTHER => 'Autre',
        };
    }

    public function getIcon(): string
    {
        return match ($this) {
            self::CLEANING => '🧼',
            self::SLEEVE_CHANGE => '📦',
            self::REPAIR => '🔧',
            self::INSPECTION => '🔍',
            self::OTHER => '📝',
        };
    }
}
