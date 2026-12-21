<?php

declare(strict_types=1);

namespace App\Tests\Functional\Api;

use App\Entity\RecordShop;
use App\Entity\User;
use App\Enum\SubscriptionTier;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

class RecordShopControllerTest extends WebTestCase
{
    private KernelBrowser $client;

    private EntityManagerInterface $entityManager;

    private User $freeUser;

    private User $premiumUser;

    private string $freeUserToken;

    private string $premiumUserToken;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $container = static::getContainer();

        $this->entityManager = $container->get(EntityManagerInterface::class);

        // Clear database
        $connection = $this->entityManager->getConnection();
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=0');
        $connection->executeStatement('TRUNCATE TABLE shop_visit');
        $connection->executeStatement('TRUNCATE TABLE record_shop');
        $connection->executeStatement('TRUNCATE TABLE vinyl');
        $connection->executeStatement('TRUNCATE TABLE `user`');
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=1');

        $passwordHasher = $container->get(UserPasswordHasherInterface::class);
        $jwtManager = $container->get(JWTTokenManagerInterface::class);

        // Create FREE user
        $this->freeUser = new User();
        $this->freeUser->setEmail('free@vinylvault.app');
        $this->freeUser->setPassword($passwordHasher->hashPassword($this->freeUser, 'password123'));
        $this->freeUser->setSubscriptionTier(SubscriptionTier::FREE);
        $this->entityManager->persist($this->freeUser);

        // Create PREMIUM user
        $this->premiumUser = new User();
        $this->premiumUser->setEmail('premium@vinylvault.app');
        $this->premiumUser->setPassword($passwordHasher->hashPassword($this->premiumUser, 'password123'));
        $this->premiumUser->setSubscriptionTier(SubscriptionTier::PREMIUM);
        $this->entityManager->persist($this->premiumUser);

        $this->entityManager->flush();

        // Generate JWT tokens
        $this->freeUserToken = $jwtManager->create($this->freeUser);
        $this->premiumUserToken = $jwtManager->create($this->premiumUser);
    }

    public function testListShopsRequiresPremium(): void
    {
        $this->client->request('GET', '/api/record-shops', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->freeUserToken,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_FORBIDDEN);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('premium_required', $response['error']);
    }

    public function testListShopsReturnsEmptyForPremiumUser(): void
    {
        $this->client->request('GET', '/api/record-shops', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->premiumUserToken,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertIsArray($response);
        $this->assertEmpty($response);
    }

    public function testListShopsReturnsUserShops(): void
    {
        // Create shops for premium user
        $this->createShop('Vinyl Paradise', 'Paris', $this->premiumUser);
        $this->createShop('Record Store', 'Lyon', $this->premiumUser);

        // Create shop for another user (should not appear)
        $otherUser = new User();
        $otherUser->setEmail('other@test.com');
        $otherUser->setPassword('password');
        $otherUser->setSubscriptionTier(SubscriptionTier::PREMIUM);
        $this->entityManager->persist($otherUser);
        $this->entityManager->flush();
        $this->createShop('Other Shop', 'Nice', $otherUser);

        $this->client->request('GET', '/api/record-shops', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->premiumUserToken,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertCount(2, $response);
        // Ordered by name ASC
        $this->assertSame('Record Store', $response[0]['name']);
        $this->assertSame('Vinyl Paradise', $response[1]['name']);
    }

    public function testCreateShopRequiresPremium(): void
    {
        $shopData = [
            'name' => 'Test Shop',
            'address' => '123 Main St',
            'city' => 'Paris',
            'country' => 'France',
            'latitude' => 48.8566,
            'longitude' => 2.3522,
        ];

        $this->client->request(
            'POST',
            '/api/record-shops',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->freeUserToken,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode($shopData),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_FORBIDDEN);
    }

    public function testCreateShopSuccessfully(): void
    {
        $shopData = [
            'name' => 'Vinyl Paradise',
            'address' => '123 Rue de la Musique',
            'city' => 'Paris',
            'country' => 'France',
            'latitude' => 48.8566,
            'longitude' => 2.3522,
            'description' => 'Best vinyl shop in Paris',
            'rating' => 5,
            'specialties' => ['Rock', 'Jazz'],
            'website' => 'https://vinylparadise.fr',
            'phone' => '+33123456789',
            'isFavorite' => true,
        ];

        $this->client->request(
            'POST',
            '/api/record-shops',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->premiumUserToken,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode($shopData),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_CREATED);
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('Vinyl Paradise', $response['name']);
        $this->assertSame('Paris', $response['city']);
        $this->assertSame(5, $response['rating']);
        $this->assertTrue($response['isFavorite']);
        $this->assertArrayHasKey('id', $response);
    }

    public function testShowShopRequiresPremium(): void
    {
        $shop = $this->createShop('Test Shop', 'Paris', $this->premiumUser);

        $this->client->request('GET', '/api/record-shops/'.$shop->getId(), [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->freeUserToken,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_FORBIDDEN);
    }

    public function testShowShopNotFound(): void
    {
        $this->client->request('GET', '/api/record-shops/99999', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->premiumUserToken,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    public function testShowShopSuccessfully(): void
    {
        $shop = $this->createShop('Vinyl Paradise', 'Paris', $this->premiumUser);

        $this->client->request('GET', '/api/record-shops/'.$shop->getId(), [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->premiumUserToken,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('Vinyl Paradise', $response['name']);
        $this->assertSame('Paris', $response['city']);
    }

    public function testUpdateShopSuccessfully(): void
    {
        $shop = $this->createShop('Original Name', 'Paris', $this->premiumUser);

        $updateData = [
            'name' => 'Updated Name',
            'city' => 'Paris',
            'rating' => 4,
        ];

        $this->client->request(
            'PUT',
            '/api/record-shops/'.$shop->getId(),
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->premiumUserToken,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode($updateData),
        );

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('Updated Name', $response['name']);
        $this->assertSame(4, $response['rating']);
        $this->assertSame('Paris', $response['city']); // Unchanged
    }

    public function testDeleteShopSuccessfully(): void
    {
        $shop = $this->createShop('To Delete', 'Paris', $this->premiumUser);
        $shopId = $shop->getId();

        $this->client->request('DELETE', '/api/record-shops/'.$shopId, [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->premiumUserToken,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NO_CONTENT);

        // Verify deletion
        $this->client->request('GET', '/api/record-shops/'.$shopId, [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->premiumUserToken,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    private function createShop(
        string $name,
        string $city,
        User $user,
        bool $isFavorite = false,
    ): RecordShop {
        $shop = new RecordShop();
        $shop->setUser($user);
        $shop->setName($name);
        $shop->setAddress('123 Test Street');
        $shop->setCity($city);
        $shop->setCountry('France');
        $shop->setLatitude(48.8566);
        $shop->setLongitude(2.3522);
        $shop->setIsFavorite($isFavorite);

        $this->entityManager->persist($shop);
        $this->entityManager->flush();

        return $shop;
    }
}
