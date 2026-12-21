<?php

declare(strict_types=1);

namespace App\Controller\Api\Support;

use App\DTO\Request\CreateTicketRequest;
use App\DTO\Request\ReplyTicketRequest;
use App\DTO\Response\TicketReplyResponse;
use App\DTO\Response\TicketResponse;
use App\Entity\SupportTicket;
use App\Entity\TicketReply;
use App\Entity\User;
use App\Repository\SupportTicketRepository;
use App\Repository\TicketReplyRepository;
use App\Service\AuditService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/tickets')]
#[IsGranted('ROLE_USER')]
final class TicketController extends AbstractController
{
    public function __construct(
        private readonly SupportTicketRepository $ticketRepository,
        private readonly TicketReplyRepository $replyRepository,
        private readonly AuditService $auditService,
    ) {
    }

    #[Route('', name: 'api_tickets_create', methods: ['POST'])]
    public function create(
        #[MapRequestPayload] CreateTicketRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $ticket = new SupportTicket();
        $ticket->setUser($user);
        $ticket->setSubject($request->subject);
        $ticket->setMessage($request->message);
        $ticket->setCategory($request->category);

        $this->ticketRepository->save($ticket, flush: true);

        // Log audit
        $this->auditService->log($user, 'ticket.create', [
            'ticket_id' => $ticket->getId(),
            'subject' => $ticket->getSubject(),
            'category' => $ticket->getCategory(),
        ]);

        return $this->json(TicketResponse::fromEntity($ticket), Response::HTTP_CREATED);
    }

    #[Route('', name: 'api_tickets_list', methods: ['GET'])]
    public function list(
        Request $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $page = $request->query->getInt('page', 1);
        $limit = min($request->query->getInt('limit', 20), 100);

        $paginator = $this->ticketRepository->findByUser($user, $page, $limit);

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

    #[Route('/{id}', name: 'api_tickets_show', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function show(
        int $id,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $ticket = $this->ticketRepository->find($id);

        if (null === $ticket) {
            return $this->json(['error' => 'not_found', 'message' => 'Ticket not found'], Response::HTTP_NOT_FOUND);
        }

        // Ensure user can only access their own tickets
        if ($ticket->getUser()->getId() !== $user->getId()) {
            return $this->json(['error' => 'forbidden', 'message' => 'Access denied'], Response::HTTP_FORBIDDEN);
        }

        return $this->json(TicketResponse::fromEntity($ticket));
    }

    #[Route('/{id}/reply', name: 'api_tickets_reply', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function reply(
        int $id,
        #[MapRequestPayload] ReplyTicketRequest $request,
        #[CurrentUser] User $user,
    ): JsonResponse {
        $ticket = $this->ticketRepository->find($id);

        if (null === $ticket) {
            return $this->json(['error' => 'not_found', 'message' => 'Ticket not found'], Response::HTTP_NOT_FOUND);
        }

        // Ensure user can only reply to their own tickets
        if ($ticket->getUser()->getId() !== $user->getId()) {
            return $this->json(['error' => 'forbidden', 'message' => 'Access denied'], Response::HTTP_FORBIDDEN);
        }

        $reply = new TicketReply();
        $reply->setTicket($ticket);
        $reply->setAuthor($user);
        $reply->setMessage($request->message);
        $reply->setIsAdminReply(false);

        $this->replyRepository->save($reply, flush: true);

        // Log audit
        $this->auditService->log($user, 'ticket.reply', [
            'ticket_id' => $ticket->getId(),
            'reply_id' => $reply->getId(),
        ]);

        return $this->json(TicketReplyResponse::fromEntity($reply), Response::HTTP_CREATED);
    }
}
