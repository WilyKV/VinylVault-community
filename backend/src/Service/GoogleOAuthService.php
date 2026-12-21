<?php

declare(strict_types=1);

namespace App\Service;

use RuntimeException;
use Symfony\Contracts\Cache\CacheInterface;
use Symfony\Contracts\Cache\ItemInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;

class GoogleOAuthService
{
    private const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';

    private const TOKEN_URL = 'https://oauth2.googleapis.com/token';

    private const USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';

    private const CACHE_TTL = 600;

    public function __construct(
        private readonly HttpClientInterface $httpClient,
        private readonly CacheInterface $cache,
        private readonly string $clientId,
        private readonly string $clientSecret,
    ) {
    }

    /**
     * Générer l'URL d'autorisation Google OAuth2.
     */
    public function getAuthorizationUrl(string $callbackUrl): string
    {
        $state = bin2hex(random_bytes(16));

        // Stocker le state en cache pour validation au callback
        $this->cache->get('google_oauth_state_'.$state, static function (ItemInterface $item) {
            $item->expiresAfter(self::CACHE_TTL);

            return true;
        });

        $params = [
            'client_id' => $this->clientId,
            'redirect_uri' => $callbackUrl,
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'access_type' => 'offline',
            'prompt' => 'select_account',
        ];

        return self::AUTH_URL.'?'.http_build_query($params);
    }

    /**
     * Valider le state parameter.
     */
    public function validateState(string $state): bool
    {
        $result = $this->cache->get('google_oauth_state_'.$state, static function () {
            return null;
        });

        if ($result) {
            $this->cache->delete('google_oauth_state_'.$state);

            return true;
        }

        return false;
    }

    /**
     * Échanger le code d'autorisation contre un access token.
     */
    public function exchangeCode(string $code, string $callbackUrl): array
    {
        $response = $this->httpClient->request('POST', self::TOKEN_URL, [
            'body' => [
                'client_id' => $this->clientId,
                'client_secret' => $this->clientSecret,
                'code' => $code,
                'grant_type' => 'authorization_code',
                'redirect_uri' => $callbackUrl,
            ],
        ]);

        $data = $response->toArray();

        if (!isset($data['access_token'])) {
            throw new RuntimeException('Failed to exchange code for access token');
        }

        return $data;
    }

    /**
     * Récupérer les informations de l'utilisateur Google.
     */
    public function getUserInfo(string $accessToken): array
    {
        $response = $this->httpClient->request('GET', self::USERINFO_URL, [
            'headers' => [
                'Authorization' => 'Bearer '.$accessToken,
            ],
        ]);

        $data = $response->toArray();

        if (!isset($data['email'])) {
            throw new RuntimeException('Failed to get user info from Google');
        }

        return $data;
    }
}
