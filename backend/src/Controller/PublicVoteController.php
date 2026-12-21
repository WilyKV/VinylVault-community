<?php

declare(strict_types=1);

namespace App\Controller;

use App\DTO\Request\CastVoteRequest;
use App\DTO\Response\VotePollResponse;
use App\Repository\VotePollRepository;
use App\Service\VotePollService;
use JsonException;
use RuntimeException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Serializer\SerializerInterface;
use Symfony\Component\Validator\Validator\ValidatorInterface;

#[Route('/api/vote')]
final class PublicVoteController extends AbstractController
{
    public function __construct(
        private readonly VotePollService $votePollService,
        private readonly VotePollRepository $votePollRepository,
        private readonly SerializerInterface $serializer,
        private readonly ValidatorInterface $validator,
    ) {
    }

    #[Route('/{token}', name: 'api_public_vote_show', methods: ['GET'])]
    public function show(string $token): JsonResponse
    {
        $poll = $this->votePollRepository->findValidByToken($token);

        if (null === $poll) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Sondage non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        $voteCounts = $this->votePollService->getVoteCounts($poll);

        return $this->json(VotePollResponse::fromEntity($poll, $voteCounts));
    }

    #[Route('/{token}/cast', name: 'api_public_vote_cast', methods: ['POST'])]
    public function cast(string $token, Request $request): JsonResponse
    {
        $poll = $this->votePollRepository->findValidByToken($token);

        if (null === $poll) {
            return $this->json([
                'error' => 'not_found',
                'message' => 'Sondage non trouvé',
            ], Response::HTTP_NOT_FOUND);
        }

        /** @var CastVoteRequest $dto */
        $dto = $this->serializer->deserialize(
            $request->getContent(),
            CastVoteRequest::class,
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
            $this->votePollService->castVote(
                $poll,
                $dto->vinylId,
                $dto->fingerprint,
                $request->getClientIp() ?? 'unknown',
                $request->headers->get('User-Agent'),
            );

            $voteCounts = $this->votePollService->getVoteCounts($poll);

            return $this->json(VotePollResponse::fromEntity($poll, $voteCounts));
        } catch (RuntimeException $e) {
            return $this->json([
                'error' => 'vote_failed',
                'message' => $e->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }
    }

    #[Route('/{token}/check', name: 'api_public_vote_check', methods: ['POST'])]
    public function check(string $token, Request $request): JsonResponse
    {
        $poll = $this->votePollRepository->findValidByToken($token);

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
        $fingerprint = $data['fingerprint'] ?? '';

        if (empty($fingerprint)) {
            return $this->json([
                'error' => 'validation_error',
                'message' => 'Fingerprint requis',
            ], Response::HTTP_BAD_REQUEST);
        }

        $hasVoted = $this->votePollService->hasVoted(
            $poll,
            $fingerprint,
            $request->getClientIp() ?? 'unknown',
            $request->headers->get('User-Agent'),
        );

        return $this->json(['hasVoted' => $hasVoted]);
    }
}
