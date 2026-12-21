<?php

declare(strict_types=1);

namespace App\DTO\Response;

use App\Entity\ShareLink;
use DateTimeInterface;
use JsonSerializable;

final class ShareLinkResponse implements JsonSerializable
{
    public function __construct(
        public readonly int $id,
        public readonly string $token,
        public readonly string $type,
        public readonly string $scope,
        public readonly string $url,
        public readonly ?string $expiresAt,
        public readonly bool $isActive,
        public readonly int $viewCount,
        public readonly string $createdAt,
        public readonly ?array $showcaseConfig = null,
    ) {
    }

    public static function fromEntity(ShareLink $shareLink, string $baseUrl = ''): self
    {
        return new self(
            id: $shareLink->getId(),
            token: $shareLink->getToken(),
            type: $shareLink->getType()->value,
            scope: $shareLink->getScope()->value,
            url: $baseUrl.'/share/'.$shareLink->getToken(),
            expiresAt: $shareLink->getExpiresAt()?->format(DateTimeInterface::ATOM),
            isActive: $shareLink->isActive(),
            viewCount: $shareLink->getViewCount(),
            createdAt: $shareLink->getCreatedAt()->format(DateTimeInterface::ATOM),
            showcaseConfig: $shareLink->getShowcaseConfig(),
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function jsonSerialize(): array
    {
        return [
            'id' => $this->id,
            'token' => $this->token,
            'type' => $this->type,
            'scope' => $this->scope,
            'url' => $this->url,
            'expiresAt' => $this->expiresAt,
            'isActive' => $this->isActive,
            'viewCount' => $this->viewCount,
            'createdAt' => $this->createdAt,
            'showcaseConfig' => $this->showcaseConfig,
        ];
    }
}
