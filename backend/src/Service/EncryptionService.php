<?php

declare(strict_types=1);

namespace App\Service;

use Psr\Log\LoggerInterface;
use RuntimeException;

class EncryptionService
{
    private const CIPHER = 'aes-256-gcm';

    private const HKDF_INFO = 'vinylvault-encryption-key';

    private string $encryptionKey;

    private string $legacyKey;

    public function __construct(string $appSecret, private readonly LoggerInterface $logger)
    {
        // New key derived via HKDF (more secure than raw SHA-256)
        $this->encryptionKey = hash_hkdf('sha256', $appSecret, 32, self::HKDF_INFO);
        // Legacy key kept for backward-compatible decryption of tokens encrypted before HKDF migration
        $this->legacyKey = hash('sha256', $appSecret, true);
    }

    public function encrypt(string $plaintext): string
    {
        $ivLength = openssl_cipher_iv_length(self::CIPHER);
        $iv = openssl_random_pseudo_bytes($ivLength);

        $tag = '';
        $ciphertext = openssl_encrypt(
            $plaintext,
            self::CIPHER,
            $this->encryptionKey,
            \OPENSSL_RAW_DATA,
            $iv,
            $tag,
            '',
            16,
        );

        if (false === $ciphertext) {
            throw new RuntimeException('Encryption failed');
        }

        // Combine IV + tag + ciphertext and encode as base64
        return base64_encode($iv.$tag.$ciphertext);
    }

    public function decrypt(string $encoded): string
    {
        $data = base64_decode($encoded, true);

        if (false === $data) {
            throw new RuntimeException('Invalid encrypted data');
        }

        $ivLength = openssl_cipher_iv_length(self::CIPHER);
        $tagLength = 16;

        if (\strlen($data) < $ivLength + $tagLength) {
            throw new RuntimeException('Invalid encrypted data length');
        }

        $iv = substr($data, 0, $ivLength);
        $tag = substr($data, $ivLength, $tagLength);
        $ciphertext = substr($data, $ivLength + $tagLength);

        // Try with current HKDF-derived key first
        $plaintext = openssl_decrypt(
            $ciphertext,
            self::CIPHER,
            $this->encryptionKey,
            \OPENSSL_RAW_DATA,
            $iv,
            $tag,
        );

        if (false !== $plaintext) {
            return $plaintext;
        }

        // Fallback to legacy SHA-256 key for tokens encrypted before HKDF migration
        $this->logger->warning('EncryptionService: HKDF decryption failed, falling back to legacy SHA-256 key. Token should be re-encrypted on next write.');

        $plaintext = openssl_decrypt(
            $ciphertext,
            self::CIPHER,
            $this->legacyKey,
            \OPENSSL_RAW_DATA,
            $iv,
            $tag,
        );

        if (false === $plaintext) {
            throw new RuntimeException('Decryption failed');
        }

        return $plaintext;
    }
}
