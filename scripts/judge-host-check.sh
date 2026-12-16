#!/bin/sh
# 일반 계정에서만 필요한 항목을 읽는다. 패키지 설치, 네트워크 요청, 설정 변경 없음.
set -eu
export LC_ALL=C
printf 'OS: '
sed -n 's/^PRETTY_NAME=//p' /etc/os-release
printf '커널 %s / CPU %s개 / 아키텍처 %s\n' "$(uname -r)" "$(nproc)" "$(uname -m)"
free -h
df -h / "$HOME"
if [ -d /var/lib/docker ]; then df -h /var/lib/docker; fi
fs=$(stat -fc %T /sys/fs/cgroup)
printf 'cgroup 파일 시스템 %s\n' "$fs"
case "$fs" in
  cgroup2fs) echo 'cgroup v2 감지. Judge0 CE 1.13.1 표준 실행 환경과 호환성 미확인. 부팅 설정 변경 금지.' ;;
  *) echo 'cgroup 구성과 커널 지원 여부를 별도로 검토해야 한다.' ;;
esac
ip -br address
ip -4 route show default
ip -6 route show default
ss -lntu
if command -v systemctl >/dev/null; then
  systemctl list-units --type=service --state=running --no-legend --no-pager | awk '{print $1}'
fi
if command -v docker >/dev/null; then
  docker --version
  docker compose version || echo 'Compose 버전 미확인'
else
  echo 'Docker 명령 없음'
fi
if findmnt -rn -t fuse.vmhgfs-fuse,vmhgfs,9p,virtiofs,nfs,nfs4,cifs -o FSTYPE; then
  echo '공유 마운트 감지. 기존 공유는 변경하지 않는다.'
fi
echo '읽기 전용 점검 종료 · 실행 승인 없음 · TeamTree 미연결'
