<?php

declare(strict_types=1);

namespace App\Service;

use App\Repository\Registry\VinylRecordRepository;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Throwable;

/**
 * Service pour enregistrer les vinyles scannés dans le registre PostgreSQL passif
 * Ce service ne doit JAMAIS bloquer l'opération principale.
 */
class VinylRegistryService
{
    public function __construct(
        private readonly EntityManagerInterface $registryEntityManager,
        private readonly VinylRecordRepository $vinylRecordRepository,
        private readonly LoggerInterface $logger,
    ) {
    }

    /**
     * Enregistre un scan de vinyle dans le registre PostgreSQL
     * Fire-and-forget : ne bloque jamais, ne propage jamais d'erreur.
     */
    public function recordScan(array $discogsData): void
    {
        try {
            // Vérifier qu'on a au minimum un ID Discogs ou un titre
            if (empty($discogsData['id']) && empty($discogsData['title'])) {
                $this->logger->debug('VinylRegistryService: No Discogs ID or title, skipping');

                return;
            }

            $this->vinylRecordRepository->upsertFromDiscogs($discogsData);

            $this->logger->info('VinylRegistryService: Recorded scan', [
                'discogs_id' => $discogsData['id'] ?? null,
                'title' => $discogsData['title'] ?? null,
            ]);
        } catch (Throwable $e) {
            // Ne jamais propager l'erreur, juste logger
            $this->logger->error('VinylRegistryService: Failed to record scan', [
                'error' => $e->getMessage(),
                'discogs_data' => $discogsData,
            ]);
        }
    }

    /**
     * Récupère les statistiques du registre.
     */
    public function getStats(): array
    {
        try {
            $qb = $this->registryEntityManager->createQueryBuilder();
            $qb->select('COUNT(v.id) as total')
                ->from('App\RegistryEntity\VinylRecord', 'v');

            $total = (int) $qb->getQuery()->getSingleScalarResult();

            $qb = $this->registryEntityManager->createQueryBuilder();
            $qb->select('SUM(v.scanCount) as totalScans')
                ->from('App\RegistryEntity\VinylRecord', 'v');

            $totalScans = (int) $qb->getQuery()->getSingleScalarResult();

            return [
                'total_records' => $total,
                'total_scans' => $totalScans,
            ];
        } catch (Throwable $e) {
            $this->logger->error('VinylRegistryService: Failed to get stats', [
                'error' => $e->getMessage(),
            ]);

            return [
                'total_records' => 0,
                'total_scans' => 0,
            ];
        }
    }
}
