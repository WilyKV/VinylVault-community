<?php

declare(strict_types=1);

namespace App\Controller\Api\Digger;

use App\DTO\Request\CreateRecordShopRequest;
use App\DTO\Request\CreateShopVisitRequest;
use App\DTO\Response\RecordShopResponse;
use App\DTO\Response\ShopVisitResponse;
use App\Entity\RecordShop;
use App\Entity\ShopVisit;
use App\Entity\User;
use App\Repository\RecordShopRepository;
use App\Repository\ShopVisitRepository;
use App\Service\SubscriptionService;
use DateTimeImmutable;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[Route('/api/record-shops')]
final class RecordShopController extends AbstractController
{
    public function __construct(
        private readonly RecordShopRepository $recordShopRepository,
        private readonly ShopVisitRepository $shopVisitRepository,
        private readonly SubscriptionService $subscriptionService,
    ) {
    }

    #[Route('', name: 'api_record_shops_list', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'digger_notebook')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        $shops = $this->recordShopRepository->findByUser($user);

        $response = array_map(
            static fn ($shop) => RecordShopResponse::fromEntity($shop),
            $shops,
        );

        return $this->json($response);
    }

    #[Route('', name: 'api_record_shops_create', methods: ['POST'])]
    public function create(
        #[MapRequestPayload] CreateRecordShopRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'digger_notebook')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        // Check shop limit
        if (!$this->subscriptionService->canAddRecordShop($user)) {
            return $this->json([
                'error' => 'shop_limit_reached',
                'message' => 'Vous avez atteint votre limite de boutiques.',
            ], Response::HTTP_FORBIDDEN);
        }

        $shop = new RecordShop();
        $shop->setUser($user);
        $shop->setName($request->name);
        $shop->setAddress($request->address);
        $shop->setCity($request->city);
        $shop->setCountry($request->country);
        $shop->setLatitude($request->latitude);
        $shop->setLongitude($request->longitude);
        $shop->setDescription($request->description);
        $shop->setRating($request->rating);
        $shop->setSpecialties($request->specialties);
        $shop->setWebsite($request->website);
        $shop->setPhone($request->phone);
        $shop->setIsFavorite($request->isFavorite ?? false);

        $this->recordShopRepository->save($shop, true);

        return $this->json(
            RecordShopResponse::fromEntity($shop),
            Response::HTTP_CREATED,
        );
    }

    #[Route('/{id}', name: 'api_record_shops_show', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function show(int $id, #[CurrentUser] User $user): JsonResponse
    {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'digger_notebook')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        $shop = $this->recordShopRepository->findOneByIdAndUser($id, $user);

        if (null === $shop) {
            return $this->json(['error' => 'not_found', 'message' => 'Record shop not found'], Response::HTTP_NOT_FOUND);
        }

        return $this->json(RecordShopResponse::fromEntity($shop));
    }

    #[Route('/{id}', name: 'api_record_shops_update', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function update(
        int $id,
        #[MapRequestPayload] CreateRecordShopRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'digger_notebook')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        $shop = $this->recordShopRepository->findOneByIdAndUser($id, $user);

        if (null === $shop) {
            return $this->json(['error' => 'not_found', 'message' => 'Record shop not found'], Response::HTTP_NOT_FOUND);
        }

        $shop->setName($request->name);
        $shop->setAddress($request->address);
        $shop->setCity($request->city);
        $shop->setCountry($request->country);
        $shop->setLatitude($request->latitude);
        $shop->setLongitude($request->longitude);
        $shop->setDescription($request->description);
        $shop->setRating($request->rating);
        $shop->setSpecialties($request->specialties);
        $shop->setWebsite($request->website);
        $shop->setPhone($request->phone);

        if (null !== $request->isFavorite) {
            $shop->setIsFavorite($request->isFavorite);
        }

        $this->recordShopRepository->save($shop, true);

        return $this->json(RecordShopResponse::fromEntity($shop));
    }

    #[Route('/{id}', name: 'api_record_shops_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(int $id, #[CurrentUser] User $user): JsonResponse
    {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'digger_notebook')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        $shop = $this->recordShopRepository->findOneByIdAndUser($id, $user);

        if (null === $shop) {
            return $this->json(['error' => 'not_found', 'message' => 'Record shop not found'], Response::HTTP_NOT_FOUND);
        }

        $this->recordShopRepository->remove($shop, true);

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    #[Route('/{id}/visits', name: 'api_record_shops_visits_list', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function getVisits(int $id, #[CurrentUser] User $user): JsonResponse
    {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'digger_notebook')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        $shop = $this->recordShopRepository->findOneByIdAndUser($id, $user);

        if (null === $shop) {
            return $this->json(['error' => 'not_found', 'message' => 'Record shop not found'], Response::HTTP_NOT_FOUND);
        }

        $visits = $this->shopVisitRepository->findByRecordShop($shop);

        $response = array_map(
            static fn ($visit) => ShopVisitResponse::fromEntity($visit),
            $visits,
        );

        return $this->json($response);
    }

    #[Route('/{id}/visits', name: 'api_record_shops_visits_create', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function createVisit(
        int $id,
        #[MapRequestPayload] CreateShopVisitRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'digger_notebook')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        $shop = $this->recordShopRepository->findOneByIdAndUser($id, $user);

        if (null === $shop) {
            return $this->json(['error' => 'not_found', 'message' => 'Record shop not found'], Response::HTTP_NOT_FOUND);
        }

        $visit = new ShopVisit();
        $visit->setRecordShop($shop);

        if (null !== $request->visitedAt) {
            $visit->setVisitedAt(new DateTimeImmutable($request->visitedAt));
        }

        $visit->setNotes($request->notes);
        $visit->setPurchases($request->purchases);
        $visit->setRating($request->rating);

        $this->shopVisitRepository->save($visit, true);

        // Update shop's last visited date
        $shop->setLastVisitedAt($visit->getVisitedAt());
        $this->recordShopRepository->save($shop, true);

        return $this->json(
            ShopVisitResponse::fromEntity($visit),
            Response::HTTP_CREATED,
        );
    }

    #[Route('/{id}/visits/{visitId}', name: 'api_record_shops_visits_delete', methods: ['DELETE'], requirements: ['id' => '\d+', 'visitId' => '\d+'])]
    public function deleteVisit(int $id, int $visitId, #[CurrentUser] User $user): JsonResponse
    {
        // Check premium access
        if (!$this->subscriptionService->canAccessFeature($user, 'digger_notebook')) {
            return $this->json([
                'error' => 'premium_required',
                'message' => 'Cette fonctionnalité nécessite un abonnement Pass Passionné',
            ], Response::HTTP_FORBIDDEN);
        }

        $shop = $this->recordShopRepository->findOneByIdAndUser($id, $user);

        if (null === $shop) {
            return $this->json(['error' => 'not_found', 'message' => 'Record shop not found'], Response::HTTP_NOT_FOUND);
        }

        $visit = $this->shopVisitRepository->findOneByIdAndRecordShop($visitId, $shop);

        if (null === $visit) {
            return $this->json(['error' => 'not_found', 'message' => 'Visit not found'], Response::HTTP_NOT_FOUND);
        }

        $this->shopVisitRepository->remove($visit, true);

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }
}
