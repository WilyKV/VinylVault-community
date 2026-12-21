<?php

declare(strict_types=1);

namespace App\DTO\Response;

use JsonSerializable;

final class ErrorResponse implements JsonSerializable
{
    /**
     * @param array<string, mixed> $details
     */
    public function __construct(
        public readonly string $error,
        public readonly string $message,
        public readonly array $details = [],
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function jsonSerialize(): array
    {
        $response = [
            'error' => $this->error,
            'message' => $this->message,
        ];

        if (!empty($this->details)) {
            $response['details'] = $this->details;
        }

        return $response;
    }
}
