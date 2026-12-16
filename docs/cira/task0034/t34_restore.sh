#!/usr/bin/env bash
# TASK-0034 ciclo 2: restauración fuera de staging. Lectura del vivo; todo lo demás en un clon aislado.
set -uo pipefail
ts=$(date -u +%Y%m%dT%H%M%SZ); D=/root/backups/t34-restore-$ts; mkdir -p "$D"; chmod 700 "$D"; cd "$D"
echo "$D" > /root/backups/t34-restore-latest.txt
envf=/opt/perfilafiliados/.env
get() { grep -E "^$1=" "$envf" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
export PGHOST=$(get DB_PGSQL_HOST) PGPORT=$(get DB_PGSQL_PORT) PGUSER=$(get DB_PGSQL_USERNAME) PGDATABASE=$(get DB_PGSQL_DATABASE) PGPASSWORD=$(get DB_PGSQL_PASSWORD) PGSSLMODE=$(get DB_PGSQL_SSLMODE)
LIVE="docker run --rm -i --network host -e PGHOST -e PGPORT -e PGUSER -e PGDATABASE -e PGPASSWORD -e PGSSLMODE postgres:17"
VQ=$(cat /root/backups/cira-t27-20261113T140809Z/views_catalog_query.txt)
FPQ="select string_agg(format('select %L||'' ''||count(*)||'' ''||coalesce(md5(string_agg(t::text, ''|'' order by t::text collate \"C\")),''-'') from public.%I t', relname, relname), ' union all ') from pg_class where relnamespace='public'::regnamespace and relkind='v'"

echo "== live (read-only) $(date -u +%FT%TZ)" | tee run.log
$LIVE psql -XAt -c "select current_setting('server_version')" > live_version.txt 2>>err.log
$LIVE psql -XAt -c "$VQ" > live_views_catalog.txt 2>>err.log
$LIVE psql -XAt -c "$FPQ" > fp_query.sql 2>>err.log
$LIVE psql -XAt -f - < fp_query.sql > live_views_fp.txt 2>>err.log
$LIVE psql -XAt -c "select max(batch)||' '||count(*) from migrations" > live_migrations.txt 2>>err.log
$LIVE pg_dump -Fc -n public > public.dump 2>pg_dump.err
sha256sum public.dump > public.dump.sha256
echo "live views: $(wc -l < live_views_catalog.txt); dump bytes: $(stat -c %s public.dump); pg_dump.err lines: $(wc -l < pg_dump.err)" | tee -a run.log
unset PGPASSWORD

echo "== clone" | tee -a run.log
NET=t34net-$ts; C=t34clone-$ts; CPW=$(openssl rand -hex 16)
docker network create --internal "$NET" >/dev/null
docker run -d --name "$C" --network "$NET" -e POSTGRES_PASSWORD="$CPW" -e POSTGRES_INITDB_ARGS="--locale-provider=icu --icu-locale=en-US" pgvector/pgvector:pg17 >/dev/null
for i in $(seq 1 60); do [ "$(docker logs "$C" 2>&1 | grep -c 'ready to accept connections')" -ge 2 ] && break; sleep 2; done
CL="docker exec -i -u postgres $C"
$CL psql -XAq -v ON_ERROR_STOP=1 <<'SQL'
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role supabase_admin nologin; create role authenticator nologin;
create schema extensions;
create extension pgcrypto schema extensions; create extension "uuid-ossp" schema extensions;
create extension vector schema public; create extension pg_trgm schema public; create extension unaccent schema public;
SQL
docker cp public.dump "$C":/tmp/public.dump
$CL pg_restore -d postgres --no-owner --role=postgres -n public /tmp/public.dump > restore.log 2>&1
echo "pg_restore errors: $(grep -c 'error:' restore.log)" | tee -a run.log
grep 'error:' restore.log | sed -E 's/(DETAIL|LINE).*//' | cut -c1-200 | sort | uniq -c | head -20 | tee -a run.log
# FK que falla por huérfanas conocidas (R-04): se recrea NOT VALID con la definición del dump.
if grep -q 'contact_empresa_contact_id_foreign' restore.log; then
  def=$($CL pg_restore --section=post-data -f - /tmp/public.dump 2>/dev/null | grep -A2 'ADD CONSTRAINT contact_empresa_contact_id_foreign' | tr '\n' ' ' | sed -E 's/;.*//')
  echo "$def NOT VALID;" | $CL psql -XAq >> restore.log 2>&1 && echo "FK contact_empresa_contact_id_foreign recreada NOT VALID" | tee -a run.log
fi
$CL psql -XAt -c "$VQ" > clone_views_catalog.txt
$CL psql -XAt -f - < fp_query.sql > clone_views_fp.txt
$CL psql -XAt -c "select max(batch)||' '||count(*) from migrations" > clone_migrations.txt

echo "== compare" | tee -a run.log
diff <(sort live_views_catalog.txt) <(sort clone_views_catalog.txt) > views_catalog.diff && echo "views catalog (owner, opts, def md5, anon/auth/service_role grants): IDENTICAL ($(wc -l < live_views_catalog.txt))" | tee -a run.log || { echo "views catalog DIFF"; cat views_catalog.diff; } | tee -a run.log
diff <(sort live_views_fp.txt) <(sort clone_views_fp.txt) > views_fp.diff && echo "views rows fingerprint: IDENTICAL" | tee -a run.log || { echo "views fp DIFF"; cat views_fp.diff; } | tee -a run.log
echo "migrations live/clone: $(cat live_migrations.txt) / $(cat clone_migrations.txt)" | tee -a run.log

echo "== per-view role checks (clone)" | tee -a run.log
for v in $(cut -d' ' -f1 clone_views_catalog.txt); do
  for r in postgres anon authenticated; do
    if [ $r = postgres ]; then out=$($CL psql -XAt -c "select count(*) from public.\"$v\"" 2>&1); else out=$($CL psql -XAt -c "set role $r; select count(*) from public.\"$v\"" 2>&1); fi
    case "$out" in *"permission denied"*) res=DENIED;; [0-9]*) res="OK:$out";; *) res="ERR:$(echo "$out"|head -1|cut -c1-80)";; esac
    printf '%s %s %s\n' "$v" "$r" "$res"
  done
done | tee role_checks.txt | awk '{print $2, $3 ~ /^OK/ ? "OK" : $3}' | sort | uniq -c | tee -a run.log

echo "$C $NET" > clone_name.txt
echo "done $(date -u +%FT%TZ)" | tee -a run.log
