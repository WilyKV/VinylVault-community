<?php

declare(strict_types=1);

namespace App\Tests\Unit\DTO\Trial;

use App\DTO\Trial\TrialConsumptionResult;
use DateTimeImmutable;
use Error;
use PHPUnit\Framework\TestCase;

class TrialConsumptionResultTest extends TestCase
{
    // =========================================================================
    // Factory: consumed()
    // =========================================================================

    public function testConsumedFactoryCreatesConsumedResult(): void
    {
        // Arrange
        $featureKey = 'rpm_detection';
        $at = new DateTimeImmutable('2026-05-04 12:00:00');

        // Act
        $result = TrialConsumptionResult::consumed($featureKey, $at);

        // Assert
        $this->assertInstanceOf(TrialConsumptionResult::class, $result);
        $this->assertTrue($result->consumed);
        $this->assertFalse($result->alreadyConsumed);
        $this->assertSame($featureKey, $result->featureKey);
        $this->assertSame($at, $result->consumedAt);
    }

    // =========================================================================
    // Factory: alreadyConsumed()
    // =========================================================================

    public function testAlreadyConsumedFactoryCreatesAlreadyConsumedResult(): void
    {
        // Arrange
        $featureKey = 'ai_chat';
        $at = new DateTimeImmutable('2026-01-10 09:30:00');

        // Act
        $result = TrialConsumptionResult::alreadyConsumed($featureKey, $at);

        // Assert
        $this->assertInstanceOf(TrialConsumptionResult::class, $result);
        $this->assertFalse($result->consumed);
        $this->assertTrue($result->alreadyConsumed);
        $this->assertSame($featureKey, $result->featureKey);
        $this->assertSame($at, $result->consumedAt);
    }

    // =========================================================================
    // Immutability
    // =========================================================================

    public function testReadonlyPropertiesCannotBeMutated(): void
    {
        // Arrange
        $result = TrialConsumptionResult::consumed('blind_test', new DateTimeImmutable());

        // Assert — attempting to write a readonly property throws an Error
        $this->expectException(Error::class);

        // Act
        // @phpstan-ignore-next-line
        $result->consumed = false;
    }

    public function testConsumedAndAlreadyConsumedAreMutuallyExclusive(): void
    {
        // Arrange
        $at = new DateTimeImmutable();

        // Act
        $consumed = TrialConsumptionResult::consumed('share_limited', $at);
        $alreadyConsumed = TrialConsumptionResult::alreadyConsumed('share_limited', $at);

        // Assert — the two states are always mutually exclusive
        $this->assertNotSame($consumed->consumed, $consumed->alreadyConsumed);
        $this->assertNotSame($alreadyConsumed->consumed, $alreadyConsumed->alreadyConsumed);
    }

    public function testFeatureKeyIsPreservedExactly(): void
    {
        // Arrange
        $featureKey = 'digger_notebook';
        $at = new DateTimeImmutable();

        // Act
        $result = TrialConsumptionResult::consumed($featureKey, $at);

        // Assert — no transformation applied to the feature key
        $this->assertSame($featureKey, $result->featureKey);
    }

    public function testConsumedAtIsPreservedExactly(): void
    {
        // Arrange
        $at = new DateTimeImmutable('2025-12-25 00:00:00');

        // Act
        $result = TrialConsumptionResult::alreadyConsumed('community_vote', $at);

        // Assert — the exact same object reference is stored
        $this->assertSame($at, $result->consumedAt);
    }
}
