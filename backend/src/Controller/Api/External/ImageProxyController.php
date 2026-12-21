<?php

declare(strict_types=1);

namespace App\Controller\Api\External;

use Exception;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Contracts\HttpClient\HttpClientInterface;

#[Route('/api/image-proxy')]
final class ImageProxyController extends AbstractController
{
    public function __construct(
        private readonly HttpClientInterface $httpClient,
        private readonly RateLimiterFactory $imageProxyLimiter,
        private readonly string $corsAllowOrigin = '^https?://(localhost|127\.0\.0\.1)(:[0-9]+)?$',
    ) {
    }

    /**
     * Proxy external images to avoid CORS issues (especially for Discogs).
     */
    #[Route('', name: 'api_image_proxy', methods: ['GET'])]
    public function proxy(Request $request): Response
    {
        // Rate limit by IP to prevent abuse
        $limiter = $this->imageProxyLimiter->create($request->getClientIp() ?? 'unknown');
        $limit = $limiter->consume(1);
        if (!$limit->isAccepted()) {
            return new JsonResponse(
                ['error' => 'Too many image requests. Please slow down.'],
                Response::HTTP_TOO_MANY_REQUESTS,
            );
        }

        $url = $request->query->get('url');

        if (!$url || !filter_var($url, \FILTER_VALIDATE_URL)) {
            return $this->json([
                'error' => 'invalid_url',
                'message' => 'URL invalide',
            ], Response::HTTP_BAD_REQUEST);
        }

        // Only allow specific domains to prevent abuse
        $allowedDomains = ['i.discogs.com', 'i.scdn.co', 'coverartarchive.org'];
        $host = parse_url($url, \PHP_URL_HOST);

        if (!\in_array($host, $allowedDomains, true)
            || 'https' !== parse_url($url, \PHP_URL_SCHEME)
            || null !== parse_url($url, \PHP_URL_USER)
            || null !== parse_url($url, \PHP_URL_PORT)) {
            return $this->json([
                'error' => 'forbidden_domain',
                'message' => 'Domaine non autorisé',
            ], Response::HTTP_FORBIDDEN);
        }

        try {
            $response = $this->httpClient->request('GET', $url, [
                'timeout' => 4,
                'max_duration' => 8,
                'max_redirects' => 0,
                'buffer' => false,
                'headers' => [
                    'User-Agent' => 'VinylVault/1.0',
                ],
            ]);

            if (Response::HTTP_OK !== $response->getStatusCode()) {
                $response->cancel();

                return $this->json(['error' => 'image_unavailable'], Response::HTTP_BAD_GATEWAY);
            }

            $content = '';
            foreach ($this->httpClient->stream($response) as $chunk) {
                $content .= $chunk->getContent();
                if (\strlen($content) > 5 * 1024 * 1024) {
                    $response->cancel();

                    return $this->json(['error' => 'image_too_large'], 413);
                }
            }

            $info = @getimagesizefromstring($content);
            $contentType = $info['mime'] ?? '';
            if (!\in_array($contentType, ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], true)) {
                return $this->json(['error' => 'unsupported_image'], Response::HTTP_UNSUPPORTED_MEDIA_TYPE);
            }

            $headers = [
                'X-Content-Type-Options' => 'nosniff',
                'Content-Type' => $contentType,
                'Cache-Control' => 'public, max-age=86400', // Cache for 24 hours
            ];

            $origin = $request->headers->get('Origin');
            if (null !== $origin && '' !== $origin) {
                $pattern = trim($this->corsAllowOrigin, "'\"");
                if ('' !== $pattern && preg_match('{'.$pattern.'}', $origin)) {
                    $headers['Access-Control-Allow-Origin'] = $origin;
                    $headers['Vary'] = 'Origin';
                }
            }

            return new Response($content, Response::HTTP_OK, $headers);
        } catch (Exception $e) {
            return $this->json([
                'error' => 'fetch_failed',
                'message' => 'Impossible de récupérer l\'image',
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
    }
}
