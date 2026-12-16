#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
dir=${BACKUP_DIR:-"$HOME/teamtree-backups"}
mkdir -p "$dir"
dest=$(mktemp "$dir/teamtree-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXX")
docker compose exec -T db pg_dump -U teamtree -d teamtree -Fc > "$dest"
test -s "$dest"
docker compose exec -T db pg_restore --list < "$dest" > /dev/null
mv "$dest" "$dest.dump"
printf '%s\n' "$dest.dump"
