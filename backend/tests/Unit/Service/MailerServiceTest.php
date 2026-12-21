<?php

declare(strict_types=1);

namespace App\Tests\Unit\Service;

use App\Entity\User;
use App\Service\MailerService;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Mime\Email;
use Twig\Environment;
use Twig\Loader\FilesystemLoader;

final class MailerServiceTest extends TestCase
{
    public function testBothNotificationsHaveHtmlAndPlainText(): void
    {
        $mailer = $this->createMock(MailerInterface::class);
        $messages = [];
        $mailer->expects(self::exactly(2))->method('send')->willReturnCallback(static function (Email $message) use (&$messages): void {
            $messages[] = $message;
        });
        $twig = new Environment(new FilesystemLoader(\dirname(__DIR__, 3).'/templates'), ['strict_variables' => true]);
        $service = new MailerService($mailer, $twig, 'https://example.test');
        $user = (new User())->setEmail('vinyl@example.test');
        $service->sendVerificationEmail($user, 'sample');
        $service->sendAccountDeletionConfirmation($user);
        foreach ($messages as $email) {
            self::assertStringContainsString('viewport', (string) $email->getHtmlBody());
            self::assertNotEmpty($email->getTextBody());
        }
        self::assertStringContainsString('/verify-email#sample', (string) $messages[0]->getHtmlBody());
        self::assertStringContainsString('suppression', (string) $messages[1]->getHtmlBody());
    }
}
