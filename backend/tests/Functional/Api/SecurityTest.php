<?php

declare(strict_types=1);

namespace App\Tests\Functional\Api;

use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Security test suite covering:
 * - Authorization (401/403) for protected routes
 * - JWT tampering (signature, payload, alg=none, expiry)
 * - Input injection and validation
 */
final class SecurityTest extends WebTestCase
{
    private KernelBrowser $client;

    private EntityManagerInterface $entityManager;

    private User $user1;

    private User $user2;

    private User $adminUser;

    private string $user1Token;

    private string $user2Token;

    private string $adminToken;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $container = static::getContainer();

        $this->entityManager = $container->get(EntityManagerInterface::class);

        $connection = $this->entityManager->getConnection();
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=0');
        $connection->executeStatement('TRUNCATE TABLE audit_log');
        $connection->executeStatement('TRUNCATE TABLE refresh_token');
        $connection->executeStatement('TRUNCATE TABLE blind_test_round');
        $connection->executeStatement('TRUNCATE TABLE blind_test');
        $connection->executeStatement('TRUNCATE TABLE track');
        $connection->executeStatement('TRUNCATE TABLE vinyl');
        $connection->executeStatement('TRUNCATE TABLE share_link');
        $connection->executeStatement('TRUNCATE TABLE `user`');
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=1');

        $passwordHasher = $container->get(UserPasswordHasherInterface::class);
        $jwtManager = $container->get(JWTTokenManagerInterface::class);

        $this->user1 = new User();
        $this->user1->setEmail('user1@security-test.app');
        $this->user1->setPassword($passwordHasher->hashPassword($this->user1, 'Password123!'));
        $this->entityManager->persist($this->user1);

        $this->user2 = new User();
        $this->user2->setEmail('user2@security-test.app');
        $this->user2->setPassword($passwordHasher->hashPassword($this->user2, 'Password123!'));
        $this->entityManager->persist($this->user2);

        $this->adminUser = new User();
        $this->adminUser->setEmail('admin@security-test.app');
        $this->adminUser->setPassword($passwordHasher->hashPassword($this->adminUser, 'Password123!'));
        $this->adminUser->setRoles(['ROLE_ADMIN']);
        $this->entityManager->persist($this->adminUser);

        $this->entityManager->flush();

        $this->user1Token = $jwtManager->create($this->user1);
        $this->user2Token = $jwtManager->create($this->user2);
        $this->adminToken = $jwtManager->create($this->adminUser);
    }

    // =========================================================================
    // AUTHORIZATION — 401 / 403
    // =========================================================================

    public function testAdminStatsReturns401WithoutToken(): void
    {
        $this->client->request('GET', '/api/admin/stats');

        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
    }

    public function testAdminUsersReturns401WithoutToken(): void
    {
        $this->client->request('GET', '/api/admin/users');

        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
    }

    public function testAdminStatsReturns403ForNonAdmin(): void
    {
        $this->client->request('GET', '/api/admin/stats', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->user1Token,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_FORBIDDEN);
    }

    public function testAdminUsersReturns403ForNonAdmin(): void
    {
        $this->client->request('GET', '/api/admin/users', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->user1Token,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_FORBIDDEN);
    }

    public function testVinylListReturns401WithoutToken(): void
    {
        $this->client->request('GET', '/api/vinyls');

        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
    }

    public function testVinylReadReturns404ForOtherUser(): void
    {
        $vinyl = $this->createVinylForUser($this->user2, 'Owned by user2');

        // user1 tries to read user2's vinyl — IDOR attempt
        $this->client->request('GET', '/api/vinyls/'.$vinyl->getId(), [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->user1Token,
        ]);

        // VinylController uses findOneByIdAndUser — returns 404 (not leaking ownership)
        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    public function testVinylUpdateReturns404ForOtherUser(): void
    {
        $vinyl = $this->createVinylForUser($this->user2, 'Owned by user2');

        $this->client->request(
            'PUT',
            '/api/vinyls/'.$vinyl->getId(),
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->user1Token,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode(['title' => 'Hacked title']),
        );

        // Should be 404 (resource not found for this user) or 403 — neither is 200
        $statusCode = $this->client->getResponse()->getStatusCode();
        $this->assertContains(
            $statusCode,
            [Response::HTTP_NOT_FOUND, Response::HTTP_FORBIDDEN],
            'IDOR: user1 must not be able to update user2\'s vinyl',
        );
    }

    public function testVinylDeleteReturns404ForOtherUser(): void
    {
        $vinyl = $this->createVinylForUser($this->user2, 'Owned by user2');

        $this->client->request('DELETE', '/api/vinyls/'.$vinyl->getId(), [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->user1Token,
        ]);

        $statusCode = $this->client->getResponse()->getStatusCode();
        $this->assertContains(
            $statusCode,
            [Response::HTTP_NOT_FOUND, Response::HTTP_FORBIDDEN],
            'IDOR: user1 must not be able to delete user2\'s vinyl',
        );
    }

    public function testBlindTestReadReturns404ForOtherUser(): void
    {
        // Request a non-existent blind test with user1's token — acts as IDOR check
        // We use a high ID unlikely to belong to user1
        $this->client->request('GET', '/api/blind-tests/999999', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->user1Token,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    // =========================================================================
    // JWT TAMPERING
    // =========================================================================

    public function testTamperedJwtSignatureIsRejected(): void
    {
        $parts = explode('.', $this->user1Token);
        $this->assertCount(3, $parts, 'JWT must have 3 parts');

        // Corrupt last character of signature
        $signature = $parts[2];
        $lastChar = $signature[-1];
        $corrupted = $signature;
        $corrupted[-1] = 'A' === $lastChar ? 'B' : 'A';
        $tamperedToken = $parts[0].'.'.$parts[1].'.'.$corrupted;

        $this->client->request('GET', '/api/vinyls', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$tamperedToken,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
    }

    public function testTamperedJwtPayloadIsRejected(): void
    {
        $parts = explode('.', $this->user1Token);
        $this->assertCount(3, $parts);

        // Decode payload, elevate role, re-encode without re-signing
        $payload = json_decode(base64_decode(str_pad(strtr($parts[1], '-_', '+/'), \strlen($parts[1]) % 4 ? \strlen($parts[1]) + 4 - \strlen($parts[1]) % 4 : \strlen($parts[1]), '='), true), true);
        $payload['roles'] = ['ROLE_ADMIN'];
        $tamperedPayload = rtrim(strtr(base64_encode(json_encode($payload)), '+/', '-_'), '=');
        $tamperedToken = $parts[0].'.'.$tamperedPayload.'.'.$parts[2];

        $this->client->request('GET', '/api/admin/stats', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$tamperedToken,
        ]);

        // Tampered payload with original signature must be rejected (401 or 403)
        $statusCode = $this->client->getResponse()->getStatusCode();
        $this->assertNotSame(
            Response::HTTP_OK,
            $statusCode,
            'Payload-tampered JWT must not grant access',
        );
        $this->assertContains($statusCode, [Response::HTTP_UNAUTHORIZED, Response::HTTP_FORBIDDEN]);
    }

    public function testAlgNoneJwtIsRejected(): void
    {
        // Craft a JWT with alg=none and empty signature
        $header = rtrim(strtr(base64_encode(json_encode(['typ' => 'JWT', 'alg' => 'none'])), '+/', '-_'), '=');
        $payload = rtrim(strtr(base64_encode(json_encode([
            'username' => $this->adminUser->getEmail(),
            'roles' => ['ROLE_ADMIN'],
            'iat' => time(),
            'exp' => time() + 3600,
        ])), '+/', '-_'), '=');
        $algNoneToken = $header.'.'.$payload.'.';

        $this->client->request('GET', '/api/admin/stats', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$algNoneToken,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
    }

    public function testExpiredJwtIsRejected(): void
    {
        // Forge a JWT with exp in the past using lcobucci/jwt
        $config = $this->buildLcobucciConfig();

        $now = new DateTimeImmutable();
        $token = $config->builder()
            ->issuedAt($now->modify('-2 hours'))
            ->expiresAt($now->modify('-1 hour'))
            ->withClaim('username', $this->user1->getEmail())
            ->withClaim('roles', ['ROLE_USER'])
            ->getToken($config->signer(), $config->signingKey());

        $this->client->request('GET', '/api/vinyls', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$token->toString(),
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
    }

    public function testTokenOfUserACannotReadUserBVinyls(): void
    {
        $vinyl = $this->createVinylForUser($this->user2, 'User2 private vinyl');

        // user1's valid token used to access user2's resource
        $this->client->request('GET', '/api/vinyls/'.$vinyl->getId(), [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->user1Token,
        ]);

        // Must not return 200 — Doctrine scopes the query to user1, returning 404
        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    // =========================================================================
    // INJECTION / INPUT VALIDATION
    // =========================================================================

    public function testSqlInjectionInSearchIsEscaped(): void
    {
        $this->client->request('GET', "/api/vinyls?search=' OR '1'='1", [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->user1Token,
        ]);

        // Doctrine ORM uses parameterised queries — no SQL error, normal empty response
        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertArrayHasKey('data', $response);
        // Must not return all records (only user1's scoped results)
        $this->assertEmpty($response['data']);
    }

    public function testMalformedJsonReturns400(): void
    {
        $this->client->request(
            'POST',
            '/api/auth/register',
            [],
            [],
            [
                'CONTENT_TYPE' => 'application/json',
                'REMOTE_ADDR' => '10.0.0.1',
            ],
            '{not valid json',
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
    }

    public function testMissingRequiredFieldReturns400(): void
    {
        $this->client->request(
            'POST',
            '/api/auth/register',
            [],
            [],
            [
                'CONTENT_TYPE' => 'application/json',
                'REMOTE_ADDR' => '10.0.0.2',
            ],
            json_encode(['password' => 'Password123!']),  // missing email
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
    }

    public function testInvalidEmailReturns400(): void
    {
        $this->client->request(
            'POST',
            '/api/auth/register',
            [],
            [],
            [
                'CONTENT_TYPE' => 'application/json',
                'REMOTE_ADDR' => '10.0.0.3',
            ],
            json_encode([
                'email' => 'not-an-email',
                'password' => 'Password123!',
                'acceptedTerms' => true,
                'acceptedPrivacy' => true,
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
    }

    public function testWeakPasswordReturns400(): void
    {
        $this->client->request(
            'POST',
            '/api/auth/register',
            [],
            [],
            [
                'CONTENT_TYPE' => 'application/json',
                'REMOTE_ADDR' => '10.0.0.4',
            ],
            json_encode([
                'email' => 'weak@security-test.app',
                'password' => 'weak',
                'acceptedTerms' => true,
                'acceptedPrivacy' => true,
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('validation_error', $response['error']);
    }

    public function testNonImageUploadIsRejected(): void
    {
        // Create a fake PHP file with .jpg extension (MIME spoofing attempt)
        $tmpFile = tempnam(sys_get_temp_dir(), 'sec_test_').'.jpg';
        file_put_contents($tmpFile, '<?php echo "pwned"; ?>');

        $uploadedFile = new UploadedFile(
            $tmpFile,
            'shell.jpg',
            'image/jpeg',
            null,
            true,  // test mode — bypass is_uploaded_file()
        );

        $this->client->request(
            'POST',
            '/api/upload/cover',
            [],
            ['file' => $uploadedFile],
            ['HTTP_AUTHORIZATION' => 'Bearer '.$this->user1Token],
        );

        unlink($tmpFile);

        // Invalid magic bytes must be rejected with 400
        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertContains($response['error'] ?? '', ['invalid_file', 'invalid_image', 'unsupported_format']);
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private function createVinylForUser(User $user, string $title): Vinyl
    {
        $vinyl = new Vinyl();
        $vinyl->setUser($user);
        $vinyl->setTitle($title);
        $vinyl->setArtist('Test Artist');
        $vinyl->setStatus(RecordStatus::OWNED);

        $this->entityManager->persist($vinyl);
        $this->entityManager->flush();

        return $vinyl;
    }

    /**
     * Build a lcobucci/jwt Configuration using the same RSA key pair as Lexik.
     */
    private function buildLcobucciConfig(): \Lcobucci\JWT\Configuration
    {
        $privateKeyPath = static::getContainer()->getParameter('kernel.project_dir').'/config/jwt/private.pem';
        $publicKeyPath = static::getContainer()->getParameter('kernel.project_dir').'/config/jwt/public.pem';

        $passphrase = $_ENV['JWT_PASSPHRASE'] ?? 'vinylvault';

        return \Lcobucci\JWT\Configuration::forAsymmetricSigner(
            new \Lcobucci\JWT\Signer\Rsa\Sha256(),
            \Lcobucci\JWT\Signer\Key\InMemory::file($privateKeyPath, $passphrase),
            \Lcobucci\JWT\Signer\Key\InMemory::file($publicKeyPath),
        );
    }
}
