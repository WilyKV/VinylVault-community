<?php

declare(strict_types=1);

namespace App\EventSubscriber;

use App\DTO\Response\ErrorResponse;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Validator\Exception\ValidationFailedException;

final class ExceptionSubscriber implements EventSubscriberInterface
{
    public function __construct(
        private readonly string $environment,
    ) {
    }

    public static function getSubscribedEvents(): array
    {
        return [
            KernelEvents::EXCEPTION => ['onKernelException', 0],
        ];
    }

    public function onKernelException(ExceptionEvent $event): void
    {
        $exception = $event->getThrowable();
        $request = $event->getRequest();

        // Only handle API requests
        if (!str_starts_with($request->getPathInfo(), '/api') && !str_starts_with($request->getPathInfo(), '/share')) {
            return;
        }

        $statusCode = Response::HTTP_INTERNAL_SERVER_ERROR;
        $errorCode = 'internal_error';
        $message = 'An internal error occurred';
        $details = [];

        if ($exception instanceof HttpExceptionInterface) {
            $statusCode = $exception->getStatusCode();
            $message = $exception->getMessage();
            $errorCode = $this->getErrorCodeFromStatusCode($statusCode);
        }

        // Handle validation errors
        if ($exception instanceof ValidationFailedException || $exception->getPrevious() instanceof ValidationFailedException) {
            $validationException = $exception instanceof ValidationFailedException
                ? $exception
                : $exception->getPrevious();

            $statusCode = Response::HTTP_UNPROCESSABLE_ENTITY;
            $errorCode = 'validation_error';
            $message = 'Validation failed';

            foreach ($validationException->getViolations() as $violation) {
                $details[$violation->getPropertyPath()][] = $violation->getMessage();
            }
        }

        // In development/staging, include more details
        if ('prod' !== $this->environment) {
            $details['exception'] = $exception::class;
            $details['message'] = $exception->getMessage();
            $details['file'] = $exception->getFile().':'.$exception->getLine();
            $details['trace'] = $exception->getTraceAsString();
        }

        $response = new ErrorResponse($errorCode, $message, $details);

        $event->setResponse(new JsonResponse($response, $statusCode, $exception instanceof HttpExceptionInterface ? $exception->getHeaders() : []));
    }

    private function getErrorCodeFromStatusCode(int $statusCode): string
    {
        return match ($statusCode) {
            400 => 'bad_request',
            401 => 'unauthorized',
            403 => 'forbidden',
            404 => 'not_found',
            405 => 'method_not_allowed',
            409 => 'conflict',
            422 => 'validation_error',
            429 => 'rate_limit_exceeded',
            default => 'error',
        };
    }
}
