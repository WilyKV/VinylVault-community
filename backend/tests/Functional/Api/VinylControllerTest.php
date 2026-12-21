<?php

declare(strict_types=1);

namespace App\Tests\Functional\Api;

use App\Entity\Track;
use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use App\Service\DeezerService;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

class VinylControllerTest extends WebTestCase
{
    private KernelBrowser $client;

    private EntityManagerInterface $entityManager;

    private User $user;

    private string $jwtToken;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $container = static::getContainer();

        $this->entityManager = $container->get(EntityManagerInterface::class);

        // Clear database
        $connection = $this->entityManager->getConnection();
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=0');
        $connection->executeStatement('TRUNCATE TABLE track');
        $connection->executeStatement('TRUNCATE TABLE vinyl');
        $connection->executeStatement('TRUNCATE TABLE share_link');
        $connection->executeStatement('TRUNCATE TABLE `user`');
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=1');

        // Create test user
        $this->user = new User();
        $this->user->setEmail('test@vinylvault.app');
        $passwordHasher = $container->get(UserPasswordHasherInterface::class);
        $this->user->setPassword($passwordHasher->hashPassword($this->user, 'password123'));
        $this->entityManager->persist($this->user);
        $this->entityManager->flush();

        // Generate JWT token
        $jwtManager = $container->get(JWTTokenManagerInterface::class);
        $this->jwtToken = $jwtManager->create($this->user);
    }

    public function testListVinylsRequiresAuthentication(): void
    {
        $this->client->request('GET', '/api/vinyls');

        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
    }

    public function testListVinylsReturnsEmptyCollection(): void
    {
        $this->client->request('GET', '/api/vinyls', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertArrayHasKey('data', $response);
        $this->assertArrayHasKey('meta', $response);
        $this->assertEmpty($response['data']);
        $this->assertSame(0, $response['meta']['totalItems']);
    }

    public function testListVinylsReturnsUserVinyls(): void
    {
        // Create some vinyls
        $this->createVinyl('Abbey Road', 'The Beatles');
        $this->createVinyl('Kind of Blue', 'Miles Davis');

        $this->client->request('GET', '/api/vinyls', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertCount(2, $response['data']);
        $this->assertSame(2, $response['meta']['totalItems']);
    }

    public function testMemberCollectionReturnsTheStoredDeezerIdWithoutTheOldMediaUrl(): void
    {
        $deezer = $this->createMock(DeezerService::class);
        $deezer->method('isAudioEnabled')->willReturn(true);
        static::getContainer()->set(DeezerService::class, $deezer);

        $vinyl = $this->createVinyl('Discovery', 'Daft Punk');
        $vinyl->addTrack((new Track())
            ->setPosition('A1')
            ->setTitle('One More Time')
            ->setDeezerTrackId(3135556)
            ->setDeezerPreviewUrl('https://cdnt-preview.dzcdn.net/example.mp3'));
        $this->entityManager->flush();

        $this->client->request('GET', '/api/vinyls', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $track = $response['data'][0]['tracks'][0];
        $this->assertSame(3135556, $track['deezerTrackId']);
        $this->assertNull($track['deezerPreviewUrl']);
    }

    public function testListVinylsFiltersByStatus(): void
    {
        $this->createVinyl('Owned Album', 'Artist', RecordStatus::OWNED);
        $this->createVinyl('Wishlist Album', 'Artist', RecordStatus::WISHLIST);

        // Filter by OWNED
        $this->client->request('GET', '/api/vinyls?status=OWNED', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertCount(1, $response['data']);
        $this->assertSame('Owned Album', $response['data'][0]['title']);

        // Filter by WISHLIST
        $this->client->request('GET', '/api/vinyls?status=WISHLIST', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertCount(1, $response['data']);
        $this->assertSame('Wishlist Album', $response['data'][0]['title']);
    }

    public function testCreateVinyl(): void
    {
        $vinylData = [
            'title' => 'Test Album',
            'artist' => 'Test Artist',
            'year' => 2020,
            'genre' => 'Rock',
            'status' => 'OWNED',
        ];

        $this->client->request(
            'POST',
            '/api/vinyls',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode($vinylData),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_CREATED);
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('Test Album', $response['title']);
        $this->assertSame('Test Artist', $response['artist']);
        $this->assertSame(2020, $response['year']);
        $this->assertSame('OWNED', $response['status']);
        $this->assertArrayHasKey('id', $response);
    }

    public function testCreateVinylValidationError(): void
    {
        $vinylData = [
            'title' => '', // Empty title should fail
            'artist' => 'Test Artist',
        ];

        $this->client->request(
            'POST',
            '/api/vinyls',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode($vinylData),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_UNPROCESSABLE_ENTITY);
    }

    public function testShowVinyl(): void
    {
        $vinyl = $this->createVinyl('Test Album', 'Test Artist');

        $this->client->request('GET', '/api/vinyls/'.$vinyl->getId(), [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('Test Album', $response['title']);
        $this->assertSame('Test Artist', $response['artist']);
    }

    public function testShowVinylNotFound(): void
    {
        $this->client->request('GET', '/api/vinyls/99999', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    public function testUpdateVinyl(): void
    {
        $vinyl = $this->createVinyl('Original Title', 'Original Artist');

        $updateData = [
            'title' => 'Updated Title',
            'year' => 2021,
        ];

        $this->client->request(
            'PUT',
            '/api/vinyls/'.$vinyl->getId(),
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode($updateData),
        );

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('Updated Title', $response['title']);
        $this->assertSame('Original Artist', $response['artist']); // Unchanged
        $this->assertSame(2021, $response['year']);
    }

    public function testDeleteVinyl(): void
    {
        $vinyl = $this->createVinyl('To Delete', 'Artist');
        $vinylId = $vinyl->getId();

        $this->client->request('DELETE', '/api/vinyls/'.$vinylId, [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NO_CONTENT);

        // Verify deletion
        $this->client->request('GET', '/api/vinyls/'.$vinylId, [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    public function testToggleStatus(): void
    {
        $vinyl = $this->createVinyl('Test Album', 'Test Artist', RecordStatus::OWNED);

        // Toggle to WISHLIST
        $this->client->request('PATCH', '/api/vinyls/'.$vinyl->getId().'/status', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('WISHLIST', $response['status']);

        // Toggle back to OWNED
        $this->client->request('PATCH', '/api/vinyls/'.$vinyl->getId().'/status', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('OWNED', $response['status']);
    }

    private function createVinyl(
        string $title,
        string $artist,
        RecordStatus $status = RecordStatus::OWNED,
    ): Vinyl {
        $vinyl = new Vinyl();
        $vinyl->setUser($this->user);
        $vinyl->setTitle($title);
        $vinyl->setArtist($artist);
        $vinyl->setStatus($status);

        $this->entityManager->persist($vinyl);
        $this->entityManager->flush();

        return $vinyl;
    }
}
