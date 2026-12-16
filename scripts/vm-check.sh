#!/bin/sh
# 로그인한 게스트에서 읽기 전용 점검만 수행한다.
set -eu
. /etc/os-release
printf '운영체제 %s (%s)\n' "$PRETTY_NAME" "$(uname -m)"
printf '논리 CPU %s개\n' "$(nproc)"
free -h
df -h / "$HOME"
ip -br -4 addr
ss -lnt
if command -v docker >/dev/null; then
  docker --version
  docker compose version || echo 'Compose 플러그인 확인 필요'
  if docker info >/dev/null 2>&1; then
    docker compose ls
    docker ps --format '{{.Names}} {{.Ports}}'
  else
    echo 'Docker 데몬 또는 권한 확인 필요'
  fi
else
  echo 'Docker 미설치'
fi
if command -v dpkg-query >/dev/null; then
  dpkg-query -W -f='${Package} ${Version}\n' docker.io docker-ce docker-compose-v2 docker-compose-plugin containerd containerd.io runc podman-docker nginx 2>/dev/null || true
fi
