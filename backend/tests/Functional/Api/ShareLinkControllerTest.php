<?php

declare(strict_types=1);

namespace App\Tests\Functional\Api;

use App\Entity\ShareLink;
use App\Entity\User;
use App\Enum\ShareLinkType;
use App\Enum\ShareScope;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

class ShareLinkControllerTest extends WebTestCase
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

        // Create test user with STANDARD tier (needed for share links)
        $this->user = new User();
        $this->user->setEmail('test@vinylvault.app');
        $passwordHasher = $container->get(UserPasswordHasherInterface::class);
        $this->user->setPassword($passwordHasher->hashPassword($this->user, 'password123'));
        $this->user->setSubscriptionTier(\App\Enum\SubscriptionTier::STANDARD);
        $this->entityManager->persist($this->user);
        $this->entityManager->flush();

        // Generate JWT token
        $jwtManager = $container->get(JWTTokenManagerInterface::class);
        $this->jwtToken = $jwtManager->create($this->user);
    }

    public function testListShareLinksRequiresAuthentication(): void
    {
        $this->client->request('GET', '/api/share-links');

        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
    }

    public function testListShareLinks(): void
    {
        $this->createShareLink(ShareLinkType::PERMANENT, ShareScope::ALL);
        $this->createShareLink(ShareLinkType::TEMPORARY, ShareScope::COLLECTION);

        $this->client->request('GET', '/api/share-links', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertCount(2, $response);
    }

    public function testCreatePermanentShareLink(): void
    {
        $data = [
            'type' => 'PERMANENT',
            'scope' => 'ALL',
        ];

        $this->client->request(
            'POST',
            '/api/share-links',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode($data),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_CREATED);
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('PERMANENT', $response['type']);
        $this->assertSame('ALL', $response['scope']);
        $this->assertNull($response['expiresAt']);
        $this->assertTrue($response['isActive']);
        $this->assertNotEmpty($response['token']);
        $this->assertStringContainsString('/share/', $response['url']);
    }

    public function testCreateTemporaryShareLink(): void
    {
        $data = [
            'type' => 'TEMPORARY',
            'scope' => 'COLLECTION',
            'expiresIn' => 3600, // 1 hour
        ];

        $this->client->request(
            'POST',
            '/api/share-links',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode($data),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_CREATED);
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('TEMPORARY', $response['type']);
        $this->assertSame('COLLECTION', $response['scope']);
        $this->assertNotNull($response['expiresAt']);
    }

    public function testDeleteShareLink(): void
    {
        $shareLink = $this->createShareLink(ShareLinkType::PERMANENT, ShareScope::ALL);
        $shareLinkId = $shareLink->getId();

        $this->client->request('DELETE', '/api/share-links/'.$shareLinkId, [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NO_CONTENT);

        // Verify deletion
        $this->client->request('GET', '/api/share-links/'.$shareLinkId, [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    public function testRevokeShareLink(): void
    {
        $shareLink = $this->createShareLink(ShareLinkType::PERMANENT, ShareScope::ALL);

        $this->client->request('PATCH', '/api/share-links/'.$shareLink->getId().'/revoke', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertFalse($response['isActive']);
    }

    private function createShareLink(ShareLinkType $type, ShareScope $scope): ShareLink
    {
        $shareLink = new ShareLink();
        $shareLink->setUser($this->user);
        $shareLink->setType($type);
        $shareLink->setScope($scope);

        if (ShareLinkType::TEMPORARY === $type) {
            $shareLink->setExpiresAt(new DateTimeImmutable('+7 days'));
        }

        $this->entityManager->persist($shareLink);
        $this->entityManager->flush();

        return $shareLink;
    }
}
