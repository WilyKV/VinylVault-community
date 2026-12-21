<?php

declare(strict_types=1);

namespace App\Command;

use App\Entity\User;
use App\Repository\UserRepository;
use RuntimeException;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Question\Question;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

#[AsCommand(
    name: 'app:create-admin',
    description: 'Create an admin user',
)]
final class CreateAdminCommand extends Command
{
    public function __construct(
        private readonly UserRepository $userRepository,
        private readonly UserPasswordHasherInterface $passwordHasher,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addArgument('email', InputArgument::REQUIRED, 'Admin email address')
            ->addOption('password', 'p', InputOption::VALUE_OPTIONAL, 'Admin password (will be prompted if not provided)')
            ->addOption('name', null, InputOption::VALUE_OPTIONAL, 'Display name');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);

        $email = $input->getArgument('email');
        $password = $input->getOption('password');
        $displayName = $input->getOption('name');

        // Check if user already exists
        $existingUser = $this->userRepository->findByEmail($email);
        if (null !== $existingUser) {
            if ($existingUser->isAdmin()) {
                $io->warning(\sprintf('User %s is already an admin.', $email));

                return Command::SUCCESS;
            }

            // Upgrade existing user to admin
            $existingUser->addRole('ROLE_ADMIN');
            $this->userRepository->save($existingUser, flush: true);
            $io->success(\sprintf('User %s has been upgraded to admin.', $email));

            return Command::SUCCESS;
        }

        // Prompt for password if not provided
        if (null === $password) {
            $helper = $this->getHelper('question');
            $question = new Question('Enter password for admin: ');
            $question->setHidden(true);
            $question->setHiddenFallback(false);
            $question->setValidator(static function ($value) {
                if (\strlen($value) < 8) {
                    throw new RuntimeException('Password must be at least 8 characters');
                }

                return $value;
            });

            $password = $helper->ask($input, $output, $question);

            // Confirm password
            $confirmQuestion = new Question('Confirm password: ');
            $confirmQuestion->setHidden(true);
            $confirmQuestion->setHiddenFallback(false);

            $confirmPassword = $helper->ask($input, $output, $confirmQuestion);

            if ($password !== $confirmPassword) {
                $io->error('Passwords do not match.');

                return Command::FAILURE;
            }
        }

        // Create admin user
        $user = new User();
        $user->setEmail($email);
        $user->setDisplayName($displayName);
        $user->addRole('ROLE_ADMIN');

        $hashedPassword = $this->passwordHasher->hashPassword($user, $password);
        $user->setPassword($hashedPassword);

        $this->userRepository->save($user, flush: true);

        $io->success(\sprintf('Admin user %s created successfully!', $email));

        return Command::SUCCESS;
    }
}
