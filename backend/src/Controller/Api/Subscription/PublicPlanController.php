<?php

declare(strict_types=1);

namespace App\Controller\Api\Subscription;

use App\DTO\Response\PublicSubscriptionPlanResponse;
use App\Entity\SubscriptionPlan;
use App\Repository\SubscriptionPlanRepository;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/plans')]
final class PublicPlanController extends AbstractController
{
    public function __construct(
        private readonly SubscriptionPlanRepository $planRepository,
        private readonly bool $deezerAudioEnabled,
    ) {
    }

    #[Route('/public', name: 'api_plans_public', methods: ['GET'])]
    public function listPublicPlans(): JsonResponse
    {
        $plans = $this->planRepository->findPublicActive();

        return $this->json([
            'plans' => array_map(
                fn (SubscriptionPlan $plan) => PublicSubscriptionPlanResponse::fromEntity($plan, $this->deezerAudioEnabled),
                $plans,
            ),
        ]);
    }
}
