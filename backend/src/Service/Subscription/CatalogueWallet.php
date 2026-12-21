<?php

declare(strict_types=1);

namespace App\Service\Subscription;

use App\DTO\Request\CatalogueRedemptionRequest;
use App\Entity\User;
use App\Enum\SubscriptionTier;
use DateTimeImmutable;
use DateTimeInterface;
use DateTimeZone;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\LockMode;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

final class CatalogueWallet
{
    private const OFFERS = ['standard' => 50, 'premium' => 100];

    /** @var array<int, array{at: string, plan: ?SubscriptionTier}> */
    private array $active = [];

    public function __construct(private readonly Connection $db, private readonly EntityManagerInterface $entityManager)
    {
    }

    /**
     * @return array{creditsAvailable: int, creditsSpent: int, canRedeem: bool, offers: array<string, int>, periods: list<array{plan: string, months: int, credits: int, startsAt: string, endsAt: string}>}
     */
    public function status(User $user, int $earnedCredits): array
    {
        $id = (int) $user->getId();
        $spent = $this->spent($id);
        $periods = $this->db->fetchAllAssociative('SELECT plan, months, credits, starts_at, ends_at FROM catalogue_redemption WHERE user_id = ? AND ends_at > ? ORDER BY starts_at, id', [$id, self::now()->format('Y-m-d H:i:s')]);

        return [
            'creditsAvailable' => max(0, $earnedCredits - $spent),
            'creditsSpent' => $spent,
            'canRedeem' => self::canRedeem($user),
            'offers' => self::OFFERS,
            'periods' => array_map(static fn (array $row): array => [
                'plan' => (string) $row['plan'],
                'months' => (int) $row['months'],
                'credits' => (int) $row['credits'],
                'startsAt' => self::date((string) $row['starts_at'])->format(DateTimeInterface::ATOM),
                'endsAt' => self::date((string) $row['ends_at'])->format(DateTimeInterface::ATOM),
            ], $periods),
        ];
    }

    public function redeem(User $user, CatalogueRedemptionRequest $request): void
    {
        $this->entityManager->wrapInTransaction(function (EntityManagerInterface $em) use ($user, $request): void {
            $em->refresh($user, LockMode::PESSIMISTIC_WRITE);
            $id = (int) $user->getId();
            $requestId = strtolower($request->requestId);
            $previous = $this->db->fetchAssociative('SELECT plan, months FROM catalogue_redemption WHERE user_id = ? AND request_id = ?', [$id, $requestId]);
            if ($previous) {
                if ($previous['plan'] !== $request->plan || (int) $previous['months'] !== $request->months) {
                    throw new ConflictHttpException('Cette opération a déjà été utilisée pour un autre pass.');
                }

                return;
            }

            if (!self::canRedeem($user)) {
                throw new ConflictHttpException('Tes crédits restent disponibles pour la fin de ton abonnement payant.');
            }

            $cost = self::OFFERS[$request->plan];
            $earned = (int) $this->db->fetchOne("SELECT COALESCE(SUM(earned_credit), 0) FROM catalogue_contribution WHERE contributor_id = ? AND status = 'approved'", [$id]);
            if ($request->months > intdiv(max(0, $earned - $this->spent($id)), $cost)) {
                throw new ConflictHttpException('Le solde de crédits est insuffisant pour ces mois de pass.');
            }

            $start = self::now();
            $last = $this->db->fetchOne('SELECT MAX(ends_at) FROM catalogue_redemption WHERE user_id = ?', [$id]);
            foreach ([$last ? self::date((string) $last) : null, $user->getCatalogueRewardUntil(), $user->getGrandfatheredUntil()] as $end) {
                if (null !== $end && $end > $start) {
                    $start = $end->setTimezone(new DateTimeZone('UTC'));
                }
            }

            $end = $start->modify(\sprintf('+%d days', $request->months * 30));
            if (false === $end || (int) $end->format('Y') > 9999) {
                throw new ConflictHttpException('Choisis une durée plus courte pour cette opération.');
            }

            $this->db->insert('catalogue_redemption', [
                'user_id' => $id,
                'request_id' => $requestId,
                'plan' => $request->plan,
                'months' => $request->months,
                'credits' => $request->months * $cost,
                'starts_at' => $start->format('Y-m-d H:i:s'),
                'ends_at' => $end->format('Y-m-d H:i:s'),
            ]);
        });
        unset($this->active[(int) $user->getId()]);
    }

    public function activePlan(User $user): ?SubscriptionTier
    {
        $id = $user->getId();
        if (null === $id) {
            return null;
        }

        $now = self::now()->format('Y-m-d H:i:s');
        if (($this->active[$id]['at'] ?? null) === $now) {
            return $this->active[$id]['plan'];
        }

        $rawPlan = $this->db->fetchOne('SELECT plan FROM catalogue_redemption WHERE user_id = ? AND starts_at <= ? AND ends_at > ? ORDER BY starts_at DESC LIMIT 1', [$id, $now, $now]);
        $plan = \is_string($rawPlan) ? SubscriptionTier::tryFrom($rawPlan) : null;
        $this->active[$id] = ['at' => $now, 'plan' => $plan];

        return $plan;
    }

    private static function canRedeem(User $user): bool
    {
        return 'free' === $user->getSubscriptionTierRaw() && null === $user->getStripeSubscriptionId();
    }

    private function spent(int $id): int
    {
        return (int) $this->db->fetchOne('SELECT COALESCE(SUM(credits), 0) FROM catalogue_redemption WHERE user_id = ?', [$id]);
    }

    private static function now(): DateTimeImmutable
    {
        return new DateTimeImmutable('now', new DateTimeZone('UTC'));
    }

    private static function date(string $value): DateTimeImmutable
    {
        return new DateTimeImmutable($value, new DateTimeZone('UTC'));
    }
}
