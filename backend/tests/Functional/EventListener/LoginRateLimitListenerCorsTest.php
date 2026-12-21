<?php

declare(strict_types=1);

namespace App\Tests\Functional\EventListener;

use App\Entity\User;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Functional test suite for LoginRateLimitListener — CORS headers on 429 responses.
 *
 * Bug: when the rate limiter triggers (6th login attempt), the listener calls
 * $event->setResponse(new JsonResponse(...)) on kernel.request, which short-circuits
 * the NelmioCorsBundle response listener. The 429 response therefore lacks the
 * Access-Control-Allow-Origin header, making the browser report a misleading CORS
 * error instead of the real "too many requests" message.
 *
 * These tests are written RED-first: they will fail until the listener is fixed to
 * attach CORS headers manually (or to delegate to the NelmioCors listener).
 */
final class LoginRateLimitListenerCorsTest extends WebTestCase
{
    private KernelBrowser $client;

    private EntityManagerInterface $entityManager;

    /**
     * Origin sent by the frontend dev server — must match CORS_ALLOW_ORIGIN regex.
     */
    private const ORIGIN = 'http://localhost:3400';

    /**
     * A dedicated IP range used only by this test class to avoid polluting the
     * shared rate-limiter state used by other functional tests.
     */
    private const BASE_IP = '10.200.0.';

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $container = static::getContainer();
        $this->entityManager = $container->get(EntityManagerInterface::class);

        // Truncate tables that may interfere with user creation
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

        // Clear the rate-limiter cache pool so each test starts from zero
        $rateLimiterPool = $container->get('cache.rate_limiter');
        $rateLimiterPool->clear();
    }

    // =========================================================================
    // CORS headers on rate-limited responses
    // =========================================================================

    /**
     * The 6th login attempt against the same IP must trigger a 429 response that
     * carries the Access-Control-Allow-Origin header so the browser can read the
     * JSON body instead of surfacing a CORS error.
     */
    public function testRateLimitedResponseContainsCorsAllowOriginHeader(): void
    {
        // Arrange — use a unique IP per test method to avoid cross-test contamination
        $ip = self::BASE_IP.'1';

        // Act — exhaust the 5-attempt limit then fire the 6th request
        for ($attempt = 1; $attempt <= 6; ++$attempt) {
            $this->client->request(
                'POST',
                '/api/auth/login',
                [],
                [],
                [
                    'CONTENT_TYPE' => 'application/json',
                    'HTTP_ORIGIN' => self::ORIGIN,
                    'REMOTE_ADDR' => $ip,
                ],
                json_encode([
                    'email' => 'ratelimit-cors@test.app',
                    'password' => 'WrongPassword!',
                ]),
            );
        }

        // Assert — the final response must be 429
        $this->assertResponseStatusCodeSame(
            Response::HTTP_TOO_MANY_REQUESTS,
            'The 6th login attempt must return HTTP 429.',
        );

        // Assert — the 429 must carry the CORS allow-origin header
        $this->assertResponseHasHeader(
            'Access-Control-Allow-Origin',
            'The 429 response must include Access-Control-Allow-Origin so browsers '.
            'can read the JSON body without a CORS error.',
        );

        $this->assertSame(
            self::ORIGIN,
            $this->client->getResponse()->headers->get('Access-Control-Allow-Origin'),
            'Access-Control-Allow-Origin must reflect the request Origin value.',
        );
    }

    /**
     * The 429 response should include the Vary: Origin header so caches and
     * browsers understand that the response varies per origin.
     */
    public function testRateLimitedResponseContainsVaryOriginHeader(): void
    {
        // Arrange
        $ip = self::BASE_IP.'2';

        // Act
        for ($attempt = 1; $attempt <= 6; ++$attempt) {
            $this->client->request(
                'POST',
                '/api/auth/login',
                [],
                [],
                [
                    'CONTENT_TYPE' => 'application/json',
                    'HTTP_ORIGIN' => self::ORIGIN,
                    'REMOTE_ADDR' => $ip,
                ],
                json_encode([
                    'email' => 'ratelimit-vary@test.app',
                    'password' => 'WrongPassword!',
                ]),
            );
        }

        // Assert
        $this->assertResponseStatusCodeSame(Response::HTTP_TOO_MANY_REQUESTS);
        $this->assertResponseHasHeader(
            'Vary',
            'The 429 response must include a Vary header.',
        );

        $vary = $this->client->getResponse()->headers->get('Vary');
        $this->assertStringContainsStringIgnoringCase(
            'Origin',
            (string) $vary,
            'The Vary header on a 429 response must include "Origin".',
        );
    }

    /**
     * The JSON body of the 429 response must contain a structured error payload
     * with a predictable key so the frontend can display a meaningful message.
     *
     * Expected shape: { "error": "rate_limit", "message": "<human-readable text>" }
     */
    public function testRateLimitedResponseBodyContainsStructuredErrorPayload(): void
    {
        // Arrange
        $ip = self::BASE_IP.'3';

        // Act
        for ($attempt = 1; $attempt <= 6; ++$attempt) {
            $this->client->request(
                'POST',
                '/api/auth/login',
                [],
                [],
                [
                    'CONTENT_TYPE' => 'application/json',
                    'HTTP_ORIGIN' => self::ORIGIN,
                    'REMOTE_ADDR' => $ip,
                ],
                json_encode([
                    'email' => 'ratelimit-body@test.app',
                    'password' => 'WrongPassword!',
                ]),
            );
        }

        // Assert
        $this->assertResponseStatusCodeSame(Response::HTTP_TOO_MANY_REQUESTS);

        $body = json_decode(
            $this->client->getResponse()->getContent(),
            true,
            512,
            \JSON_THROW_ON_ERROR,
        );

        $this->assertIsArray($body, 'The 429 response body must be valid JSON.');
        $this->assertArrayHasKey(
            'error',
            $body,
            'The 429 JSON body must contain an "error" key so the frontend can identify rate-limit errors.',
        );
        $this->assertSame(
            'rate_limit',
            $body['error'],
            'The "error" key must have the value "rate_limit" to allow frontend-side discrimination.',
        );
        $this->assertArrayHasKey(
            'message',
            $body,
            'The 429 JSON body must contain a "message" key with a human-readable explanation.',
        );
        $this->assertNotEmpty(
            $body['message'],
            'The "message" in the 429 response must not be empty.',
        );
    }

    /**
     * A preflight OPTIONS request to the login endpoint must be answered with
     * CORS headers even when the rate limiter is exhausted, so the browser
     * can complete the CORS handshake before reading the 429.
     */
    public function testPreflightRequestIsNotBlockedByRateLimiter(): void
    {
        // Arrange — exhaust the rate limiter for this IP
        $ip = self::BASE_IP.'4';
        for ($attempt = 1; $attempt <= 6; ++$attempt) {
            $this->client->request(
                'POST',
                '/api/auth/login',
                [],
                [],
                [
                    'CONTENT_TYPE' => 'application/json',
                    'HTTP_ORIGIN' => self::ORIGIN,
                    'REMOTE_ADDR' => $ip,
                ],
                json_encode(['email' => 'preflight@test.app', 'password' => 'WrongPassword!']),
            );
        }

        // Act — send a CORS preflight from the same IP
        $this->client->request(
            'OPTIONS',
            '/api/auth/login',
            [],
            [],
            [
                'HTTP_ORIGIN' => self::ORIGIN,
                'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
                'REMOTE_ADDR' => $ip,
            ],
        );

        // Assert — preflight must not return 429; it must return 200 or 204
        $status = $this->client->getResponse()->getStatusCode();
        $this->assertContains(
            $status,
            [Response::HTTP_OK, Response::HTTP_NO_CONTENT],
            'An OPTIONS preflight must not be blocked by the rate limiter.',
        );
    }

    // =========================================================================
    // Helpers
    // =========================================================================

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
}
