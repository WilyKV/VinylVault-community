<?php

declare(strict_types=1);

namespace App\Controller\Api\Subscription;

use App\Entity\User;
use App\Enum\SubscriptionTier;
use App\Service\Subscription\FeatureTrialService;
use App\Service\Subscription\PlanResolverService;
use DateTimeInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/subscription/trial', name: 'api_subscription_trial_')]
#[IsGranted('ROLE_USER')]
final class FeatureTrialController extends AbstractController
{
    public function __construct(
        private readonly FeatureTrialService $trialService,
        private readonly PlanResolverService $planResolver,
    ) {
    }

    #[Route('/consume', name: 'consume', methods: ['POST'])]
    public function consume(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        $payload = json_decode($request->getContent(), true);
        $featureKey = \is_array($payload) ? ($payload['feature'] ?? null) : null;

        if (!\is_string($featureKey) || !\in_array($featureKey, FeatureTrialService::TRIAL_ELIGIBLE_FEATURES, true)) {
            return new JsonResponse(['error' => 'Invalid feature key'], Response::HTTP_BAD_REQUEST);
        }

        $tier = $this->planResolver->getUserTier($user);
        if (SubscriptionTier::FREE !== $tier) {
            return new JsonResponse(
                ['error' => 'Trial consumption is only available for free tier users'],
                Response::HTTP_FORBIDDEN,
            );
        }

        $result = $this->trialService->consumeTrial($user, $featureKey);

        return new JsonResponse([
            'consumed' => $result->consumed,
            'already_consumed' => $result->alreadyConsumed,
            'feature' => $result->featureKey,
            'consumed_at' => $result->consumedAt->format(DateTimeInterface::ATOM),
        ]);
    }

    #[Route('/status', name: 'status', methods: ['GET'])]
    public function status(#[CurrentUser] User $user): JsonResponse
    {
        $statusMap = $this->trialService->getTrialStatusForUser($user);
        $consumedAtMap = $this->trialService->getConsumedAtMapForUser($user);

        $trials = [];
        foreach ($statusMap as $feature => $consumed) {
            $trials[] = [
                'feature' => $feature,
                'consumed' => $consumed,
                'consumed_at' => isset($consumedAtMap[$feature])
                    ? $consumedAtMap[$feature]->format(DateTimeInterface::ATOM)
                    : null,
            ];
        }

        return new JsonResponse([
            'trials' => $trials,
            'remaining_count' => $this->trialService->getRemainingTrialsCount($user),
        ]);
    }
}
