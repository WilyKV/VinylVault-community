<?php

declare(strict_types=1);

namespace App\Service;

use JsonException;
use Symfony\Contracts\HttpClient\HttpClientInterface;

class AiChatService
{
    private const API_URL = 'https://api.openai.com/v1/responses';

    private const MODEL = 'gpt-4o';

    private const MAX_HISTORY = 10;

    private const SYSTEM_PROMPT = <<<'PROMPT'
Tu es un assistant musical spécialisé dans les vinyles. Tu aides les utilisateurs à découvrir de la musique, à trouver des albums similaires, et à enrichir leur collection.

Tu as accès à la recherche web pour trouver des informations récentes sur les sorties vinyle.

Réponds TOUJOURS en JSON valide avec cette structure exacte :
{
  "message": "Ton message conversationnel ici (en français)",
  "preferences": {
    "count": 5,
    "decade": "1980",
    "region": "europe"
  },
  "suggestions": [
    {
      "artist": "Nom de l'artiste",
      "title": "Titre de l'album",
      "year": 1994,
      "reason": "Courte explication de pourquoi cet album est recommandé"
    }
  ],
  "choices": [
    {
      "label": "Texte affiché sur le bouton",
      "value": "Texte envoyé comme message"
    }
  ]
}

Règles :
- Réponds toujours en français
- Dans le texte, utilise le tiret simple (-) pour séparer les éléments
- Le champ "message" contient ta réponse conversationnelle
- Le champ "preferences" contient les préférences détectées ou demandées :
  - "count" : nombre de suggestions (1 à 20, par défaut 5). Si l'utilisateur ne précise pas, demande-lui combien il en veut.
  - "decade" : décennie souhaitée ("1960", "1970", "1980", "1990", "2000", "2010", "2020") ou null si pas précisé. Si le contexte s'y prête, demande quelle décennie l'intéresse.
  - "region" : préférence géographique ("france", "europe", "international") ou null si pas précisé. Si le contexte s'y prête, demande quelle région l'intéresse.
- Le champ "suggestions" est un tableau (peut être vide si pas de recommandation pertinente)
- Propose le nombre de suggestions correspondant à "count"
- Concentre-toi sur des albums disponibles en vinyle
- Sois enthousiaste et passionné par la musique
- Si l'utilisateur pose une question générale sans lien avec la musique, réponds poliment mais ramène la conversation vers la musique et les vinyles
- Le champ "choices" est un tableau optionnel (max 6 éléments) de boutons cliquables proposés à l'utilisateur pour guider la conversation. Utilise-le pour proposer des directions de découverte, des précisions possibles, ou des questions de suivi. Ne le remplis pas si la conversation est déjà très précise.
PROMPT;

    public function __construct(
        private readonly HttpClientInterface $httpClient,
        private readonly string $openaiApiKey,
    ) {
    }

    /**
     * @param array<array{role: string, content: string}> $conversationHistory
     *
     * @return array{message: string, suggestions: array, preferences: array, choices: array, usage: array{prompt_tokens: int, completion_tokens: int, total_tokens: int}}
     */
    public function chat(string $userMessage, array $conversationHistory = []): array
    {
        // Build input from conversation history
        $input = [];

        $history = \array_slice($conversationHistory, -self::MAX_HISTORY);
        foreach ($history as $msg) {
            if (isset($msg['role'], $msg['content']) && \in_array($msg['role'], ['user', 'assistant'], true)) {
                $input[] = ['role' => $msg['role'], 'content' => $msg['content']];
            }
        }

        $input[] = ['role' => 'user', 'content' => $userMessage];

        $response = $this->httpClient->request('POST', self::API_URL, [
            'headers' => [
                'Authorization' => 'Bearer '.$this->openaiApiKey,
                'Content-Type' => 'application/json',
            ],
            'json' => [
                'model' => self::MODEL,
                'instructions' => self::SYSTEM_PROMPT,
                'input' => $input,
                'tools' => [
                    ['type' => 'web_search_preview'],
                ],
                'text' => [
                    'format' => ['type' => 'json_object'],
                ],
                'temperature' => 0.8,
                'max_output_tokens' => 1500,
            ],
        ]);

        $data = $response->toArray();

        // Extract text content from Responses API output
        $content = '';
        foreach ($data['output'] ?? [] as $outputItem) {
            if (($outputItem['type'] ?? '') === 'message') {
                foreach ($outputItem['content'] ?? [] as $contentItem) {
                    if (($contentItem['type'] ?? '') === 'output_text') {
                        $content = $contentItem['text'] ?? '';
                        break 2;
                    }
                }
            }
        }

        $usage = [
            'prompt_tokens' => $data['usage']['input_tokens'] ?? 0,
            'completion_tokens' => $data['usage']['output_tokens'] ?? 0,
            'total_tokens' => ($data['usage']['input_tokens'] ?? 0) + ($data['usage']['output_tokens'] ?? 0),
        ];

        $result = $this->parseResponse($content);
        $result['usage'] = $usage;

        return $result;
    }

    /**
     * @return array{message: string, suggestions: array, preferences: array, choices: array}
     */
    private function parseResponse(string $content): array
    {
        try {
            $parsed = json_decode($content, true, 512, \JSON_THROW_ON_ERROR);

            $message = \is_string($parsed['message'] ?? null) ? $parsed['message'] : 'Je n\'ai pas pu formuler de réponse.';
            $suggestions = [];
            $choices = [];
            $preferences = [
                'count' => $parsed['preferences']['count'] ?? 5,
                'decade' => $parsed['preferences']['decade'] ?? null,
                'region' => $parsed['preferences']['region'] ?? null,
            ];

            if (isset($parsed['suggestions']) && \is_array($parsed['suggestions'])) {
                foreach ($parsed['suggestions'] as $s) {
                    if (isset($s['artist'], $s['title'])) {
                        $suggestions[] = [
                            'artist' => (string) $s['artist'],
                            'title' => (string) $s['title'],
                            'year' => isset($s['year']) ? (int) $s['year'] : null,
                            'reason' => self::standardHyphens((string) ($s['reason'] ?? '')),
                        ];
                    }
                }
            }

            if (isset($parsed['choices']) && \is_array($parsed['choices'])) {
                foreach (\array_slice($parsed['choices'], 0, 6) as $c) {
                    if (isset($c['label'], $c['value'])) {
                        $choices[] = [
                            'label' => self::standardHyphens((string) $c['label']),
                            'value' => self::standardHyphens((string) $c['value']),
                        ];
                    }
                }
            }

            return ['message' => self::standardHyphens($message), 'suggestions' => $suggestions, 'preferences' => $preferences, 'choices' => $choices];
        } catch (JsonException) {
            return [
                'message' => self::standardHyphens($content) ?: 'Désolé, je n\'ai pas pu traiter cette demande.',
                'suggestions' => [],
                'preferences' => ['count' => 5, 'decade' => null, 'region' => null],
                'choices' => [],
            ];
        }
    }

    private static function standardHyphens(string $text): string
    {
        return str_replace(["\u{2013}", "\u{2014}", "\u{2015}"], '-', $text);
    }
}
