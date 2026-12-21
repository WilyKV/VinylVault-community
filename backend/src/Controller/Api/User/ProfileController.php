<?php

declare(strict_types=1);

namespace App\Controller\Api\User;

use App\Entity\User;
use App\Service\EncryptionService;
use Doctrine\ORM\EntityManagerInterface;
use JsonException;
use RuntimeException;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\CurrentUser;

#[Route('/api/profile')]
final class ProfileController extends AbstractController
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly EncryptionService $encryptionService,
    ) {
    }

    #[Route('', name: 'api_profile_get', methods: ['GET'])]
    public function getProfile(#[CurrentUser] ?User $user): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        return $this->json([
            'id' => $user->getId(),
            'email' => $user->getEmail(),
            'displayName' => $user->getDisplayName(),
            'firstName' => $user->getFirstName(),
            'lastName' => $user->getLastName(),
            'isAdmin' => $user->isAdmin(),
            'twoFactorEnabled' => $user->isTwoFactorEnabled(),
            'createdAt' => $user->getCreatedAt()->format('c'),
        ]);
    }

    #[Route('', name: 'api_profile_update', methods: ['PUT', 'POST'])]
    public function updateProfile(#[CurrentUser] ?User $user, Request $request): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }

        if (isset($data['firstName'])) {
            $user->setFirstName($data['firstName'] ?: null);
        }

        if (isset($data['lastName'])) {
            $user->setLastName($data['lastName'] ?: null);
        }

        if (isset($data['displayName'])) {
            $user->setDisplayName($data['displayName'] ?: null);
        }

        $this->entityManager->flush();

        return $this->json([
            'success' => true,
            'message' => 'Profile updated successfully',
        ]);
    }

    #[Route('/2fa/setup', name: 'api_profile_2fa_setup', methods: ['POST'])]
    public function setup2FA(#[CurrentUser] ?User $user): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        if ($user->isTwoFactorEnabled()) {
            return $this->json(['error' => '2FA is already enabled'], 400);
        }

        // Generate a random secret (base32 encoded)
        $secret = $this->generateTotpSecret();

        // Store encrypted secret temporarily (not enabled yet)
        $encryptedSecret = $this->encryptionService->encrypt($secret);
        $user->setTwoFactorSecret($encryptedSecret);
        $this->entityManager->flush();

        // Generate QR code URL for authenticator apps
        $issuer = 'VinylVault';
        $email = $user->getEmail();
        $otpAuthUrl = \sprintf(
            'otpauth://totp/%s:%s?secret=%s&issuer=%s&digits=6&period=30',
            urlencode($issuer),
            urlencode($email),
            $secret,
            urlencode($issuer),
        );

        return $this->json([
            'secret' => $secret,
            'qrCodeUrl' => $otpAuthUrl,
        ]);
    }

    #[Route('/2fa/verify', name: 'api_profile_2fa_verify', methods: ['POST'])]
    public function verify2FA(#[CurrentUser] ?User $user, Request $request): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $code = $data['code'] ?? '';

        $encryptedSecret = $user->getTwoFactorSecret();
        if (null === $encryptedSecret) {
            return $this->json(['error' => '2FA setup not initiated'], 400);
        }

        try {
            $secret = $this->encryptionService->decrypt($encryptedSecret);
        } catch (RuntimeException) {
            return $this->json(['error' => 'Invalid 2FA secret'], 400);
        }

        if (!$this->verifyTotp($secret, $code)) {
            return $this->json(['error' => 'Invalid code'], 400);
        }

        // Enable 2FA
        $user->setTwoFactorEnabled(true);
        $this->entityManager->flush();

        return $this->json([
            'success' => true,
            'message' => '2FA enabled successfully',
        ]);
    }

    #[Route('/2fa/disable', name: 'api_profile_2fa_disable', methods: ['POST', 'DELETE'])]
    public function disable2FA(#[CurrentUser] ?User $user, Request $request): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        if (!$user->isTwoFactorEnabled()) {
            return $this->json(['error' => '2FA is not enabled'], 400);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $code = $data['code'] ?? '';

        $encryptedSecret = $user->getTwoFactorSecret();
        if (null === $encryptedSecret) {
            return $this->json(['error' => 'Invalid 2FA configuration'], 400);
        }

        try {
            $secret = $this->encryptionService->decrypt($encryptedSecret);
        } catch (RuntimeException) {
            return $this->json(['error' => 'Invalid 2FA secret'], 400);
        }

        if (!$this->verifyTotp($secret, $code)) {
            return $this->json(['error' => 'Invalid code'], 400);
        }

        // Disable 2FA
        $user->setTwoFactorEnabled(false);
        $user->setTwoFactorSecret(null);
        $this->entityManager->flush();

        return $this->json([
            'success' => true,
            'message' => '2FA disabled successfully',
        ]);
    }

    #[Route('/2fa/validate', name: 'api_profile_2fa_validate', methods: ['POST'])]
    public function validate2FA(#[CurrentUser] ?User $user, Request $request): JsonResponse
    {
        if (null === $user) {
            return $this->json(['error' => 'Not authenticated'], 401);
        }

        if (!$user->isTwoFactorEnabled()) {
            return $this->json(['error' => '2FA is not enabled'], 400);
        }

        try {
            $data = json_decode($request->getContent() ?: '{}', true, 512, \JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->json(['error' => 'Invalid JSON payload'], Response::HTTP_BAD_REQUEST);
        }
        $code = $data['code'] ?? '';

        $encryptedSecret = $user->getTwoFactorSecret();
        if (null === $encryptedSecret) {
            return $this->json(['error' => 'Invalid 2FA configuration'], 400);
        }

        try {
            $secret = $this->encryptionService->decrypt($encryptedSecret);
        } catch (RuntimeException) {
            return $this->json(['error' => 'Invalid 2FA secret'], 400);
        }

        if (!$this->verifyTotp($secret, $code)) {
            return $this->json(['valid' => false]);
        }

        return $this->json(['valid' => true]);
    }

    /**
     * Generate a random TOTP secret (base32 encoded).
     */
    private function generateTotpSecret(int $length = 16): string
    {
        $base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        $secret = '';

        for ($i = 0; $i < $length; ++$i) {
            $secret .= $base32Chars[random_int(0, 31)];
        }

        return $secret;
    }

    /**
     * Verify a TOTP code against the secret.
     */
    private function verifyTotp(string $secret, string $code, int $window = 1): bool
    {
        if (6 !== \strlen($code) || !ctype_digit($code)) {
            return false;
        }

        $timestamp = time();
        $period = 30;

        // Check current time and window before/after
        for ($i = -$window; $i <= $window; ++$i) {
            $counter = (int) floor(($timestamp + ($i * $period)) / $period);
            $expectedCode = $this->generateTotpCode($secret, $counter);

            if (hash_equals($expectedCode, $code)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Generate a TOTP code for a given counter.
     */
    private function generateTotpCode(string $secret, int $counter): string
    {
        // Decode base32 secret
        $secretBytes = $this->base32Decode($secret);

        // Pack counter as 8-byte big-endian
        $counterBytes = pack('N*', 0, $counter);

        // HMAC-SHA1
        $hash = hash_hmac('sha1', $counterBytes, $secretBytes, true);

        // Dynamic truncation
        $offset = \ord($hash[19]) & 0x0F;
        $code = (
            ((\ord($hash[$offset]) & 0x7F) << 24) |
            ((\ord($hash[$offset + 1]) & 0xFF) << 16) |
            ((\ord($hash[$offset + 2]) & 0xFF) << 8) |
            (\ord($hash[$offset + 3]) & 0xFF)
        ) % 1000000;

        return str_pad((string) $code, 6, '0', \STR_PAD_LEFT);
    }

    /**
     * Decode a base32 encoded string.
     */
    private function base32Decode(string $input): string
    {
        $base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        $input = strtoupper($input);
        $input = str_replace('=', '', $input);

        $buffer = 0;
        $bufferLength = 0;
        $output = '';

        for ($i = 0; $i < \strlen($input); ++$i) {
            $position = strpos($base32Chars, $input[$i]);
            if (false === $position) {
                continue;
            }

            $buffer = ($buffer << 5) | $position;
            $bufferLength += 5;

            if ($bufferLength >= 8) {
                $bufferLength -= 8;
                $output .= \chr(($buffer >> $bufferLength) & 0xFF);
            }
        }

        return $output;
    }
}
