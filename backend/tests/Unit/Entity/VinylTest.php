<?php

declare(strict_types=1);

namespace App\Tests\Unit\Entity;

use App\Entity\Track;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use App\Enum\VinylCondition;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;

class VinylTest extends TestCase
{
    public function testVinylCreation(): void
    {
        $vinyl = new Vinyl();
        $vinyl->setTitle('Abbey Road');
        $vinyl->setArtist('The Beatles');
        $vinyl->setYear(1969);

        $this->assertSame('Abbey Road', $vinyl->getTitle());
        $this->assertSame('The Beatles', $vinyl->getArtist());
        $this->assertSame(1969, $vinyl->getYear());
    }

    public function testDefaultStatus(): void
    {
        $vinyl = new Vinyl();
        $vinyl->setTitle('Test');
        $vinyl->setArtist('Test');

        $this->assertSame(RecordStatus::OWNED, $vinyl->getStatus());
    }

    public function testToggleStatus(): void
    {
        $vinyl = new Vinyl();
        $vinyl->setTitle('Test');
        $vinyl->setArtist('Test');

        // Default is OWNED
        $this->assertTrue($vinyl->isOwned());
        $this->assertFalse($vinyl->isWishlist());

        // Toggle to WISHLIST
        $vinyl->toggleStatus();
        $this->assertFalse($vinyl->isOwned());
        $this->assertTrue($vinyl->isWishlist());
        $this->assertSame(RecordStatus::WISHLIST, $vinyl->getStatus());

        // Toggle back to OWNED
        $vinyl->toggleStatus();
        $this->assertTrue($vinyl->isOwned());
        $this->assertSame(RecordStatus::OWNED, $vinyl->getStatus());
    }

    public function testSetCondition(): void
    {
        $vinyl = new Vinyl();
        $vinyl->setTitle('Test');
        $vinyl->setArtist('Test');

        $this->assertNull($vinyl->getCondition());

        $vinyl->setCondition(VinylCondition::MINT);
        $this->assertSame(VinylCondition::MINT, $vinyl->getCondition());

        $vinyl->setCondition(VinylCondition::VERY_GOOD_PLUS);
        $this->assertSame(VinylCondition::VERY_GOOD_PLUS, $vinyl->getCondition());
    }

    public function testPriceGettersAndSetters(): void
    {
        $vinyl = new Vinyl();
        $vinyl->setTitle('Test');
        $vinyl->setArtist('Test');

        $this->assertNull($vinyl->getEstimatedPrice());
        $this->assertNull($vinyl->getPaidPrice());

        $vinyl->setEstimatedPrice(100.50);
        $vinyl->setPaidPrice(75.25);

        $this->assertSame(100.50, $vinyl->getEstimatedPrice());
        $this->assertSame(75.25, $vinyl->getPaidPrice());
    }

    public function testTrackRelationship(): void
    {
        $vinyl = new Vinyl();
        $vinyl->setTitle('Test');
        $vinyl->setArtist('Test');

        $this->assertCount(0, $vinyl->getTracks());

        $track1 = new Track();
        $track1->setPosition('A1');
        $track1->setTitle('Track 1');

        $track2 = new Track();
        $track2->setPosition('A2');
        $track2->setTitle('Track 2');

        $vinyl->addTrack($track1);
        $vinyl->addTrack($track2);

        $this->assertCount(2, $vinyl->getTracks());
        $this->assertSame($vinyl, $track1->getVinyl());
        $this->assertSame($vinyl, $track2->getVinyl());

        // Adding same track again should not duplicate
        $vinyl->addTrack($track1);
        $this->assertCount(2, $vinyl->getTracks());

        $vinyl->removeTrack($track1);
        $this->assertCount(1, $vinyl->getTracks());
    }

    public function testClearTracks(): void
    {
        $vinyl = new Vinyl();
        $vinyl->setTitle('Test');
        $vinyl->setArtist('Test');

        for ($i = 0; $i < 5; ++$i) {
            $track = new Track();
            $track->setPosition('A'.$i);
            $track->setTitle('Track '.$i);
            $vinyl->addTrack($track);
        }

        $this->assertCount(5, $vinyl->getTracks());

        $vinyl->clearTracks();

        $this->assertCount(0, $vinyl->getTracks());
    }

    public function testUserRelationship(): void
    {
        $user = new User();
        $user->setEmail('test@example.com');
        $user->setPassword('hashed');

        $vinyl = new Vinyl();
        $vinyl->setTitle('Test');
        $vinyl->setArtist('Test');
        $vinyl->setUser($user);

        $this->assertSame($user, $vinyl->getUser());
    }

    public function testAddedDateIsSetOnConstruction(): void
    {
        $before = new DateTimeImmutable();
        $vinyl = new Vinyl();
        $after = new DateTimeImmutable();

        $addedDate = $vinyl->getAddedDate();

        $this->assertGreaterThanOrEqual($before->getTimestamp(), $addedDate->getTimestamp());
        $this->assertLessThanOrEqual($after->getTimestamp(), $addedDate->getTimestamp());
    }

    public function testRating(): void
    {
        $vinyl = new Vinyl();
        $vinyl->setTitle('Test');
        $vinyl->setArtist('Test');

        $this->assertNull($vinyl->getRating());

        $vinyl->setRating(5);
        $this->assertSame(5, $vinyl->getRating());

        $vinyl->setRating(1);
        $this->assertSame(1, $vinyl->getRating());
    }
}
