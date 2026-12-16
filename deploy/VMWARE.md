# VMware Ubuntu에서 Windows로 시연하기

시연 VM에는 Next.js, PostgreSQL, Redis를 배포한다. migrate는 DB 초기화와 공개 문제 가져오기를 마치면 종료한다. 채점 worker와 Judge0는 기동하지 않는다. 별도 채점 환경 없이도 게스트 제출과 기록은 확인할 수 있다.

## 1. 자원과 네트워크 확인

VMware에서 대상 Ubuntu VM이 NAT에 연결돼 있는지 확인한다. 포트 포워딩이나 브리지 연결은 필요 없다. Ubuntu의 일반 계정으로 로그인해서 실행한다.

```bash
whoami
free -h
df -h /
ip -br -4 addr
ss -lnt
command -v docker
docker compose version
```

기본 점검 기준은 빌드 직전 가용 메모리 2GiB 이상, Docker 저장 위치 여유 공간 4GiB 이상이다. 환경에 따라 빌드 중 더 필요할 수 있다. CPU 2개에 맞춰 Next 빌드 병렬 처리를 제한했다. 메모리가 부족하면 작업 저장 후 소유자가 VM을 정상 종료하고 VMware Settings의 Memory에서 4~6GB를 할당한다. 디스크가 부족하면 기존 파일과 캐시를 삭제하지 말고 별도 디스크 확보를 먼저 검토한다. 3100번이 사용 중이면 기존 서비스를 정지하지 않는다.

## 2. Docker가 없는 경우에만 설치

Ubuntu 26.04의 [Compose 패키지](https://packages.ubuntu.com/source/resolute/docker-compose-v2)를 사용한다. 이미 설치된 Docker 또는 다른 컨테이너 서비스가 있으면 먼저 충돌 여부를 확인한다. 기존 패키지 제거·교체 또는 서비스 변경이 표시되면 취소한다. Docker 신규 설치는 시스템에 데몬과 네트워크 규칙을 추가한다.

```bash
sudo apt-get update
sudo apt-get install --no-remove --no-upgrade --no-install-recommends docker.io docker-compose-v2 docker-buildx git curl
sudo docker info --format '{{.ServerVersion}}'
sudo docker compose version
```

Compose 2.24.4 이상의 `!override` 기능을 사용한다. Docker 그룹 추가는 필요 없다. 필요한 Docker 명령에만 sudo를 사용한다. 비밀번호는 VM의 터미널에서만 입력한다.

## 3. 새 경로에 설치

다음은 최초 설치용이다. 같은 이름의 경로가 있으면 새로 덮어쓰지 않는다. `ens33` 대신 1절에서 확인한 VMware NAT 인터페이스 이름을 사용한다.

```bash
cd "$HOME"
git clone --depth 1 https://github.com/mellonmusk1010-design/TeamTree_.git TeamTree-vm-demo && cd TeamTree-vm-demo
git remote -v
sh scripts/vm-demo.sh check
vm_ip=$(ip -o -4 addr show dev ens33 scope global | awk 'NR==1 {split($4,a,"/");print a[1]}')
test -n "$vm_ip" && sh scripts/vm-demo.sh up "$vm_ip"
```

`up`은 포트, 프로젝트 이름, 이미지, 볼륨 및 자원을 확인한 뒤 `.teamtree/vm.env`에 무작위 DB 암호와 주소를 최초 한 번만 저장한다. 이 파일을 공개하거나 Git에 넣지 않는다. Docker 프로젝트 이름은 `teamtree-vm`이다. 하나의 앱 이미지를 빌드하여 migrate와 web이 공유한다. `db:migrate`와 `problems:import -- --publish-new`가 성공해야 웹이 시작된다. 기존 문제의 공개 여부는 유지한다.

정상이라면 웹과 DB, Redis가 실행되고 migrate가 0으로 종료된다. 웹 검사에서 DB 정상, demo 상태, 공개 문제 5개 이상, 문제 상세, Redis PONG을 확인한다. 기존 배포를 확인하거나 오류가 있으면 다음 명령을 사용한다.

```bash
cd "$HOME/TeamTree-vm-demo"
sh scripts/vm-demo.sh status
sh scripts/vm-demo.sh logs
sh scripts/vm-demo.sh verify
free -h
df -h /
```

## 4. Windows에서 열기

설치 마지막 줄의 주소를 그대로 브라우저에 입력한다. 주소는 `http://VM의IPv4:3100` 형식이다. Windows에서 localhost는 Windows 자체를 가리킨다. PowerShell에서도 아래처럼 확인할 수 있다.

```powershell
$ip = Read-Host 'Ubuntu NAT IPv4'
Test-NetConnection -ComputerName $ip -Port 3100
Invoke-RestMethod -Uri "http://${ip}:3100/api/health"
```

문제를 열고 언어를 바꾼 뒤 시연 제출을 누른다. 제출 기록을 새로고침하면 같은 브라우저에서 DEMO 기록이 유지된다. 코드 초안은 해당 브라우저에만 저장된다. 접속 주소가 바뀌면 쿠키와 브라우저 저장소도 달라진다.

NAT 사설 주소는 같은 가상 네트워크의 다른 게스트에도 도달할 수 있다. 기밀 코드를 넣지 않는다. [Docker 포트 게시 주의점](https://docs.docker.com/engine/network/port-publishing/)에 따라 방화벽만 믿지 않는다. 공유기·VMware 포트 포워딩을 설정하지 않는다. Windows 한 대에서만 보려면 최초 배포 때 IP를 생략해 루프백에 바인딩한 뒤, 기존 SSH 접속으로 `ssh -N -L 127.0.0.1:3100:127.0.0.1:3100 계정@VM주소`를 실행하고 Windows에서 `http://127.0.0.1:3100`을 연다.

## 5. 운영과 학교 이전

```bash
cd "$HOME/TeamTree-vm-demo"
sh scripts/vm-demo.sh backup
git status --short
git rev-parse HEAD
```

백업은 `$HOME/teamtree-vm-backups`의 PostgreSQL 덤프다. 시연 기록(SQLite 볼륨), 브라우저 초안, 비밀 설정은 들어 있지 않다. 이전이 필요하면 덤프를 승인된 경로로만 옮기고 [학교 배포 가이드](DEPLOYMENT.md)의 별도 DB 복원 절차를 따른다. 공개 문제만 옮길 때는 학교 서버에서 같은 Git 버전으로 새로 설치하고 문제를 가져오면 된다. 시연 환경의 암호는 학교 서버에서 재사용하지 않는다.

VM을 다시 시작한 뒤 NAT IP가 달라지면 주소를 확인하고 `.teamtree/vm.env`의 TT_VM_IP만 수정한다. 같은 설치 경로에서 `sh scripts/vm-demo.sh up`으로 반영한다. 업데이트는 여유 공간과 백업을 확인한 뒤 `git pull --ff-only origin main`을 실행한다. 시연 컨테이너만 멈출 때는 `sh scripts/vm-demo.sh stop`을 사용한다. 볼륨은 남는다. 기존 실습 프로젝트에 대한 중지·초기화 명령은 사용하지 않는다.

학교 측에는 웹 호스트의 접속 별칭·접속 경로·권한, OS와 자원, Docker 버전, 기존 서비스·포트, 승인된 공개 도메인과 TLS 담당자, 별도 채점 VM 및 사설망 차단 정책, OAuth 등록과 비공개 케이스 보관 위치, 백업·보존 기간을 확인한다. 실제 판정은 [보안 검증](../docs/SECURITY.md) 후 별도로 승인한다.
