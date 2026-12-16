#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/.."
docker compose config --quiet
docker compose up --build -d
docker compose ps -a
