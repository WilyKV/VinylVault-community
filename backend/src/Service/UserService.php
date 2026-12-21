<?php

declare(strict_types=1);

namespace App\Service;

use App\DTO\Request\ChangePasswordRequest;
use App\DTO\Request\CreateUserRequest;
use App\Entity\User;
use App\Repository\UserRepository;
use InvalidArgumentException;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

final class UserService
{
    public function __construct(
        private readonly UserRepository $userRepository,
        private readonly UserPasswordHasherInterface $passwordHasher,
    ) {
    }

    public function createUser(CreateUserRequest $request, bool $isAdmin = false): User
    {
        // Check if email already exists
        $existing = $this->userRepository->findOneBy(['email' => $request->email]);
        if (null !== $existing) {
            throw new InvalidArgumentException('Email already exists');
        }

        $user = new User();
        $user->setEmail($request->email);
        $user->setDisplayName($request->displayName);

        // Hash password
        $hashedPassword = $this->passwordHasher->hashPassword($user, $request->password);
        $user->setPassword($hashedPassword);
        $user->addRole(InstanceAccess::MEMBER_ROLE);

        // Set admin role if requested
        if ($isAdmin) {
            $user->addRole('ROLE_ADMIN');
        }

        $this->userRepository->save($user, flush: true);

        return $user;
    }

    public function changePassword(User $user, ChangePasswordRequest $request): void
    {
        // Verify current password
        if (!$this->passwordHasher->isPasswordValid($user, $request->currentPassword)) {
            throw new InvalidArgumentException('Current password is incorrect');
        }

        // Hash and set new password
        $hashedPassword = $this->passwordHasher->hashPassword($user, $request->newPassword);
        $user->setPassword($hashedPassword);

        $this->userRepository->save($user, flush: true);
    }

    public function deleteUser(User $user): void
    {
        $this->userRepository->remove($user, flush: true);
    }

    /**
     * @return User[]
     */
    public function getAllUsers(): array
    {
        return $this->userRepository->findAll();
    }

    public function getUserById(int $id): ?User
    {
        return $this->userRepository->find($id);
    }
}
