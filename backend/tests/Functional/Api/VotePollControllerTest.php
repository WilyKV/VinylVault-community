<?php

declare(strict_types=1);

namespace App\Tests\Functional\Api;

use App\Entity\User;
use App\Entity\Vinyl;
use App\Enum\RecordStatus;
use App\Enum\SubscriptionTier;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Functional test suite for VotePollController.
 * Covers: poll creation, listing, public vote, duplicate vote rejection, results.
 * JWT/401/403 are handled by SecurityTest.
 */
final class VotePollControllerTest extends WebTestCase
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
        $connection->executeStatement('TRUNCATE TABLE vote_entry');
        $connection->executeStatement('TRUNCATE TABLE vote_poll_vinyl');
        $connection->executeStatement('TRUNCATE TABLE vote_poll');
        $connection->executeStatement('TRUNCATE TABLE audit_log');
        $connection->executeStatement('TRUNCATE TABLE refresh_token');
        $connection->executeStatement('TRUNCATE TABLE blind_test_round');
        $connection->executeStatement('TRUNCATE TABLE blind_test_creation_log');
        $connection->executeStatement('TRUNCATE TABLE blind_test');
        $connection->executeStatement('TRUNCATE TABLE track');
        $connection->executeStatement('TRUNCATE TABLE vinyl');
        $connection->executeStatement('TRUNCATE TABLE share_link');
        $connection->executeStatement('TRUNCATE TABLE `user`');
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=1');
    }

    // =========================================================================
    // CREATE POLL
    // =========================================================================

    public function testCreatePollWithValidVinyls(): void
    {
        $user = $this->createPremiumUser('poll-create@vote-test.app');
        $jwt = $this->createJwt($user);

        $vinyl1 = $this->createWishlistVinyl($user, 'Album One', 'Artist One');
        $vinyl2 = $this->createWishlistVinyl($user, 'Album Two', 'Artist Two');

        $this->client->request(
            'POST',
            '/api/vote-polls',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'title' => 'My Test Poll',
                'description' => 'Which album should I buy next?',
                'vinylIds' => [$vinyl1->getId(), $vinyl2->getId()],
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_CREATED);
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertArrayHasKey('id', $response);
        $this->assertArrayHasKey('title', $response);
        $this->assertArrayHasKey('token', $response);
        $this->assertSame('My Test Poll', $response['title']);
    }

    public function testCreatePollRequiresMinTwoVinyls(): void
    {
        $user = $this->createPremiumUser('poll-min@vote-test.app');
        $jwt = $this->createJwt($user);

        $vinyl1 = $this->createWishlistVinyl($user, 'Album One', 'Artist One');

        $this->client->request(
            'POST',
            '/api/vote-polls',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'title' => 'Invalid Poll',
                'vinylIds' => [$vinyl1->getId()],
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('validation_error', $response['error']);
    }

    public function testCreatePollRequiresPremiumAccess(): void
    {
        // Free user cannot create vote polls
        $user = $this->createUser('poll-free@vote-test.app');
        $jwt = $this->createJwt($user);

        $vinyl1 = $this->createWishlistVinyl($user, 'Album One', 'Artist One');
        $vinyl2 = $this->createWishlistVinyl($user, 'Album Two', 'Artist Two');

        $this->client->request(
            'POST',
            '/api/vote-polls',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'title' => 'Unauthorized Poll',
                'vinylIds' => [$vinyl1->getId(), $vinyl2->getId()],
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_FORBIDDEN);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('feature_restricted', $response['error']);
    }

    // =========================================================================
    // LIST POLLS
    // =========================================================================

    public function testListUserPolls(): void
    {
        $user = $this->createPremiumUser('poll-list@vote-test.app');
        $jwt = $this->createJwt($user);

        // Create 2 polls via service
        $this->createPollDirectly($user, 'Poll One');
        $this->createPollDirectly($user, 'Poll Two');

        $this->client->request('GET', '/api/vote-polls', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertIsArray($response);
        $this->assertCount(2, $response);
    }

    public function testListPollsReturnsEmptyForNewUser(): void
    {
        $user = $this->createPremiumUser('poll-empty@vote-test.app');
        $jwt = $this->createJwt($user);

        $this->client->request('GET', '/api/vote-polls', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertIsArray($response);
        $this->assertEmpty($response);
    }

    // =========================================================================
    // SHOW POLL
    // =========================================================================

    public function testGetPollByIdReturnsConfig(): void
    {
        $user = $this->createPremiumUser('poll-show@vote-test.app');
        $jwt = $this->createJwt($user);

        $poll = $this->createPollDirectly($user, 'My Poll Config');

        $this->client->request('GET', '/api/vote-polls/'.$poll->getId(), [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('My Poll Config', $response['title']);
        $this->assertArrayHasKey('token', $response);
        $this->assertArrayHasKey('voteCounts', $response);
    }

    public function testGetPollByIdReturns404ForUnknownPoll(): void
    {
        $user = $this->createPremiumUser('poll-404@vote-test.app');
        $jwt = $this->createJwt($user);

        $this->client->request('GET', '/api/vote-polls/999999', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    // =========================================================================
    // PUBLIC VOTE
    // =========================================================================

    public function testPublicVoteViaTokenPersists(): void
    {
        $user = $this->createPremiumUser('poll-vote@vote-test.app');
        $poll = $this->createPollDirectly($user, 'Public Vote Poll');

        // Get vinyl from poll
        $pollVinyl = $poll->getPollVinyls()->first();
        $this->assertNotFalse($pollVinyl);
        $vinylId = $pollVinyl->getVinyl()->getId();
        $token = $poll->getToken();

        $this->client->request(
            'POST',
            '/api/vote-polls/public/'.$token.'/vote',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json'],
            json_encode([
                'vinylId' => $vinylId,
                'fingerprint' => 'test-fingerprint-unique-'.uniqid(),
            ]),
        );

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertArrayHasKey('voteCounts', $response);
        $this->assertGreaterThan(0, array_sum($response['voteCounts']));
    }

    public function testPublicVoteRejectsDuplicateFingerprint(): void
    {
        $user = $this->createPremiumUser('poll-dup@vote-test.app');
        $poll = $this->createPollDirectly($user, 'Duplicate Vote Poll');

        $pollVinyl = $poll->getPollVinyls()->first();
        $this->assertNotFalse($pollVinyl);
        $vinylId = $pollVinyl->getVinyl()->getId();
        $token = $poll->getToken();
        $fingerprint = 'duplicate-fingerprint-'.uniqid();

        // First vote - should succeed
        $this->client->request(
            'POST',
            '/api/vote-polls/public/'.$token.'/vote',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json'],
            json_encode(['vinylId' => $vinylId, 'fingerprint' => $fingerprint]),
        );
        $this->assertResponseIsSuccessful();

        // Second vote with same fingerprint - should fail
        $this->client->request(
            'POST',
            '/api/vote-polls/public/'.$token.'/vote',
            [],
            [],
            ['CONTENT_TYPE' => 'application/json'],
            json_encode(['vinylId' => $vinylId, 'fingerprint' => $fingerprint]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_BAD_REQUEST);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('vote_failed', $response['error']);
    }

    // =========================================================================
    // PUBLIC SHOW
    // =========================================================================

    public function testPublicShowPollByToken(): void
    {
        $user = $this->createPremiumUser('poll-public@vote-test.app');
        $poll = $this->createPollDirectly($user, 'Public Poll');

        $this->client->request('GET', '/api/vote-polls/public/'.$poll->getToken());

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('Public Poll', $response['title']);
    }

    // =========================================================================
    // DELETE POLL
    // =========================================================================

    public function testDeletePollRemovesPoll(): void
    {
        $user = $this->createPremiumUser('poll-delete@vote-test.app');
        $jwt = $this->createJwt($user);
        $poll = $this->createPollDirectly($user, 'Poll To Delete');
        $pollId = $poll->getId();

        $this->client->request('DELETE', '/api/vote-polls/'.$pollId, [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NO_CONTENT);

        // Verify poll no longer accessible
        $this->client->request('GET', '/api/vote-polls/'.$pollId, [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
        ]);
        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private function createUser(string $email): User
    {
        $container = static::getContainer();
        $hasher = $container->get(UserPasswordHasherInterface::class);

        $user = new User();
        $user->setEmail($email);
        $user->setPassword($hasher->hashPassword($user, 'Password123!'));
        $user->setAcceptedTermsAt(new DateTimeImmutable());
        $user->setAcceptedPrivacyAt(new DateTimeImmutable());

        $this->entityManager->persist($user);
        $this->entityManager->flush();

        return $user;
    }

    private function createPremiumUser(string $email): User
    {
        $user = $this->createUser($email);
        $user->setSubscriptionTier(SubscriptionTier::PREMIUM);
        $this->entityManager->flush();

        return $user;
    }

    private function createJwt(User $user): string
    {
        return static::getContainer()->get(JWTTokenManagerInterface::class)->create($user);
    }

    private function createWishlistVinyl(User $user, string $title, string $artist): Vinyl
    {
        $vinyl = new Vinyl();
        $vinyl->setUser($user);
        $vinyl->setTitle($title);
        $vinyl->setArtist($artist);
        $vinyl->setStatus(RecordStatus::WISHLIST);

        $this->entityManager->persist($vinyl);
        $this->entityManager->flush();

        return $vinyl;
    }

    /**
     * Create a poll directly in DB bypassing the subscription check for testing.
     * Creates 2 wishlist vinyls and a poll with them.
     */
    private function createPollDirectly(User $user, string $title): \App\Entity\VotePoll
    {
        $vinyl1 = $this->createWishlistVinyl($user, $title.' - Vinyl 1', 'Artist A');
        $vinyl2 = $this->createWishlistVinyl($user, $title.' - Vinyl 2', 'Artist B');

        $votePollService = static::getContainer()->get(\App\Service\VotePollService::class);

        return $votePollService->createPoll(
            $user,
            $title,
            null,
            [$vinyl1->getId(), $vinyl2->getId()],
        );
    }
}
