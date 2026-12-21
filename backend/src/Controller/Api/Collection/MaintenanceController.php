<?php

declare(strict_types=1);

namespace App\Controller\Api\Collection;

use App\DTO\Request\CreateMaintenanceLogRequest;
use App\DTO\Request\UpdateMaintenanceLogRequest;
use App\DTO\Response\MaintenanceLogResponse;
use App\Entity\MaintenanceLog;
use App\Entity\User;
use App\Enum\MaintenanceType;
use App\Repository\MaintenanceLogRepository;
use App\Repository\VinylRepository;
use App\Service\SubscriptionService;
use DateTimeImmutable;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[Route('/api')]
final class MaintenanceController extends AbstractController
{
    public function __construct(
        private readonly MaintenanceLogRepository $maintenanceLogRepository,
        private readonly VinylRepository $vinylRepository,
        private readonly SubscriptionService $subscriptionService,
    ) {
    }

    #[Route('/vinyls/{id}/maintenance', name: 'api_maintenance_list', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function list(int $id, #[CurrentUser] User $user): JsonResponse
    {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'maintenance_journal')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        $vinyl = $this->vinylRepository->findOneByIdAndUser($id, $user);

        if (null === $vinyl) {
            return $this->json(['error' => 'not_found', 'message' => 'Vinyl not found'], Response::HTTP_NOT_FOUND);
        }

        $logs = $this->maintenanceLogRepository->findByVinyl($vinyl);

        $response = array_map(
            static fn ($log) => MaintenanceLogResponse::fromEntity($log),
            $logs,
        );

        return $this->json($response);
    }

    #[Route('/vinyls/{id}/maintenance', name: 'api_maintenance_create', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function create(
        int $id,
        #[MapRequestPayload] CreateMaintenanceLogRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'maintenance_journal')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        $vinyl = $this->vinylRepository->findOneByIdAndUser($id, $user);

        if (null === $vinyl) {
            return $this->json(['error' => 'not_found', 'message' => 'Vinyl not found'], Response::HTTP_NOT_FOUND);
        }

        $log = new MaintenanceLog();
        $log->setVinyl($vinyl);
        $log->setType(MaintenanceType::from($request->type));
        $log->setDescription($request->description);

        if (null !== $request->performedAt) {
            $log->setPerformedAt(new DateTimeImmutable($request->performedAt));
        }

        if (null !== $request->nextDueAt) {
            $log->setNextDueAt(new DateTimeImmutable($request->nextDueAt));
        }

        if (null !== $request->cost) {
            $log->setCost($request->cost);
        }

        $this->maintenanceLogRepository->save($log, true);

        return $this->json(
            MaintenanceLogResponse::fromEntity($log),
            Response::HTTP_CREATED,
        );
    }

    #[Route('/maintenance/{id}', name: 'api_maintenance_update', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function update(
        int $id,
        #[MapRequestPayload] UpdateMaintenanceLogRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'maintenance_journal')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        $log = $this->maintenanceLogRepository->find($id);

        if (null === $log) {
            return $this->json(['error' => 'not_found', 'message' => 'Maintenance log not found'], Response::HTTP_NOT_FOUND);
        }

        // Security check: user must own the vinyl
        if ($log->getVinyl()->getUser()->getId() !== $user->getId()) {
            return $this->json(['error' => 'forbidden', 'message' => 'Access denied'], Response::HTTP_FORBIDDEN);
        }

        if (null !== $request->type) {
            $log->setType(MaintenanceType::from($request->type));
        }

        if (null !== $request->description) {
            $log->setDescription($request->description);
        }

        if (null !== $request->performedAt) {
            $log->setPerformedAt(new DateTimeImmutable($request->performedAt));
        }

        if (null !== $request->nextDueAt) {
            $log->setNextDueAt(new DateTimeImmutable($request->nextDueAt));
        }

        if (null !== $request->cost) {
            $log->setCost($request->cost);
        }

        $this->maintenanceLogRepository->save($log, true);

        return $this->json(MaintenanceLogResponse::fromEntity($log));
    }

    #[Route('/maintenance/{id}', name: 'api_maintenance_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(int $id, #[CurrentUser] User $user): JsonResponse
    {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'maintenance_journal')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        $log = $this->maintenanceLogRepository->find($id);

        if (null === $log) {
            return $this->json(['error' => 'not_found', 'message' => 'Maintenance log not found'], Response::HTTP_NOT_FOUND);
        }

        // Security check: user must own the vinyl
        if ($log->getVinyl()->getUser()->getId() !== $user->getId()) {
            return $this->json(['error' => 'forbidden', 'message' => 'Access denied'], Response::HTTP_FORBIDDEN);
        }

        $this->maintenanceLogRepository->remove($log, true);

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }
}
