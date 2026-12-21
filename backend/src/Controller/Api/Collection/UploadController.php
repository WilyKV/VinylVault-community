<?php

declare(strict_types=1);

namespace App\Controller\Api\Collection;

use App\Service\ImageUploadService;
use InvalidArgumentException;
use JsonException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/upload')]
final class UploadController extends AbstractController
{
    public function __construct(
        private readonly ImageUploadService $imageUploadService,
    ) {
    }

    #[Route('/cover', name: 'api_upload_cover', methods: ['POST'])]
    public function uploadCover(Request $request): JsonResponse
    {
        // Handle multipart/form-data with file upload
        $file = $request->files->get('file');
        if (null !== $file) {
            if (!$file instanceof UploadedFile || !$file->isValid()) {
                return $this->json(
                    ['error' => 'invalid_file', 'message' => 'Envoyez un seul fichier image valide.'],
                    Response::HTTP_BAD_REQUEST,
                );
            }

            try {
                $path = $this->imageUploadService->uploadFile($file);

                return $this->json(['url' => $path], Response::HTTP_CREATED);
            } catch (InvalidArgumentException $e) {
                return $this->json(
                    ['error' => 'invalid_file', 'message' => $e->getMessage()],
                    Response::HTTP_BAD_REQUEST,
                );
            }
        }

        // Handle JSON with base64 image
        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $base64Image = $data['image'] ?? null;

        if (!\is_string($base64Image) || '' === $base64Image) {
            return $this->json(
                ['error' => 'invalid_request', 'message' => 'Image file or base64 data is required'],
                Response::HTTP_BAD_REQUEST,
            );
        }

        try {
            $path = $this->imageUploadService->uploadBase64Image($base64Image);

            return $this->json(['url' => $path], Response::HTTP_CREATED);
        } catch (InvalidArgumentException $e) {
            return $this->json(
                ['error' => 'invalid_image', 'message' => $e->getMessage()],
                Response::HTTP_BAD_REQUEST,
            );
        }
    }
}
