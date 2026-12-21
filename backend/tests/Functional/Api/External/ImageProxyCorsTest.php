<?php

declare(strict_types=1);

namespace App\Tests\Functional\Api\External;

use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * Functional tests for ImageProxyController CORS header restriction (A5).
 *
 * The controller must reflect the request Origin in Access-Control-Allow-Origin
 * only when the origin matches CORS_ALLOW_ORIGIN. Unknown origins must not receive
 * the header (not even '*').
 */
final class ImageProxyCorsTest extends WebTestCase
{
    private KernelBrowser $client;

    private EntityManagerInterface $entityManager;

    private string $jwtToken;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $container = static::getContainer();

        $this->entityManager = $container->get(EntityManagerInterface::class);

        $connection = $this->entityManager->getConnection();
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=0');
        $connection->executeStatement('TRUNCATE TABLE vinyl');
        $connection->executeStatement('TRUNCATE TABLE share_link');
        $connection->executeStatement('TRUNCATE TABLE refresh_token');
        $connection->executeStatement('TRUNCATE TABLE audit_log');
        $connection->executeStatement('TRUNCATE TABLE `user`');
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=1');

        $hasher = $container->get(UserPasswordHasherInterface::class);
        $user = new User();
        $user->setEmail('proxy-cors-test@vinylvault.app');
        $user->setPassword($hasher->hashPassword($user, 'password123'));
        $this->entityManager->persist($user);
        $this->entityManager->flush();

        $jwtManager = $container->get(JWTTokenManagerInterface::class);
        $this->jwtToken = $jwtManager->create($user);
    }

    private function mockHttpClient(): void
    {
        static::getContainer()->set(
            HttpClientInterface::class,
            new MockHttpClient(new MockResponse(base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', true), [
                'response_headers' => ['content-type' => ['image/png']],
            ])),
        );
    }

    public function testAllowedOriginReceivesCorsHeader(): void
    {
        $this->mockHttpClient();

        // localhost:3400 matches CORS_ALLOW_ORIGIN='^https?://localhost(:[0-9]+)?$' in test env
        $this->client->request(
            'GET',
            '/api/image-proxy?url=https://i.discogs.com/test.jpg',
            [],
            [],
            [
                'HTTP_ORIGIN' => 'http://localhost:3400',
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
            ],
        );

        $response = $this->client->getResponse();

        $this->assertSame(200, $response->getStatusCode());

        $corsHeader = $response->headers->get('Access-Control-Allow-Origin');

        // When the origin is allowed the header must be set to that origin (not '*')
        $this->assertSame(
            'http://localhost:3400',
            $corsHeader,
            'An allowed origin must be reflected in Access-Control-Allow-Origin.',
        );
    }

    public function testForbiddenOriginDoesNotReceiveCorsHeader(): void
    {
        $this->mockHttpClient();

        $this->client->request(
            'GET',
            '/api/image-proxy?url=https://i.discogs.com/test.jpg',
            [],
            [],
            [
                'HTTP_ORIGIN' => 'https://evil.com',
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
            ],
        );

        $response = $this->client->getResponse();

        $this->assertSame(200, $response->getStatusCode());

        $corsHeader = $response->headers->get('Access-Control-Allow-Origin');

        $this->assertNull(
            $corsHeader,
            'An untrusted origin must not receive an Access-Control-Allow-Origin header.',
        );
    }

    public function testNoOriginHeaderDoesNotAddCorsHeader(): void
    {
        $this->mockHttpClient();

        $this->client->request(
            'GET',
            '/api/image-proxy?url=https://i.discogs.com/test.jpg',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->jwtToken,
            ],
        );

        $response = $this->client->getResponse();

        $this->assertSame(200, $response->getStatusCode());

        $corsHeader = $response->headers->get('Access-Control-Allow-Origin');

        $this->assertNull(
            $corsHeader,
            'Without an Origin header the response must not include Access-Control-Allow-Origin.',
        );
    }
}
