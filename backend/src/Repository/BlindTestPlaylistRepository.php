<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\BlindTestPlaylist;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<BlindTestPlaylist>
 */
class BlindTestPlaylistRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, BlindTestPlaylist::class);
    }
}
