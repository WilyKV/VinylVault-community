<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Entity\AiUsageLog;
use App\Entity\User;
use App\Repository\AiUsageLogRepository;
use App\Service\AiUsageTrackingService;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;

class AiUsageTrackingServiceTest extends TestCase
{
    private AiUsageTrackingService $service;

    private MockObject&AiUsageLogRepository $repository;

    protected function setUp(): void
    {
        $this->repository = $this->createMock(AiUsageLogRepository::class);
        $this->service = new AiUsageTrackingService($this->repository);
    }

    public function testLogUsageCreatesLogWithCorrectFields(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        $this->repository->expects($this->once())
            ->method('save')
            ->with($this->isInstanceOf(AiUsageLog::class), true);

        $log = $this->service->logUsage($user, 100, 50, 'gpt-4o');

        $this->assertSame(100, $log->getPromptTokens());
        $this->assertSame(50, $log->getCompletionTokens());
        $this->assertSame(150, $log->getTotalTokens());
        $this->assertSame('gpt-4o', $log->getModel());
        $this->assertGreaterThan(0, $log->getEstimatedCostCents());
    }

    public function testCentsToCreditsWithNull(): void
    {
        $result = AiUsageTrackingService::centsToCredits(null);
        $this->assertNull($result);
    }

    public function testCentsToCreditsWithZero(): void
    {
        $result = AiUsageTrackingService::centsToCredits(0);
        $this->assertSame(0, $result);
    }

    public function testCentsToCreditsWithPositiveValue(): void
    {
        // 100 cents / 20 cents_per_credit = 5 credits
        $result = AiUsageTrackingService::centsToCredits(100);
        $this->assertSame(5, $result);
    }

    public function testCentsToCreditsFloors(): void
    {
        // 30 cents / 20 = 1.5 → floor → 1
        $result = AiUsageTrackingService::centsToCredits(30);
        $this->assertSame(1, $result);
    }

    public function testGetUsageInfoStructure(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        $this->repository->method('sumCostCentsForUserSince')->willReturn(40);
        $this->repository->method('countProposalMessagesForUserSince')->willReturn(2);

        $info = $this->service->getUsageInfo($user, 200);

        $this->assertArrayHasKey('usedCents', $info);
        $this->assertArrayHasKey('budgetCents', $info);
        $this->assertArrayHasKey('percentage', $info);
        $this->assertArrayHasKey('remaining', $info);
        $this->assertArrayHasKey('creditsTotal', $info);
        $this->assertArrayHasKey('creditsUsed', $info);
        $this->assertSame(40, $info['usedCents']);
        $this->assertSame(200, $info['budgetCents']);
        $this->assertSame(10, $info['creditsTotal']); // 200 / 20
        $this->assertSame(2, $info['creditsUsed']);
        $this->assertSame(8, $info['remaining']); // 10 - 2
    }

    public function testGetUsageInfoWithNullBudget(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        $this->repository->method('sumCostCentsForUserSince')->willReturn(0);
        $this->repository->method('countProposalMessagesForUserSince')->willReturn(0);

        $info = $this->service->getUsageInfo($user, null);

        $this->assertNull($info['creditsTotal']);
        $this->assertNull($info['remaining']);
        $this->assertSame(0, $info['percentage']);
    }

    public function testLogUsageCostIsAtLeastOneCent(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        // Even with 0 tokens, cost should be at least 1 cent
        $log = $this->service->logUsage($user, 0, 0, 'gpt-4o');
        $this->assertGreaterThanOrEqual(1, $log->getEstimatedCostCents());
    }
}
