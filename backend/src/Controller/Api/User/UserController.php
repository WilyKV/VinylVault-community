<?php

declare(strict_types=1);

namespace App\Controller\Api\User;

use App\DTO\Request\ChangePasswordRequest;
use App\DTO\Request\UpdateUserPreferencesRequest;
use App\DTO\Response\UserPreferencesResponse;
use App\DTO\Response\UserResponse;
use App\Entity\User;
use App\Entity\UserPreferences;
use App\Repository\UserPreferencesRepository;
use App\Repository\VinylRepository;
use App\Service\AccountDeletionService;
use App\Service\AuditService;
use App\Service\UserService;
use DateTimeImmutable;
use DateTimeInterface;
use InvalidArgumentException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[Route('/api/user')]
final class UserController extends AbstractController
{
    public function __construct(
        private readonly UserService $userService,
        private readonly AccountDeletionService $accountDeletionService,
        private readonly AuditService $auditService,
        private readonly UserPreferencesRepository $preferencesRepository,
        private readonly VinylRepository $vinylRepository,
    ) {
    }

    #[Route('/profile', name: 'api_user_profile', methods: ['GET'])]
    public function profile(#[CurrentUser] User $user): JsonResponse
    {
        return $this->json(UserResponse::fromEntity($user));
    }

    #[Route('/password', name: 'api_user_change_password', methods: ['PUT'])]
    public function changePassword(
        #[MapRequestPayload] ChangePasswordRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        try {
            $this->userService->changePassword($user, $request);

            return $this->json([
                'success' => true,
                'message' => 'Password changed successfully',
            ]);
        } catch (InvalidArgumentException $e) {
            return $this->json([
                'error' => 'invalid_password',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    #[Route('/preferences', name: 'api_user_preferences_get', methods: ['GET'])]
    public function getPreferences(#[CurrentUser] User $user): JsonResponse
    {
        $prefs = $this->preferencesRepository->findOneBy(['user' => $user]);

        if (null === $prefs) {
            $prefs = new UserPreferences();
            $prefs->setUser($user);
            $this->preferencesRepository->save($prefs, true);
        }

        return $this->json(UserPreferencesResponse::fromEntity($prefs));
    }

    #[Route('/preferences', name: 'api_user_preferences_update', methods: ['PUT'])]
    public function updatePreferences(
        #[MapRequestPayload] UpdateUserPreferencesRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $prefs = $this->preferencesRepository->findOneBy(['user' => $user]);

        if (null === $prefs) {
            $prefs = new UserPreferences();
            $prefs->setUser($user);
        }

        if (null !== $request->notificationPushEnabled) {
            $prefs->setNotificationPushEnabled($request->notificationPushEnabled);
        }
        if (null !== $request->notificationEmailEnabled) {
            $prefs->setNotificationEmailEnabled($request->notificationEmailEnabled);
        }
        if (null !== $request->notifyNewFeatures) {
            $prefs->setNotifyNewFeatures($request->notifyNewFeatures);
        }
        if (null !== $request->notifyPromotions) {
            $prefs->setNotifyPromotions($request->notifyPromotions);
        }
        if (null !== $request->notifyAccountActivity) {
            $prefs->setNotifyAccountActivity($request->notifyAccountActivity);
        }
        if (null !== $request->notifyCommunityUpdates) {
            $prefs->setNotifyCommunityUpdates($request->notifyCommunityUpdates);
        }
        if (null !== $request->cookieAnalytics) {
            $prefs->setCookieAnalytics($request->cookieAnalytics);
        }
        if (null !== $request->cookieMarketing) {
            $prefs->setCookieMarketing($request->cookieMarketing);
        }

        $this->preferencesRepository->save($prefs, true);

        return $this->json(UserPreferencesResponse::fromEntity($prefs));
    }

    #[Route('/export-data', name: 'api_user_export_data', methods: ['GET'])]
    public function exportData(#[CurrentUser] User $user): JsonResponse
    {
        $vinyls = $this->vinylRepository->findBy(['user' => $user]);
        $prefs = $this->preferencesRepository->findOneBy(['user' => $user]);

        $export = [
            'exportedAt' => (new DateTimeImmutable())->format(DateTimeInterface::ATOM),
            'profile' => [
                'id' => $user->getId(),
                'email' => $user->getEmail(),
                'displayName' => $user->getDisplayName(),
                'firstName' => $user->getFirstName(),
                'lastName' => $user->getLastName(),
                'createdAt' => $user->getCreatedAt()->format(DateTimeInterface::ATOM),
                'subscriptionTier' => $user->getSubscriptionTier(),
                'twoFactorEnabled' => $user->isTwoFactorEnabled(),
                'acceptedTermsAt' => $user->getAcceptedTermsAt()?->format(DateTimeInterface::ATOM),
                'acceptedPrivacyAt' => $user->getAcceptedPrivacyAt()?->format(DateTimeInterface::ATOM),
            ],
            'vinyls' => array_map(static fn ($v) => [
                'title' => $v->getTitle(),
                'artist' => $v->getArtist(),
                'year' => $v->getYear(),
                'label' => $v->getLabel(),
                'genre' => $v->getGenre(),
                'status' => $v->getStatus()?->value,
                'condition' => $v->getCondition()?->value,
                'rating' => $v->getRating(),
                'notes' => $v->getNotes(),
                'paidPrice' => $v->getPaidPrice(),
                'addedAt' => $v->getCreatedAt()->format(DateTimeInterface::ATOM),
            ], $vinyls),
            'preferences' => null !== $prefs ? [
                'cookieAnalytics' => $prefs->isCookieAnalytics(),
                'cookieMarketing' => $prefs->isCookieMarketing(),
                'notificationPushEnabled' => $prefs->isNotificationPushEnabled(),
                'notificationEmailEnabled' => $prefs->isNotificationEmailEnabled(),
            ] : null,
        ];

        $this->auditService->log($user, 'user.data_export', ['user_id' => $user->getId()]);

        return $this->json($export);
    }

    #[Route('/account', name: 'api_user_delete_account', methods: ['DELETE'])]
    public function deleteAccount(#[CurrentUser] User $user): JsonResponse
    {
        $this->auditService->log($user, 'user.account_deletion_requested', [
            'user_id' => $user->getId(),
            'email' => $user->getEmail(),
        ]);

        $this->accountDeletionService->requestDeletion($user);

        return $this->json(['message' => 'Account deletion processed.']);
    }
}
