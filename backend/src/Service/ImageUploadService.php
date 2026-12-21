<?php

declare(strict_types=1);

namespace App\Service;

use GdImage;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\File\UploadedFile;

final class ImageUploadService
{
    private const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

    private const MAX_DIMENSION = 4000; // pixels

    // Magic bytes signatures for allowed image formats
    private const MAGIC_BYTES = [
        "\xFF\xD8\xFF" => 'image/jpeg',          // JPEG
        "\x89PNG\r\n\x1A\n" => 'image/png',      // PNG
        'RIFF' => 'image/webp',                   // WebP (partial - checked with offset)
    ];

    private string $uploadDir;

    public function __construct(string $projectDir)
    {
        $this->uploadDir = $projectDir.'/public/uploads/covers';
    }

    /**
     * Validate image magic bytes to prevent MIME type spoofing.
     */
    private function validateMagicBytes(string $imageData): void
    {
        $size = @getimagesizefromstring($imageData);
        if (false === $size) {
            throw new InvalidArgumentException('Invalid image file signature');
        }
        if (max($size[0], $size[1]) > self::MAX_DIMENSION) {
            throw new InvalidArgumentException('Invalid image or dimensions exceeding 4000 pixels');
        }

        // Check JPEG
        if (str_starts_with($imageData, "\xFF\xD8\xFF")) {
            return;
        }
        // Check PNG
        if (str_starts_with($imageData, "\x89PNG\r\n\x1A\n")) {
            return;
        }
        // Check WebP (RIFF....WEBP)
        if (str_starts_with($imageData, 'RIFF') && \strlen($imageData) >= 12 && 'WEBP' === substr($imageData, 8, 4)) {
            return;
        }

        throw new InvalidArgumentException('Invalid image file signature');
    }

    /**
     * Validate image dimensions to prevent decompression bombs.
     */
    private function validateDimensions(GdImage $image): void
    {
        $width = imagesx($image);
        $height = imagesy($image);

        if ($width > self::MAX_DIMENSION || $height > self::MAX_DIMENSION) {
            throw new InvalidArgumentException(\sprintf('Image dimensions exceed maximum allowed (%dx%d)', self::MAX_DIMENSION, self::MAX_DIMENSION));
        }
    }

    /**
     * Save image resource as WebP to the upload directory.
     * Returns the relative URL path (e.g. /uploads/covers/abc123.webp).
     */
    private function saveAsWebP(GdImage $image): string
    {
        if (!is_dir($this->uploadDir)) {
            mkdir($this->uploadDir, 0755, true);
        }

        $filename = bin2hex(random_bytes(16)).'.webp';
        $filepath = $this->uploadDir.'/'.$filename;

        if (!imagewebp($image, $filepath, 80)) {
            throw new InvalidArgumentException('Failed to convert image to WebP');
        }

        return '/uploads/covers/'.$filename;
    }

    /**
     * Process an uploaded image file, convert to WebP, save to disk.
     * Returns the relative URL path (e.g. /uploads/covers/abc123.webp).
     *
     * @throws InvalidArgumentException if the file is invalid or too large
     */
    public function uploadFile(UploadedFile $file): string
    {
        // Validate file size
        if ($file->getSize() > self::MAX_FILE_SIZE) {
            throw new InvalidArgumentException('File size exceeds 5 MB limit');
        }

        // Validate MIME type (first check, using PHP detection)
        $mimeType = $file->getMimeType();
        if (!\in_array($mimeType, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            throw new InvalidArgumentException('Only JPEG, PNG, and WebP images are allowed');
        }

        $imageData = file_get_contents($file->getPathname());
        if (false === $imageData) {
            throw new InvalidArgumentException('Cannot read uploaded file');
        }

        // Validate magic bytes (prevents MIME type spoofing)
        $this->validateMagicBytes($imageData);

        $image = @imagecreatefromstring($imageData);
        if (false === $image) {
            throw new InvalidArgumentException('Unsupported image format');
        }

        // Validate dimensions (prevents decompression bombs)
        try {
            $this->validateDimensions($image);
        } catch (InvalidArgumentException $e) {
            imagedestroy($image);

            throw $e;
        }

        try {
            return $this->saveAsWebP($image);
        } finally {
            imagedestroy($image);
        }
    }

    /**
     * Process a base64-encoded image, convert to WebP, save to disk.
     * Returns the relative URL path (e.g. /uploads/covers/abc123.webp).
     *
     * @throws InvalidArgumentException if the data is invalid
     */
    public function uploadBase64Image(string $base64Data): string
    {
        // Strip data URI prefix if present: "data:image/jpeg;base64,..."
        if (str_contains($base64Data, ',')) {
            $base64Data = explode(',', $base64Data, 2)[1];
        }

        if (\strlen($base64Data) > 4 * (int) ceil(self::MAX_FILE_SIZE / 3)) {
            throw new InvalidArgumentException('Image size exceeds 5 MB limit');
        }

        $imageData = base64_decode($base64Data, true);
        if (false === $imageData) {
            throw new InvalidArgumentException('Invalid base64 image data');
        }

        // Validate size (5 MB max decoded)
        if (\strlen($imageData) > self::MAX_FILE_SIZE) {
            throw new InvalidArgumentException('Image size exceeds 5 MB limit');
        }

        // Validate magic bytes (prevents MIME type spoofing)
        $this->validateMagicBytes($imageData);

        $image = @imagecreatefromstring($imageData);
        if (false === $image) {
            throw new InvalidArgumentException('Unsupported image format');
        }

        // Validate dimensions (prevents decompression bombs)
        try {
            $this->validateDimensions($image);
        } catch (InvalidArgumentException $e) {
            imagedestroy($image);

            throw $e;
        }

        try {
            return $this->saveAsWebP($image);
        } finally {
            imagedestroy($image);
        }
    }
}
