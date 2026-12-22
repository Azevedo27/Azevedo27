#!/usr/bin/env bash
# Sobe Postgres, Auth e API do Supabase em contêineres locais (só para teste) e aplica o esquema.
# Uso: ./ambiente.sh subir | derrubar
set -euo pipefail
cd "$(dirname "$0")"
SEG=segredo-somente-para-teste-local-com-32-caracteres
derrubar() { docker rm -f treino-db treino-auth treino-api >/dev/null 2>&1 || true; }
derrubar; [ "${1:-subir}" = derrubar ] && exit 0
docker run -d --name treino-db --network host -e POSTGRES_PASSWORD=teste -e JWT_SECRET=$SEG supabase/postgres:17.6.1.054 postgres -c config_file=/etc/postgresql/postgresql.conf -c port=55432 -c listen_addresses=127.0.0.1 >/dev/null
q() { docker exec -i -e PGPASSWORD=teste treino-db psql -v ON_ERROR_STOP=1 -qAt -h 127.0.0.1 -p 55432 -U "$1" -d postgres; }
for i in $(seq 60); do echo 'select 1' | q supabase_admin >/dev/null 2>&1 && docker logs treino-db 2>&1 | grep -q 'init process complete' && break; sleep 1; done
echo "alter role supabase_auth_admin password 'teste'; alter role authenticator password 'teste';" | q supabase_admin
docker run -d --name treino-auth --network host -e GOTRUE_API_HOST=127.0.0.1 -e GOTRUE_API_PORT=59999 -e API_EXTERNAL_URL=http://localhost:58000/auth/v1 -e GOTRUE_DB_DRIVER=postgres \
 -e "GOTRUE_DB_DATABASE_URL=postgres://supabase_auth_admin:teste@127.0.0.1:55432/postgres" -e GOTRUE_SITE_URL=http://localhost:58000 -e GOTRUE_URI_ALLOW_LIST='http://localhost:58000/**' \
 -e GOTRUE_JWT_SECRET=$SEG -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_JWT_EXP=3600 \
 -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=true -e GOTRUE_PASSWORD_MIN_LENGTH=10 -e GOTRUE_MFA_TOTP_ENROLL_ENABLED=true -e GOTRUE_MFA_TOTP_VERIFY_ENABLED=true \
 -e GOTRUE_SMTP_HOST=127.0.0.1 -e GOTRUE_SMTP_PORT=52525 -e GOTRUE_SMTP_ADMIN_EMAIL=app@teste.local -e GOTRUE_SMTP_MAX_FREQUENCY=1s -e GOTRUE_MAILER_URLPATHS_RECOVERY=/verify supabase/gotrue:v2.180.0 >/dev/null
for i in $(seq 40); do curl -sf http://127.0.0.1:59999/health >/dev/null && break; sleep 1; done
q postgres < ../../banco/esquema.sql
q postgres < ../../banco/esquema.sql   # de novo: precisa ser repetível
docker run -d --name treino-api --network host -e PGRST_DB_URI="postgres://authenticator:teste@127.0.0.1:55432/postgres" -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET=$SEG -e PGRST_SERVER_HOST=127.0.0.1 -e PGRST_SERVER_PORT=53000 postgrest/postgrest:v13.0.7 >/dev/null
for i in $(seq 20); do curl -s -o /dev/null http://127.0.0.1:53000/ && break; sleep 1; done
echo pronto
