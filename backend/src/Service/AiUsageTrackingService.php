<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\AiUsageLog;
use App\Entity\User;
use App\Repository\AiUsageLogRepository;
use DateTimeImmutable;

class AiUsageTrackingService
{
    // GPT-4o pricing per 1M tokens (USD), converted to EUR cents
    // Input: $2.50/1M → 0.00025 USD/token → ~0.000232 EUR/token → 0.0232 cents/token
    // Output: $10.00/1M → 0.001 USD/token → ~0.000928 EUR/token → 0.0928 cents/token
    // Using ~0.93 EUR/USD conversion rate
    private const INPUT_COST_PER_TOKEN_CENTS = 0.0232;

    private const OUTPUT_COST_PER_TOKEN_CENTS = 0.0928;

    // 1 credit = 1 message ≈ 20 cents of API cost
    // Based on average GPT-4o usage: ~400 prompt tokens + ~300 completion tokens per message
    public const CENTS_PER_CREDIT = 20;

    public function __construct(
        private readonly AiUsageLogRepository $aiUsageLogRepository,
    ) {
    }

    public function logUsage(User $user, int $promptTokens, int $completionTokens, string $model, bool $hasSuggestions = true): AiUsageLog
    {
        $costCents = $this->calculateCostCents($promptTokens, $completionTokens);

        $log = new AiUsageLog();
        $log->setUser($user);
        $log->setPromptTokens($promptTokens);
        $log->setCompletionTokens($completionTokens);
        $log->setTotalTokens($promptTokens + $completionTokens);
        $log->setEstimatedCostCents($costCents);
        $log->setModel($model);
        $log->setHasSuggestions($hasSuggestions);

        $this->aiUsageLogRepository->save($log, true);

        return $log;
    }

    /**
     * Anti-abuse: max 50 messages without suggestions per month.
     */
    public function canSendFreeMessage(User $user): bool
    {
        $firstOfMonth = new DateTimeImmutable('first day of this month midnight');
        $totalMessages = $this->aiUsageLogRepository->countMessagesForUserSince($user, $firstOfMonth);
        $proposalMessages = $this->aiUsageLogRepository->countProposalMessagesForUserSince($user, $firstOfMonth);
        $freeMessages = $totalMessages - $proposalMessages;

        return $freeMessages < 50;
    }

    public function getMonthlyUsageCents(User $user): int
    {
        $firstOfMonth = new DateTimeImmutable('first day of this month midnight');

        return $this->aiUsageLogRepository->sumCostCentsForUserSince($user, $firstOfMonth);
    }

    public function getMonthlyMessageCount(User $user): int
    {
        $firstOfMonth = new DateTimeImmutable('first day of this month midnight');

        return $this->aiUsageLogRepository->countProposalMessagesForUserSince($user, $firstOfMonth);
    }

    public static function centsToCredits(?int $budgetCents): ?int
    {
        if (null === $budgetCents || 0 === $budgetCents) {
            return 0 === $budgetCents ? 0 : null;
        }

        return (int) floor($budgetCents / self::CENTS_PER_CREDIT);
    }

    public function getUsageInfo(User $user, ?int $budgetCents): array
    {
        $usedCents = $this->getMonthlyUsageCents($user);
        $creditsTotal = self::centsToCredits($budgetCents);
        $creditsUsed = $this->getMonthlyMessageCount($user);

        return [
            'usedCents' => $usedCents,
            'budgetCents' => $budgetCents,
            'percentage' => null !== $creditsTotal && $creditsTotal > 0
                ? min(100, (int) round(($creditsUsed / $creditsTotal) * 100))
                : 0,
            'remaining' => null !== $creditsTotal ? max(0, $creditsTotal - $creditsUsed) : null,
            'creditsTotal' => $creditsTotal,
            'creditsUsed' => $creditsUsed,
        ];
    }

    private function calculateCostCents(int $promptTokens, int $completionTokens): int
    {
        $cost = ($promptTokens * self::INPUT_COST_PER_TOKEN_CENTS)
            + ($completionTokens * self::OUTPUT_COST_PER_TOKEN_CENTS);

        return max(1, (int) round($cost));
    }
}
