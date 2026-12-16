#!/usr/bin/env bash
# Ejecuta un script PHP con la imagen desplegada contra el clon aislado (red interna, Mailpit como buzón ficticio).
set -uo pipefail
D=$(cat /root/backups/t34-restore-latest.txt); read C NET < $D/clone_name.txt
M=t34mailpit; docker ps --format '{{.Names}}' | grep -qx $M || docker run -d --name $M --network $NET axllent/mailpit >/dev/null 2>&1
PW=$(openssl rand -hex 16); docker exec -u postgres $C psql -XAq -c "alter role postgres password '$PW'"
docker run --rm -i --network $NET -u www-data -e APP_ENV=staging -e APP_URL=https://pruebas.camarapetrolera.app -e APP_KEY=base64:$(openssl rand -base64 32) \
  -e DB_CONNECTION=pgsql -e DB_PGSQL_HOST=$C -e DB_PGSQL_PORT=5432 -e DB_PGSQL_DATABASE=postgres -e DB_PGSQL_USERNAME=postgres -e DB_PGSQL_PASSWORD=$PW -e DB_PGSQL_SSLMODE=disable \
  -e DB_HOST=$C -e DB_PORT=5432 -e DB_DATABASE=postgres -e DB_USERNAME=postgres -e DB_PASSWORD=$PW \
  -e CACHE_STORE=array -e CACHE_DRIVER=array -e SESSION_DRIVER=array -e QUEUE_CONNECTION=sync -e LOG_CHANNEL=stderr \
  -e MAIL_MAILER=smtp -e MAIL_HOST=$M -e MAIL_PORT=1025 -e MAIL_USERNAME= -e MAIL_PASSWORD= -e MAIL_ENCRYPTION= -e MAIL_SCHEME=smtp -e MAIL_FROM_ADDRESS=no-reply@example.invalid \
  -e MAILPIT_API=http://$M:8025 --entrypoint php perfilafiliados-app:latest
