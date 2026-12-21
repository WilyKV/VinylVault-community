<?php

declare(strict_types=1);

namespace App\Service;

use App\DTO\Request\CreateVinylRequest;
use App\DTO\Request\UpdateVinylRequest;
use App\Entity\Track;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use App\Enum\VinylCondition;
use App\Repository\CatalogueRepository;
use App\Repository\VinylRepository;
use Doctrine\ORM\EntityManagerInterface;

final class VinylService
{
    public function __construct(
        private readonly VinylRepository $vinylRepository,
        private readonly EntityManagerInterface $entityManager,
        private readonly CommunityVinylService $communityVinylService,
        private readonly VinylRegistryService $vinylRegistryService,
        private readonly PreviewQueue $previews,
        private readonly StatsService $stats,
        private readonly ?CataloguePilot $pilot = null,
        private readonly ?CatalogueRepository $catalogue = null,
        private readonly ?InstanceAccess $instanceAccess = null,
    ) {
    }

    public function createVinyl(User $user, CreateVinylRequest $request, bool $skipDeezer = false): Vinyl
    {
        $vinyl = new Vinyl();
        $vinyl->setUser($user);

        $this->mapRequestToVinyl($vinyl, $request);
        if (!$this->instanceAccess?->isRestricted()) {
            $vinyl->setCatalogueReleaseId($this->catalogue?->collectionEditionId($request->catalogueReleaseId, $request->barcode, $request->artist, $request->title));
        }

        // Add tracks
        foreach ($request->tracks as $index => $trackData) {
            $track = new Track();
            $track->setPosition($trackData['position'] ?? '');
            $track->setTitle($trackData['title'] ?? '');
            $track->setDuration($trackData['duration'] ?? null);
            $track->setSortOrder($index);
            $vinyl->addTrack($track);
        }

        $this->vinylRepository->save($vinyl, flush: true);
        $this->stats->invalidateStatsCache($user);
        if ($this->pilot?->usesIndependentCatalogue($user)) {
            return $vinyl;
        }

        if (!$skipDeezer && !empty($request->tracks)) {
            $this->previews->enqueue((int) $user->getId(), (int) $vinyl->getId());
        }

        if ($this->instanceAccess?->isRestricted()) {
            return $vinyl;
        }

        // Enregistrer dans le registre PostgreSQL (fire-and-forget)
        if (null !== $request->discogsId) {
            // Si on a un Discogs ID, on enregistre dans le registre
            $discogsData = [
                'id' => $request->discogsId,
                'barcode' => $request->barcode,
                'title' => $request->title,
                'artist' => $request->artist,
                'year' => $request->year,
                'label' => $request->label,
                'genre' => $request->genre,
                'cover_image' => $request->coverUrl,
            ];
            $this->vinylRegistryService->recordScan($discogsData);
        }

        // Auto-contribute to community library if:
        // 1. Has barcode but no Discogs ID (manual creation)
        // 2. Not already in community library
        if (null !== $request->barcode && null === $request->discogsId) {
            // Check if not already in Discogs (server-side verification)
            $existsOnDiscogs = $this->communityVinylService->existsOnDiscogs($request->barcode, $user);

            if (false === $existsOnDiscogs) {
                // Create community vinyl entry
                $this->communityVinylService->createCommunityVinyl(
                    barcode: $request->barcode,
                    title: $request->title,
                    artist: $request->artist,
                    year: $request->year,
                    label: $request->label,
                    genre: $request->genre,
                    coverUrl: $request->coverUrl,
                    tracks: $request->tracks,
                    createdBy: $user,
                );
            }
        }

        return $vinyl;
    }

    public function updateVinyl(Vinyl $vinyl, UpdateVinylRequest $request): Vinyl
    {
        $previousBarcode = CatalogueRepository::canonicalBarcode($vinyl->getBarcode());
        $this->mapUpdateRequestToVinyl($vinyl, $request);
        if (CatalogueRepository::canonicalBarcode($vinyl->getBarcode()) !== $previousBarcode) {
            $vinyl->setCatalogueReleaseId($this->instanceAccess?->isRestricted()
                ? null
                : $this->catalogue?->collectionEditionId(null, $vinyl->getBarcode(), $vinyl->getArtist(), $vinyl->getTitle()));
        }

        // Update tracks if provided
        if (null !== $request->tracks) {
            $vinyl->clearTracks();

            foreach ($request->tracks as $index => $trackData) {
                $track = new Track();
                $track->setPosition($trackData['position'] ?? '');
                $track->setTitle($trackData['title'] ?? '');
                $track->setDuration($trackData['duration'] ?? null);
                $track->setSortOrder($index);
                $vinyl->addTrack($track);
            }
        }

        $this->entityManager->flush();
        $user = $vinyl->getUser();
        if (null !== $user) {
            $this->stats->invalidateStatsCache($user);
            if (null !== $request->tracks) {
                $this->previews->enqueue((int) $user->getId(), (int) $vinyl->getId());
            }
        }

        return $vinyl;
    }

    public function deleteVinyl(Vinyl $vinyl): void
    {
        $user = $vinyl->getUser();
        $this->vinylRepository->remove($vinyl, flush: true);
        if (null !== $user) {
            $this->stats->invalidateStatsCache($user);
        }
    }

    public function toggleStatus(Vinyl $vinyl): Vinyl
    {
        $vinyl->toggleStatus();
        $this->entityManager->flush();
        if (null !== $vinyl->getUser()) {
            $this->stats->invalidateStatsCache($vinyl->getUser());
        }

        return $vinyl;
    }

    private function mapRequestToVinyl(Vinyl $vinyl, CreateVinylRequest $request): void
    {
        $vinyl->setTitle($request->title);
        $vinyl->setArtist($request->artist);
        $vinyl->setYear($request->year);
        $vinyl->setLabel($request->label);
        $vinyl->setGenre($request->genre);
        $vinyl->setCoverUrl($request->coverUrl);
        $vinyl->setListenUrl($request->listenUrl);
        $vinyl->setStatus(RecordStatus::from($request->status));
        $vinyl->setEstimatedPrice($request->estimatedPrice);
        $vinyl->setPaidPrice($request->paidPrice);
        $vinyl->setNotes($request->notes);
        $vinyl->setRating($request->rating);
        $vinyl->setDiscogsId($request->discogsId);
        $vinyl->setBarcode($request->barcode);
        $vinyl->setColor($request->color);

        if (null !== $request->condition) {
            $vinyl->setCondition(VinylCondition::from($request->condition));
        }
    }

    private function mapUpdateRequestToVinyl(Vinyl $vinyl, UpdateVinylRequest $request): void
    {
        if (null !== $request->title) {
            $vinyl->setTitle($request->title);
        }
        if (null !== $request->artist) {
            $vinyl->setArtist($request->artist);
        }
        if (null !== $request->year) {
            $vinyl->setYear($request->year);
        }
        if (null !== $request->label) {
            $vinyl->setLabel($request->label);
        }
        if (null !== $request->genre) {
            $vinyl->setGenre($request->genre);
        }
        if (null !== $request->coverUrl) {
            $vinyl->setCoverUrl($request->coverUrl);
        }
        if (null !== $request->listenUrl) {
            $vinyl->setListenUrl($request->listenUrl);
        }
        if (null !== $request->status) {
            $vinyl->setStatus(RecordStatus::from($request->status));
        }
        if (null !== $request->condition) {
            $vinyl->setCondition(VinylCondition::from($request->condition));
        }
        if (null !== $request->estimatedPrice) {
            $vinyl->setEstimatedPrice($request->estimatedPrice);
        }
        if (null !== $request->paidPrice) {
            $vinyl->setPaidPrice($request->paidPrice);
        }
        if (null !== $request->notes) {
            $vinyl->setNotes($request->notes);
        }
        if (null !== $request->rating) {
            $vinyl->setRating($request->rating);
        }
        if (null !== $request->discogsId) {
            $vinyl->setDiscogsId($request->discogsId);
        }
        if (null !== $request->barcode) {
            $vinyl->setBarcode($request->barcode);
        }
        if (null !== $request->color) {
            $vinyl->setColor($request->color);
        }
    }
}
