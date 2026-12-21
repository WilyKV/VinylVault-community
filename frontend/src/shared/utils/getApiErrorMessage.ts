import axios, { AxiosError } from 'axios';

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const ax = error as AxiosError<{ message?: string; error?: string }>;

    if (!ax.response) {
      return 'Serveur inaccessible. Vérifiez votre connexion ou que le backend est démarré.';
    }

    const backendMessage = ax.response.data?.message;
    if (backendMessage && typeof backendMessage === 'string') {
      return backendMessage;
    }

    switch (ax.response.status) {
      case 401: return 'Email ou mot de passe incorrect.';
      case 423: return 'Compte temporairement verrouillé. Réessayez plus tard.';
      case 429: return 'Trop de tentatives. Réessayez dans quelques minutes.';
      case 500: return 'Erreur serveur. Réessayez dans un instant.';
      default:  return 'Une erreur inattendue est survenue.';
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Une erreur inattendue est survenue.';
}
