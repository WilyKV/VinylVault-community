# Installer VinylVault

VinylVault gère les collections et listes de souhaits de vinyles. Chaque membre peut associer son compte Discogs pour rechercher un pressage par titre ou par code-barres. L’instance est gratuite et l’administrateur décide qui peut s’y connecter.

## Installation

1. Installe Docker et Docker Compose, puis clone ce dépôt.
2. Copie `.env.self-host.example` vers `.env`. Génère quatre secrets distincts avec `openssl rand -hex 32` et complète les quatre premiers champs dans `.env`.
3. Crée une [application Discogs](https://www.discogs.com/settings/developers). Pour une instance accessible sur Internet, configure son adresse HTTPS dans `FRONTEND_URL`. L’adresse de retour Discogs est `https://ton-domaine.example/api/discogs/auth/callback`. Renseigne ensuite la clé et le secret de ton application dans `.env`.
4. Lance VinylVault et crée ton compte administrateur. La commande te demande un mot de passe.

   ```sh
   docker compose -f compose.self-host.yml up -d --build
   docker compose -f compose.self-host.yml exec php php bin/console app:create-admin ton-adresse@example.org
   ```

5. Ouvre [localhost:8095](http://localhost:8095). Pour servir l’application sur ton domaine, configure un proxy inverse HTTPS qui transmet les requêtes à `127.0.0.1:8095`. HTTPS est requis pour utiliser la caméra depuis un téléphone.

Active l’envoi de courriels avec `MAILER_DSN` et `MAILER_FROM` pour la récupération des mots de passe et les notifications.

## Inviter les membres

Connecte-toi comme administrateur, puis ouvre **Réglages → Administration** pour créer un compte. Dans **Admin → Utilisateurs**, tu peux autoriser ou retirer l’accès à un compte existant. Les liens de partage de l’instance restent utilisables par les membres connectés auxquels tu transmets le lien.

Chaque membre peut enregistrer jusqu’à 500 vinyles en collection, 500 souhaits et 20 liens de partage.

## Discogs et Deezer

Les résultats Discogs et les fiches sont conservés dans un cache temporaire. Chaque opérateur configure ses identifiants Discogs et respecte les [conditions de l’API Discogs](https://support.discogs.com/hc/en-us/articles/360009334593-API-Terms-of-Use). La licence du code VinylVault couvre le code et les éléments originaux du projet. Les données, pochettes, marques et extraits fournis par des tiers relèvent des droits et des conditions de leurs fournisseurs.

Les extraits disponibles s’ouvrent dans le lecteur Deezer. L’option `DEEZER_AUDIO_ENABLED=0` désactive la recherche automatique des extraits.

## Sauvegardes et mises à jour

Sauvegarde ta base MySQL, le dossier d’images, les clés de l’instance et le fichier `.env`. Après avoir récupéré une nouvelle version du code, relance `docker compose -f compose.self-host.yml up -d --build`. Les migrations se lancent au démarrage.
