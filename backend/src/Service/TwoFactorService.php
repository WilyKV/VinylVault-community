<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\User;
use RuntimeException;

final class TwoFactorService
{
    public function __construct(
        private readonly EncryptionService $encryptionService,
    ) {
    }

    public function verifyCode(User $user, string $code): bool
    {
        if (!$user->isTwoFactorEnabled()) {
            return true;
        }

        $encryptedSecret = $user->getTwoFactorSecret();
        if (null === $encryptedSecret) {
            return false;
        }

        try {
            $secret = $this->encryptionService->decrypt($encryptedSecret);
        } catch (RuntimeException) {
            return false;
        }

        return $this->verifyTotp($secret, $code);
    }

    public function generateSecret(int $length = 16): string
    {
        $base32Chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        $secret = '';

        for ($i = 0; $i < $length; ++$i) {
            $secret .= $base32Chars[random_int(0, 31)];
        }

        return $secret;
    }

    public function generateQrCodeUrl(string $secret, string $email, string $issuer = 'VinylVault'): string
    {
        return \sprintf(
            'otpauth://totp/%s:%s?secret=%s&issuer=%s&digits=6&period=30',
            urlencode($issuer),
            urlencode($email),
            $secret,
            urlencode($issuer),
        );
    }

    private function verifyTotp(string $secret, string $code, int $window = 1): bool
    {
        if (6 !== \strlen($code) || !ctype_digit($code)) {
            return false;
        }

        $timestamp = time();
        $period = 30;

        for ($i = -$window; $i <= $window; ++$i) {
            $counter = (int) floor(($timestamp + ($i * $period)) / $period);
            $expectedCode = $this->generateTotpCode($secret, $counter);

            if (hash_equals($expectedCode, $code)) {
                return true;
            }
        }

        return false;
    }

    private function generateTotpCode(string $secret, int $counter): string
    {
        $secretBytes = $this->base32Decode($secret);
        $counterBytes = pack('N*', 0, $counter);
        $hash = hash_hmac('sha1', $counterBytes, $secretBytes, true);

        $offset = \ord($hash[19]) & 0x0F;
        $code = (
            ((\ord($hash[$offset]) & 0x7F) << 24) |
            ((\ord($hash[$offset + 1]) & 0xFF) << 16) |
            ((\ord($hash[$offset + 2]) & 0xFF) << 8) |
            (\ord($hash[$offset + 3]) & 0xFF)
        ) % 1000000;

        return str_pad((string) $code, 6, '0', \STR_PAD_LEFT);
    }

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
