<?php

declare(strict_types=1);

namespace App\Service\Subscription;

use App\DTO\Trial\TrialConsumptionResult;
use App\Entity\FeatureTrialUsage;
use App\Entity\User;
use App\Repository\FeatureTrialUsageRepository;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;

final readonly class FeatureTrialService
{
    /** @var list<string> */
    public const TRIAL_ELIGIBLE_FEATURES = [
        'rpm_detection',
        'share_limited',
        'digger_notebook',
        'financial_analysis_basic',
        'maintenance_journal',
        'personal_page',
        'blind_test',
        'community_vote',
        'ai_chat',
    ];

    public function __construct(
        private EntityManagerInterface $em,
        private FeatureTrialUsageRepository $repository,
    ) {
    }

    public function hasUsedTrial(User $user, string $featureKey): bool
    {
        return $this->repository->hasConsumed($user, $featureKey);
    }

    public function consumeTrial(User $user, string $featureKey): TrialConsumptionResult
    {
        $existing = $this->repository->findByUserAndFeature($user, $featureKey);
        if (null !== $existing) {
            return TrialConsumptionResult::alreadyConsumed($featureKey, $existing->getConsumedAt());
        }

        $usage = new FeatureTrialUsage();
        $usage->setUser($user);
        $usage->setFeatureKey($featureKey);

        $this->em->persist($usage);
        $this->em->flush();

        return TrialConsumptionResult::consumed($featureKey, $usage->getConsumedAt());
    }

    /** @return array<string, bool> */
    public function getTrialStatusForUser(User $user): array
    {
        $status = [];
        foreach (self::TRIAL_ELIGIBLE_FEATURES as $feature) {
            $status[$feature] = $this->repository->hasConsumed($user, $feature);
        }

        return $status;
    }

    /** @return array<string, DateTimeImmutable> */
    public function getConsumedAtMapForUser(User $user): array
    {
        $map = [];
        foreach ($this->repository->findAllByUser($user) as $usage) {
            $map[$usage->getFeatureKey()] = $usage->getConsumedAt();
        }

        return $map;
    }

    public function getRemainingTrialsCount(User $user): int
    {
        $consumed = 0;
        foreach (self::TRIAL_ELIGIBLE_FEATURES as $feature) {
            if ($this->repository->hasConsumed($user, $feature)) {
                ++$consumed;
            }
        }

        return max(0, \count(self::TRIAL_ELIGIBLE_FEATURES) - $consumed);
    }
}
