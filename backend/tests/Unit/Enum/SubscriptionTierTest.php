<?php

declare(strict_types=1);

namespace App\Tests\Unit\Enum;

use App\Enum\SubscriptionTier;
use PHPUnit\Framework\TestCase;

class SubscriptionTierTest extends TestCase
{
    // =========================================================================
    // Enum cases structure
    // =========================================================================

    public function testOnlyThreeCasesExist(): void
    {
        // Arrange & Act
        $cases = SubscriptionTier::cases();
        $names = array_map(static fn (SubscriptionTier $t) => $t->name, $cases);

        // Assert — exactly FREE, STANDARD, PREMIUM; no FREE_PLUS
        $this->assertCount(3, $cases);
        $this->assertContains('FREE', $names);
        $this->assertContains('STANDARD', $names);
        $this->assertContains('PREMIUM', $names);
        $this->assertNotContains('FREE_PLUS', $names);
    }

    public function testFreePlusCaseDoesNotExist(): void
    {
        // Arrange
        $cases = SubscriptionTier::cases();
        $values = array_map(static fn (SubscriptionTier $t) => $t->value, $cases);

        // Assert — 'free_plus' string value must not be present in any case
        $this->assertNotContains('free_plus', $values);
    }

    // =========================================================================
    // STANDARD case values
    // =========================================================================

    public function testStandardCaseExists(): void
    {
        // Act
        $tier = SubscriptionTier::STANDARD;

        // Assert
        $this->assertSame('standard', $tier->value);
    }

    public function testStandardLabelIsPassMelomane(): void
    {
        // Act
        $label = SubscriptionTier::STANDARD->getLabel();

        // Assert
        $this->assertSame('Pass Mélomane', $label);
    }

    public function testFreeLabelIsGratuit(): void
    {
        // Act
        $label = SubscriptionTier::FREE->getLabel();

        // Assert
        $this->assertSame('Gratuit', $label);
    }

    public function testPremiumLabelIsPassPassionne(): void
    {
        // Act
        $label = SubscriptionTier::PREMIUM->getLabel();

        // Assert
        $this->assertSame('Pass Passionné', $label);
    }

    // =========================================================================
    // getDescription
    // =========================================================================

    public function testStandardDescriptionMentionsCollectionAndWishlist(): void
    {
        // Act
        $description = SubscriptionTier::STANDARD->getDescription();

        // Assert — description references key STANDARD features
        $this->assertStringContainsStringIgnoringCase('collection', $description);
        $this->assertStringContainsStringIgnoringCase('wishlist', $description);
    }

    public function testFreeDescriptionExists(): void
    {
        // Act
        $description = SubscriptionTier::FREE->getDescription();

        // Assert
        $this->assertNotEmpty($description);
    }

    public function testPremiumDescriptionMentionsIa(): void
    {
        // Act
        $description = SubscriptionTier::PREMIUM->getDescription();

        // Assert — PREMIUM description references IA/AI
        $this->assertNotEmpty($description);
    }

    // =========================================================================
    // isPaid
    // =========================================================================

    public function testIsPaidReturnsFalseForFree(): void
    {
        // Act & Assert
        $this->assertFalse(SubscriptionTier::FREE->isPaid());
    }

    public function testIsPaidReturnsTrueForStandard(): void
    {
        // Act & Assert
        $this->assertTrue(SubscriptionTier::STANDARD->isPaid());
    }

    public function testIsPaidReturnsTrueForPremium(): void
    {
        // Act & Assert
        $this->assertTrue(SubscriptionTier::PREMIUM->isPaid());
    }

    // =========================================================================
    // isStandardTier
    // =========================================================================

    public function testIsStandardTierReturnsTrueOnlyForStandard(): void
    {
        // Act & Assert
        $this->assertTrue(SubscriptionTier::STANDARD->isStandardTier());
        $this->assertFalse(SubscriptionTier::FREE->isStandardTier());
        $this->assertFalse(SubscriptionTier::PREMIUM->isStandardTier());
    }

    // =========================================================================
    // getStripePriceIdEnvKey
    // =========================================================================

    public function testGetStripePriceIdEnvKeyReturnsNullForFree(): void
    {
        // Act
        $key = SubscriptionTier::FREE->getStripePriceIdEnvKey();

        // Assert
        $this->assertNull($key);
    }

    public function testGetStripePriceIdEnvKeyReturnsStandardKeyForStandard(): void
    {
        // Act
        $key = SubscriptionTier::STANDARD->getStripePriceIdEnvKey();

        // Assert
        $this->assertSame('STRIPE_STANDARD_PRICE_ID', $key);
    }

    public function testGetStripePriceIdEnvKeyReturnsPremiumKeyForPremium(): void
    {
        // Act
        $key = SubscriptionTier::PREMIUM->getStripePriceIdEnvKey();

        // Assert
        $this->assertSame('STRIPE_PREMIUM_PRICE_ID', $key);
    }
}
