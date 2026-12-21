<?php

declare(strict_types=1);

namespace App\Controller\Api\VotePoll;

use App\DTO\Request\CreateVotePollRequest;
use App\DTO\Response\VotePollResponse;
use App\Entity\User;
use App\Repository\VotePollRepository;
use App\Service\SubscriptionService;
use App\Service\VotePollService;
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

#[Route('/api/vote-polls')]
final class VotePollController extends AbstractController
{
    public function __construct(
        private readonly VotePollService $votePollService,
        private readonly VotePollRepository $votePollRepository,
        private readonly SubscriptionService $subscriptionService,
        private readonly SerializerInterface $serializer,
        private readonly ValidatorInterface $validator,
    ) {
    }

    #[Route('', name: 'api_vote_poll_list', methods: ['GET'])]
    public function list(#[CurrentUser] User $user): JsonResponse
    {
        $polls = $this->votePollRepository->findByUser($user);
        $allVoteCounts = $this->votePollService->getVoteCountsForPolls($polls);

        $response = array_map(static function ($poll) use ($allVoteCounts) {
            $voteCounts = $allVoteCounts[$poll->getId()] ?? [];

            return VotePollResponse::fromEntity($poll, $voteCounts);
        }, $polls);

        return $this->json($response);
    }

    #[Route('', name: 'api_vote_poll_create', methods: ['POST'])]
    public function create(Request $request, #[CurrentUser] User $user): JsonResponse
    {
        if (!$this->subscriptionService->canAccessFeature($user, 'community_vote')) {
            return $this->json([
                'error' => 'feature_restricted',
                'message' => 'Cette fonctionnalité est réservée aux abonnés Premium.',
            ], Response::HTTP_FORBIDDEN);
        }

        // Check weekly limit
        if (!$this->subscriptionService->canCreateVotePoll($user)) {
            return $this->json([
                'error' => 'weekly_limit_reached',
                'message' => 'Vous avez atteint votre limite hebdomadaire de sondages.',
            ], Response::HTTP_FORBIDDEN);
        }

        /** @var CreateVotePollRequest $dto */
        $dto = $this->serializer->deserialize(
            $request->getContent(),
            CreateVotePollRequest::class,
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
            $poll = $this->votePollService->createPoll(
                $user,
                $dto->title,
                $dto->description,
                $dto->vinylIds,
            );

            $voteCounts = $this->votePollService->getVoteCounts($poll);

            return $this->json(
                VotePollResponse::fromEntity($poll, $voteCounts),
                Response::HTTP_CREATED,
            );
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'creation_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    #[Route('/{id}', name: 'api_vote_poll_show', methods: ['GET'])]
    public function show(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $poll = $this->votePollRepository->findOneByIdAndUser($id, $user);

        if (null === $poll) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Sondage non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        $voteCounts = $this->votePollService->getVoteCounts($poll);

        return $this->json(VotePollResponse::fromEntity($poll, $voteCounts));
    }

    #[Route('/{id}', name: 'api_vote_poll_update', methods: ['PATCH'])]
    public function update(int $id, Request $request, #[CurrentUser] User $user): JsonResponse
    {
        $poll = $this->votePollRepository->findOneByIdAndUser($id, $user);

        if (null === $poll) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Sondage non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }

        if (isset($data['title']) && \is_string($data['title']) && '' !== trim($data['title'])) {
            $poll->setTitle(trim($data['title']));
        }

        if (\array_key_exists('description', $data)) {
            $poll->setDescription($data['description'] ? trim($data['description']) : null);
        }

        $this->votePollRepository->save($poll, true);

        $voteCounts = $this->votePollService->getVoteCounts($poll);

        return $this->json(VotePollResponse::fromEntity($poll, $voteCounts));
    }

    #[Route('/{id}', name: 'api_vote_poll_delete', methods: ['DELETE'])]
    public function delete(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $poll = $this->votePollRepository->findOneByIdAndUser($id, $user);

        if (null === $poll) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Sondage non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        $this->votePollRepository->remove($poll, true);

        return $this->json(['success' => true], Response::HTTP_NO_CONTENT);
    }

    #[Route('/{id}/close', name: 'api_vote_poll_close', methods: ['PATCH'])]
    public function close(int $id, #[CurrentUser] User $user): JsonResponse
    {
        $poll = $this->votePollRepository->findOneByIdAndUser($id, $user);

        if (null === $poll) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Sondage non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        $this->votePollService->closePoll($poll);

        $voteCounts = $this->votePollService->getVoteCounts($poll);

        return $this->json(VotePollResponse::fromEntity($poll, $voteCounts));
    }

    /**
     * PUBLIC: Get poll by token (no auth required).
     */
    #[Route('/public/{token}', name: 'api_vote_poll_public_show', methods: ['GET'])]
    public function publicShow(string $token): JsonResponse
    {
        $poll = $this->votePollRepository->findOneBy(['token' => $token]);

        if (null === $poll) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Sondage non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        $voteCounts = $this->votePollService->getVoteCounts($poll);

        return $this->json(VotePollResponse::fromEntity($poll, $voteCounts));
    }

    /**
     * PUBLIC: Submit a vote (no auth required).
     */
    #[Route('/public/{token}/vote', name: 'api_vote_poll_public_vote', methods: ['POST'])]
    public function publicVote(string $token, Request $request): JsonResponse
    {
        $poll = $this->votePollRepository->findOneBy(['token' => $token]);

        if (null === $poll) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Sondage non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $vinylId = $data['vinylId'] ?? null;

        if (!$vinylId) {
            return $this->json([
                'error' => 'validation_error',
                'message' => 'vinylId est requis',
            ], Response::HTTP_BAD_REQUEST);
        }

        $fingerprint = $data['fingerprint'] ?? ($request->getClientIp().'-'.$request->headers->get('User-Agent', ''));
        $ipAddress = $request->getClientIp() ?? 'unknown';
        $userAgent = $request->headers->get('User-Agent');

        try {
            $this->votePollService->castVote($poll, (int) $vinylId, $fingerprint, $ipAddress, $userAgent);
            $voteCounts = $this->votePollService->getVoteCounts($poll);

            return $this->json(VotePollResponse::fromEntity($poll, $voteCounts));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'vote_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }
}
