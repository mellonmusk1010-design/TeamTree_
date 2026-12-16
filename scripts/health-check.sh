#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
url=${1:-http://127.0.0.1:3000}
# 포트가 먼저 열리고 웹 프로세스는 아직 준비 중일 수 있다.
attempt=1
until body=$(curl --fail --silent --show-error --max-time 8 "${url%/}/api/health"); do
  if [ "$attempt" -ge 12 ]; then
    printf '%s\n' '웹 상태 확인 실패' >&2
    exit 1
  fi
  attempt=$((attempt + 1))
  sleep 3
done
printf '%s\n' "$body"
