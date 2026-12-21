<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\CommunityVinyl;
use App\Entity\User;
use App\Repository\CommunityVinylRepository;
use Throwable;

class CommunityVinylService
{
    public function __construct(
        private readonly CommunityVinylRepository $repository,
        private readonly DiscogsProxyService $catalog,
    ) {
    }

    public function findByBarcode(string $barcode): ?CommunityVinyl
    {
        return $this->repository->findByBarcode($barcode);
    }

    /**
     * Check if a barcode exists on Discogs. Returns true if found.
     */
    public function existsOnDiscogs(string $barcode, User $user): ?bool
    {
        if (!$user->isConnectedToDiscogs()) {
            return null;
        }

        try {
            $data = $this->catalog->search($user, ['barcode' => $barcode, 'type' => 'release', 'per_page' => 1]);

            return \is_array($data['results'] ?? null) ? [] !== $data['results'] : null;
        } catch (Throwable) {
            return null;
        }
    }

    /**
     * Create a community vinyl entry.
     * Returns existing vinyl if barcode already exists in community library.
     */
    public function createCommunityVinyl(
        string $barcode,
        string $title,
        string $artist,
        ?int $year,
        ?string $label,
        ?string $genre,
        ?string $coverUrl,
        ?array $tracks,
        User $createdBy,
    ): CommunityVinyl {
        // Check if already exists
        $existing = $this->repository->findByBarcode($barcode);
        if (null !== $existing) {
            return $existing; // Return existing rather than error
        }

        $entity = new CommunityVinyl();
        $entity->setBarcode($barcode);
        $entity->setTitle($title);
        $entity->setArtist($artist);
        $entity->setYear($year);
        $entity->setLabel($label);
        $entity->setGenre($genre);
        $entity->setCoverUrl($coverUrl);
        $entity->setTracks($tracks);
        $entity->setCreatedBy($createdBy);

        $this->repository->save($entity, flush: true);

        return $entity;
    }
}
