#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
action=${1:-check}
case "$action" in
  check) exec sh scripts/vm-check.sh ;;
  up|status|logs|verify|stop|backup) ;;
  *) echo '사용법: sh scripts/vm-demo.sh check|up [VM의 사설 IPv4]|verify|status|logs|backup|stop' >&2; exit 2 ;;
esac
fail() { printf '%s\n' "$*" >&2; exit 1; }
[ -z "${DOCKER_HOST:-}${DOCKER_CONTEXT:-}" ] || fail '로컬 Docker 기본 컨텍스트에서만 실행하세요.'
unset POSTGRES_PASSWORD COMPOSE_PROFILES COMPOSE_FILE TT_VM_IP
for tool in docker ip ss openssl python3 curl; do
  command -v "$tool" >/dev/null || fail "필수 명령이 없습니다. $tool"
done
if docker --context default info >/dev/null 2>&1; then
  engine() { docker --context default "$@"; }
elif command -v sudo >/dev/null && sudo docker --context default info >/dev/null; then
  engine() { sudo docker --context default "$@"; }
else
  fail 'Docker 데몬 또는 권한을 확인하세요.'
fi
engine compose version >&2
conf=.teamtree/vm.env
project=teamtree-vm
compose() {
  engine compose -p "$project" --env-file "$conf" -f compose.yaml -f deploy/vm.compose.yaml "$@"
}
check_ip() {
  printf '%s\n' "$1" | awk -F. 'NF==4 && ($1==10 || ($1==172 && $2>=16 && $2<=31) || ($1==192 && $2==168) || $0=="127.0.0.1") {ok=1} END {exit !ok}' || fail '사설 IPv4 또는 루프백만 허용합니다.'
  ip -o -4 addr show | awk -v ip="$1" '{split($4, a, "/"); if(a[1]==ip) ok=1} END {exit !ok}' || fail '이 Ubuntu VM에 할당된 주소가 아닙니다.'
}
if [ "$action" = up ]; then
  free -h
  df -h / /var/lib/docker 2>/dev/null || df -h /
  available=$(awk '/^MemAvailable:/ {print int($2/1024)}' /proc/meminfo)
  [ "$available" -ge 2048 ] || fail "가용 메모리 ${available} MiB. 로컬 빌드 전 VM RAM을 4~6GB로 늘리거나 여유 메모리를 확보하세요."
  root=$(engine info --format '{{.DockerRootDir}}')
  space=$(df -Pk "$root" 2>/dev/null | awk 'NR==2 {print $4}')
  [ -n "$space" ] || space=$(df -Pk / | awk 'NR==2 {print $4}')
  [ "$space" -ge 4194304 ] || fail 'Docker 빌드용 여유 공간을 4 GiB 이상 확보하세요. 기존 파일은 정리하지 않습니다.'
  if [ ! -f "$conf" ]; then
    bind=${2:-127.0.0.1}
    check_ip "$bind"
    [ -z "$(ss -H -lnt 'sport = :3100')" ] || fail '3100번이 이미 사용 중입니다.'
    [ -z "$(engine ps -aq --filter label=com.docker.compose.project=$project)" ] || fail '같은 이름의 기존 컨테이너가 있습니다.'
    [ -z "$(engine volume ls -q --filter name=^teamtree-vm_)" ] || fail '기존 볼륨의 vm.env를 먼저 확인하세요.'
    [ -z "$(engine network ls -q --filter name=^teamtree-vm_)" ] || fail '기존 네트워크를 확인하세요.'
    [ -z "$(engine images -q teamtree-vm-web:local)" ] || fail '같은 이름의 기존 이미지가 있습니다.'
    [ ! -L .teamtree ] || fail "기존 심볼릭 링크를 사용할 수 없습니다."
    mkdir -p .teamtree
    password=$(openssl rand -hex 32)
    (set -C; printf 'POSTGRES_PASSWORD=%s\nTT_VM_IP=%s\n' "$password" "$bind" > "$conf")
    unset password
  fi
fi
[ -f "$conf" ] || fail '먼저 up 명령으로 전용 환경을 생성하세요.'
bind=$(sed -n 's/^TT_VM_IP=//p' "$conf")
[ -z "${2:-}" ] || [ "$bind" = "$2" ] || fail '.teamtree/vm.env의 TT_VM_IP와 요청한 주소가 다릅니다. 기존 설정을 유지합니다.'
compose config --quiet
base="http://$bind:3100"
verify() {
  sh scripts/health-check.sh "$base" | python3 -c 'import json,sys
s=json.load(sys.stdin)
if s.get("ok") is not True or s.get("database")!="ok" or s.get("judge")!="demo": sys.exit("DB 또는 시연 상태 오류")
print("웹 DB 정상 · 실제 채점 비활성")'
  curl -fsS --max-time 10 "$base/api/problems" | python3 -c 'import json,sys
p=json.load(sys.stdin)
if p["total"]<5: sys.exit("공개 문제 수 확인 필요")
print("공개 문제",p["total"],"개")'
  curl -fsS --max-time 10 "$base/problems/relay-window" >/dev/null
  [ "$(compose exec -T redis redis-cli ping)" = PONG ] || fail 'Redis 확인 실패'
  printf '접속 주소 %s\n' "$base"
}
case "$action" in
  up)
    check_ip "$bind"
    compose build web || fail '빌드 실패. 여유 공간과 메모리를 확인하세요.'
    compose up --no-build -d db redis migrate web
    compose ps -a
    verify ;;
  status) compose ps -a ;;
  logs) compose logs --tail=50 migrate web ;;
  verify) verify ;;
  stop) compose stop web migrate redis db ;;
  backup)
    dir="$HOME/teamtree-vm-backups"
    mkdir -p "$dir"
    file=$(mktemp "$dir/teamtree-XXXXXX")
    compose exec -T db pg_dump -U teamtree -d teamtree -Fc > "$file"
    compose exec -T db pg_restore --list < "$file" >/dev/null
    mv "$file" "$file.dump"
    printf '%s.dump\n' "$file" ;;
esac
