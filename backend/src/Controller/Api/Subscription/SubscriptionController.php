<?php

declare(strict_types=1);

namespace App\Controller\Api\Subscription;

use App\Entity\User;
use App\Service\SubscriptionService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/subscription')]
#[IsGranted('ROLE_USER')]
final class SubscriptionController extends AbstractController
{
    public function __construct(private readonly SubscriptionService $subscriptionService)
    {
    }

    #[Route('/info', name: 'api_subscription_info', methods: ['GET'])]
    public function info(#[CurrentUser] User $user): JsonResponse
    {
        return $this->json($this->subscriptionService->getTierInfo($user));
    }
}
