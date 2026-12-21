<?php

declare(strict_types=1);

namespace App\Service;

use App\Entity\User;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Mime\Address;
use Symfony\Component\Mime\Email;
use Twig\Environment;

class MailerService
{
    public function __construct(
        private readonly MailerInterface $mailer,
        private readonly Environment $twig,
        private readonly string $frontendUrl,
        private readonly string $sender = 'vinylvault@example.invalid',
    ) {
    }

    public function sendVerificationEmail(User $user, string $token): void
    {
        $verificationUrl = $this->frontendUrl.'/verify-email#'.$token;

        $html = $this->twig->render('email/verification.html.twig', [
            'user' => $user,
            'homeUrl' => $this->frontendUrl,
            'verificationUrl' => $verificationUrl,
        ]);

        $email = (new Email())
            ->from(new Address($this->sender, 'VinylVault'))
            ->to($user->getEmail())
            ->subject('VinylVault - Vérifiez votre adresse email')
            ->text("Confirme ton adresse sur VinylVault dans les 24 heures.\n\n".$verificationUrl."\n\nSi tu n’as pas créé ce compte, ignore cet e-mail.")
            ->html($html);

        $this->mailer->send($email);
    }

    public function sendAccountDeletionConfirmation(User $user): void
    {
        $email = (new Email())
            ->from(new Address($this->sender, 'VinylVault'))
            ->to($user->getEmail())
            ->subject('VinylVault - Suppression de votre compte')
            ->text('Ta demande de suppression a été enregistrée. Si tu n’en es pas à l’origine, contacte-nous sur '.$this->frontendUrl.'/contact')
            ->html($this->twig->render('email/deletion.html.twig', [
                'user' => $user,
                'homeUrl' => $this->frontendUrl,
            ]));

        $this->mailer->send($email);
    }

    public function sendPasswordReset(User $user, string $token): void
    {
        $url = rtrim($this->frontendUrl, '/').'/reset-password#'.$token;
        $email = (new Email())
            ->from(new Address($this->sender, 'VinylVault'))
            ->to($user->getEmail())
            ->subject('VinylVault - Réinitialiser ton mot de passe')
            ->text("Tu as demandé à réinitialiser ton mot de passe VinylVault. Ce lien est valable 30 minutes.\n\n".$url."\n\nSi tu n’es pas à l’origine de cette demande, ignore cet e-mail.");

        $this->mailer->send($email);
    }
}
