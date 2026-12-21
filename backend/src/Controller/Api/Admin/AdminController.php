<?php

declare(strict_types=1);

namespace App\Controller\Api\Admin;

use App\DTO\Request\CreatePlanRequest;
use App\DTO\Request\CreateUserRequest;
use App\DTO\Request\ReplyTicketRequest;
use App\DTO\Request\UpdateCustomLimitsRequest;
use App\DTO\Request\UpdatePlanRequest;
use App\DTO\Request\UpdateTicketStatusRequest;
use App\DTO\Request\UpdateUserProfileRequest;
use App\DTO\Request\UpdateUserSubscriptionRequest;
use App\DTO\Response\AuditLogResponse;
use App\DTO\Response\SubscriptionPlanResponse;
use App\DTO\Response\TicketReplyResponse;
use App\DTO\Response\TicketResponse;
use App\DTO\Response\UserResponse;
use App\Entity\BlindTestPlaylist;
use App\Entity\SubscriptionPlan;
use App\Entity\TicketReply;
use App\Entity\User;
use App\Enum\SubscriptionTier;
use App\Repository\AuditLogRepository;
use App\Repository\BlindTestPlaylistRepository;
use App\Repository\SubscriptionPlanRepository;
use App\Repository\SupportTicketRepository;
use App\Repository\TicketReplyRepository;
use App\Repository\UserRepository;
use App\Service\AdminStatsService;
use App\Service\AuditService;
use App\Service\InstanceAccess;
use App\Service\UserService;
use DateTime;
use Doctrine\ORM\EntityManagerInterface;
use InvalidArgumentException;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/admin')]
#[IsGranted('ROLE_ADMIN', message: 'Access denied. Admin only.')]
final class AdminController extends AbstractController
{
    public function __construct(
        private readonly UserService $userService,
        private readonly AuditService $auditService,
        private readonly AuditLogRepository $auditLogRepository,
        private readonly UserRepository $userRepository,
        private readonly SubscriptionPlanRepository $planRepository,
        private readonly SupportTicketRepository $ticketRepository,
        private readonly TicketReplyRepository $ticketReplyRepository,
        private readonly BlindTestPlaylistRepository $playlistRepository,
        private readonly EntityManagerInterface $entityManager,
        private readonly JWTTokenManagerInterface $jwtManager,
        private readonly AdminStatsService $adminStatsService,
    ) {
    }

    #[Route('/users', name: 'api_admin_users_list', methods: ['GET'])]
    public function listUsers(#[CurrentUser] User $admin): JsonResponse
    {
        $users = $this->userService->getAllUsers();

        return $this->json([
            'users' => array_map(
                static fn (User $user) => UserResponse::fromEntity($user),
                $users,
            ),
        ]);
    }

    #[Route('/users', name: 'api_admin_users_create', methods: ['POST'])]
    public function createUser(
        #[MapRequestPayload] CreateUserRequest $request,
        #[CurrentUser] User $admin,
    ): JsonResponse {
        try {
            $user = $this->userService->createUser($request);

            // Log audit
            $this->auditService->log($admin, 'admin.user_create', [
                'user_id' => $user->getId(),
                'email' => $user->getEmail(),
            ]);

            return $this->json(
                UserResponse::fromEntity($user),
                Response::HTTP_CREATED,
            );
        } catch (InvalidArgumentException $e) {
            return $this->json([
                'error' => 'user_exists',
                'message' => $e->getMessage(),
            ], Response::HTTP_CONFLICT);
        }
    }

    #[Route('/users/{id}/access', name: 'api_admin_users_access', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function setUserAccess(int $id, Request $request, #[CurrentUser] User $admin): JsonResponse
    {
        $data = json_decode($request->getContent(), true);
        if (!\is_bool($data['allowed'] ?? null)) {
            return $this->json(['error' => 'invalid_access'], Response::HTTP_BAD_REQUEST);
        }

        $user = $this->userRepository->find($id);
        if (!$user) {
            return $this->json(['error' => 'not_found'], Response::HTTP_NOT_FOUND);
        }
        if ($user->isAdmin()) {
            return $this->json(['error' => 'admin_access'], Response::HTTP_CONFLICT);
        }
        $allowed = $data['allowed'];
        if ($allowed !== \in_array(InstanceAccess::MEMBER_ROLE, $user->getRoles(), true)) {
            if ($allowed) {
                $user->addRole(InstanceAccess::MEMBER_ROLE);
            } else {
                $user->setRoles(array_values(array_diff($user->getRoles(), [InstanceAccess::MEMBER_ROLE])));
            }
            $user->revokeSessions();
            $this->entityManager->flush();
            $this->auditService->log($admin, 'admin.user_access', ['user_id' => $id, 'allowed' => $allowed]);
        }

        return $this->json(UserResponse::fromEntity($user));
    }

    #[Route('/users/{id}', name: 'api_admin_users_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function deleteUser(int $id, #[CurrentUser] User $currentUser): JsonResponse
    {
        $user = $this->userService->getUserById($id);

        if (null === $user) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'User not found',
            ], Response::HTTP_NOT_FOUND);
        }

        // Prevent admin from deleting themselves
        if ($user->getId() === $currentUser->getId()) {
            return $this->json([
                'error' => 'forbidden',
                'message' => 'Cannot delete your own account',
            ], Response::HTTP_FORBIDDEN);
        }

        // Capture info before deletion
        $userInfo = [
            'user_id' => $user->getId(),
            'email' => $user->getEmail(),
        ];

        $this->userService->deleteUser($user);

        // Log audit
        $this->auditService->log($currentUser, 'admin.user_delete', $userInfo);

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    #[Route('/users/{id}/subscription', name: 'api_admin_users_update_subscription', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function updateUserSubscription(
        int $id,
        #[MapRequestPayload] UpdateUserSubscriptionRequest $request,
        #[CurrentUser] User $admin,
    ): JsonResponse {
        $user = $this->userService->getUserById($id);

        if (null === $user) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'User not found',
            ], Response::HTTP_NOT_FOUND);
        }

        // Check if tier is a valid enum value or a valid plan slug
        $tierEnum = SubscriptionTier::tryFrom($request->tier);
        if (null !== $tierEnum) {
            $user->setSubscriptionTier($tierEnum);
        } else {
            // Custom plan slug - validate it exists
            $plan = $this->planRepository->findBySlug($request->tier);
            if (null === $plan) {
                return $this->json([
                    'error' => 'invalid_tier',
                    'message' => 'Plan introuvable: '.$request->tier,
                ], Response::HTTP_BAD_REQUEST);
            }
            $user->setSubscriptionTierRaw($request->tier);
        }

        if (null !== $request->customLabel) {
            $user->setCustomSubscriptionLabel($request->customLabel);
        }

        $this->userRepository->save($user, flush: true);

        // Log audit
        $this->auditService->log($admin, 'admin.user_subscription_update', [
            'user_id' => $user->getId(),
            'email' => $user->getEmail(),
            'new_tier' => $request->tier,
            'custom_label' => $request->customLabel,
        ]);

        return $this->json(UserResponse::fromEntity($user));
    }

    #[Route('/users/{id}/custom-limits', name: 'api_admin_users_update_custom_limits', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function updateCustomLimits(
        int $id,
        #[MapRequestPayload] UpdateCustomLimitsRequest $request,
        #[CurrentUser] User $admin,
    ): JsonResponse {
        $user = $this->userService->getUserById($id);

        if (null === $user) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'User not found',
            ], Response::HTTP_NOT_FOUND);
        }

        $user->setCustomCollectionLimit($request->collectionLimit);
        $user->setCustomWishlistLimit($request->wishlistLimit);
        $user->setCustomShareLinkLimit($request->shareLinkLimit);

        $this->userRepository->save($user, flush: true);

        // Log audit
        $this->auditService->log($admin, 'admin.user_custom_limits_update', [
            'user_id' => $user->getId(),
            'email' => $user->getEmail(),
            'collection_limit' => $request->collectionLimit,
            'wishlist_limit' => $request->wishlistLimit,
            'share_link_limit' => $request->shareLinkLimit,
        ]);

        return $this->json(UserResponse::fromEntity($user));
    }

    #[Route('/users/{id}/audit-logs', name: 'api_admin_users_audit_logs', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function getUserAuditLogs(
        int $id,
        Request $request,
        #[CurrentUser] User $admin,
    ): JsonResponse {
        $user = $this->userService->getUserById($id);

        if (null === $user) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'User not found',
            ], Response::HTTP_NOT_FOUND);
        }

        $page = (int) $request->query->get('page', 1);
        $limit = (int) $request->query->get('limit', 50);

        $paginator = $this->auditLogRepository->findFiltered(['user_id' => $id], $page, $limit);

        $logs = [];
        foreach ($paginator as $log) {
            $logs[] = AuditLogResponse::fromEntity($log);
        }

        return $this->json([
            'logs' => $logs,
            'total' => \count($paginator),
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    #[Route('/audit-logs/actions', name: 'api_admin_audit_logs_actions', methods: ['GET'])]
    public function getAuditLogActions(): JsonResponse
    {
        $actions = $this->auditLogRepository->getDistinctActions();

        return $this->json(['actions' => $actions]);
    }

    #[Route('/audit-logs', name: 'api_admin_audit_logs', methods: ['GET'])]
    public function getAuditLogs(Request $request, #[CurrentUser] User $admin): JsonResponse
    {
        $page = (int) $request->query->get('page', 1);
        $limit = (int) $request->query->get('limit', 50);

        $filters = [];
        if ($request->query->has('user_id')) {
            $filters['user_id'] = (int) $request->query->get('user_id');
        }
        if ($request->query->has('action')) {
            $filters['action'] = $request->query->get('action');
        }
        if ($request->query->has('date_from')) {
            $filters['date_from'] = new DateTime($request->query->get('date_from'));
        }
        if ($request->query->has('date_to')) {
            $filters['date_to'] = new DateTime($request->query->get('date_to'));
        }

        $paginator = $this->auditLogRepository->findFiltered($filters, $page, $limit);

        $logs = [];
        foreach ($paginator as $log) {
            $logs[] = AuditLogResponse::fromEntity($log);
        }

        return $this->json([
            'logs' => $logs,
            'total' => \count($paginator),
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    #[Route('/tickets', name: 'api_admin_tickets_list', methods: ['GET'])]
    public function getTickets(Request $request, #[CurrentUser] User $admin): JsonResponse
    {
        $page = (int) $request->query->get('page', 1);
        $limit = (int) $request->query->get('limit', 50);

        $filters = [];
        if ($request->query->has('user_id')) {
            $filters['user_id'] = (int) $request->query->get('user_id');
        }
        if ($request->query->has('status')) {
            $filters['status'] = $request->query->get('status');
        }
        if ($request->query->has('category')) {
            $filters['category'] = $request->query->get('category');
        }

        $paginator = $this->ticketRepository->findFiltered($filters, $page, $limit);

        $tickets = [];
        foreach ($paginator as $ticket) {
            $tickets[] = TicketResponse::fromEntity($ticket);
        }

        return $this->json([
            'tickets' => $tickets,
            'total' => \count($paginator),
            'page' => $page,
            'limit' => $limit,
        ]);
    }

    #[Route('/tickets/{id}', name: 'api_admin_tickets_show', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function getTicket(int $id, #[CurrentUser] User $admin): JsonResponse
    {
        $ticket = $this->ticketRepository->find($id);

        if (null === $ticket) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Ticket not found',
            ], Response::HTTP_NOT_FOUND);
        }

        return $this->json(TicketResponse::fromEntity($ticket));
    }

    #[Route('/tickets/{id}/reply', name: 'api_admin_tickets_reply', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function replyToTicket(
        int $id,
        #[MapRequestPayload] ReplyTicketRequest $request,
        #[CurrentUser] User $admin,
    ): JsonResponse {
        $ticket = $this->ticketRepository->find($id);

        if (null === $ticket) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Ticket not found',
            ], Response::HTTP_NOT_FOUND);
        }

        $reply = new TicketReply();
        $reply->setTicket($ticket);
        $reply->setAuthor($admin);
        $reply->setMessage($request->message);
        $reply->setIsAdminReply(true);

        $this->ticketReplyRepository->save($reply, flush: true);

        // Log audit
        $this->auditService->log($admin, 'admin.ticket_reply', [
            'ticket_id' => $ticket->getId(),
            'reply_id' => $reply->getId(),
        ]);

        return $this->json(
            TicketReplyResponse::fromEntity($reply),
            Response::HTTP_CREATED,
        );
    }

    #[Route('/tickets/{id}/status', name: 'api_admin_tickets_update_status', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function updateTicketStatus(
        int $id,
        #[MapRequestPayload] UpdateTicketStatusRequest $request,
        #[CurrentUser] User $admin,
    ): JsonResponse {
        $ticket = $this->ticketRepository->find($id);

        if (null === $ticket) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Ticket not found',
            ], Response::HTTP_NOT_FOUND);
        }

        $oldStatus = $ticket->getStatus();
        $ticket->setStatus($request->status);

        $this->ticketRepository->save($ticket, flush: true);

        // Log audit
        $this->auditService->log($admin, 'admin.ticket_status_update', [
            'ticket_id' => $ticket->getId(),
            'old_status' => $oldStatus,
            'new_status' => $request->status,
        ]);

        return $this->json(TicketResponse::fromEntity($ticket));
    }

    #[Route('/users/{id}/impersonate', name: 'api_admin_users_impersonate', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function impersonateUser(int $id, #[CurrentUser] User $admin): JsonResponse
    {
        $user = $this->userService->getUserById($id);

        if (null === $user) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'User not found',
            ], Response::HTTP_NOT_FOUND);
        }

        // Prevent admin from impersonating themselves
        if ($user->getId() === $admin->getId()) {
            return $this->json([
                'error' => 'forbidden',
                'message' => 'Cannot impersonate yourself',
            ], Response::HTTP_FORBIDDEN);
        }

        // Generate JWT token for the target user with impersonation claim
        $token = $this->jwtManager->create($user);

        // Note: Lexik JWT doesn't support custom claims by default
        // We need to create a custom JWT with impersonated_by claim
        // For now, we'll use the standard token and the frontend will track impersonation state
        // TODO: Implement custom JWT with impersonated_by claim using JWTCreatedListener

        // Log audit
        $this->auditService->log($admin, 'admin.impersonate', [
            'impersonated_user_id' => $user->getId(),
            'impersonated_user_email' => $user->getEmail(),
        ]);

        return $this->json([
            'token' => $token,
            'user' => UserResponse::fromEntity($user),
            'impersonated_by' => $admin->getId(),
        ]);
    }

    // ───── Subscription Plans CRUD ─────

    #[Route('/subscription-plans', name: 'api_admin_plans_list', methods: ['GET'])]
    public function listPlans(): JsonResponse
    {
        $plans = $this->planRepository->findAllSorted();

        return $this->json([
            'plans' => array_map(
                static fn (SubscriptionPlan $plan) => SubscriptionPlanResponse::fromEntity($plan),
                $plans,
            ),
        ]);
    }

    #[Route('/subscription-plans', name: 'api_admin_plans_create', methods: ['POST'])]
    public function createPlan(
        #[MapRequestPayload] CreatePlanRequest $request,
        #[CurrentUser] User $admin,
    ): JsonResponse {
        // Check slug uniqueness
        if (null !== $this->planRepository->findBySlug($request->slug)) {
            return $this->json([
                'error' => 'slug_exists',
                'message' => 'Un plan avec ce slug existe deja',
            ], Response::HTTP_CONFLICT);
        }

        $plan = new SubscriptionPlan();
        $plan->setSlug($request->slug);
        $plan->setName($request->name);
        $plan->setDescription($request->description);
        $plan->setCollectionLimit($request->collectionLimit);
        $plan->setWishlistLimit($request->wishlistLimit);
        $plan->setShareLinkLimit($request->shareLinkLimit);
        $plan->setFeatures($request->features);
        $plan->setStripePriceId($request->stripePriceId);
        $plan->setIsPublic($request->isPublic);
        $plan->setIsActive($request->isActive);
        $plan->setPrice(null !== $request->price ? (string) $request->price : null);
        $plan->setSortOrder($request->sortOrder);
        $plan->setColor($request->color);
        $plan->setDiggerNotebookLimit($request->diggerNotebookLimit);
        $plan->setBlindTestWeeklyLimit($request->blindTestWeeklyLimit);
        $plan->setVotePollWeeklyLimit($request->votePollWeeklyLimit);
        $plan->setAiMonthlyBudgetCents($request->aiMonthlyBudgetCents);

        $this->planRepository->save($plan, true);

        $this->auditService->log($admin, 'admin.plan_create', [
            'plan_id' => $plan->getId(),
            'slug' => $plan->getSlug(),
        ]);

        return $this->json(
            SubscriptionPlanResponse::fromEntity($plan),
            Response::HTTP_CREATED,
        );
    }

    #[Route('/subscription-plans/{id}', name: 'api_admin_plans_update', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function updatePlan(
        int $id,
        #[MapRequestPayload] UpdatePlanRequest $request,
        #[CurrentUser] User $admin,
    ): JsonResponse {
        $plan = $this->planRepository->find($id);

        if (null === $plan) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Plan non trouve',
            ], Response::HTTP_NOT_FOUND);
        }

        if (null !== $request->name) {
            $plan->setName($request->name);
        }
        if (null !== $request->description) {
            $plan->setDescription($request->description);
        }
        if (null !== $request->collectionLimit) {
            $plan->setCollectionLimit($request->collectionLimit);
        }
        if (null !== $request->wishlistLimit) {
            $plan->setWishlistLimit($request->wishlistLimit);
        }
        if (null !== $request->shareLinkLimit) {
            $plan->setShareLinkLimit($request->shareLinkLimit);
        }
        if (null !== $request->features) {
            $plan->setFeatures($request->features);
        }
        if (null !== $request->stripePriceId) {
            $plan->setStripePriceId($request->stripePriceId);
        }
        if (null !== $request->isPublic) {
            $plan->setIsPublic($request->isPublic);
        }
        if (null !== $request->isActive) {
            $plan->setIsActive($request->isActive);
        }
        if (null !== $request->price) {
            $plan->setPrice((string) $request->price);
        }
        if (null !== $request->sortOrder) {
            $plan->setSortOrder($request->sortOrder);
        }
        if (null !== $request->color) {
            $plan->setColor($request->color);
        }
        if (null !== $request->diggerNotebookLimit) {
            $plan->setDiggerNotebookLimit($request->diggerNotebookLimit);
        }
        if (null !== $request->blindTestWeeklyLimit) {
            $plan->setBlindTestWeeklyLimit($request->blindTestWeeklyLimit);
        }
        if (null !== $request->votePollWeeklyLimit) {
            $plan->setVotePollWeeklyLimit($request->votePollWeeklyLimit);
        }
        if (null !== $request->aiMonthlyBudgetCents) {
            $plan->setAiMonthlyBudgetCents($request->aiMonthlyBudgetCents);
        }

        $this->planRepository->save($plan, true);

        $this->auditService->log($admin, 'admin.plan_update', [
            'plan_id' => $plan->getId(),
            'slug' => $plan->getSlug(),
        ]);

        return $this->json(SubscriptionPlanResponse::fromEntity($plan));
    }

    #[Route('/subscription-plans/{id}', name: 'api_admin_plans_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function deletePlan(int $id, #[CurrentUser] User $admin): JsonResponse
    {
        $plan = $this->planRepository->find($id);

        if (null === $plan) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Plan non trouve',
            ], Response::HTTP_NOT_FOUND);
        }

        $this->auditService->log($admin, 'admin.plan_delete', [
            'plan_id' => $plan->getId(),
            'slug' => $plan->getSlug(),
        ]);

        $this->planRepository->remove($plan, true);

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }

    // ───── Admin Stats ─────

    #[Route('/stats', name: 'api_admin_stats', methods: ['GET'])]
    public function getAdminStats(#[CurrentUser] User $admin): JsonResponse
    {
        return $this->json($this->adminStatsService->getStats());
    }

    // ───── User profile update ─────

    #[Route('/users/{id}/profile', name: 'api_admin_users_update_profile', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function updateUserProfile(
        int $id,
        #[MapRequestPayload] UpdateUserProfileRequest $profileRequest,
        #[CurrentUser] User $admin,
    ): JsonResponse {
        $user = $this->userService->getUserById($id);

        if (null === $user) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'User not found',
            ], Response::HTTP_NOT_FOUND);
        }

        $changes = [];

        if (null !== $profileRequest->displayName) {
            $user->setDisplayName($profileRequest->displayName);
            $changes[] = 'displayName';
        }
        if (null !== $profileRequest->email) {
            $user->setEmail($profileRequest->email);
            $changes[] = 'email';
        }

        $this->userRepository->save($user, flush: true);

        $this->auditService->log($admin, 'admin.user_profile_update', [
            'user_id' => $user->getId(),
            'changes' => $changes,
        ]);

        return $this->json(UserResponse::fromEntity($user));
    }

    // ──────── Blind Test Playlists ────────

    #[Route('/blind-test-playlists', name: 'api_admin_blind_test_playlists_list', methods: ['GET'])]
    public function listPlaylists(#[CurrentUser] User $admin): JsonResponse
    {
        $playlists = $this->playlistRepository->findBy([], ['createdAt' => 'DESC']);

        return $this->json(array_map(static fn (BlindTestPlaylist $p) => [
            'id' => $p->getId(),
            'name' => $p->getName(),
            'description' => $p->getDescription(),
            'coverUrl' => $p->getCoverUrl(),
            'tracks' => $p->getTracks(),
            'trackCount' => \count($p->getTracks()),
            'active' => $p->isActive(),
            'createdAt' => $p->getCreatedAt()->format('c'),
        ], $playlists));
    }

    #[Route('/blind-test-playlists', name: 'api_admin_blind_test_playlists_create', methods: ['POST'])]
    public function createPlaylist(Request $request, #[CurrentUser] User $admin): JsonResponse
    {
        $data = json_decode($request->getContent() ?: '{}', true);

        if (empty($data['name'])) {
            return $this->json(['error' => 'Le nom est requis'], Response::HTTP_BAD_REQUEST);
        }

        $playlist = new BlindTestPlaylist();
        $playlist->setName($data['name']);
        $playlist->setDescription($data['description'] ?? null);
        $playlist->setCoverUrl($data['coverUrl'] ?? null);
        $playlist->setTracks($data['tracks'] ?? []);
        $playlist->setActive($data['active'] ?? true);

        $this->entityManager->persist($playlist);
        $this->entityManager->flush();

        $this->auditService->log($admin, 'admin.playlist_create', [
            'playlist_id' => $playlist->getId(),
            'name' => $playlist->getName(),
        ]);

        return $this->json([
            'id' => $playlist->getId(),
            'name' => $playlist->getName(),
            'description' => $playlist->getDescription(),
            'coverUrl' => $playlist->getCoverUrl(),
            'tracks' => $playlist->getTracks(),
            'trackCount' => \count($playlist->getTracks()),
            'active' => $playlist->isActive(),
            'createdAt' => $playlist->getCreatedAt()->format('c'),
        ], Response::HTTP_CREATED);
    }

    #[Route('/blind-test-playlists/{id}', name: 'api_admin_blind_test_playlists_update', methods: ['PUT'])]
    public function updatePlaylist(int $id, Request $request, #[CurrentUser] User $admin): JsonResponse
    {
        $playlist = $this->playlistRepository->find($id);

        if (null === $playlist) {
            return $this->json(['error' => 'Playlist non trouvée'], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent() ?: '{}', true);

        if (isset($data['name'])) {
            $playlist->setName($data['name']);
        }
        if (\array_key_exists('description', $data)) {
            $playlist->setDescription($data['description']);
        }
        if (\array_key_exists('coverUrl', $data)) {
            $playlist->setCoverUrl($data['coverUrl']);
        }
        if (isset($data['tracks'])) {
            $playlist->setTracks($data['tracks']);
        }
        if (isset($data['active'])) {
            $playlist->setActive((bool) $data['active']);
        }

        $this->entityManager->flush();

        $this->auditService->log($admin, 'admin.playlist_update', [
            'playlist_id' => $playlist->getId(),
        ]);

        return $this->json([
            'id' => $playlist->getId(),
            'name' => $playlist->getName(),
            'description' => $playlist->getDescription(),
            'coverUrl' => $playlist->getCoverUrl(),
            'tracks' => $playlist->getTracks(),
            'trackCount' => \count($playlist->getTracks()),
            'active' => $playlist->isActive(),
            'createdAt' => $playlist->getCreatedAt()->format('c'),
        ]);
    }

    #[Route('/blind-test-playlists/{id}', name: 'api_admin_blind_test_playlists_delete', methods: ['DELETE'])]
    public function deletePlaylist(int $id, #[CurrentUser] User $admin): JsonResponse
    {
        $playlist = $this->playlistRepository->find($id);

        if (null === $playlist) {
            return $this->json(['error' => 'Playlist non trouvée'], Response::HTTP_NOT_FOUND);
        }

        $this->auditService->log($admin, 'admin.playlist_delete', [
            'playlist_id' => $playlist->getId(),
            'name' => $playlist->getName(),
        ]);

        $this->entityManager->remove($playlist);
        $this->entityManager->flush();

        return $this->json(null, Response::HTTP_NO_CONTENT);
    }
}
