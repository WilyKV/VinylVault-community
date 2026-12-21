<?php

declare(strict_types=1);

namespace App\Command;

use App\Entity\RecordShop;
use App\Entity\ShopVisit;
use App\Entity\User;
use App\Repository\RecordShopRepository;
use App\Repository\ShopVisitRepository;
use App\Repository\UserRepository;
use DateTimeImmutable;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'app:seed:record-shops',
    description: 'Seed database with sample record shops for testing',
)]
final class SeedRecordShopsCommand extends Command
{
    private const PARIS_SHOPS = [
        [
            'name' => 'Vinyl Paradise',
            'address' => '12 Rue des Rosiers',
            'city' => 'Paris',
            'country' => 'France',
            'lat' => 48.8566,
            'lng' => 2.3522,
            'description' => 'Le meilleur disquaire de Paris pour le jazz et le funk',
            'rating' => 5,
            'specialties' => ['Jazz', 'Funk', 'Soul'],
            'website' => 'https://vinylparadise.fr',
            'favorite' => true,
        ],
        [
            'name' => 'Born Bad Records',
            'address' => '17 Rue Keller',
            'city' => 'Paris',
            'country' => 'France',
            'lat' => 48.8534,
            'lng' => 2.3731,
            'description' => 'Spécialisé dans le punk, garage et rock alternatif',
            'rating' => 4,
            'specialties' => ['Punk', 'Garage', 'Rock'],
            'website' => 'https://bornbadrecords.com',
            'favorite' => false,
        ],
        [
            'name' => 'Balades Sonores',
            'address' => '3 Rue Gît-le-Cœur',
            'city' => 'Paris',
            'country' => 'France',
            'lat' => 48.8538,
            'lng' => 2.3430,
            'description' => 'Voyage musical à travers les vinyles du monde',
            'rating' => 5,
            'specialties' => ['World Music', 'Électro', 'Reggae'],
            'website' => null,
            'favorite' => true,
        ],
    ];

    private const SAMPLE_VISITS = [
        [
            'notes' => 'Trouvé des pépites de Miles Davis !',
            'purchases' => ['Miles Davis - Kind of Blue', 'John Coltrane - Blue Train'],
            'rating' => 5,
            'days_ago' => 5,
        ],
        [
            'notes' => 'Belle sélection de vinyles vintage',
            'purchases' => ['Herbie Hancock - Head Hunters'],
            'rating' => 4,
            'days_ago' => 15,
        ],
        [
            'notes' => 'Visite rapide, rien trouvé cette fois',
            'purchases' => [],
            'rating' => 3,
            'days_ago' => 30,
        ],
    ];

    public function __construct(
        private readonly UserRepository $userRepository,
        private readonly RecordShopRepository $recordShopRepository,
        private readonly ShopVisitRepository $shopVisitRepository,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addArgument('email', InputArgument::REQUIRED, 'Email of the user to seed shops for');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $email = $input->getArgument('email');

        $user = $this->userRepository->findOneBy(['email' => $email]);

        if (!$user instanceof User) {
            $io->error("User with email '{$email}' not found");

            return Command::FAILURE;
        }

        $io->title('Seeding Record Shops for '.$user->getEmail());

        // Clear existing shops for this user
        $existingShops = $this->recordShopRepository->findByUser($user);
        foreach ($existingShops as $shop) {
            $this->recordShopRepository->remove($shop, false);
        }
        $this->recordShopRepository->flush();

        $io->info(\sprintf('Removed %d existing shops', \count($existingShops)));

        // Create new shops
        $createdShops = [];
        foreach (self::PARIS_SHOPS as $shopData) {
            $shop = new RecordShop();
            $shop->setUser($user);
            $shop->setName($shopData['name']);
            $shop->setAddress($shopData['address']);
            $shop->setCity($shopData['city']);
            $shop->setCountry($shopData['country']);
            $shop->setLatitude($shopData['lat']);
            $shop->setLongitude($shopData['lng']);
            $shop->setDescription($shopData['description']);
            $shop->setRating($shopData['rating']);
            $shop->setSpecialties($shopData['specialties']);
            $shop->setWebsite($shopData['website']);
            $shop->setPhone(null);
            $shop->setIsFavorite($shopData['favorite']);

            $this->recordShopRepository->save($shop, false);
            $createdShops[] = $shop;

            $io->text(\sprintf(
                '✅ Created shop: %s (%s)',
                $shop->getName(),
                $shop->isFavorite() ? '⭐ FAVORITE' : 'regular',
            ));
        }

        $this->recordShopRepository->flush();

        // Add visits to first shop
        if (\count($createdShops) > 0) {
            $firstShop = $createdShops[0];

            foreach (self::SAMPLE_VISITS as $visitData) {
                $visit = new ShopVisit();
                $visit->setRecordShop($firstShop);

                $visitedAt = new DateTimeImmutable();
                $visitedAt = $visitedAt->modify('-'.$visitData['days_ago'].' days');
                $visit->setVisitedAt($visitedAt);

                $visit->setNotes($visitData['notes']);
                $visit->setPurchases($visitData['purchases']);
                $visit->setRating($visitData['rating']);

                $this->shopVisitRepository->save($visit, false);

                $io->text(\sprintf(
                    '  📅 Added visit: %s (%d days ago)',
                    $visitData['notes'],
                    $visitData['days_ago'],
                ));
            }

            // Update shop's last visited date
            $firstShop->setLastVisitedAt($createdShops[0]->getVisits()->first()->getVisitedAt());
            $this->recordShopRepository->save($firstShop, false);
        }

        $this->shopVisitRepository->flush();

        $io->success(\sprintf(
            'Seeded %d record shops with %d visits for user %s',
            \count($createdShops),
            \count(self::SAMPLE_VISITS),
            $user->getEmail(),
        ));

        return Command::SUCCESS;
    }
}
