#!/bin/sh
# Production entrypoint for the `php` (php-fpm) service on Coolify.
#
# Runs once per container start (including restarts/redeploys), so every
# step here MUST be idempotent:
#   - JWT keypair generation is skipped if the keys already exist (persisted
#     in the `jwt` named volume, so this really only runs on first boot).
#   - MySQL migrations only apply pending diffs (doctrine:migrations:migrate
#     is a no-op when the schema is already up to date).
#   - The PostgreSQL "registry" database has no migrations (see CLAUDE.md);
#     doctrine:schema:update --force is inherently idempotent (it diffs the
#     current schema against the mapping and only applies what's missing).
#   - cache:clear / cache:warmup are safe to re-run.
#
# set -e: abort on the first failing step rather than starting php-fpm in a
# half-migrated / half-configured state.
set -e

# Fail fast if required secrets are missing or left at dev defaults.
#
# docker-compose.coolify.yml injects APP_SECRET / JWT_PASSPHRASE /
# DATABASE_URL via `${VAR}` with no default. If the
# operator forgets to set one of these in Coolify, the container would
# otherwise boot with an EMPTY value (Symfony does not overwrite an env var
# that is already defined, even if it's empty) and silently misbehave.
# Checking this here — before any migration/JWT/cache step runs — ensures
# the container refuses to start rather than running half-configured.
APP_ENV="${APP_ENV:-prod}"

if [ "${APP_ENV}" = "prod" ]; then
    echo "[entrypoint] Verifying required production secrets are set..."

    require_non_empty() {
        # POSIX sh has no indirect/nameref expansion, so read the named
        # variable's value via eval.
        var_name="$1"
        eval "var_value=\${${var_name}:-}"
        if [ -z "${var_value}" ]; then
            echo "[entrypoint] FATAL: environment variable '${var_name}' is missing or empty. Set it before starting in APP_ENV=prod." >&2
            exit 1
        fi
    }

    require_non_empty APP_SECRET
    require_non_empty JWT_PASSPHRASE
    require_non_empty DATABASE_URL

    case "${APP_SECRET}" in
        ChangeThisToASecretValue|ChangeThisToARandomSecretValue)
            echo "[entrypoint] FATAL: APP_SECRET is still set to a known development default value. Set a real secret before starting in APP_ENV=prod." >&2
            exit 1
            ;;
    esac

    if [ "${JWT_PASSPHRASE}" = "vinylvault" ]; then
        echo "[entrypoint] FATAL: JWT_PASSPHRASE is still set to a known development default value. Set a real passphrase before starting in APP_ENV=prod." >&2
        exit 1
    fi

    echo "[entrypoint] Required production secrets look present."
fi

BACKEND_DIR=/var/www/html/backend
CONSOLE="php ${BACKEND_DIR}/bin/console"

echo "[entrypoint] Ensuring persistent directories exist..."
mkdir -p "${BACKEND_DIR}/var/cache" "${BACKEND_DIR}/var/log"
mkdir -p "${BACKEND_DIR}/public/uploads"
mkdir -p "${BACKEND_DIR}/config/jwt"

echo "[entrypoint] Generating JWT keypair (skipped if it already exists)..."
${CONSOLE} lexik:jwt:generate-keypair --skip-if-exists --no-interaction

echo "[entrypoint] Running MySQL (default) Doctrine migrations..."
# doctrine:migrations:migrate has no --em option: DoctrineMigrationsBundle is
# configured (config/packages/doctrine_migrations.yaml) with a single
# migrations path bound to the default (MySQL) connection.
${CONSOLE} doctrine:migrations:migrate --no-interaction --allow-no-migration

echo "[entrypoint] Warming up the Symfony cache..."
${CONSOLE} cache:clear --no-warmup
${CONSOLE} cache:warmup

echo "[entrypoint] Fixing ownership of writable directories..."
chown -R www-data:www-data "${BACKEND_DIR}/var" "${BACKEND_DIR}/public/uploads" "${BACKEND_DIR}/config/jwt"

echo "[entrypoint] Ready. Starting php-fpm."
exec php-fpm
