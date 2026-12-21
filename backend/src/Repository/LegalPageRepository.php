<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\LegalPage;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<LegalPage>
 */
class LegalPageRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, LegalPage::class);
    }

    public function save(LegalPage $entity, bool $flush = false): void
    {
        $this->getEntityManager()->persist($entity);
        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }

    public function findBySlug(string $slug): ?LegalPage
    {
        return $this->findOneBy(['slug' => $slug]);
    }

    /**
     * @return LegalPage[]
     */
    public function findAllSorted(): array
    {
        return $this->createQueryBuilder('lp')
            ->orderBy('lp.slug', 'ASC')
            ->getQuery()
            ->getResult();
    }
}
