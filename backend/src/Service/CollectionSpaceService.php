<?php

declare(strict_types=1);

namespace App\Service;

use App\DTO\Request\CreateSpaceRequest;
use App\DTO\Request\MoveVinylRequest;
use App\DTO\Request\UpdateSpaceRequest;
use App\Entity\CollectionSpace;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Repository\CollectionSpaceRepository;
use App\Repository\VinylRepository;
use InvalidArgumentException;

final class CollectionSpaceService
{
    public function __construct(
        private readonly CollectionSpaceRepository $spaceRepository,
        private readonly VinylRepository $vinylRepository,
    ) {
    }

    public function createSpace(User $user, CreateSpaceRequest $request): CollectionSpace
    {
        $space = new CollectionSpace();
        $space->setUser($user);
        $space->setName($request->name);
        $space->setColor($request->color);
        $space->setSortOrder($this->spaceRepository->getNextSortOrder($user));

        $this->spaceRepository->save($space, flush: true);

        return $space;
    }

    public function updateSpace(CollectionSpace $space, UpdateSpaceRequest $request): CollectionSpace
    {
        if (null !== $request->name) {
            $space->setName($request->name);
        }

        if (null !== $request->color) {
            $space->setColor($request->color);
        }

        if (null !== $request->sortOrder) {
            $space->setSortOrder($request->sortOrder);
        }

        $this->spaceRepository->flush();

        return $space;
    }

    public function deleteSpace(CollectionSpace $space): void
    {
        // Remove all vinyls from this space
        foreach ($space->getVinyls() as $vinyl) {
            $vinyl->setSpace(null);
            $vinyl->setPositionInSpace(null);
        }

        $this->spaceRepository->remove($space, flush: true);
    }

    public function moveVinyl(Vinyl $vinyl, MoveVinylRequest $request, User $user): Vinyl
    {
        $newSpace = null;
        if (null !== $request->spaceId) {
            $newSpace = $this->spaceRepository->findOneByIdAndUser($request->spaceId, $user);
            if (null === $newSpace) {
                throw new InvalidArgumentException('Space not found');
            }
        }

        $oldSpace = $vinyl->getSpace();
        $oldPosition = $vinyl->getPositionInSpace();

        // If moving to the same space, just update position
        if ($newSpace === $oldSpace) {
            if (null !== $request->position) {
                $this->updatePositionInSpace($vinyl, $newSpace, $request->position);
            }

            return $vinyl;
        }

        // Remove from old space and reorder
        if (null !== $oldSpace && null !== $oldPosition) {
            $this->reorderAfterRemoval($oldSpace, $oldPosition);
        }

        // Add to new space
        $vinyl->setSpace($newSpace);

        if (null !== $newSpace) {
            $position = $request->position ?? $this->getNextPositionInSpace($newSpace);
            $this->insertAtPosition($vinyl, $newSpace, $position);
        } else {
            $vinyl->setPositionInSpace(null);
        }

        $this->vinylRepository->save($vinyl, flush: true);

        return $vinyl;
    }

    private function updatePositionInSpace(Vinyl $vinyl, ?CollectionSpace $space, int $newPosition): void
    {
        if (null === $space) {
            return;
        }

        $oldPosition = $vinyl->getPositionInSpace() ?? 0;

        if ($oldPosition === $newPosition) {
            return;
        }

        // Get all vinyls in the space
        $vinyls = $space->getVinyls()->toArray();

        // Remove the vinyl from its current position
        $vinyl->setPositionInSpace(null);

        // Shift other vinyls
        if ($newPosition > $oldPosition) {
            // Moving down: shift items between old and new position up
            foreach ($vinyls as $v) {
                $pos = $v->getPositionInSpace();
                if ($v !== $vinyl && null !== $pos && $pos > $oldPosition && $pos <= $newPosition) {
                    $v->setPositionInSpace($pos - 1);
                }
            }
        } else {
            // Moving up: shift items between new and old position down
            foreach ($vinyls as $v) {
                $pos = $v->getPositionInSpace();
                if ($v !== $vinyl && null !== $pos && $pos >= $newPosition && $pos < $oldPosition) {
                    $v->setPositionInSpace($pos + 1);
                }
            }
        }

        $vinyl->setPositionInSpace($newPosition);
        $this->spaceRepository->flush();
    }

    private function reorderAfterRemoval(CollectionSpace $space, int $removedPosition): void
    {
        foreach ($space->getVinyls() as $v) {
            $pos = $v->getPositionInSpace();
            if (null !== $pos && $pos > $removedPosition) {
                $v->setPositionInSpace($pos - 1);
            }
        }
    }

    private function insertAtPosition(Vinyl $vinyl, CollectionSpace $space, int $position): void
    {
        // Shift existing vinyls at or after this position
        foreach ($space->getVinyls() as $v) {
            if ($v === $vinyl) {
                continue;
            }
            $pos = $v->getPositionInSpace();
            if (null !== $pos && $pos >= $position) {
                $v->setPositionInSpace($pos + 1);
            }
        }

        $vinyl->setPositionInSpace($position);
    }

    private function getNextPositionInSpace(CollectionSpace $space): int
    {
        $maxPosition = 0;
        foreach ($space->getVinyls() as $vinyl) {
            $pos = $vinyl->getPositionInSpace() ?? 0;
            if ($pos > $maxPosition) {
                $maxPosition = $pos;
            }
        }

        return $maxPosition + 1;
    }

    /**
     * Reorder spaces for a user.
     *
     * @param int[] $spaceIds Ordered list of space IDs
     */
    public function reorderSpaces(User $user, array $spaceIds): void
    {
        $spaces = $this->spaceRepository->findAllByUser($user);
        $spaceMap = [];
        foreach ($spaces as $space) {
            $spaceMap[$space->getId()] = $space;
        }

        $order = 0;
        foreach ($spaceIds as $spaceId) {
            if (isset($spaceMap[$spaceId])) {
                $spaceMap[$spaceId]->setSortOrder($order);
                ++$order;
            }
        }

        $this->spaceRepository->flush();
    }
}
