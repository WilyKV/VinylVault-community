<?php

declare(strict_types=1);

namespace App\Controller\Api\Auth;

use App\Entity\User;
use App\Service\GoogleOAuthService;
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

#[Route('/api/google')]
class GoogleOAuthController extends AbstractController
{
    private const SSO_CODE_TTL = 300; // 5 minutes

    public function __construct(
        private readonly GoogleOAuthService $googleOAuthService,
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
     * Initialiser le flow SSO login via Google (PUBLIC).
     */
    #[Route('/auth/initiate-login', name: 'google_oauth_initiate_login', methods: ['GET'])]
    public function initiateLogin(Request $request): Response
    {
        // Rate limit OAuth initiation by IP (5/15min)
        $limiter = $this->oauthInitiateLimiter->create('google_'.$request->getClientIp());
        if (!$limiter->consume(1)->isAccepted()) {
            return new JsonResponse(
                ['error' => 'Too many OAuth requests. Please try again later.'],
                Response::HTTP_TOO_MANY_REQUESTS,
            );
        }

        try {
            $baseUrl = $request->getSchemeAndHttpHost();
            $callbackUrl = $baseUrl.'/api/google/auth/callback';

            $authorizeUrl = $this->googleOAuthService->getAuthorizationUrl($callbackUrl);

            return $this->redirect($authorizeUrl);
        } catch (Exception $e) {
            $this->logger->error('Google OAuth initiate failed', ['error' => $e->getMessage()]);

            return $this->redirect($this->frontendUrl.'/login?google=error&message='.urlencode('Erreur lors de la connexion Google'));
        }
    }

    /**
     * Callback après autorisation Google (PUBLIC).
     */
    #[Route('/auth/callback', name: 'google_oauth_callback', methods: ['GET'])]
    public function callback(Request $request): Response
    {
        if ($this->instanceAccess->isRestricted()) {
            return $this->redirect($this->frontendUrl.'/login');
        }

        try {
            $code = $request->query->get('code');
            $state = $request->query->get('state');
            $error = $request->query->get('error');

            if ($error) {
                return $this->redirect($this->frontendUrl.'/login?google=error&message='.urlencode('Autorisation refusée'));
            }

            if (!$code || !$state) {
                return $this->redirect($this->frontendUrl.'/login?google=error&message='.urlencode('Paramètres OAuth manquants'));
            }

            // Valider le state pour prévenir CSRF
            if (!$this->googleOAuthService->validateState($state)) {
                return $this->redirect($this->frontendUrl.'/login?google=error&message='.urlencode('State invalide ou expiré'));
            }

            // Échanger le code contre un access token
            $baseUrl = $request->getSchemeAndHttpHost();
            $callbackUrl = $baseUrl.'/api/google/auth/callback';
            $tokenData = $this->googleOAuthService->exchangeCode($code, $callbackUrl);

            // Récupérer les informations utilisateur
            $userInfo = $this->googleOAuthService->getUserInfo($tokenData['access_token']);

            $email = $userInfo['email'];
            $displayName = $userInfo['name'] ?? null;

            // Chercher un utilisateur existant par email
            $user = $this->entityManager->getRepository(User::class)->findOneBy(['email' => $email]);

            if (!$user) {
                // Créer un nouvel utilisateur
                $user = new User();
                $user->setEmail($email);
                $user->setPassword(password_hash(bin2hex(random_bytes(16)), \PASSWORD_BCRYPT));
                $user->setDisplayName($displayName);
                $this->entityManager->persist($user);
                $this->entityManager->flush();
            }

            // Générer un JWT et le stocker dans le cache avec un code temporaire
            $jwt = $this->jwtManager->create($user);
            $code = $this->generateSsoCode($user, $jwt);

            return $this->redirect($this->frontendUrl.'/?google=login&code='.$code);
        } catch (Exception $e) {
            $this->logger->error('Google OAuth callback failed', ['error' => $e->getMessage()]);

            return $this->redirect($this->frontendUrl.'/login?google=error&message='.urlencode('Erreur lors de la connexion Google'));
        }
    }
}
