<?php

declare(strict_types=1);

namespace App\Controller\Api\BlindTest;

use App\DTO\Request\AddPlayerRequest;
use App\DTO\Request\AddTeamRequest;
use App\DTO\Request\BlindTestScoreRequest;
use App\DTO\Request\CreateBlindTestRequest;
use App\DTO\Request\EditPlayerRequest;
use App\DTO\Request\JoinTeamPublicRequest;
use App\DTO\Request\MovePlayerRequest;
use App\DTO\Request\PlayerGuessRequest;
use App\DTO\Request\ReactionRequest;
use App\DTO\Request\UpdateAutoSettingsRequest;
use App\DTO\Request\UpdateBlindTestRequest;
use App\DTO\Request\UpdateTeamSettingsRequest;
use App\DTO\Response\BlindTestResponse;
use App\DTO\Response\VinylResponse;
use App\Entity\BlindTest;
use App\Entity\BlindTestCreationLog;
use App\Entity\User;
use App\Enum\BlindTestGameMode;
use App\Repository\BlindTestRepository;
use App\Service\BlindTestService;
use App\Service\SubscriptionService;
use Doctrine\ORM\EntityManagerInterface;
use JsonException;
use RuntimeException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Serializer\SerializerInterface;
use Symfony\Component\Validator\Validator\ValidatorInterface;

#[Route('/api/blind-tests')]
final class BlindTestController extends AbstractController
{
    public function __construct(
        private readonly BlindTestService $blindTestService,
        private readonly BlindTestRepository $blindTestRepository,
        private readonly SubscriptionService $subscriptionService,
        private readonly EntityManagerInterface $entityManager,
        private readonly SerializerInterface $serializer,
        private readonly ValidatorInterface $validator,
    ) {
    }

    /**
     * List all blind tests for the current user.
     */
    #[Route('', name: 'api_blind_test_list', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        $blindTests = $this->blindTestRepository->findByUser($user);

        $response = array_map(
            static fn ($blindTest) => BlindTestResponse::fromEntity($blindTest, false),
            $blindTests,
        );

        return $this->json($response);
    }

    /**
     * Get playable vinyls (with Deezer previews) for blind test creation.
     */
    #[Route('/playable-vinyls', name: 'api_blind_test_playable_vinyls', methods: ['GET'])]
    public function playableVinyls(#[CurrentUser] User $user): JsonResponse
    {
        $vinyls = $this->blindTestService->getPlayableVinyls($user);

        $response = array_map(
            static fn ($vinyl) => VinylResponse::fromEntity($vinyl, includeDeezer: true),
            $vinyls,
        );

        return $this->json($response);
    }

    /**
     * Get excluded vinyls (without Deezer previews) with reasons.
     */
    #[Route('/excluded-vinyls', name: 'api_blind_test_excluded_vinyls', methods: ['GET'])]
    public function excludedVinyls(#[CurrentUser] User $user): JsonResponse
    {
        $excluded = $this->blindTestService->getExcludedVinyls($user);

        $response = array_map(static fn ($item) => [
            'vinyl' => VinylResponse::fromEntity($item['vinyl']),
            'reason' => $item['reason'],
        ], $excluded);

        return $this->json($response);
    }

    /**
     * Get available playlists for blind test creation.
     */
    #[Route('/playlists', name: 'api_blind_test_playlists', methods: ['GET'])]
    public function playlists(): JsonResponse
    {
        $playlists = $this->entityManager->getRepository(\App\Entity\BlindTestPlaylist::class)
            ->findBy(['active' => true], ['name' => 'ASC']);

        return $this->json(array_map(static fn ($p) => [
            'id' => $p->getId(),
            'name' => $p->getName(),
            'description' => $p->getDescription(),
            'coverUrl' => $p->getCoverUrl(),
            'trackCount' => \count($p->getTracks()),
        ], $playlists));
    }

    /**
     * Create a new blind test (Premium feature).
     */
    #[Route('', name: 'api_blind_test_create', methods: ['POST'])]
    public function create(
        Request $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        // Check premium feature access
        if (!$this->subscriptionService->canAccessFeature($user, 'blind_test')) {
            return $this->json([
                'error' => 'feature_restricted',
                'message' => 'Cette fonctionnalité est réservée aux abonnés Premium.',
            ], Response::HTTP_FORBIDDEN);
        }

        // Check weekly limit
        if (!$this->subscriptionService->canCreateBlindTest($user)) {
            return $this->json([
                'error' => 'weekly_limit_reached',
                'message' => 'Vous avez atteint votre limite hebdomadaire de blind tests.',
            ], Response::HTTP_FORBIDDEN);
        }

        /** @var CreateBlindTestRequest $dto */
        $dto = $this->serializer->deserialize(
            $request->getContent(),
            CreateBlindTestRequest::class,
            'json',
        );

        $errors = $this->validator->validate($dto);
        if (\count($errors) > 0) {
            return $this->json([
                'error' => 'validation_error',
                'message' => (string) $errors->get(0)->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }

        try {
            $gameMode = BlindTestGameMode::tryFrom($dto->gameMode) ?? BlindTestGameMode::SHARED;

            $blindTest = $this->blindTestService->createBlindTest(
                $user,
                $dto->name,
                $dto->vinylIds,
                $dto->teams,
                $gameMode,
                $dto->timerSeconds,
                $dto->playlistId,
                $dto->players,
                $dto->revealDurationSeconds,
            );

            $creationLog = new BlindTestCreationLog();
            $creationLog->setUser($user);
            $this->entityManager->persist($creationLog);
            $this->entityManager->flush();

            return $this->json(
                BlindTestResponse::fromEntity($blindTest),
                Response::HTTP_CREATED,
            );
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'creation_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Get blind test details.
     */
    #[Route('/{id}', name: 'api_blind_test_show', methods: ['GET'])]
    public function show(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        // Refresh expired Deezer preview URL for current round
        if (!$blindTest->isFinished()) {
            $this->blindTestService->refreshCurrentRoundUrl($blindTest);
        }

        return $this->json(BlindTestResponse::fromEntity($blindTest));
    }

    /**
     * Start the blind test (move to round 1 without revealing).
     */
    #[Route('/{id}/start', name: 'api_blind_test_start', methods: ['PATCH'])]
    public function start(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        try {
            $blindTest = $this->blindTestService->startBlindTest($blindTest);
            $this->blindTestService->refreshCurrentRoundUrl($blindTest);

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'action_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Reveal the current round.
     */
    #[Route('/{id}/reveal', name: 'api_blind_test_reveal', methods: ['PATCH'])]
    public function reveal(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        try {
            $blindTest = $this->blindTestService->revealRound($blindTest);

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'action_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Score the current round for a team (does not advance round).
     */
    #[Route('/{id}/score', name: 'api_blind_test_score', methods: ['PATCH'])]
    public function score(
        int $id,
        Request $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        /** @var BlindTestScoreRequest $dto */
        $dto = $this->serializer->deserialize(
            $request->getContent(),
            BlindTestScoreRequest::class,
            'json',
        );

        $errors = $this->validator->validate($dto);
        if (\count($errors) > 0) {
            return $this->json([
                'error' => 'validation_error',
                'message' => (string) $errors->get(0)->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }

        try {
            $blindTest = $this->blindTestService->scoreRound(
                $blindTest,
                $dto->teamName,
                $dto->points,
            );

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'action_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Advance to the next round.
     */
    #[Route('/{id}/next', name: 'api_blind_test_next', methods: ['PATCH'])]
    public function next(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        try {
            $blindTest = $this->blindTestService->advanceToNextRound($blindTest);
            // Refresh URL for the new current round
            if (!$blindTest->isFinished()) {
                $this->blindTestService->refreshCurrentRoundUrl($blindTest);
            }

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'action_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Skip the current round without scoring.
     */
    #[Route('/{id}/skip', name: 'api_blind_test_skip', methods: ['PATCH'])]
    public function skip(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        try {
            $blindTest = $this->blindTestService->skipRound($blindTest);
            if (!$blindTest->isFinished()) {
                $this->blindTestService->refreshCurrentRoundUrl($blindTest);
            }

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'action_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Update blind test settings (name, timer).
     */
    #[Route('/{id}', name: 'api_blind_test_update', methods: ['PATCH'])]
    public function update(
        int $id,
        Request $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        /** @var UpdateBlindTestRequest $dto */
        $dto = $this->serializer->deserialize(
            $request->getContent(),
            UpdateBlindTestRequest::class,
            'json',
        );

        $errors = $this->validator->validate($dto);
        if (\count($errors) > 0) {
            return $this->json([
                'error' => 'validation_error',
                'message' => (string) $errors->get(0)->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }

        try {
            $blindTest = $this->blindTestService->updateSettings(
                $blindTest,
                $dto->name,
                $dto->timerSeconds,
            );

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'action_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Add a team to a blind test.
     */
    #[Route('/{id}/teams', name: 'api_blind_test_add_team', methods: ['POST'])]
    public function addTeam(
        int $id,
        Request $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        /** @var AddTeamRequest $dto */
        $dto = $this->serializer->deserialize(
            $request->getContent(),
            AddTeamRequest::class,
            'json',
        );

        $errors = $this->validator->validate($dto);
        if (\count($errors) > 0) {
            return $this->json([
                'error' => 'validation_error',
                'message' => (string) $errors->get(0)->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }

        try {
            $blindTest = $this->blindTestService->addTeam($blindTest, $dto->teamName);

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'action_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Rename a team.
     */
    #[Route('/{id}/teams/{teamName}', name: 'api_blind_test_rename_team', methods: ['PATCH'])]
    public function renameTeam(
        int $id,
        string $teamName,
        Request $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);
        if (null === $blindTest) {
            return $this->json(['error' => 'not_found', 'message' => 'Blind test non trouvé'], Response::HTTP_NOT_FOUND);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $newName = $data['newName'] ?? '';
        if (empty(trim($newName))) {
            return $this->json(['error' => 'validation_error', 'message' => 'Le nouveau nom est requis'], Response::HTTP_BAD_REQUEST);
        }

        try {
            $blindTest = $this->blindTestService->renameTeam($blindTest, urldecode($teamName), trim($newName));

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json(['error' => 'action_failed', 'message' => $e->getMessage()], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Delete a team.
     */
    #[Route('/{id}/teams/{teamName}', name: 'api_blind_test_delete_team', methods: ['DELETE'])]
    public function deleteTeam(
        int $id,
        string $teamName,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);
        if (null === $blindTest) {
            return $this->json(['error' => 'not_found', 'message' => 'Blind test non trouvé'], Response::HTTP_NOT_FOUND);
        }

        try {
            $blindTest = $this->blindTestService->deleteTeam($blindTest, urldecode($teamName));

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json(['error' => 'action_failed', 'message' => $e->getMessage()], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Set a team's absolute score.
     */
    #[Route('/{id}/teams/{teamName}/score', name: 'api_blind_test_set_team_score', methods: ['PATCH'])]
    public function setTeamScore(
        int $id,
        string $teamName,
        Request $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);
        if (null === $blindTest) {
            return $this->json(['error' => 'not_found', 'message' => 'Blind test non trouvé'], Response::HTTP_NOT_FOUND);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $score = $data['score'] ?? null;
        if (null === $score || !\is_int($score)) {
            return $this->json(['error' => 'validation_error', 'message' => 'Le score est requis'], Response::HTTP_BAD_REQUEST);
        }

        try {
            $blindTest = $this->blindTestService->setTeamScore($blindTest, urldecode($teamName), $score);

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json(['error' => 'action_failed', 'message' => $e->getMessage()], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Finish a blind test.
     */
    #[Route('/{id}/finish', name: 'api_blind_test_finish', methods: ['PATCH'])]
    public function finish(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        try {
            $blindTest = $this->blindTestService->finishBlindTest($blindTest);

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'action_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Pause a blind test.
     */
    #[Route('/{id}/pause', name: 'api_blind_test_pause', methods: ['PATCH'])]
    public function pause(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        $blindTest->pause();
        $this->blindTestRepository->save($blindTest, true);

        return $this->json(BlindTestResponse::fromEntity($blindTest));
    }

    /**
     * Resume a paused blind test.
     */
    #[Route('/{id}/resume', name: 'api_blind_test_resume', methods: ['PATCH'])]
    public function resumeGame(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        $blindTest->resume();
        $this->blindTestRepository->save($blindTest, true);

        return $this->json(BlindTestResponse::fromEntity($blindTest));
    }

    /**
     * Add a player to a team.
     */
    #[Route('/{id}/teams/{teamName}/players', name: 'api_blind_test_add_player', methods: ['POST'])]
    public function addPlayer(
        int $id,
        string $teamName,
        Request $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        /** @var AddPlayerRequest $dto */
        $dto = $this->serializer->deserialize(
            $request->getContent(),
            AddPlayerRequest::class,
            'json',
        );

        $errors = $this->validator->validate($dto);
        if (\count($errors) > 0) {
            return $this->json([
                'error' => 'validation_error',
                'message' => (string) $errors->get(0)->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }

        try {
            $blindTest = $this->blindTestService->addPlayerToTeam(
                $blindTest,
                urldecode($teamName),
                $dto->playerName,
            );

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'action_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Public auto-reveal: reveals the current round if autoReveal is enabled (no auth required).
     */
    #[Route('/public/{token}/auto-reveal', name: 'api_blind_test_public_auto_reveal', methods: ['POST'])]
    public function publicAutoReveal(string $token): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByShareToken($token);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        if (!$blindTest->getAutoReveal()) {
            return $this->json([
                'error' => 'auto_reveal_disabled',
                'message' => 'La révélation automatique est désactivée',
            ], Response::HTTP_FORBIDDEN);
        }

        try {
            $blindTest = $this->blindTestService->revealRound($blindTest);

            return $this->json(BlindTestResponse::fromEntityPublic($blindTest));
        } catch (RuntimeException $e) {
            // Already revealed or other issue — just return current state
            return $this->json(BlindTestResponse::fromEntityPublic($blindTest));
        }
    }

    /**
     * Public view of a blind test (no auth required).
     */
    #[Route('/public/{token}', name: 'api_blind_test_public', methods: ['GET'])]
    public function publicShow(string $token): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByShareToken($token);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        return $this->json(BlindTestResponse::fromEntityPublic($blindTest));
    }

    /**
     * Public join: add a player to a team via share token (no auth required).
     */
    #[Route('/public/{token}/join', name: 'api_blind_test_public_join', methods: ['POST'])]
    public function publicJoin(string $token, Request $request): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByShareToken($token);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        if ($pauseResponse = $this->checkPaused($blindTest)) {
            return $pauseResponse;
        }

        if ($blindTest->isFinished()) {
            return $this->json([
                'error' => 'blind_test_finished',
                'message' => 'Ce blind test est terminé',
            ], Response::HTTP_BAD_REQUEST);
        }

        /** @var JoinTeamPublicRequest $dto */
        $dto = $this->serializer->deserialize(
            $request->getContent(),
            JoinTeamPublicRequest::class,
            'json',
        );

        $errors = $this->validator->validate($dto);
        if (\count($errors) > 0) {
            return $this->json([
                'error' => 'validation_error',
                'message' => (string) $errors->get(0)->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }

        // Validate team exists
        if (!\in_array($dto->teamName, $blindTest->getTeams(), true)) {
            return $this->json([
                'error' => 'team_not_found',
                'message' => 'Cette équipe n\'existe pas dans ce blind test',
            ], Response::HTTP_BAD_REQUEST);
        }

        // Check team lock
        if ($blindTest->isTeamLocked($dto->teamName)) {
            return $this->json([
                'error' => 'team_locked',
                'message' => 'Cette équipe est verrouillée',
            ], Response::HTTP_BAD_REQUEST);
        }

        // Check max players
        $maxPlayers = $blindTest->getTeamMaxPlayers($dto->teamName);
        $players = $blindTest->getPlayers();
        $teamPlayers = $players[$dto->teamName] ?? [];

        if (null !== $maxPlayers && \count($teamPlayers) >= $maxPlayers) {
            return $this->json([
                'error' => 'team_full',
                'message' => 'Cette équipe est complète',
            ], Response::HTTP_BAD_REQUEST);
        }

        // Check for duplicate player name in the same team
        foreach ($teamPlayers as $p) {
            $name = \is_string($p) ? $p : ($p['name'] ?? '');
            if ($name === $dto->playerName) {
                return $this->json([
                    'error' => 'duplicate_player',
                    'message' => 'Ce pseudo est déjà pris dans cette équipe',
                ], Response::HTTP_CONFLICT);
            }
        }

        try {
            $blindTest = $this->blindTestService->addPlayerToTeam(
                $blindTest,
                $dto->teamName,
                $dto->playerName,
                true, // joinedViaQr
            );

            return $this->json(BlindTestResponse::fromEntityPublic($blindTest));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'action_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Edit a player's name.
     */
    #[Route('/{id}/teams/{teamName}/players/{playerName}', name: 'api_blind_test_edit_player', methods: ['PATCH'])]
    public function editPlayer(
        int $id,
        string $teamName,
        string $playerName,
        Request $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);
        if (null === $blindTest) {
            return $this->json(['error' => 'not_found', 'message' => 'Blind test non trouvé'], Response::HTTP_NOT_FOUND);
        }

        /** @var EditPlayerRequest $dto */
        $dto = $this->serializer->deserialize($request->getContent(), EditPlayerRequest::class, 'json');
        $errors = $this->validator->validate($dto);
        if (\count($errors) > 0) {
            return $this->json(['error' => 'validation_error', 'message' => (string) $errors->get(0)->getMessage()], Response::HTTP_BAD_REQUEST);
        }

        try {
            $blindTest = $this->blindTestService->editPlayer($blindTest, urldecode($teamName), urldecode($playerName), $dto->newName);

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json(['error' => 'action_failed', 'message' => $e->getMessage()], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Delete a player from a team.
     */
    #[Route('/{id}/teams/{teamName}/players/{playerName}', name: 'api_blind_test_delete_player', methods: ['DELETE'])]
    public function deletePlayer(
        int $id,
        string $teamName,
        string $playerName,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);
        if (null === $blindTest) {
            return $this->json(['error' => 'not_found', 'message' => 'Blind test non trouvé'], Response::HTTP_NOT_FOUND);
        }

        try {
            $blindTest = $this->blindTestService->deletePlayer($blindTest, urldecode($teamName), urldecode($playerName));

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json(['error' => 'action_failed', 'message' => $e->getMessage()], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Move a player to another team.
     */
    #[Route('/{id}/teams/{teamName}/players/{playerName}/move', name: 'api_blind_test_move_player', methods: ['PATCH'])]
    public function movePlayer(
        int $id,
        string $teamName,
        string $playerName,
        Request $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);
        if (null === $blindTest) {
            return $this->json(['error' => 'not_found', 'message' => 'Blind test non trouvé'], Response::HTTP_NOT_FOUND);
        }

        /** @var MovePlayerRequest $dto */
        $dto = $this->serializer->deserialize($request->getContent(), MovePlayerRequest::class, 'json');
        $errors = $this->validator->validate($dto);
        if (\count($errors) > 0) {
            return $this->json(['error' => 'validation_error', 'message' => (string) $errors->get(0)->getMessage()], Response::HTTP_BAD_REQUEST);
        }

        try {
            $blindTest = $this->blindTestService->movePlayer($blindTest, urldecode($teamName), $dto->toTeam, urldecode($playerName));

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json(['error' => 'action_failed', 'message' => $e->getMessage()], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Update team settings (maxPlayers, locked).
     */
    #[Route('/{id}/teams/{teamName}/settings', name: 'api_blind_test_team_settings', methods: ['PATCH'])]
    public function updateTeamSettings(
        int $id,
        string $teamName,
        Request $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);
        if (null === $blindTest) {
            return $this->json(['error' => 'not_found', 'message' => 'Blind test non trouvé'], Response::HTTP_NOT_FOUND);
        }

        /** @var UpdateTeamSettingsRequest $dto */
        $dto = $this->serializer->deserialize($request->getContent(), UpdateTeamSettingsRequest::class, 'json');

        try {
            $blindTest = $this->blindTestService->updateTeamSettings($blindTest, urldecode($teamName), $dto->maxPlayers, $dto->locked);

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json(['error' => 'action_failed', 'message' => $e->getMessage()], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Update auto-reveal/auto-advance settings.
     */
    #[Route('/{id}/auto-settings', name: 'api_blind_test_auto_settings', methods: ['PATCH'])]
    public function updateAutoSettings(
        int $id,
        Request $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);
        if (null === $blindTest) {
            return $this->json(['error' => 'not_found', 'message' => 'Blind test non trouvé'], Response::HTTP_NOT_FOUND);
        }

        /** @var UpdateAutoSettingsRequest $dto */
        $dto = $this->serializer->deserialize($request->getContent(), UpdateAutoSettingsRequest::class, 'json');

        if (null !== $dto->autoReveal) {
            $blindTest->setAutoReveal($dto->autoReveal);
        }
        if (null !== $dto->autoAdvance) {
            $blindTest->setAutoAdvance($dto->autoAdvance);
        }
        if (null !== $dto->autoAdvanceSeconds) {
            $blindTest->setAutoAdvanceSeconds($dto->autoAdvanceSeconds);
        }

        $this->blindTestService->flush();

        return $this->json(BlindTestResponse::fromEntity($blindTest));
    }

    /**
     * Public: submit a guess (QR player).
     */
    #[Route('/public/{token}/guess', name: 'api_blind_test_public_guess', methods: ['POST'])]
    public function publicGuess(string $token, Request $request): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByShareToken($token);
        if (null === $blindTest) {
            return $this->json(['error' => 'not_found', 'message' => 'Blind test non trouvé'], Response::HTTP_NOT_FOUND);
        }

        if ($pauseResponse = $this->checkPaused($blindTest)) {
            return $pauseResponse;
        }

        /** @var PlayerGuessRequest $dto */
        $dto = $this->serializer->deserialize($request->getContent(), PlayerGuessRequest::class, 'json');
        $errors = $this->validator->validate($dto);
        if (\count($errors) > 0) {
            return $this->json(['error' => 'validation_error', 'message' => (string) $errors->get(0)->getMessage()], Response::HTTP_BAD_REQUEST);
        }

        try {
            $blindTest = $this->blindTestService->setPlayerGuess(
                $blindTest,
                $blindTest->getCurrentRound(),
                $dto->teamName,
                $dto->playerName,
                $dto->foundTitle,
                $dto->foundArtist,
            );

            return $this->json(BlindTestResponse::fromEntityPublic($blindTest));
        } catch (RuntimeException $e) {
            return $this->json(['error' => 'action_failed', 'message' => $e->getMessage()], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Public: send a reaction (QR player).
     */
    #[Route('/public/{token}/reaction', name: 'api_blind_test_public_reaction', methods: ['POST'])]
    public function publicReaction(string $token, Request $request): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByShareToken($token);
        if (null === $blindTest) {
            return $this->json(['error' => 'not_found', 'message' => 'Blind test non trouvé'], Response::HTTP_NOT_FOUND);
        }

        if ($pauseResponse = $this->checkPaused($blindTest)) {
            return $pauseResponse;
        }

        /** @var ReactionRequest $dto */
        $dto = $this->serializer->deserialize($request->getContent(), ReactionRequest::class, 'json');
        $errors = $this->validator->validate($dto);
        if (\count($errors) > 0) {
            return $this->json(['error' => 'validation_error', 'message' => (string) $errors->get(0)->getMessage()], Response::HTTP_BAD_REQUEST);
        }

        try {
            $blindTest = $this->blindTestService->addReaction($blindTest, $dto->teamName, $dto->playerName, $dto->emoji);

            return $this->json(BlindTestResponse::fromEntityPublic($blindTest));
        } catch (RuntimeException $e) {
            return $this->json(['error' => 'action_failed', 'message' => $e->getMessage()], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Remove a round from the blind test.
     */
    #[Route('/{id}/rounds/{roundId}', name: 'api_blind_test_remove_round', methods: ['DELETE'])]
    public function removeRound(int $id, int $roundId, #[CurrentUser] User $user): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        $round = null;
        foreach ($blindTest->getRounds() as $r) {
            if ($r->getId() === $roundId) {
                $round = $r;
                break;
            }
        }

        if (null === $round) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Manche non trouvée',
            ], Response::HTTP_NOT_FOUND);
        }

        try {
            $this->blindTestService->removeRound($blindTest, $round);

            return $this->json(BlindTestResponse::fromEntity($blindTest));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'action_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    /**
     * Delete a blind test.
     */
    #[Route('/{id}', name: 'api_blind_test_delete', methods: ['DELETE'])]
    public function delete(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $blindTest = $this->blindTestRepository->findOneByIdAndUser($id, $user);

        if (null === $blindTest) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Blind test non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        $this->blindTestRepository->remove($blindTest, true);

        return $this->json(['success' => true], Response::HTTP_NO_CONTENT);
    }

    private function checkPaused(BlindTest $blindTest): ?JsonResponse
    {
        if ($blindTest->isPaused()) {
            return $this->json([
                'error' => 'blind_test_paused',
                'message' => 'Le blind test est en pause',
            ], Response::HTTP_CONFLICT);
        }

        return null;
    }
}
