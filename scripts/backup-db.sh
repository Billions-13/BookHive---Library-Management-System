#!/usr/bin/env bash
# Backs up the BookHive MySQL database (local or Railway) to backups/bookhive-<date>-<time>.sql.
# Connection settings use Railway's variable names: MYSQLHOST, MYSQLPORT, MYSQLUSER.
# The password comes from MYSQL_PWD if set; otherwise mysqldump asks for it.
# The backups folder gets its own .gitignore, so dumps are never committed.
#   ./scripts/backup-db.sh [database]
set -euo pipefail

HOST="${MYSQLHOST:-localhost}"
PORT="${MYSQLPORT:-3306}"
DB_USER="${MYSQLUSER:-root}"
DATABASE="${1:-bookhive_db}"
OUT_DIR="${OUT_DIR:-backups}"

command -v mysqldump >/dev/null 2>&1 || {
    echo "mysqldump was not found. Install the MySQL client tools." >&2
    exit 1
}

mkdir -p "$OUT_DIR"
[ -f "$OUT_DIR/.gitignore" ] || echo '*' > "$OUT_DIR/.gitignore"

FILE="$OUT_DIR/bookhive-$(date +%Y%m%d-%H%M%S).sql"
ARGS=(--host="$HOST" --port="$PORT" --user="$DB_USER"
      --single-transaction --routines --triggers --set-gtid-purged=OFF
      --default-character-set=utf8mb4
      --databases "$DATABASE" --result-file="$FILE")
[ -n "${MYSQL_PWD:-}" ] || ARGS+=(-p)

mysqldump "${ARGS[@]}"
echo "Backup written to $FILE"
echo "Restore with: mysql --host=<host> --port=<port> --user=<user> -p < $FILE"
