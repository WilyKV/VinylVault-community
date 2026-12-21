<?php

declare(strict_types=1);

namespace App\DTO\Response;

use JsonSerializable;

final class PaginatedResponse implements JsonSerializable
{
    /**
     * @param array<mixed> $data
     */
    public function __construct(
        public readonly array $data,
        public readonly int $currentPage,
        public readonly int $totalPages,
        public readonly int $totalItems,
        public readonly int $itemsPerPage,
    ) {
    }

    /**
     * @template T
     *
     * @param iterable<T> $items
     * @param callable(T): mixed $transformer
     */
    public static function create(
        iterable $items,
        int $totalItems,
        int $currentPage,
        int $itemsPerPage,
        callable $transformer,
    ): self {
        $data = [];
        foreach ($items as $item) {
            $data[] = $transformer($item);
        }

        return new self(
            data: $data,
            currentPage: $currentPage,
            totalPages: (int) ceil($totalItems / $itemsPerPage),
            totalItems: $totalItems,
            itemsPerPage: $itemsPerPage,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function jsonSerialize(): array
    {
        return [
            'data' => $this->data,
            'meta' => [
                'currentPage' => $this->currentPage,
                'totalPages' => $this->totalPages,
                'totalItems' => $this->totalItems,
                'itemsPerPage' => $this->itemsPerPage,
            ],
        ];
    }
}
