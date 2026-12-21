<?php

declare(strict_types=1);

namespace App\Controller\Api\Collection;

use App\Entity\User;
use App\Service\StatsService;
use App\Service\SubscriptionService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[Route('/api/stats')]
final class StatsController extends AbstractController
{
    public function __construct(
        private readonly StatsService $statsService,
        private readonly SubscriptionService $subscriptionService,
    ) {
    }

    #[Route('', name: 'api_stats', methods: ['GET'])]
    public function index(#[CurrentUser] User $user): JsonResponse
    {
        $stats = $this->statsService->getStatsForUser($user);
        $data = $stats->jsonSerialize();

        $hasBasicFinancial = $this->subscriptionService->canAccessFeature($user, 'financial_analysis_basic');
        $hasAdvancedFinancial = $this->subscriptionService->canAccessFeature($user, 'financial_analysis_advanced');

        // Filter based on financial analysis access level
        if (!$hasBasicFinancial) {
            // Remove all financial data
            $data['totalValue'] = null;
            $data['totalSpent'] = null;
            $data['profit'] = null;
            $data['avgPrice'] = null;
        }

        if (!$hasAdvancedFinancial) {
            // Remove advanced financial data
            $data['acquisitionTimeline'] = null;
            $data['mostValuableVinyls'] = null;
            $data['rarityTiers'] = null;
            $data['priceByGenre'] = null;
            $data['wishlistInsights'] = null;
        }

        $data['financialLevel'] = $hasAdvancedFinancial ? 'advanced' : ($hasBasicFinancial ? 'basic' : 'none');

        return $this->json($data);
    }
}
