<?php

declare(strict_types=1);

namespace App\Controller\Api\AiChat;

use App\Entity\User;
use App\Service\AiChatService;
use App\Service\AiUsageTrackingService;
use App\Service\SubscriptionService;
use JsonException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Throwable;

#[Route('/api/ai-chat')]
final class AiChatController extends AbstractController
{
    public function __construct(
        private readonly AiChatService $aiChatService,
        private readonly SubscriptionService $subscriptionService,
        private readonly AiUsageTrackingService $aiUsageTrackingService,
    ) {
    }

    #[Route('/message', name: 'api_ai_chat_message', methods: ['POST'])]
    public function message(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        if (!$this->subscriptionService->canAccessFeature($user, 'ai_chat')) {
            return $this->json([
                'error' => 'subscription_required',
                'message' => 'L\'assistant IA nécessite un abonnement Pass Passionné.',
            ], Response::HTTP_FORBIDDEN);
        }

        if (!$this->subscriptionService->canUseAi($user)) {
            $budgetInfo = $this->aiUsageTrackingService->getUsageInfo(
                $user,
                $this->subscriptionService->getAiMonthlyBudgetCents($user),
            );

            return $this->json([
                'error' => 'ai_budget_exceeded',
                'message' => 'Vos crédits de propositions musicales mensuels sont épuisés.',
                'budgetInfo' => $budgetInfo,
            ], Response::HTTP_FORBIDDEN);
        }

        if (!$this->aiUsageTrackingService->canSendFreeMessage($user)) {
            return $this->json([
                'error' => 'ai_abuse_limit',
                'message' => 'Limite de messages mensuels atteinte. Veuillez demander des recommandations.',
            ], Response::HTTP_TOO_MANY_REQUESTS);
        }

        try {
            $payload = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $userMessage = $payload['message'] ?? '';
        $conversationHistory = $payload['conversationHistory'] ?? [];

        if (empty(trim($userMessage))) {
            return $this->json([
                'error' => 'validation_error',
                'message' => 'Le message ne peut pas être vide.',
            ], Response::HTTP_BAD_REQUEST);
        }

        try {
            $result = $this->aiChatService->chat($userMessage, $conversationHistory);

            // Log token usage
            $usage = $result['usage'] ?? [];
            $hasSuggestions = !empty($result['suggestions']);
            if (!empty($usage['prompt_tokens']) || !empty($usage['completion_tokens'])) {
                $this->aiUsageTrackingService->logUsage(
                    $user,
                    $usage['prompt_tokens'] ?? 0,
                    $usage['completion_tokens'] ?? 0,
                    'gpt-4o',
                    $hasSuggestions,
                );
            }

            // Add budget info to response
            $budgetInfo = $this->aiUsageTrackingService->getUsageInfo(
                $user,
                $this->subscriptionService->getAiMonthlyBudgetCents($user),
            );

            return $this->json([
                'message' => $result['message'],
                'suggestions' => $result['suggestions'],
                'preferences' => $result['preferences'] ?? null,
                'choices' => $result['choices'] ?? [],
                'budgetInfo' => $budgetInfo,
            ]);
        } catch (Throwable $e) {
            return $this->json([
                'error' => 'ai_error',
                'message' => 'Une erreur est survenue avec l\'assistant IA. Veuillez réessayer.',
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    #[Route('/usage', name: 'api_ai_chat_usage', methods: ['GET'])]
    public function usage(#[CurrentUser] User $user): JsonResponse
    {
        $budgetCents = $this->subscriptionService->getAiMonthlyBudgetCents($user);
        $usageInfo = $this->aiUsageTrackingService->getUsageInfo($user, $budgetCents);

        return $this->json($usageInfo);
    }
}
