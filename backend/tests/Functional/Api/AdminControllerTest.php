<?php

declare(strict_types=1);

namespace App\Tests\Functional\Api;

use App\Entity\SubscriptionPlan;
use App\Entity\User;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Functional test suite for AdminController.
 * Covers: user list, profile update, delete, subscription plans CRUD, stats.
 * 401/403 role checks are handled by SecurityTest.
 */
final class AdminControllerTest extends WebTestCase
{
    private KernelBrowser $client;

    private EntityManagerInterface $entityManager;

    private User $admin;

    private string $adminJwt;

    protected function setUp(): void
    {
        $this->client = static::createClient();
        $container = static::getContainer();
        $this->entityManager = $container->get(EntityManagerInterface::class);

        $connection = $this->entityManager->getConnection();
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=0');
        $connection->executeStatement('TRUNCATE TABLE ticket_reply');
        $connection->executeStatement('TRUNCATE TABLE support_ticket');
        $connection->executeStatement('TRUNCATE TABLE audit_log');
        $connection->executeStatement('TRUNCATE TABLE refresh_token');
        $connection->executeStatement('TRUNCATE TABLE blind_test_round');
        $connection->executeStatement('TRUNCATE TABLE blind_test_creation_log');
        $connection->executeStatement('TRUNCATE TABLE blind_test');
        $connection->executeStatement('TRUNCATE TABLE track');
        $connection->executeStatement('TRUNCATE TABLE vinyl');
        $connection->executeStatement('TRUNCATE TABLE share_link');
        $connection->executeStatement('TRUNCATE TABLE subscription_plan');
        $connection->executeStatement('TRUNCATE TABLE `user`');
        $connection->executeStatement('SET FOREIGN_KEY_CHECKS=1');

        $this->admin = $this->createAdmin('admin@admin-test.app');
        $this->adminJwt = $container->get(JWTTokenManagerInterface::class)->create($this->admin);
    }

    // =========================================================================
    // ADMIN STATS
    // =========================================================================

    public function testGetStatsReturnsAggregateData(): void
    {
        $this->client->request('GET', '/api/admin/stats', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        // AdminStatsService returns stats; we just verify the structure
        $this->assertIsArray($response);
    }

    public function testPrivateDeezerBetaCanBeSwitchedOffByTheSameAdmin(): void
    {
        $otherAdmin = $this->createAdmin('other@admin-test.app');
        $otherToken = static::getContainer()->get(JWTTokenManagerInterface::class)->create($otherAdmin);
        $headers = ['HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt, 'CONTENT_TYPE' => 'application/json'];

        $this->client->request('GET', '/api/auth/me', [], [], $headers);
        $this->assertFalse(json_decode($this->client->getResponse()->getContent(), true)['privateDeezerBetaEnabled']);

        $this->client->request('PATCH', '/api/admin/music-status/deezer-beta', [], [], $headers, '{"enabled":true}');
        $this->assertResponseIsSuccessful();
        $this->assertTrue(json_decode($this->client->getResponse()->getContent(), true)['enabled']);

        $this->client->request('GET', '/api/auth/me', [], [], $headers);
        $this->assertTrue(json_decode($this->client->getResponse()->getContent(), true)['privateDeezerBetaEnabled']);

        $this->client->request('GET', '/api/auth/me', [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$otherToken]);
        $this->assertFalse(json_decode($this->client->getResponse()->getContent(), true)['privateDeezerBetaEnabled']);

        $this->client->request('PATCH', '/api/admin/music-status/deezer-beta', [], [], $headers, '{"enabled":false}');
        $this->assertResponseIsSuccessful();
        $this->assertFalse(json_decode($this->client->getResponse()->getContent(), true)['enabled']);

        $this->client->request('GET', '/api/auth/me', [], [], $headers);
        $this->assertFalse(json_decode($this->client->getResponse()->getContent(), true)['privateDeezerBetaEnabled']);
    }

    public function testPrivateDeezerBetaRejectsNonAdmins(): void
    {
        $user = $this->createUser('listener@admin-test.app');
        $jwt = static::getContainer()->get(JWTTokenManagerInterface::class)->create($user);

        $this->client->request('PATCH', '/api/admin/music-status/deezer-beta', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$jwt,
            'CONTENT_TYPE' => 'application/json',
        ], '{"enabled":true}');

        $this->assertResponseStatusCodeSame(Response::HTTP_FORBIDDEN);
    }

    // =========================================================================
    // USER LISTING
    // =========================================================================

    public function testListUsersReturnsAllUsers(): void
    {
        $this->createUser('user1@admin-test.app');
        $this->createUser('user2@admin-test.app');

        $this->client->request('GET', '/api/admin/users', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertArrayHasKey('users', $response);
        // 2 created users + 1 admin = 3 total
        $this->assertCount(3, $response['users']);
    }

    // =========================================================================
    // USER PROFILE UPDATE
    // =========================================================================

    public function testUpdateUserProfileUpdatesDisplayName(): void
    {
        $user = $this->createUser('profile@admin-test.app');

        $this->client->request(
            'PUT',
            '/api/admin/users/'.$user->getId().'/profile',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'displayName' => 'New Display Name',
            ]),
        );

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('New Display Name', $response['displayName']);
        $this->assertSame('profile@admin-test.app', $response['email']);
    }

    public function testUpdateUserProfileValidatesEmail(): void
    {
        $user = $this->createUser('validemail@admin-test.app');

        $this->client->request(
            'PUT',
            '/api/admin/users/'.$user->getId().'/profile',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'email' => 'not-a-valid-email',
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_UNPROCESSABLE_ENTITY);
    }

    public function testUpdateUserProfileReturns404ForUnknownUser(): void
    {
        $this->client->request(
            'PUT',
            '/api/admin/users/999999/profile',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode(['displayName' => 'Test']),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_NOT_FOUND);
    }

    // =========================================================================
    // USER DELETION
    // =========================================================================

    public function testDeleteUserRemovesUser(): void
    {
        $user = $this->createUser('todelete@admin-test.app');
        $userId = $user->getId();

        $this->client->request('DELETE', '/api/admin/users/'.$userId, [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NO_CONTENT);

        // Verify user no longer in list
        $this->entityManager->clear();
        $deletedUser = $this->entityManager->getRepository(User::class)->find($userId);
        $this->assertNull($deletedUser);
    }

    public function testDeleteUserForbidsAdminFromDeletingThemselves(): void
    {
        $this->client->request('DELETE', '/api/admin/users/'.$this->admin->getId(), [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_FORBIDDEN);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('forbidden', $response['error']);
    }

    // =========================================================================
    // SUBSCRIPTION PLANS
    // =========================================================================

    public function testListPlansReturnsEmptyWhenNone(): void
    {
        $this->client->request('GET', '/api/admin/subscription-plans', [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
        ]);

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertArrayHasKey('plans', $response);
    }

    public function testCreatePlanWithValidData(): void
    {
        $this->client->request(
            'POST',
            '/api/admin/subscription-plans',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'slug' => 'test-plan',
                'name' => 'Test Plan',
                'description' => 'A test plan',
                'collectionLimit' => 100,
                'wishlistLimit' => 50,
                'shareLinkLimit' => 10,
                'features' => ['feature_a', 'feature_b'],
                'isPublic' => true,
                'isActive' => true,
                'sortOrder' => 1,
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_CREATED);
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertSame('test-plan', $response['slug']);
        $this->assertSame('Test Plan', $response['name']);
    }

    public function testCreatePlanFailsWithDuplicateSlug(): void
    {
        $this->createPlan('existing-slug', 'Existing Plan');

        $this->client->request(
            'POST',
            '/api/admin/subscription-plans',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'slug' => 'existing-slug',
                'name' => 'Another Plan',
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_CONFLICT);
        $response = json_decode($this->client->getResponse()->getContent(), true);
        $this->assertSame('slug_exists', $response['error']);
    }

    public function testCreatePlanValidatesDescriptionLength(): void
    {
        $this->client->request(
            'POST',
            '/api/admin/subscription-plans',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'slug' => 'long-desc-plan',
                'name' => 'Long Description Plan',
                'description' => str_repeat('x', 5001),
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_UNPROCESSABLE_ENTITY);
    }

    public function testCreatePlanValidatesFeaturesCount(): void
    {
        $this->client->request(
            'POST',
            '/api/admin/subscription-plans',
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
                'CONTENT_TYPE' => 'application/json',
            ],
            json_encode([
                'slug' => 'many-features-plan',
                'name' => 'Many Features Plan',
                'features' => array_fill(0, 51, 'feature'),
            ]),
        );

        $this->assertResponseStatusCodeSame(Response::HTTP_UNPROCESSABLE_ENTITY);
    }

    public function testDeletePlanRemovesPlan(): void
    {
        $plan = $this->createPlan('plan-to-delete', 'Plan To Delete');
        $planId = $plan->getId();

        $this->client->request('DELETE', '/api/admin/subscription-plans/'.$planId, [], [], [
            'HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt,
        ]);

        $this->assertResponseStatusCodeSame(Response::HTTP_NO_CONTENT);

        $this->entityManager->clear();
        $deleted = $this->entityManager->getRepository(SubscriptionPlan::class)->find($planId);
        $this->assertNull($deleted);
    }

    // =========================================================================
    // IMPERSONATE
    // =========================================================================

    public function testImpersonateUserReturnsTokenForTargetUser(): void
    {
        $user = $this->createUser('victim@admin-test.app');

        $this->client->request(
            'POST',
            '/api/admin/users/'.$user->getId().'/impersonate',
            [],
            [],
            ['HTTP_AUTHORIZATION' => 'Bearer '.$this->adminJwt],
        );

        $this->assertResponseIsSuccessful();
        $response = json_decode($this->client->getResponse()->getContent(), true);

        $this->assertArrayHasKey('token', $response);
        $this->assertArrayHasKey('user', $response);
        $this->assertSame($user->getId(), $response['user']['id']);
        $this->assertSame($this->admin->getId(), $response['impersonated_by']);
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private function createAdmin(string $email): User
    {
        $container = static::getContainer();
        $hasher = $container->get(UserPasswordHasherInterface::class);

        $user = new User();
        $user->setEmail($email);
        $user->setPassword($hasher->hashPassword($user, 'AdminPass123!'));
        $user->setRoles(['ROLE_ADMIN']);
        $user->setAcceptedTermsAt(new DateTimeImmutable());
        $user->setAcceptedPrivacyAt(new DateTimeImmutable());

        $this->entityManager->persist($user);
        $this->entityManager->flush();

        return $user;
    }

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

    private function createPlan(string $slug, string $name): SubscriptionPlan
    {
        $plan = new SubscriptionPlan();
        $plan->setSlug($slug);
        $plan->setName($name);

        $this->entityManager->persist($plan);
        $this->entityManager->flush();

        return $plan;
    }
}
