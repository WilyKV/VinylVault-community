<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\User;
use Exception;
use RuntimeException;
use Symfony\Contracts\Cache\CacheInterface;
use Symfony\Contracts\Cache\ItemInterface;

/**
 * Service pour gérer l'authentification OAuth 1.0a avec Discogs.
 */
class DiscogsOAuthService
{
    private const DISCOGS_API_BASE = 'https://api.discogs.com';

    private const CACHE_TTL = 600; // 10 minutes pour les request tokens

    public function __construct(
        private readonly MusicHttpClient $httpClient,
        private readonly CacheInterface $cache,
        private readonly EncryptionService $encryptionService,
        private readonly string $consumerKey,
        private readonly string $consumerSecret,
    ) {
    }

    /**
     * Étape 1: Obtenir un request token et créer un state pour l'utilisateur.
     */
    public function getRequestToken(string $callbackUrl, int $userId): array
    {
        $data = $this->fetchRequestToken($callbackUrl);

        $this->cache->get(
            'discogs_oauth_data_'.$data['oauth_token'],
            static function (ItemInterface $item) use ($data, $userId) {
                $item->expiresAfter(self::CACHE_TTL);

                return [
                    'token_secret' => $data['oauth_token_secret'],
                    'user_id' => $userId,
                    'mode' => 'link',
                ];
            },
        );

        return $data;
    }

    /**
     * Obtenir un request token pour le flow SSO login (pas d'utilisateur authentifié).
     */
    public function getRequestTokenForLogin(string $callbackUrl): array
    {
        $data = $this->fetchRequestToken($callbackUrl);

        $this->cache->get(
            'discogs_oauth_data_'.$data['oauth_token'],
            static function (ItemInterface $item) use ($data) {
                $item->expiresAfter(self::CACHE_TTL);

                return [
                    'token_secret' => $data['oauth_token_secret'],
                    'user_id' => null,
                    'mode' => 'login',
                ];
            },
        );

        return $data;
    }

    /**
     * Faire l'appel HTTP pour obtenir un request token Discogs.
     */
    private function fetchRequestToken(string $callbackUrl): array
    {
        $url = self::DISCOGS_API_BASE.'/oauth/request_token';

        $oauthParams = [
            'oauth_consumer_key' => $this->consumerKey,
            'oauth_nonce' => $this->generateNonce(),
            'oauth_signature_method' => 'PLAINTEXT',
            'oauth_timestamp' => (string) time(),
            'oauth_callback' => $callbackUrl,
            'oauth_signature' => $this->consumerSecret.'&',
        ];

        $response = $this->httpClient->request('GET', $url, [
            'headers' => [
                'Authorization' => $this->buildAuthorizationHeader($oauthParams),
                'User-Agent' => 'VinylVault/1.0',
            ],
        ]);

        $content = $response->getContent();
        parse_str($content, $data);

        if (!isset($data['oauth_token']) || !isset($data['oauth_token_secret'])) {
            throw new RuntimeException('Failed to get request token from Discogs');
        }

        return [
            'oauth_token' => $data['oauth_token'],
            'oauth_token_secret' => $data['oauth_token_secret'],
        ];
    }

    /**
     * Étape 2: Générer l'URL d'autorisation.
     */
    public function getAuthorizeUrl(string $requestToken): string
    {
        return 'https://www.discogs.com/oauth/authorize?oauth_token='.$requestToken;
    }

    /**
     * Récupérer l'user ID depuis le oauth_token.
     */
    public function getUserIdFromToken(string $oauthToken): ?int
    {
        $data = $this->getOAuthDataFromToken($oauthToken);

        return $data['user_id'] ?? null;
    }

    /**
     * Récupérer toutes les données OAuth depuis le cache (mode, user_id, token_secret).
     */
    public function getOAuthDataFromToken(string $oauthToken): ?array
    {
        try {
            $data = $this->cache->get('discogs_oauth_data_'.$oauthToken, static function () {
                return null;
            });

            return $data;
        } catch (Exception $e) {
            return null;
        }
    }

    /**
     * Étape 3: Échanger le request token + verifier contre un access token.
     */
    public function getAccessToken(string $requestToken, string $verifier): array
    {
        // Récupérer les données OAuth depuis le cache
        $oauthData = $this->getOAuthDataFromToken($requestToken);
        $tokenSecret = $oauthData['token_secret'] ?? throw new RuntimeException('Token secret not found');

        $url = self::DISCOGS_API_BASE.'/oauth/access_token';

        $oauthParams = [
            'oauth_consumer_key' => $this->consumerKey,
            'oauth_nonce' => $this->generateNonce(),
            'oauth_token' => $requestToken,
            'oauth_signature_method' => 'PLAINTEXT',
            'oauth_timestamp' => (string) time(),
            'oauth_verifier' => $verifier,
            'oauth_signature' => $this->consumerSecret.'&'.$tokenSecret,
        ];

        $response = $this->httpClient->request('POST', $url, [
            'headers' => [
                'Authorization' => $this->buildAuthorizationHeader($oauthParams),
                'User-Agent' => 'VinylVault/1.0',
                'Content-Type' => 'application/x-www-form-urlencoded',
            ],
        ]);

        $content = $response->getContent();
        parse_str($content, $data);

        if (!isset($data['oauth_token']) || !isset($data['oauth_token_secret'])) {
            throw new RuntimeException('Failed to get access token from Discogs');
        }

        // Supprimer le token secret du cache
        $this->cache->delete('discogs_oauth_data_'.$requestToken);

        return [
            'oauth_token' => $data['oauth_token'],
            'oauth_token_secret' => $data['oauth_token_secret'],
        ];
    }

    /**
     * Faire une requête authentifiée avec les tokens OAuth d'un utilisateur.
     */
    public function makeAuthenticatedRequest(
        string $method,
        string $url,
        User $user,
        array $params = [],
    ): array {
        $encryptedAccessToken = $user->getDiscogsAccessToken();
        $encryptedTokenSecret = $user->getDiscogsAccessTokenSecret();

        if (!$encryptedAccessToken || !$encryptedTokenSecret) {
            throw new RuntimeException('User not connected to Discogs');
        }

        // Déchiffrer les tokens avant de les utiliser
        $accessToken = $this->encryptionService->decrypt($encryptedAccessToken);
        $tokenSecret = $this->encryptionService->decrypt($encryptedTokenSecret);

        $requestUrl = $url;
        if ('GET' === $method && !empty($params)) {
            $requestUrl .= '?'.http_build_query($params);
        }

        $oauthParams = [
            'oauth_consumer_key' => $this->consumerKey,
            'oauth_nonce' => $this->generateNonce(),
            'oauth_token' => $accessToken,
            'oauth_signature_method' => 'PLAINTEXT',
            'oauth_timestamp' => (string) time(),
            'oauth_signature' => $this->consumerSecret.'&'.$tokenSecret,
        ];

        $headers = [
            'Authorization' => $this->buildAuthorizationHeader($oauthParams),
            'User-Agent' => 'VinylVault/1.0',
        ];

        $options = ['headers' => $headers];

        if ('POST' === $method && !empty($params)) {
            $options['json'] = $params;
        }

        return $this->httpClient->request($method, $requestUrl, $options, $user->getId())->toArray();
    }

    /**
     * Récupérer l'identité Discogs de l'utilisateur.
     */
    public function getIdentity(User $user): array
    {
        return $this->makeAuthenticatedRequest(
            'GET',
            self::DISCOGS_API_BASE.'/oauth/identity',
            $user,
        );
    }

    /**
     * Récupérer l'identité Discogs avec des tokens bruts (pour SSO login).
     */
    public function getIdentityFromTokens(string $accessToken, string $tokenSecret): array
    {
        $oauthParams = [
            'oauth_consumer_key' => $this->consumerKey,
            'oauth_nonce' => $this->generateNonce(),
            'oauth_token' => $accessToken,
            'oauth_signature_method' => 'PLAINTEXT',
            'oauth_timestamp' => (string) time(),
            'oauth_signature' => $this->consumerSecret.'&'.$tokenSecret,
        ];

        $response = $this->httpClient->request('GET', self::DISCOGS_API_BASE.'/oauth/identity', [
            'headers' => [
                'Authorization' => $this->buildAuthorizationHeader($oauthParams),
                'User-Agent' => 'VinylVault/1.0',
            ],
        ]);

        return $response->toArray();
    }

    private function generateNonce(): string
    {
        return bin2hex(random_bytes(16));
    }

    private function buildAuthorizationHeader(array $params): string
    {
        $parts = [];
        foreach ($params as $key => $value) {
            $parts[] = $key.'="'.rawurlencode($value).'"';
        }

        return 'OAuth '.implode(', ', $parts);
    }
}
