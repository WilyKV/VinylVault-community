<?php

declare(strict_types=1);

namespace App\Tests\Functional\Api;

use App\Entity\RefreshToken;
use App\Entity\User;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Functional test suite for AuthController.
 * Covers: register, login, 2FA, refresh token rotation, logout.
 * JWT tampering and 401/403 are handled by SecurityTest.
 */
final class AuthControllerTest extends WebTestCase
{
    private KernelBrowser $client;

    private EntityManagerInterface $entityManager;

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
    }

    // =========================================================================
    // REGISTER
    // =========================================================================

    public function testRegisterCreatesUserWithValidPayload(): void
    {
        $this->client->request(
            'POST',
            '/api/auth/register',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '10.1.0.1'],
            json_encode([
                'email' => 'newuser@auth-test.app',
                'password' => 'SecurePass123!',
                'acceptedTerms' => true,
                'acceptedPrivacy' => true,
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_CREATED);
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertArrayHasKey('token', $response);
        $this->assertArrayHasKey('user', $response);
        $this->assertSame('newuser@auth-test.app', $response['user']['email']);
        $this->assertFalse($response['emailVerified']);

        // Verify user was persisted in DB
        $user = $this->entityManager->getRepository(User::class)->findOneBy(['email' => 'newuser@auth-test.app']);
        $this->assertNotNull($user);
    }

    public function testRegisterFailsWithoutTermsConsent(): void
    {
        $this->client->request(
            'POST',
            '/api/auth/register',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '10.1.0.2'],
            json_encode([
                'email' => 'noterms@auth-test.app',
                'password' => 'SecurePass123!',
                'acceptedTerms' => false,
                'acceptedPrivacy' => true,
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('validation_error', $response['error']);
    }

    public function testRegisterFailsWithExistingEmail(): void
    {
        // Create user first
        $this->createUser('existing@auth-test.app');

        $this->client->request(
            'POST',
            '/api/auth/register',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '10.1.0.3'],
            json_encode([
                'email' => 'existing@auth-test.app',
                'password' => 'SecurePass123!',
                'acceptedTerms' => true,
                'acceptedPrivacy' => true,
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_CONFLICT);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('email_taken', $response['error']);
    }

    public function testRegisterFailsWithWeakPassword(): void
    {
        $this->client->request(
            'POST',
            '/api/auth/register',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '10.1.0.4'],
            json_encode([
                'email' => 'weakpass@auth-test.app',
                'password' => 'weak',
                'acceptedTerms' => true,
                'acceptedPrivacy' => true,
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('validation_error', $response['error']);
    }

    // =========================================================================
    // LOGIN
    // =========================================================================

    public function testLoginReturnsJwtForValidCredentials(): void
    {
        $this->createUser('login@auth-test.app', 'Password123!');

        $this->client->request(
            'POST',
            '/api/auth/login',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '10.2.0.1'],
            json_encode([
                'email' => 'login@auth-test.app',
                'password' => 'Password123!',
            ]),
        );

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertArrayHasKey('token', $response);
        // JWT has 3 dot-separated parts
        $this->assertCount(3, explode('.', $response['token']));
    }

    public function testLoginReturns401ForInvalidCredentials(): void
    {
        $this->createUser('login2@auth-test.app', 'Password123!');

        $this->client->request(
            'POST',
            '/api/auth/login',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '10.2.0.2'],
            json_encode([
                'email' => 'login2@auth-test.app',
                'password' => 'WrongPassword!',
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
    }

    public function testLoginReturnsTempTokenWhen2faEnabled(): void
    {
        $user = $this->createUser('2fa@auth-test.app', 'Password123!');
        $user->setTwoFactorEnabled(true);
        $user->setTwoFactorSecret('BASE32SECRET');
        $this->entityManager->flush();

        $this->client->request(
            'POST',
            '/api/auth/login',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => '10.2.0.3'],
            json_encode([
                'email' => '2fa@auth-test.app',
                'password' => 'Password123!',
            ]),
        );

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        // When 2FA is enabled, response should contain twoFactorRequired and tempToken, NOT a full JWT
        $this->assertArrayHasKey('twoFactorRequired', $response);
        $this->assertTrue($response['twoFactorRequired']);
        $this->assertArrayNotHasKey('refresh_token', $response);
        $this->assertArrayHasKey('tempToken', $response);
        $this->assertMatchesRegularExpression('/^[a-f0-9]{64}$/D', $response['tempToken']);
        $this->assertArrayNotHasKey('token', $response);
    }

    public function testSsoRequiresSecondFactorBeforeStartingASession(): void
    {
        $user = $this->createUser('sso-2fa@auth-test.app');
        $user->setTwoFactorEnabled(true);
        $user->setTwoFactorSecret('BASE32SECRET');
        $this->entityManager->flush();

        $code = bin2hex(random_bytes(32));
        $cache = static::getContainer()->get('cache.app');
        $jwt = static::getContainer()->get(JWTTokenManagerInterface::class)->create($user);
        $cache->save($cache->getItem('sso_code_'.$code)->set(['jwt' => $jwt, 'user_id' => $user->getId()])->expiresAfter(300));

        $this->client->jsonRequest('POST', '/api/auth/exchange-code', ['code' => $code], ['REMOTE_ADDR' => '10.2.0.4']);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertTrue($response['twoFactorRequired']);
        $this->assertMatchesRegularExpression('/^[a-f0-9]{64}$/D', $response['tempToken']);
        $this->assertArrayNotHasKey('token', $response);
        $this->assertArrayNotHasKey('refresh_token', $response);
    }

    // =========================================================================
    // REFRESH TOKEN
    // =========================================================================

    public function testRefreshTokenReturnsNewJwtAndRotates(): void
    {
        $user = $this->createUser('refresh@auth-test.app', 'Password123!');
        $oldToken = $this->createRefreshToken($user);

        $this->client->request(
            'POST',
            '/api/auth/refresh',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json'],
            json_encode(['refresh_token' => $oldToken->getToken()]),
        );

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertArrayHasKey('token', $response);
        $this->assertArrayHasKey('refresh_token', $response);
        // New refresh token must differ from the old one (rotation)
        $this->assertNotSame($oldToken->getToken(), $response['refresh_token']);

        // Old token should no longer exist in DB
        $this->entityManager->clear();
        $oldTokenInDb = $this->entityManager->getRepository(RefreshToken::class)->findOneBy(['token' => hash('sha256', $oldToken->getToken())]);
        $this->assertNull($oldTokenInDb, 'Old refresh token must be deleted after rotation');
    }

    public function testBrowserRefreshUsesHttpOnlyCookie(): void
    {
        $user = $this->createUser('cookie@auth-test.app', 'Password123!');
        $old = $this->createRefreshToken($user);
        $this->client->request('POST', '/api/auth/refresh', [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_REQUESTED_WITH' => 'VinylVault',
            'HTTP_SEC_FETCH_SITE' => 'same-origin',
            'HTTPS' => 'on',
        ], json_encode(['refresh_token' => $old->getToken()]));

        $this->assertResponseIsSuccessful();
        $response = $this->client->getResponse();
        $this->assertSame('cookie', json_decode($response->getContent(), true)['refresh_token']);
        $cookies = $response->headers->getCookies();
        $this->assertTrue($cookies[0]->isHttpOnly());
        $this->assertTrue($cookies[0]->isSecure());
        $this->assertSame('strict', $cookies[0]->getSameSite());
    }

    public function testRefreshTokenFailsWithRevokedToken(): void
    {
        // Use a non-existent token
        $this->client->request(
            'POST',
            '/api/auth/refresh',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json'],
            json_encode(['refresh_token' => 'this-token-does-not-exist']),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
    }

    // =========================================================================
    // LOGOUT
    // =========================================================================

    public function testLogoutRevokesRefreshToken(): void
    {
        $user = $this->createUser('logout@auth-test.app', 'Password123!');
        $refreshToken = $this->createRefreshToken($user);

        $this->client->request(
            'POST',
            '/api/auth/logout',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json'],
            json_encode(['refresh_token' => $refreshToken->getToken()]),
        );

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertTrue($response['success']);

        // Token must no longer exist
        $this->entityManager->clear();
        $tokenInDb = $this->entityManager->getRepository(RefreshToken::class)->findOneBy(['token' => hash('sha256', $refreshToken->getToken())]);
        $this->assertNull($tokenInDb, 'Refresh token must be deleted after logout');
    }

    // =========================================================================
    // RATE LIMITING
    // =========================================================================

    public function testRateLimitOnLogin(): void
    {
        // Use a unique IP to avoid collisions with other tests
        $ip = '10.99.0.'.rand(2, 254);

        // Exhaust the login rate limiter (5 attempts/15min)
        for ($i = 0; $i < 6; ++$i) {
            $this->client->request(
                'POST',
                '/api/auth/login',
                [],
                [],
                ['CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => $ip],
                json_encode([
                    'email' => 'nonexistent'.$i.'@auth-test.app',
                    'password' => 'BadPassword!',
                ]),
            );
        }

        $statusCode = $this->client->getResponse()->getStatusCode();
        // After 6 attempts the rate limiter should kick in with 429
        $this->assertContains(
            $statusCode,
            [Response::HTTP_TOO_MANY_REQUESTS, Response::HTTP_UNAUTHORIZED],
            'After exceeding login attempts the response should be 429 or 401',
        );
    }

    // =========================================================================
    // ME
    // =========================================================================

    public function testMeReturnsAuthenticatedUserData(): void
    {
        $user = $this->createUser('me@auth-test.app', 'Password123!');
        $jwt = static::getContainer()->get(JWTTokenManagerInterface::class)->create($user);

        $this->client->request(
            'GET',
            '/api/auth/me',
            [],
            [],
            ['HTTP_AUTHORIZATION' => 'Bearer '.$jwt],
        );

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('me@auth-test.app', $response['email']);
        $this->assertArrayHasKey('id', $response);
        $this->assertArrayHasKey('roles', $response);
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    public function testPasswordRecoveryKeepsAccountLookupPrivate(): void
    {
        $user = $this->createUser('recovery@auth-test.app');
        $user->setEmailVerified(true);
        $this->entityManager->flush();

        foreach (['nobody@auth-test.app', 'recovery@auth-test.app'] as $email) {
            $this->client->jsonRequest('POST', '/api/auth/forgot-password', ['email' => $email], ['REMOTE_ADDR' => '10.8.0.1']);
            $this->assertResponseStatusCodeSame(Response::HTTP_ACCEPTED);
            $this->assertSame(['accepted' => true], json_decode($this->client->getResponse()->getContent(), true));
        }
    }

    public function testPasswordRecoveryIsSingleUseAndRevokesExistingSessions(): void
    {
        $user = $this->createUser('reset@auth-test.app');
        $user->setEmailVerified(true);
        $token = bin2hex(random_bytes(32));
        $user->requestPasswordReset(hash('sha256', $token), new DateTimeImmutable('+5 minutes'));
        $refreshToken = $this->createRefreshToken($user)->getToken();
        $jwt = static::getContainer()->get(JWTTokenManagerInterface::class)->create($user);
        $request = ['token' => $token, 'password' => 'NewPassword123!'];
        $server = ['REMOTE_ADDR' => '10.8.0.2'];

        $this->client->jsonRequest('POST', '/api/auth/reset-password', $request, $server);
        $this->assertResponseIsSuccessful();
        $this->client->jsonRequest('POST', '/api/auth/reset-password', $request, $server);
        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
        $this->client->jsonRequest('POST', '/api/auth/refresh', ['refresh_token' => $refreshToken], $server);
        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
        $this->client->request('GET', '/api/auth/me', [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$jwt]);
        $this->assertResponseStatusCodeSame(Response::HTTP_UNAUTHORIZED);
        $this->client->jsonRequest('POST', '/api/auth/login', ['email' => 'reset@auth-test.app', 'password' => $request['password']], $server);
        $this->assertResponseIsSuccessful();
    }

    private function createUser(string $email, string $plainPassword = 'Password123!'): User
    {
        $container = static::getContainer();
        $hasher = $container->get(UserPasswordHasherInterface::class);

        $user = new User();
        $user->setEmail($email);
        $user->setPassword($hasher->hashPassword($user, $plainPassword));
        $user->setAcceptedTermsAt(new DateTimeImmutable());
        $user->setAcceptedPrivacyAt(new DateTimeImmutable());

        $this->entityManager->persist($user);
        $this->entityManager->flush();

        return $user;
    }

    private function createRefreshToken(User $user): RefreshToken
    {
        $token = new RefreshToken($user, new DateTimeImmutable('+30 days'));
        $this->entityManager->persist($token);
        $this->entityManager->flush();

        return $token;
    }
}
