<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Service\ImageUploadService;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\File\UploadedFile;

class ImageUploadServiceTest extends TestCase
{
    private string $tempDir;

    private ImageUploadService $service;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir().'/vinylvault_test_'.uniqid();
        mkdir($this->tempDir.'/public/uploads/covers', 0755, true);
        $this->service = new ImageUploadService($this->tempDir);
    }

    protected function tearDown(): void
    {
        // Cleanup temp files
        $this->rmdir_recursive($this->tempDir);
    }

    private function rmdir_recursive(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }
        foreach (scandir($dir) as $item) {
            if ('.' === $item || '..' === $item) {
                continue;
            }
            $path = $dir.'/'.$item;
            if (is_dir($path)) {
                $this->rmdir_recursive($path);
            } else {
                unlink($path);
            }
        }
        rmdir($dir);
    }

    private function createTempImage(int $width = 100, int $height = 100): string
    {
        $image = imagecreatetruecolor($width, $height);
        $tmpFile = tempnam(sys_get_temp_dir(), 'img').'.png';
        imagepng($image, $tmpFile);
        imagedestroy($image);

        return $tmpFile;
    }

    public function testUploadBase64InvalidMagicBytesIsRejected(): void
    {
        // Create a fake "image" that's actually text (no valid magic bytes)
        $fakeImageData = str_repeat('X', 100);
        $base64 = base64_encode($fakeImageData);

        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('Invalid image file signature');

        $this->service->uploadBase64Image($base64);
    }

    public function testUploadBase64RejectsOversizedContent(): void
    {
        // Create data larger than 5MB
        $bigData = str_repeat('X', 6 * 1024 * 1024);
        $base64 = base64_encode($bigData);

        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('Image size exceeds 5 MB limit');

        $this->service->uploadBase64Image($base64);
    }

    public function testUploadBase64RejectsInvalidBase64(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('Invalid base64 image data');

        $this->service->uploadBase64Image('!@#$%^&*()_invalid_base64!!!');
    }

    public function testUploadBase64AcceptsValidJpeg(): void
    {
        $tmpFile = $this->createTempImage(100, 100);
        $imageData = file_get_contents($tmpFile);
        unlink($tmpFile);

        $base64 = base64_encode($imageData);

        $result = $this->service->uploadBase64Image($base64);

        $this->assertStringStartsWith('/uploads/covers/', $result);
        $this->assertStringEndsWith('.webp', $result);
    }

    public function testUploadBase64StripsDataUriPrefix(): void
    {
        $tmpFile = $this->createTempImage(100, 100);
        $imageData = file_get_contents($tmpFile);
        unlink($tmpFile);

        $base64 = 'data:image/jpeg;base64,'.base64_encode($imageData);

        $result = $this->service->uploadBase64Image($base64);

        $this->assertStringStartsWith('/uploads/covers/', $result);
    }

    public function testUploadFileRejectsTooLarge(): void
    {
        // Create a temp file > 5MB
        $tmpFile = tempnam(sys_get_temp_dir(), 'upload');
        file_put_contents($tmpFile, str_repeat('X', 6 * 1024 * 1024));

        $uploadedFile = $this->createMock(UploadedFile::class);
        $uploadedFile->method('getSize')->willReturn(6 * 1024 * 1024);
        $uploadedFile->method('getMimeType')->willReturn('image/jpeg');
        $uploadedFile->method('getPathname')->willReturn($tmpFile);

        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('File size exceeds 5 MB limit');

        try {
            $this->service->uploadFile($uploadedFile);
        } finally {
            unlink($tmpFile);
        }
    }

    public function testUploadFileRejectsInvalidMimeType(): void
    {
        $uploadedFile = $this->createMock(UploadedFile::class);
        $uploadedFile->method('getSize')->willReturn(1024);
        $uploadedFile->method('getMimeType')->willReturn('application/pdf');

        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('Only JPEG, PNG, and WebP images are allowed');

        $this->service->uploadFile($uploadedFile);
    }
}
