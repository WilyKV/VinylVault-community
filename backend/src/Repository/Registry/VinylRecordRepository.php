<?php

declare(strict_types=1);

namespace App\Repository\Registry;

use App\RegistryEntity\VinylRecord;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<VinylRecord>
 */
class VinylRecordRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, VinylRecord::class);
    }

    public function findByBarcode(string $barcode): ?VinylRecord
    {
        return $this->findOneBy(['barcode' => $barcode]);
    }

    public function findByDiscogsId(int $discogsId): ?VinylRecord
    {
        return $this->findOneBy(['discogsId' => $discogsId]);
    }

    /**
     * Crée ou met à jour un vinyle depuis les données Discogs.
     */
    public function upsertFromDiscogs(array $data): VinylRecord
    {
        $discogsId = $data['id'] ?? null;
        $barcode = $data['barcode'] ?? null;

        // Chercher par Discogs ID en priorité
        $record = null;
        if ($discogsId) {
            $record = $this->findByDiscogsId($discogsId);
        }

        // Si pas trouvé et qu'il y a un barcode, chercher par barcode
        if (!$record && $barcode) {
            $record = $this->findByBarcode($barcode);
        }

        // Si trouvé, incrémenter le compteur
        if ($record) {
            $record->incrementScanCount();
            $this->getEntityManager()->flush();

            return $record;
        }

        // Sinon, créer un nouveau
        $record = new VinylRecord();

        if ($discogsId) {
            $record->setDiscogsId($discogsId);
        }

        if ($barcode) {
            $record->setBarcode($barcode);
        }

        $record->setTitle($data['title'] ?? 'Unknown');
        $record->setArtist($this->extractArtist($data));

        if (isset($data['year'])) {
            $record->setYear((int) $data['year']);
        }

        if (isset($data['labels']) && \is_array($data['labels']) && !empty($data['labels'])) {
            $record->setLabel($data['labels'][0]['name'] ?? null);
        }

        if (isset($data['genres']) && \is_array($data['genres']) && !empty($data['genres'])) {
            $record->setGenre(implode(', ', $data['genres']));
        }

        if (isset($data['country'])) {
            $record->setCountry($data['country']);
        }

        if (isset($data['formats']) && \is_array($data['formats']) && !empty($data['formats'])) {
            $record->setFormat($data['formats'][0]['name'] ?? null);
        }

        if (isset($data['cover_image'])) {
            $record->setCoverUrl($data['cover_image']);
        } elseif (isset($data['thumb'])) {
            $record->setCoverUrl($data['thumb']);
        }

        // Stocker les données brutes dans metadata
        $record->setMetadata($data);

        $this->getEntityManager()->persist($record);
        $this->getEntityManager()->flush();

        return $record;
    }

    private function extractArtist(array $data): string
    {
        if (isset($data['artists']) && \is_array($data['artists']) && !empty($data['artists'])) {
            $artists = array_map(static fn ($artist) => $artist['name'] ?? '', $data['artists']);

            return implode(', ', array_filter($artists));
        }

        if (isset($data['artist'])) {
            return $data['artist'];
        }

        return 'Unknown Artist';
    }
}
