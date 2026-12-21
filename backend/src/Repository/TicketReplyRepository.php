<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\SupportTicket;
use App\Entity\TicketReply;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<TicketReply>
 */
class TicketReplyRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, TicketReply::class);
    }

    /**
     * Find replies for a ticket.
     *
     * @return TicketReply[]
     */
    public function findByTicket(SupportTicket $ticket): array
    {
        return $this->createQueryBuilder('r')
            ->where('r.ticket = :ticket')
            ->setParameter('ticket', $ticket)
            ->orderBy('r.createdAt', 'ASC')
            ->getQuery()
            ->getResult();
    }

    public function save(TicketReply $reply, bool $flush = false): void
    {
        $this->getEntityManager()->persist($reply);

        if ($flush) {
            $this->getEntityManager()->flush();
        }
    }
}
