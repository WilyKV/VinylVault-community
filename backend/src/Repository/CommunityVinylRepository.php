<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\CommunityVinyl;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

class CommunityVinylRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, CommunityVinyl::class);
    }

    public function findByBarcode(string $barcode): ?CommunityVinyl
    {
        return $this->findOneBy(['barcode' => $barcode]);
    }

    public function save(CommunityVinyl $entity, bool $flush = false): void
    {
        $this->getEntityManager()->persist($entity);
        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }
}
