<?php

declare(strict_types=1);

namespace App\DataFixtures;

use App\Entity\ShareLink;
use App\Entity\Track;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use App\Enum\ShareLinkType;
use App\Enum\ShareScope;
use App\Enum\VinylCondition;
use Doctrine\Bundle\FixturesBundle\Fixture;
use Doctrine\Persistence\ObjectManager;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

class AppFixtures extends Fixture
{
    public function __construct(
        private readonly UserPasswordHasherInterface $passwordHasher,
    ) {
    }

    public function load(ObjectManager $manager): void
    {
        // Create admin user
        $user = new User();
        $user->setEmail('admin@vinylvault.app');
        $user->setDisplayName('Vinyl Collector');
        $user->setPassword($this->passwordHasher->hashPassword($user, 'password'));
        $user->setRoles(['ROLE_ADMIN']);
        $manager->persist($user);

        // Create some sample vinyls
        $vinyls = $this->getSampleVinyls();
        foreach ($vinyls as $data) {
            $vinyl = new Vinyl();
            $vinyl->setUser($user);
            $vinyl->setTitle($data['title']);
            $vinyl->setArtist($data['artist']);
            $vinyl->setYear($data['year']);
            $vinyl->setLabel($data['label']);
            $vinyl->setGenre($data['genre']);
            $vinyl->setCoverUrl($data['coverUrl']);
            $vinyl->setStatus(RecordStatus::from($data['status']));
            $vinyl->setCondition(VinylCondition::from($data['condition']));
            $vinyl->setEstimatedPrice($data['estimatedPrice']);
            $vinyl->setPaidPrice($data['paidPrice']);
            $vinyl->setNotes($data['notes'] ?? null);

            // Add tracks
            foreach ($data['tracks'] as $index => $trackData) {
                $track = new Track();
                $track->setPosition($trackData['position']);
                $track->setTitle($trackData['title']);
                $track->setDuration($trackData['duration']);
                $track->setSortOrder($index);
                $vinyl->addTrack($track);
            }

            $manager->persist($vinyl);
        }

        // Create a permanent share link
        $shareLink = new ShareLink();
        $shareLink->setUser($user);
        $shareLink->setType(ShareLinkType::PERMANENT);
        $shareLink->setScope(ShareScope::ALL);
        $manager->persist($shareLink);

        $manager->flush();
    }

    /**
     * @return array<array<string, mixed>>
     */
    private function getSampleVinyls(): array
    {
        return [
            [
                'title' => 'Abbey Road',
                'artist' => 'The Beatles',
                'year' => 1969,
                'label' => 'Apple Records',
                'genre' => 'Rock',
                'coverUrl' => 'https://i.discogs.com/mMhD96vTdqR0v_uOsQsVj3kM4GCCNvCgfbEyqZBskmw/rs:fit/g:sm/q:90/h:592/w:600/czM6Ly9kaXNjb2dz/LWRhdGFiYXNlLWlt/YWdlcy9SLTQwMDA5/NDktMTQxMjI1NjE0/OS0yMzIwLmpwZWc.jpeg',
                'status' => 'OWNED',
                'condition' => 'VERY_GOOD_PLUS',
                'estimatedPrice' => 150.00,
                'paidPrice' => 45.00,
                'notes' => 'First pressing, excellent condition',
                'tracks' => [
                    ['position' => 'A1', 'title' => 'Come Together', 'duration' => '4:19'],
                    ['position' => 'A2', 'title' => 'Something', 'duration' => '3:02'],
                    ['position' => 'A3', 'title' => 'Maxwell\'s Silver Hammer', 'duration' => '3:27'],
                    ['position' => 'A4', 'title' => 'Oh! Darling', 'duration' => '3:27'],
                    ['position' => 'A5', 'title' => 'Octopus\'s Garden', 'duration' => '2:51'],
                    ['position' => 'A6', 'title' => 'I Want You (She\'s So Heavy)', 'duration' => '7:47'],
                ],
            ],
            [
                'title' => 'Kind of Blue',
                'artist' => 'Miles Davis',
                'year' => 1959,
                'label' => 'Columbia',
                'genre' => 'Jazz',
                'coverUrl' => 'https://i.discogs.com/HLjIJM0xJ5JGbcCGwkkbRjYbX9pCdDnEP7EJXn0HWkY/rs:fit/g:sm/q:90/h:596/w:600/czM6Ly9kaXNjb2dz/LWRhdGFiYXNlLWlt/YWdlcy9SLTIxNzk1/OC0xMzQ0ODc2OTIy/LTIyMTMuanBlZw.jpeg',
                'status' => 'OWNED',
                'condition' => 'NEAR_MINT',
                'estimatedPrice' => 200.00,
                'paidPrice' => 75.00,
                'notes' => '2015 reissue on 180g vinyl',
                'tracks' => [
                    ['position' => 'A1', 'title' => 'So What', 'duration' => '9:22'],
                    ['position' => 'A2', 'title' => 'Freddie Freeloader', 'duration' => '9:46'],
                    ['position' => 'A3', 'title' => 'Blue in Green', 'duration' => '5:37'],
                ],
            ],
            [
                'title' => 'Random Access Memories',
                'artist' => 'Daft Punk',
                'year' => 2013,
                'label' => 'Columbia',
                'genre' => 'Electronic',
                'coverUrl' => 'https://i.discogs.com/fkdvmZnDYxQEHJp8C6x5M-HQ6Zh0g8dR-Cf9H_a-rzo/rs:fit/g:sm/q:90/h:591/w:600/czM6Ly9kaXNjb2dz/LWRhdGFiYXNlLWlt/YWdlcy9SLTU4MjE4/MTEtMTY3ODg4MTY0/NS05NjIwLmpwZWc.jpeg',
                'status' => 'OWNED',
                'condition' => 'MINT',
                'estimatedPrice' => 35.00,
                'paidPrice' => 30.00,
                'notes' => null,
                'tracks' => [
                    ['position' => 'A1', 'title' => 'Give Life Back to Music', 'duration' => '4:35'],
                    ['position' => 'A2', 'title' => 'The Game of Love', 'duration' => '5:22'],
                    ['position' => 'A3', 'title' => 'Giorgio by Moroder', 'duration' => '9:04'],
                ],
            ],
            [
                'title' => 'The Dark Side of the Moon',
                'artist' => 'Pink Floyd',
                'year' => 1973,
                'label' => 'Harvest',
                'genre' => 'Rock, Progressive',
                'coverUrl' => 'https://i.discogs.com/fUhPb_cPIZeJ0GFEefAuJdvJLMN2LhzMmVU1rZtJSEI/rs:fit/g:sm/q:90/h:596/w:600/czM6Ly9kaXNjb2dz/LWRhdGFiYXNlLWlt/YWdlcy9SLTEwNzM1/OTUtMTY1MjI4NzQ5/My02OTIwLmpwZWc.jpeg',
                'status' => 'WISHLIST',
                'condition' => 'VERY_GOOD',
                'estimatedPrice' => 500.00,
                'paidPrice' => null,
                'notes' => 'Looking for original UK pressing',
                'tracks' => [
                    ['position' => 'A1', 'title' => 'Speak to Me', 'duration' => '1:30'],
                    ['position' => 'A2', 'title' => 'Breathe', 'duration' => '2:43'],
                    ['position' => 'A3', 'title' => 'On the Run', 'duration' => '3:36'],
                    ['position' => 'A4', 'title' => 'Time', 'duration' => '6:53'],
                ],
            ],
            [
                'title' => 'Thriller',
                'artist' => 'Michael Jackson',
                'year' => 1982,
                'label' => 'Epic',
                'genre' => 'Pop, Funk',
                'coverUrl' => 'https://i.discogs.com/K9oBMfWQl9BQm3WwMbGH_sZhZx6pJWwZJJqH4YkXY0Q/rs:fit/g:sm/q:90/h:592/w:600/czM6Ly9kaXNjb2dz/LWRhdGFiYXNlLWlt/YWdlcy9SLTEwNjUy/NjEtMTcxMTY5MDg3/OC01NTg1LmpwZWc.jpeg',
                'status' => 'OWNED',
                'condition' => 'GOOD',
                'estimatedPrice' => 25.00,
                'paidPrice' => 10.00,
                'notes' => 'Some surface noise but plays well',
                'tracks' => [
                    ['position' => 'A1', 'title' => 'Wanna Be Startin\' Somethin\'', 'duration' => '6:03'],
                    ['position' => 'A2', 'title' => 'Baby Be Mine', 'duration' => '4:20'],
                    ['position' => 'A3', 'title' => 'The Girl Is Mine', 'duration' => '3:42'],
                    ['position' => 'A4', 'title' => 'Thriller', 'duration' => '5:57'],
                ],
            ],
        ];
    }
}
