<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\AuditLog;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\RequestStack;

/**
 * Service pour logger les actions des utilisateurs (audit trail).
 */
final class AuditService
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly RequestStack $requestStack,
    ) {
    }

    /**
     * Log une action utilisateur.
     *
     * @param User|null $user L'utilisateur (null pour actions publiques)
     * @param string $action Action au format "entity.action" (ex: "user.login", "vinyl.delete")
     * @param array|null $context Données contextuelles additionnelles
     */
    public function log(?User $user, string $action, ?array $context = null): void
    {
        $auditLog = new AuditLog();
        $auditLog->setUser($user);
        $auditLog->setAction($action);
        $auditLog->setContext($context);
        $auditLog->setIpAddress($this->getClientIp());

        $this->entityManager->persist($auditLog);
        $this->entityManager->flush();
    }

    /**
     * Récupère l'adresse IP du client (supporte les proxies).
     */
    private function getClientIp(): ?string
    {
        $request = $this->requestStack->getCurrentRequest();

        if (null === $request) {
            return null;
        }

        // Support X-Forwarded-For pour proxies/load balancers
        $clientIp = $request->getClientIp();

        // Limiter à 45 caractères (max IPv6)
        if ($clientIp && \strlen($clientIp) > 45) {
            $clientIp = substr($clientIp, 0, 45);
        }

        return $clientIp;
    }
}
