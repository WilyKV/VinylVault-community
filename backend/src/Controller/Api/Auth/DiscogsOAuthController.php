<?php

declare(strict_types=1);

namespace App\Controller\Api\Auth;

use App\Entity\User;
use App\Service\DiscogsOAuthService;
use App\Service\EncryptionService;
use App\Service\InstanceAccess;
use Doctrine\ORM\EntityManagerInterface;
use Exception;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Psr\Cache\CacheItemPoolInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/discogs')]
class DiscogsOAuthController extends AbstractController
{
    private const SSO_CODE_TTL = 300; // 5 minutes

    public function __construct(
        private readonly DiscogsOAuthService $discogsOAuthService,
        private readonly EncryptionService $encryptionService,
        private readonly EntityManagerInterface $entityManager,
        private readonly JWTTokenManagerInterface $jwtManager,
        private readonly string $frontendUrl,
        private readonly LoggerInterface $logger,
        private readonly CacheItemPoolInterface $cache,
        private readonly RateLimiterFactory $oauthInitiateLimiter,
        private readonly InstanceAccess $instanceAccess,
    ) {
    }

    private function generateSsoCode(User $user, string $jwt): string
    {
        $code = bin2hex(random_bytes(32));
        $item = $this->cache->getItem('sso_code_'.$code);
        $item->set(['jwt' => $jwt, 'user_id' => $user->getId(), 'auth_version' => $user->getAuthVersion()]);
        $item->expiresAfter(self::SSO_CODE_TTL);
        $this->cache->save($item);

        return $code;
    }

    /**
     * Étape 1: Initialiser le flow OAuth et obtenir l'URL d'autorisation.
     */
    #[Route('/auth/initiate', name: 'discogs_oauth_initiate', methods: ['GET'])]
    #[IsGranted('ROLE_USER')]
    public function initiate(Request $request): JsonResponse
    {
        try {
            $user = $this->getUser();
            if (!$user) {
                return new JsonResponse(['error' => 'Not authenticated'], Response::HTTP_UNAUTHORIZED);
            }

            // Construire l'URL de callback
            $baseUrl = $request->getSchemeAndHttpHost();
            $callbackUrl = $baseUrl.'/api/discogs/auth/callback';

            $result = $this->discogsOAuthService->getRequestToken($callbackUrl, $user->getId());

            return new JsonResponse([
                'authorizeUrl' => $this->discogsOAuthService->getAuthorizeUrl($result['oauth_token']),
            ]);
        } catch (Exception $e) {
            return new JsonResponse([
                'error' => 'Failed to initiate OAuth flow',
                'message' => 'Connexion Discogs temporairement indisponible.',
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    /**
     * Initialiser le flow SSO login via Discogs (PUBLIC - pas de JWT requis).
     */
    #[Route('/auth/initiate-login', name: 'discogs_oauth_initiate_login', methods: ['GET'])]
    public function initiateLogin(Request $request): Response
    {
        // Rate limit OAuth initiation by IP (5/15min)
        $limiter = $this->oauthInitiateLimiter->create('discogs_'.$request->getClientIp());
        if (!$limiter->consume(1)->isAccepted()) {
            return new JsonResponse(
                ['error' => 'Too many OAuth requests. Please try again later.'],
                Response::HTTP_TOO_MANY_REQUESTS,
            );
        }

        try {
            $baseUrl = $request->getSchemeAndHttpHost();
            $callbackUrl = $baseUrl.'/api/discogs/auth/callback';

            $result = $this->discogsOAuthService->getRequestTokenForLogin($callbackUrl);
            $authorizeUrl = $this->discogsOAuthService->getAuthorizeUrl($result['oauth_token']);

            return $this->redirect($authorizeUrl);
        } catch (Exception $e) {
            $this->logger->error('Discogs OAuth initiate-login failed', ['exception' => $e::class]);

            return $this->redirect($this->frontendUrl.'/login?discogs=error&message='.urlencode('Erreur lors de la connexion Discogs'));
        }
    }

    /**
     * Étape 2: Callback après autorisation Discogs (PUBLIC - pas de JWT requis).
     */
    #[Route('/auth/callback', name: 'discogs_oauth_callback', methods: ['GET'])]
    public function callback(Request $request): Response
    {
        try {
            $oauthToken = $request->query->get('oauth_token');
            $oauthVerifier = $request->query->get('oauth_verifier');

            if (!$oauthToken || !$oauthVerifier) {
                return $this->redirect($this->frontendUrl.'/app?discogs=error&message='.urlencode('Missing OAuth parameters'));
            }

            // Récupérer les données OAuth depuis le cache
            $oauthData = $this->discogsOAuthService->getOAuthDataFromToken($oauthToken);
            if (!$oauthData) {
                return $this->redirect($this->frontendUrl.'/app?discogs=error&message='.urlencode('Invalid or expired OAuth token'));
            }

            $isLoginMode = ($oauthData['mode'] ?? 'link') === 'login';

            // Échanger le request token contre un access token
            $tokens = $this->discogsOAuthService->getAccessToken($oauthToken, $oauthVerifier);

            // Chiffrer les tokens avant de les stocker
            $encryptedAccessToken = $this->encryptionService->encrypt($tokens['oauth_token']);
            $encryptedTokenSecret = $this->encryptionService->encrypt($tokens['oauth_token_secret']);

            if ($isLoginMode) {
                return $this->handleLoginCallback($tokens, $encryptedAccessToken, $encryptedTokenSecret);
            }

            return $this->handleLinkCallback($oauthData, $encryptedAccessToken, $encryptedTokenSecret);
        } catch (Exception $e) {
            $this->logger->error('Discogs OAuth callback failed', ['exception' => $e::class]);

            return $this->redirect($this->frontendUrl.'/app?discogs=error&message='.urlencode('Erreur lors de la connexion Discogs'));
        }
    }

    /**
     * Gérer le callback en mode SSO login (trouver ou créer l'utilisateur).
     */
    private function handleLoginCallback(
        array $tokens,
        string $encryptedAccessToken,
        string $encryptedTokenSecret,
    ): Response {
        // Récupérer l'identité Discogs avec les tokens bruts
        try {
            $identity = $this->discogsOAuthService->getIdentityFromTokens(
                $tokens['oauth_token'],
                $tokens['oauth_token_secret'],
            );
        } catch (Exception $e) {
            $this->logger->error('Discogs identity fetch failed during login callback', ['exception' => $e::class]);

            return $this->redirect($this->frontendUrl.'/login?discogs=error&message='.urlencode('Impossible de récupérer votre identité Discogs'));
        }

        // Discogs peut retourner 'username' ou 'name' selon le contexte
        $discogsUsername = $identity['username'] ?? $identity['name'] ?? $identity['id'] ?? null;
        if (!$discogsUsername) {
            return $this->redirect($this->frontendUrl.'/login?discogs=error&message='.urlencode('Impossible de récupérer votre identité Discogs'));
        }

        // Chercher un utilisateur existant par son username Discogs
        $user = $this->entityManager->getRepository(User::class)->findOneBy(['discogsUsername' => $discogsUsername]);
        if ($this->instanceAccess->isRestricted() && (!$user || !$this->instanceAccess->allows($user))) {
            return $this->redirect($this->frontendUrl.'/login?discogs=error&message='.urlencode('Une invitation est nécessaire pour accéder à cette instance.'));
        }

        if (!$user) {
            // Créer un nouvel utilisateur SSO
            $user = new User();
            $user->setEmail('discogs_'.strtolower($discogsUsername).'@vinylvault.local');
            $user->setPassword(password_hash(bin2hex(random_bytes(16)), \PASSWORD_BCRYPT));
            $user->setDisplayName($discogsUsername);
            $user->setDiscogsUsername($discogsUsername);
            $this->entityManager->persist($user);
        }

        // Mettre à jour les tokens Discogs
        $user->setDiscogsAccessToken($encryptedAccessToken);
        $user->setDiscogsAccessTokenSecret($encryptedTokenSecret);

        $this->entityManager->flush();

        // Générer un JWT et le stocker dans le cache avec un code temporaire
        $jwt = $this->jwtManager->create($user);
        $code = $this->generateSsoCode($user, $jwt);

        return $this->redirect($this->frontendUrl.'/app?discogs=login&code='.$code);
    }

    /**
     * Gérer le callback en mode link (lier Discogs à un compte existant).
     */
    private function handleLinkCallback(
        array $oauthData,
        string $encryptedAccessToken,
        string $encryptedTokenSecret,
    ): Response {
        $userId = $oauthData['user_id'] ?? null;
        if (!$userId) {
            return $this->redirect($this->frontendUrl.'/app?discogs=error&message='.urlencode('Invalid or expired OAuth token'));
        }

        $user = $this->entityManager->getRepository(User::class)->find($userId);
        if (!$user || !$this->instanceAccess->allows($user)) {
            return $this->redirect($this->frontendUrl.'/app?discogs=error&message='.urlencode('User not found'));
        }

        $user->setDiscogsAccessToken($encryptedAccessToken);
        $user->setDiscogsAccessTokenSecret($encryptedTokenSecret);

        // Récupérer l'identité Discogs
        try {
            $identity = $this->discogsOAuthService->getIdentity($user);
            // Discogs peut retourner 'username' ou 'name' selon le contexte
            $username = $identity['username'] ?? $identity['name'] ?? $identity['id'] ?? null;
            $user->setDiscogsUsername($username);
        } catch (Exception $e) {
            // Si on ne peut pas récupérer l'identité, ce n'est pas grave
        }

        $this->entityManager->flush();

        return $this->redirect($this->frontendUrl.'/app?discogs=success');
    }

    /**
     * Déconnecter le compte Discogs.
     */
    #[Route('/auth/disconnect', name: 'discogs_oauth_disconnect', methods: ['DELETE'])]
    #[IsGranted('ROLE_USER')]
    public function disconnect(): JsonResponse
    {
        try {
            $user = $this->getUser();
            if (!$user) {
                return new JsonResponse(['error' => 'Not authenticated'], Response::HTTP_UNAUTHORIZED);
            }

            $user->disconnectDiscogs();
            $this->entityManager->flush();

            return new JsonResponse(['success' => true]);
        } catch (Exception $e) {
            return new JsonResponse([
                'error' => 'Failed to disconnect Discogs',
                'message' => $e->getMessage(),
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    /**
     * Obtenir le statut de connexion Discogs.
     */
    #[Route('/auth/status', name: 'discogs_oauth_status', methods: ['GET'])]
    #[IsGranted('ROLE_USER')]
    public function status(): JsonResponse
    {
        $user = $this->getUser();
        if (!$user) {
            return new JsonResponse(['error' => 'Not authenticated'], Response::HTTP_UNAUTHORIZED);
        }

        return new JsonResponse([
            'connected' => $user->isConnectedToDiscogs(),
            'username' => $user->getDiscogsUsername(),
        ]);
    }

    #[Route('/token', name: 'discogs_get_token', methods: ['GET'])]
    #[IsGranted('ROLE_USER')]
    public function getToken(): JsonResponse
    {
        $user = $this->getUser();
        if (!$user) {
            return new JsonResponse(['error' => 'Not authenticated'], Response::HTTP_UNAUTHORIZED);
        }

        return new JsonResponse(['hasToken' => $user->isConnectedToDiscogs()], headers: ['Cache-Control' => 'private, no-store']);
    }
}
