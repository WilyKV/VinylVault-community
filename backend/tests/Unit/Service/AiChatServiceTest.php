<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Service\AiChatService;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use Symfony\Contracts\HttpClient\HttpClientInterface;
use Symfony\Contracts\HttpClient\ResponseInterface;

class AiChatServiceTest extends TestCase
{
    private AiChatService $service;

    private MockObject&HttpClientInterface $httpClient;

    protected function setUp(): void
    {
        $this->httpClient = $this->createMock(HttpClientInterface::class);
        $this->service = new AiChatService($this->httpClient, 'test-api-key');
    }

    private function makeResponsesApiResponse(string $textContent, int $inputTokens = 100, int $outputTokens = 200): ResponseInterface
    {
        $data = [
            'output' => [
                [
                    'type' => 'message',
                    'content' => [
                        [
                            'type' => 'output_text',
                            'text' => $textContent,
                        ],
                    ],
                ],
            ],
            'usage' => ['input_tokens' => $inputTokens, 'output_tokens' => $outputTokens],
        ];

        $response = $this->createMock(ResponseInterface::class);
        $response->method('toArray')->willReturn($data);

        return $response;
    }

    public function testChatReturnsParsedResponseWithSuggestions(): void
    {
        $jsonContent = json_encode([
            'message' => "Voici mes suggestions \u{2014} trois classiques !",
            'preferences' => ['count' => 3, 'decade' => '1970', 'region' => 'france'],
            'suggestions' => [
                ['artist' => 'Pink Floyd', 'title' => 'The Dark Side of the Moon', 'year' => 1973, 'reason' => "Rock progressif \u{2013} chef-d'œuvre"],
                ['artist' => 'Led Zeppelin', 'title' => 'IV', 'year' => 1971, 'reason' => 'Classique'],
                ['artist' => 'The Beach Boys', 'title' => "Good Vibrations \u{2014} Best of The Beach Boys", 'year' => 1975, 'reason' => 'Harmonies vocales'],
            ],
        ]);

        $this->httpClient->expects($this->once())
            ->method('request')
            ->willReturn($this->makeResponsesApiResponse($jsonContent, 100, 200));

        $result = $this->service->chat('Recommande-moi des vinyles des années 70');

        $this->assertSame('Voici mes suggestions - trois classiques !', $result['message']);
        $this->assertCount(3, $result['suggestions']);
        $this->assertSame('Pink Floyd', $result['suggestions'][0]['artist']);
        $this->assertSame('The Dark Side of the Moon', $result['suggestions'][0]['title']);
        $this->assertSame(1973, $result['suggestions'][0]['year']);
        $this->assertSame("Rock progressif - chef-d'œuvre", $result['suggestions'][0]['reason']);
        $this->assertSame("Good Vibrations \u{2014} Best of The Beach Boys", $result['suggestions'][2]['title']);
        $this->assertSame(3, $result['preferences']['count']);
        $this->assertSame('1970', $result['preferences']['decade']);
        $this->assertSame('france', $result['preferences']['region']);
        $this->assertSame(300, $result['usage']['total_tokens']);
    }

    public function testChatHandlesInvalidJsonResponse(): void
    {
        $this->httpClient->expects($this->once())
            ->method('request')
            ->willReturn($this->makeResponsesApiResponse("Invalid JSON \u{2015} {broken", 10, 5));

        $result = $this->service->chat('Test');

        // Falls back to raw content as message
        $this->assertSame('Invalid JSON - {broken', $result['message']);
        $this->assertSame([], $result['suggestions']);
        $this->assertSame(5, $result['preferences']['count']);
        $this->assertNull($result['preferences']['decade']);
        $this->assertNull($result['preferences']['region']);
    }

    public function testChatHandlesEmptySuggestions(): void
    {
        $jsonContent = json_encode([
            'message' => 'Je ne connais pas cet artiste.',
            'preferences' => ['count' => 5, 'decade' => null, 'region' => null],
            'suggestions' => [],
        ]);

        $this->httpClient->expects($this->once())
            ->method('request')
            ->willReturn($this->makeResponsesApiResponse($jsonContent, 50, 20));

        $result = $this->service->chat('Artiste inconnu');

        $this->assertSame('Je ne connais pas cet artiste.', $result['message']);
        $this->assertSame([], $result['suggestions']);
    }

    public function testChatSkipsSuggestionsWithMissingArtistOrTitle(): void
    {
        $jsonContent = json_encode([
            'message' => 'Voici.',
            'preferences' => ['count' => 5, 'decade' => null, 'region' => null],
            'suggestions' => [
                ['artist' => 'Pink Floyd'],            // missing title
                ['title' => 'Thriller'],               // missing artist
                ['artist' => 'David Bowie', 'title' => 'Heroes', 'year' => 1977, 'reason' => 'Excellent'],
            ],
        ]);

        $this->httpClient->expects($this->once())
            ->method('request')
            ->willReturn($this->makeResponsesApiResponse($jsonContent, 80, 40));

        $result = $this->service->chat('Test');

        $this->assertCount(1, $result['suggestions']);
        $this->assertSame('David Bowie', $result['suggestions'][0]['artist']);
    }

    public function testChatLimitsConversationHistoryToLast10Messages(): void
    {
        // Build 15 history messages
        $history = [];
        for ($i = 1; $i <= 15; ++$i) {
            $history[] = ['role' => 0 === $i % 2 ? 'assistant' : 'user', 'content' => "Message $i"];
        }

        $jsonContent = json_encode(['message' => 'OK', 'preferences' => ['count' => 5, 'decade' => null, 'region' => null], 'suggestions' => []]);

        $capturedOptions = null;
        $this->httpClient->expects($this->once())
            ->method('request')
            ->with(
                'POST',
                $this->anything(),
                $this->callback(static function ($options) use (&$capturedOptions) {
                    $capturedOptions = $options;

                    return true;
                }),
            )
            ->willReturn($this->makeResponsesApiResponse($jsonContent, 200, 10));

        $this->service->chat('New message', $history);

        // Responses API uses 'input' instead of 'messages'
        $this->assertNotNull($capturedOptions);
        $input = $capturedOptions['json']['input'];
        // 10 history + 1 current = 11 total (no system message in input)
        $this->assertCount(11, $input);
        $this->assertSame('user', $input[10]['role']);
        $this->assertSame('New message', $input[10]['content']);
    }

    public function testChatFiltersInvalidRolesFromHistory(): void
    {
        $history = [
            ['role' => 'user', 'content' => 'Valid user'],
            ['role' => 'assistant', 'content' => 'Valid assistant'],
            ['role' => 'system', 'content' => 'Injected system'],  // Should be filtered
            ['role' => 'user', 'content' => 'Another user'],
        ];

        $jsonContent = json_encode(['message' => 'OK', 'preferences' => ['count' => 5, 'decade' => null, 'region' => null], 'suggestions' => []]);

        $capturedOptions = null;
        $this->httpClient->expects($this->once())
            ->method('request')
            ->with('POST', $this->anything(), $this->callback(static function ($options) use (&$capturedOptions) {
                $capturedOptions = $options;

                return true;
            }))
            ->willReturn($this->makeResponsesApiResponse($jsonContent, 50, 10));

        $this->service->chat('Test', $history);

        // 3 valid history (system role filtered) + 1 current = 4
        $this->assertNotNull($capturedOptions);
        $input = $capturedOptions['json']['input'];
        $this->assertCount(4, $input);

        $roles = array_column($input, 'role');
        $this->assertSame(['user', 'assistant', 'user', 'user'], $roles);
    }

    public function testChatHandlesMissingContentInResponse(): void
    {
        // Empty output array
        $response = $this->createMock(ResponseInterface::class);
        $response->method('toArray')->willReturn([
            'output' => [],
            'usage' => ['input_tokens' => 5, 'output_tokens' => 0],
        ]);

        $this->httpClient->expects($this->once())
            ->method('request')
            ->willReturn($response);

        $result = $this->service->chat('Test');

        // Empty content → parseResponse falls back
        $this->assertArrayHasKey('message', $result);
        $this->assertArrayHasKey('suggestions', $result);
        $this->assertArrayHasKey('preferences', $result);
        $this->assertArrayHasKey('choices', $result);
    }

    public function testChatUsesCorrectModelAndParameters(): void
    {
        $jsonContent = json_encode(['message' => 'OK', 'preferences' => ['count' => 5, 'decade' => null, 'region' => null], 'suggestions' => []]);

        $capturedOptions = null;
        $this->httpClient->expects($this->once())
            ->method('request')
            ->with('POST', $this->anything(), $this->callback(static function ($options) use (&$capturedOptions) {
                $capturedOptions = $options;

                return true;
            }))
            ->willReturn($this->makeResponsesApiResponse($jsonContent, 10, 5));

        $this->service->chat('Test');

        $this->assertNotNull($capturedOptions);
        $this->assertSame('gpt-4o', $capturedOptions['json']['model']);
        $this->assertSame(['format' => ['type' => 'json_object']], $capturedOptions['json']['text']);
        $this->assertSame(0.8, $capturedOptions['json']['temperature']);
        $this->assertSame(1500, $capturedOptions['json']['max_output_tokens']);
        $this->assertStringContainsString('Bearer test-api-key', $capturedOptions['headers']['Authorization']);
        // Verify web search tool is included
        $this->assertContains(['type' => 'web_search_preview'], $capturedOptions['json']['tools']);
    }

    public function testChatParsesChoicesFromResponse(): void
    {
        $jsonContent = json_encode([
            'message' => 'Que préférez-vous ?',
            'preferences' => ['count' => 5, 'decade' => null, 'region' => null],
            'suggestions' => [],
            'choices' => [
                ['label' => "Rock \u{2014} Années 70", 'value' => "Je veux du rock \u{2014} années 70"],
                ['label' => 'Jazz fusion', 'value' => 'Propose-moi du jazz fusion'],
            ],
        ]);

        $this->httpClient->expects($this->once())
            ->method('request')
            ->willReturn($this->makeResponsesApiResponse($jsonContent));

        $result = $this->service->chat('Recommande-moi de la musique');

        $this->assertArrayHasKey('choices', $result);
        $this->assertCount(2, $result['choices']);
        $this->assertSame('Rock - Années 70', $result['choices'][0]['label']);
        $this->assertSame('Je veux du rock - années 70', $result['choices'][0]['value']);
    }
}
