<?php

declare(strict_types=1);

namespace App\Service;

use Psr\Log\LoggerInterface;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Contracts\HttpClient\Exception\TransportExceptionInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;
use Symfony\Contracts\HttpClient\ResponseInterface;

final readonly class MusicHttpClient
{
    public function __construct(
        private HttpClientInterface $httpClient,
        private OutboundBudget $budget,
        private LoggerInterface $logger,
        private MusicTraffic $traffic,
        private ?CataloguePilot $pilot = null,
    ) {
    }

    /**
     * @param array<string, mixed> $options
     */
    public function request(string $method, string $url, array $options = [], ?int $userId = null): ResponseInterface
    {
        $provider = str_starts_with($url, 'https://api.deezer.com/') ? 'deezer' : 'discogs';
        if ($this->pilot?->isPrivate() || ('discogs' === $provider && $this->pilot?->usesIndependentCatalogue())) {
            throw new ServiceUnavailableHttpException(null, 'External music providers are disabled for the catalogue pilot.');
        }

        $start = microtime(true);

        try {
            $lease = $this->budget->acquire($provider, $userId);
        } catch (TooManyRequestsHttpException $e) {
            $this->logger->info('music.throttled', ['provider' => $provider, 'retry_after' => $e->getHeaders()['Retry-After'] ?? 0]);
            $this->traffic->record($provider, null);

            throw $e;
        }
        $delay = 0;
        $status = 0;

        try {
            $response = $this->httpClient->request($method, $url, [
                'timeout' => 4,
                'max_duration' => 8,
                'max_redirects' => 0,
                'buffer' => true,
            ] + $options);
            $status = $response->getStatusCode();
            if (429 === $status) {
                $delay = self::retryDelay($response->getHeaders(false)['retry-after'][0] ?? '');
                $response->cancel();

                throw new TooManyRequestsHttpException($delay, 'Music service temporarily rate limited');
            }
            $response->getContent();

            return $response;
        } catch (TransportExceptionInterface $e) {
            $status = 0;

            throw $e;
        } finally {
            $this->budget->release($provider, $lease, $delay);
            $this->traffic->record($provider, $status);
            $this->logger->log($status >= 400 || !$status ? 'warning' : 'info', 'music.request', [
                'provider' => $provider,
                'status' => $status,
                'elapsed_ms' => (int) ((microtime(true) - $start) * 1000),
                'retry_after' => $delay,
            ]);
        }
    }

    public static function retryDelay(string $header): int
    {
        $header = trim($header);
        if (ctype_digit($header)) {
            return max(1, min(86400, (int) $header));
        }
        $date = strtotime($header);

        return false === $date ? 60 : max(1, min(86400, $date - time()));
    }
}
