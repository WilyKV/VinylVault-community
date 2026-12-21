<?php

declare(strict_types=1);

namespace App\Controller\Api\Auth;

use App\Entity\RefreshToken;
use App\Entity\User;
use App\Repository\RefreshTokenRepository;
use App\Service\AuditService;
use App\Service\BrowserSession;
use App\Service\InstanceAccess;
use App\Service\MailerService;
use App\Service\TwoFactorService;
use DateTimeImmutable;
use Doctrine\DBAL\LockMode;
use Doctrine\ORM\EntityManagerInterface;
use Exception;
use JsonException;
use Lexik\Bundle\JWTAuthenticationBundle\Security\Http\Authentication\AuthenticationSuccessHandler;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use LogicException;
use Psr\Cache\CacheItemPoolInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;
use Symfony\Component\Validator\Validator\ValidatorInterface;

#[Route('/api/auth')]
final class AuthController extends AbstractController
{
    private const REFRESH_TOKEN_TTL = '+30 days';

    public function __construct(
        private readonly TwoFactorService $twoFactorService,
        private readonly JWTTokenManagerInterface $jwtManager,
        private readonly EntityManagerInterface $entityManager,
        private readonly UserPasswordHasherInterface $passwordHasher,
        private readonly ValidatorInterface $validator,
        private readonly RateLimiterFactory $loginLimiter,
        private readonly RateLimiterFactory $registerLimiter,
        private readonly RateLimiterFactory $twoFactorLimiter,
        private readonly RateLimiterFactory $exchangeCodeLimiter,
        private readonly RateLimiterFactory $refreshLimiter,
        private readonly AuditService $auditService,
        private readonly RefreshTokenRepository $refreshTokenRepository,
        private readonly LoggerInterface $logger,
        private readonly CacheItemPoolInterface $cache,
        #[Autowire(service: 'lexik_jwt_authentication.handler.authentication_success')]
        private readonly AuthenticationSuccessHandler $authenticationSuccessHandler,
        private readonly InstanceAccess $instanceAccess,
        private readonly ?MailerService $mailerService = null,
    ) {
    }

    /**
     * This endpoint is handled by the security system (json_login).
     * The route definition is here for documentation purposes.
     */
    #[Route('/login', name: 'api_auth_login', methods: ['POST'])]
    public function login(): JsonResponse
    {
        // This code is never executed because the firewall handles the login
        // The endpoint expects JSON payload: {"email": "...", "password": "..."}
        // Returns: {"token": "JWT token"} or {"twoFactorRequired": true, "tempToken": "..."}
        throw new LogicException('This method should not be reached!');
    }

    #[Route('/2fa/verify', name: 'api_auth_2fa_verify', methods: ['POST'])]
    public function verify2FA(Request $request): JsonResponse
    {
        // Apply dedicated 2FA rate limiting (3 attempts / 5 minutes per IP)
        $limiter = $this->twoFactorLimiter->create($request->getClientIp());
        if (false === $limiter->consume(1)->isAccepted()) {
            return $this->json(['error' => 'Too many attempts. Please try again in 5 minutes.'], Response::HTTP_TOO_MANY_REQUESTS);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $tempToken = $data['tempToken'] ?? '';
        $code = $data['code'] ?? '';

        if (!\is_string($tempToken) || !\is_string($code) || '' === $tempToken || '' === $code) {
            return $this->json(['error' => 'Missing tempToken or code'], 400);
        }

        $challenge = 'pending_2fa_'.hash('sha256', $tempToken);

        try {
            $stored = $this->cache->getItem($challenge)->get();
            $userId = \is_array($stored) ? ($stored['user_id'] ?? null) : $stored;
            $authVersion = \is_array($stored) ? ($stored['auth_version'] ?? 0) : 0;
            if (!\is_int($userId)) {
                return $this->json(['error' => 'Invalid or expired token'], 400);
            }

            $user = $this->entityManager->getRepository(User::class)->find($userId);
            if (null === $user || !$this->instanceAccess->allows($user) || $authVersion !== $user->getAuthVersion()) {
                return $this->json(['error' => 'User not found'], 400);
            }

            // Verify the 2FA code
            if (!$this->twoFactorService->verifyCode($user, $code)) {
                return $this->json(['error' => 'Invalid code'], 400);
            }

            $this->cache->deleteItem($challenge);

            // Issue a full JWT token
            $token = $this->jwtManager->create($user);

            // Generate refresh token
            $refreshToken = new RefreshToken($user, new DateTimeImmutable(self::REFRESH_TOKEN_TTL));
            $this->entityManager->persist($refreshToken);
            $this->entityManager->flush();

            return $this->json([
                'token' => $token,
                'refresh_token' => $refreshToken->getToken(),
            ]);
        } catch (Exception $e) {
            $this->logger->warning('2FA verification failed', ['error' => $e->getMessage()]);

            return $this->json(['error' => 'Invalid or expired token'], 400);
        }
    }

    #[Route('/exchange-code', name: 'api_auth_exchange_code', methods: ['POST'])]
    public function exchangeCode(Request $request): Response
    {
        // Rate limit by IP (10/15min)
        $limiter = $this->exchangeCodeLimiter->create($request->getClientIp());
        if (!$limiter->consume(1)->isAccepted()) {
            return $this->json(['error' => 'Too many requests. Please try again later.'], Response::HTTP_TOO_MANY_REQUESTS);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $code = $data['code'] ?? '';

        if (!\is_string($code) || !preg_match('/^[a-f0-9]{64}$/D', $code)) {
            return $this->json(['error' => 'Invalid code'], Response::HTTP_BAD_REQUEST);
        }

        $item = $this->cache->getItem('sso_code_'.$code);

        if (!$item->isHit()) {
            return $this->json(['error' => 'Invalid or expired code'], Response::HTTP_UNAUTHORIZED);
        }

        $data = $item->get();
        $jwt = $data['jwt'] ?? null;
        $userId = $data['user_id'] ?? null;

        // One-time use: delete the code immediately
        $this->cache->deleteItem('sso_code_'.$code);

        if (!$jwt || !$userId) {
            return $this->json(['error' => 'Invalid code data'], Response::HTTP_UNAUTHORIZED);
        }

        $user = $this->entityManager->getRepository(User::class)->find($userId);
        if (!$user || !$this->instanceAccess->allows($user) || ($data['auth_version'] ?? 0) !== $user->getAuthVersion()) {
            return $this->json(['error' => 'User not found'], Response::HTTP_UNAUTHORIZED);
        }

        return $this->authenticationSuccessHandler->handleAuthenticationSuccess($user, $jwt);
    }

    #[Route('/refresh', name: 'api_auth_refresh', methods: ['POST'])]
    public function refresh(Request $request): JsonResponse
    {
        $limiter = $this->refreshLimiter->create('refresh_'.$request->getClientIp());
        if (!$limiter->consume(1)->isAccepted()) {
            return $this->json(['error' => 'Too many requests. Please try again later.'], Response::HTTP_TOO_MANY_REQUESTS);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $refreshTokenStr = BrowserSession::read($request, $data['refresh_token'] ?? null);

        if (empty($refreshTokenStr)) {
            return $this->json(['error' => 'Missing refresh_token'], Response::HTTP_BAD_REQUEST);
        }

        $refreshToken = $this->refreshTokenRepository->findByToken($refreshTokenStr);

        if (null === $refreshToken || $refreshToken->isExpired()) {
            return $this->json(['error' => 'Invalid or expired refresh token'], Response::HTTP_UNAUTHORIZED);
        }

        $user = $refreshToken->getUser();
        if (!$this->instanceAccess->allows($user)) {
            return $this->json(['error' => 'invite_only'], Response::HTTP_FORBIDDEN);
        }

        $newRefreshToken = $this->entityManager->wrapInTransaction(static function (EntityManagerInterface $em) use ($refreshToken, $user): ?RefreshToken {
            $em->refresh($user, LockMode::PESSIMISTIC_WRITE);
            if (!$refreshToken->belongsToCurrentSessionVersion()) {
                return null;
            }
            $removed = $em->getConnection()->delete('refresh_token', ['id' => $refreshToken->getId()]);
            if (1 !== $removed) {
                return null;
            }

            $next = new RefreshToken($user, new DateTimeImmutable(self::REFRESH_TOKEN_TTL));
            $em->persist($next);

            return $next;
        });
        if (null === $newRefreshToken) {
            return $this->json(['error' => 'Refresh token already used'], Response::HTTP_UNAUTHORIZED);
        }

        $jwt = $this->jwtManager->create($user);

        return $this->json([
            'token' => $jwt,
            'refresh_token' => $newRefreshToken->getToken(),
        ]);
    }

    #[Route('/logout', name: 'api_auth_logout', methods: ['POST'])]
    public function logout(Request $request): JsonResponse
    {
        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $refreshTokenStr = BrowserSession::read($request, $data['refresh_token'] ?? null);

        if (!empty($refreshTokenStr)) {
            $refreshToken = $this->refreshTokenRepository->findByToken($refreshTokenStr);
            if (null !== $refreshToken) {
                $this->entityManager->remove($refreshToken);
                $this->entityManager->flush();
            }
        }

        return $this->json(['success' => true]);
    }

    #[Route('/register', name: 'api_auth_register', methods: ['POST'])]
    public function register(Request $request): JsonResponse
    {
        // Apply rate limiting
        $limiter = $this->registerLimiter->create($request->getClientIp());
        if (false === $limiter->consume(1)->isAccepted()) {
            return $this->json([
                'error' => 'rate_limit',
                'message' => 'Too many registration attempts. Please try again later.',
            ], Response::HTTP_TOO_MANY_REQUESTS);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $email = trim($data['email'] ?? '');
        $password = $data['password'] ?? '';
        $displayName = trim($data['displayName'] ?? '');
        $acceptedTerms = $data['acceptedTerms'] ?? false;
        $acceptedPrivacy = $data['acceptedPrivacy'] ?? false;

        if (empty($email) || empty($password)) {
            return $this->json([
                'error' => 'validation_error',
                'message' => 'Email et mot de passe sont requis.',
            ], Response::HTTP_BAD_REQUEST);
        }

        if (\strlen($password) < 12) {
            return $this->json([
                'error' => 'validation_error',
                'message' => 'Le mot de passe doit contenir au moins 12 caractères.',
            ], Response::HTTP_BAD_REQUEST);
        }

        if (!preg_match('/[A-Z]/', $password) || !preg_match('/[a-z]/', $password)
            || !preg_match('/[0-9]/', $password) || !preg_match('/[\W_]/', $password)) {
            return $this->json([
                'error' => 'validation_error',
                'message' => 'Le mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.',
            ], Response::HTTP_BAD_REQUEST);
        }

        if (!$acceptedTerms || !$acceptedPrivacy) {
            return $this->json([
                'error' => 'validation_error',
                'message' => 'Vous devez accepter les CGV et la politique de confidentialité.',
            ], Response::HTTP_BAD_REQUEST);
        }

        // Check if email already exists
        $existingUser = $this->entityManager->getRepository(User::class)->findOneBy(['email' => $email]);
        if (null !== $existingUser) {
            return $this->json([
                'error' => 'email_taken',
                'message' => 'Un compte existe déjà avec cette adresse email.',
            ], Response::HTTP_CONFLICT);
        }

        $user = new User();
        $user->setEmail($email);
        $user->setPassword($this->passwordHasher->hashPassword($user, $password));
        $user->setAcceptedTermsAt(new DateTimeImmutable());
        $user->setAcceptedPrivacyAt(new DateTimeImmutable());

        if (!empty($displayName)) {
            $user->setDisplayName($displayName);
        }

        // Generate email verification token
        $verificationToken = bin2hex(random_bytes(32));
        $user->setEmailVerificationToken($verificationToken);
        $user->setEmailVerificationExpiresAt(new DateTimeImmutable('+24 hours'));

        // Validate entity
        $errors = $this->validator->validate($user);
        if (\count($errors) > 0) {
            return $this->json([
                'error' => 'validation_error',
                'message' => (string) $errors->get(0)->getMessage(),
            ], Response::HTTP_BAD_REQUEST);
        }

        $this->entityManager->persist($user);
        $this->entityManager->flush();

        // Send verification email (skip if mailer not configured)
        if (null !== $this->mailerService) {
            try {
                $this->mailerService->sendVerificationEmail($user, $verificationToken);
            } catch (Exception) {
                $this->logger->error('Verification email delivery failed');
            }
        }

        // Log audit
        $this->auditService->log($user, 'user.register', [
            'email' => $email,
        ]);

        $refreshToken = new RefreshToken($user, new DateTimeImmutable(self::REFRESH_TOKEN_TTL));
        $this->entityManager->persist($refreshToken);
        $this->entityManager->flush();

        // Auto-login: generate JWT token
        $token = $this->jwtManager->create($user);

        return $this->json([
            'token' => $token,
            'refresh_token' => $refreshToken->getToken(),
            'emailVerified' => false,
            'user' => [
                'id' => $user->getId(),
                'email' => $user->getEmail(),
                'displayName' => $user->getDisplayName(),
            ],
        ], Response::HTTP_CREATED);
    }

    #[Route('/me', name: 'api_auth_me', methods: ['GET'])]
    public function me(#[CurrentUser] ?User $user): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        return $this->json([
            'id' => $user->getId(),
            'email' => $user->getEmail(),
            'displayName' => $user->getDisplayName(),
            'roles' => $user->getRoles(),
            'isAdmin' => $user->isAdmin(),
            'isConnectedToDiscogs' => $user->isConnectedToDiscogs(),
            'privateDeezerBetaEnabled' => $user->isPrivateDeezerBetaEnabled(),
            'subscriptionTier' => $this->instanceAccess->isRestricted() ? 'premium' : $user->getSubscriptionTierRaw(),
            'subscriptionExpiresAt' => $this->instanceAccess->isRestricted() ? null : $user->getSubscriptionExpiresAt()?->format('c'),
            'isPremium' => $this->instanceAccess->isRestricted() || $user->isPremium(),
            'emailVerified' => $user->isEmailVerified(),
        ]);
    }

    #[Route('/verify-email', name: 'api_auth_verify_email', methods: ['POST'])]
    public function verifyEmail(Request $request): JsonResponse
    {
        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $token = $data['token'] ?? '';

        if (empty($token)) {
            return $this->json(['error' => 'Missing token'], Response::HTTP_BAD_REQUEST);
        }

        $user = $this->entityManager->getRepository(User::class)->findOneBy([
            'emailVerificationToken' => $token,
        ]);

        if (null === $user) {
            return $this->json(['error' => 'Invalid token'], Response::HTTP_BAD_REQUEST);
        }

        if (null !== $user->getEmailVerificationExpiresAt() && $user->getEmailVerificationExpiresAt() < new DateTimeImmutable()) {
            return $this->json(['error' => 'Token expired'], Response::HTTP_BAD_REQUEST);
        }

        $user->setEmailVerified(true);
        $user->setEmailVerificationToken(null);
        $user->setEmailVerificationExpiresAt(null);
        $this->entityManager->flush();

        return $this->json(['success' => true, 'emailVerified' => true]);
    }

    #[Route('/resend-verification', name: 'api_auth_resend_verification', methods: ['POST'])]
    public function resendVerification(Request $request, #[CurrentUser] ?User $user): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], Response::HTTP_UNAUTHORIZED);
        }

        if ($user->isEmailVerified()) {
            return $this->json(['error' => 'Already verified'], Response::HTTP_BAD_REQUEST);
        }

        // Rate limiting
        $limiter = $this->registerLimiter->create('resend_'.$user->getId());
        if (false === $limiter->consume(1)->isAccepted()) {
            return $this->json([
                'error' => 'rate_limit',
                'message' => 'Veuillez attendre avant de renvoyer un email.',
            ], Response::HTTP_TOO_MANY_REQUESTS);
        }

        $verificationToken = bin2hex(random_bytes(32));
        $user->setEmailVerificationToken($verificationToken);
        $user->setEmailVerificationExpiresAt(new DateTimeImmutable('+24 hours'));
        $this->entityManager->flush();

        if (null === $this->mailerService) {
            return $this->json(['error' => 'Email service not configured'], Response::HTTP_SERVICE_UNAVAILABLE);
        }

        try {
            $this->mailerService->sendVerificationEmail($user, $verificationToken);
        } catch (Exception) {
            return $this->json(['error' => 'Failed to send email'], Response::HTTP_INTERNAL_SERVER_ERROR);
        }

        return $this->json(['success' => true]);
    }
}
