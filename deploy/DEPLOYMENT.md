# 학교 Linux 서버 배포

공식 저장소는 [TeamTree_](https://github.com/mellonmusk1010-design/TeamTree_)이며 배포 브랜치는 `main`이다. 아래 명령은 Bash에서 실행한다. 기본 시연은 사용자 코드를 실행하지 않는다. 이 문서는 신규 설치 기준이다. 기존 서비스와 같은 프로젝트 이름, 포트, 디렉터리가 있으면 해당 서비스를 먼저 식별한다.

[Ubuntu 검증 결과](https://github.com/mellonmusk1010-design/TeamTree_/actions/runs/49832633813)에서 컨테이너 기동과 시연 제출, 백업의 별도 DB 복원을 확인했다. 학교 서버 환경에서의 검증은 남아 있다.

개인 VMware에서 먼저 시연할 때는 [VM 전용 절차](VMWARE.md)를 사용한다. 두 환경은 별도의 Compose 프로젝트와 비밀 설정을 사용한다.

## 1. 호스트 확인

```bash
cat /etc/os-release
uname -m
nproc
free -h
df -h "$HOME"
docker version
docker compose version
docker compose ls
docker ps
ss -lnt
command -v git openssl curl
```

Docker 데몬과 Compose v2.20 이상, 이미지 빌드를 위한 여유 공간과 메모리를 확인한다. 3000번 사용 여부와 기존 Nginx·인증서 관리 방식을 점검한다. 서버 관리자의 승인 없이 기존 SSH, 방화벽, 프록시와 서비스 구성을 바꾸지 않는다.

## 2. 최초 설치

홈 디렉터리에서 실행한다. 기존 작업 디렉터리가 있다면 5절에서 원격과 작업 상태부터 확인한다.

```bash
cd "$HOME"
git clone --branch main https://github.com/mellonmusk1010-design/TeamTree_.git TeamTree_
cd "$HOME/TeamTree_"
git remote -v
git log -1 --oneline
umask 077
( set -euC
  db_password=$(openssl rand -hex 32)
  sed "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$db_password/" .env.example > .env
)
```

기존 `.env`가 있으면 생성 명령이 실패하도록 했다. 기존 PostgreSQL 볼륨에는 처음 설치할 때 사용한 암호를 유지한다. `.env`는 Git·빌드 컨텍스트 밖으로 제외된다. 내용을 화면이나 로그로 공유하지 않는다.

| 설정 | 사용 방법 |
|---|---|
| POSTGRES_PASSWORD | Compose 필수. URL에 안전한 긴 임의 16진수 문자열 |
| JUDGE_MODE, JUDGE_ENABLED | 각각 `demo`, `false` 유지 |
| AUTH_URL | 기본 `http://localhost:3000`. 공개 전 실제 HTTPS 접속 주소와 정확히 일치시킨다 |
| DATABASE_URL, REDIS_URL | Compose가 내부 주소로 주입한다. 호스트에서 직접 실행하는 경우만 별도로 설정한다 |
| AUTH_SECRET, AUTH_GITHUB_ID, AUTH_GITHUB_SECRET | 게스트 시연에는 필요 없다. OAuth 사용 시 별도 비밀값과 앱 자격증명을 모두 설정하고 콜백을 `<AUTH_URL>/api/auth/callback/github`로 등록한다 |
| ADMIN_GITHUB_IDS | 관리자 GitHub 숫자 ID를 쉼표로 구분한다. 기본은 공란이다 |

## 3. 기동 및 검사

```bash
cd "$HOME/TeamTree_"
docker compose config --quiet
docker compose up -d --build
docker compose ps -a
docker compose logs --tail=60 migrate web
sh scripts/health-check.sh
curl -fsS http://127.0.0.1:3000/api/problems
```

기본 파일은 `compose.yaml`이다. `docker-compose.yml`은 이를 포함한다. db가 준비되면 migrate가 `npm run db:migrate`와 `npm run problems:import -- --publish-new`를 순서대로 실행한다. 종료 코드 0을 확인한다. 신규 공개 문제만 게시하며 기존 게시 설정을 유지한다. web은 마이그레이션 성공과 Redis 준비 후 시작한다. 상태 응답에서 `ok=true`, `database=ok`, `judge=demo`를 확인한다. 첫 기동이 길어지면 로그 확인 뒤 상태 검사를 반복한다. 기본 구성에서 worker는 시작하지 않는다.

브라우저에서 문제와 예제를 열고 시연 제출 후 제출 기록을 새로고침한다. **DEMO · 코드 미실행**이 정상이다. PostgreSQL은 pgdata, Redis는 queue, 시연 메타데이터는 demo 볼륨에 보관한다. 초기화 또는 볼륨 삭제 명령은 사용하지 않는다.

## 4. 도메인과 HTTPS

웹은 서버 내부 `127.0.0.1:3000`에만 연결된다. DB 5432, Redis 6379, Judge0 관리 포트와 3000번을 외부에 개방하지 않는다. 학교가 승인한 도메인과 인증서를 준비하고 공개 포트는 HTTPS 443, 리디렉션이나 인증서 발급에 필요한 경우 HTTP 80으로 제한한다. 기존 SSH 접근 규칙은 유지한다.

[프록시 예시](nginx.conf.example)의 도메인·인증서 경로를 실제 값에 맞춘다. 기존 Nginx 설정을 백업하고 담당자 승인 후 별도 가상 호스트로 병합한다. 예시의 요청 제한 영역은 http 블록 안에 한 번만 선언한다. 기존 설정에 파일을 덮어쓰지 않는다. 아래는 승인 후 활성 설정에 반영한 경우의 검사 순서다.

```bash
cd "$HOME/TeamTree_"
# .env의 AUTH_URL을 실제 HTTPS 주소로 수정한 뒤 실행
docker compose up -d web
sudo nginx -t && sudo systemctl reload nginx
sh scripts/health-check.sh https://judge.example.org
```

마지막 주소를 실제 도메인으로 교체한다. 프록시는 전달 호스트와 프로토콜을 고정하고 원래 IP 헤더를 덮어쓴다. 접속 주소와 AUTH_URL이 다르면 브라우저 제출이 거절된다.

## 5. 백업, 업데이트와 재시작

배포 디렉터리에서 실행한다. 로컬 수정이나 원격 주소 차이가 있으면 먼저 보존·검토하고 업데이트를 중지한다. 아래는 시연 모드 기준이다. 판정 운영 중에는 별도로 신규 제출을 중지하고 진행 중인 판정이 끝난 뒤 작업한다.

```bash
cd "$HOME/TeamTree_"
(
  set -eu
  test -z "$(git status --porcelain)"
  test "$(git remote get-url origin)" = https://github.com/mellonmusk1010-design/TeamTree_.git
  backup=$(sh scripts/backup-db.sh)
  git rev-parse HEAD > "$backup.commit"
  printf '백업 %s\n' "$backup"
  git pull --ff-only origin main
  docker compose config --quiet
  docker compose up --build -d
  docker compose ps -a
  sh scripts/health-check.sh
)
```

단순 웹 재시작은 `docker compose restart web`이다. 환경 변경은 `docker compose up -d web`으로 반영한다. DB 백업은 기본적으로 `$HOME/teamtree-backups`에 저장한다. 운영자가 암호화·접근 제한·별도 보관본을 관리한다. 이 덤프에는 PostgreSQL의 계정·제출 및 케이스가 포함되며 시연용 SQLite, Redis, 환경 파일과 브라우저 초안은 포함되지 않는다. 시연 기록은 임시 데이터로 취급한다.

## 6. 복원 점검과 롤백

원본 DB를 유지하고 새로운 검증용 DB에만 복원한다. 아래의 파일 경로를 5절에서 출력된 값으로 교체한다.

```bash
cd "$HOME/TeamTree_"
backup="$HOME/teamtree-backups/실제백업파일.dump"
(
  set -eu
  test -s "$backup"
  target="restore_$(date -u +%Y%m%d%H%M%S)"
  docker compose exec -T db createdb -U teamtree "$target"
  docker compose exec -T db pg_restore --exit-on-error -U teamtree -d "$target" < "$backup"
  docker compose exec -T db psql -U teamtree -d "$target" -c 'SELECT count(*) FROM "Problem";'
)
```

스키마가 호환되면 아래처럼 이전 SHA를 별도 디렉터리에 추출하고 기존 프로젝트 이름과 환경을 사용해 웹만 되돌린다. 실행 전 해당 SHA와 현재 DB의 호환성, 새로 추가된 데이터 보존 여부를 확인한다.

```bash
cd "$HOME/TeamTree_"
(
  set -euo pipefail
  previous=$(cat "$backup.commit")
  git show -s --oneline "$previous"
  rollback=$(mktemp -d "$HOME/teamtree-rollback-XXXXXX")
  git archive "$previous" | tar -x -C "$rollback"
  docker compose --env-file "$PWD/.env" -p teamtree -f "$rollback/compose.yaml" up -d --no-deps --build web
  sh scripts/health-check.sh
)
```

스키마가 호환되지 않으면 운영자와 점검 시간을 정하고 별도 복원 DB에서 이전 버전의 읽기·쓰기를 검증한다. 운영 DB 교체와 백업 시점 이후 데이터 처리에는 별도 승인이 필요하다. 원본에 직접 복원하지 않는다.

## 7. 채점 호스트

Ubuntu 26.04 실습 VM은 [비실행 점검 절차](JUDGE0-OFFLINE.md)까지만 사용한다.

학교 VM에 연결하거나 실제 언어를 실행하지 않았다. [Judge0 공식 배포 구성](https://github.com/judge0/judge0/blob/master/docker-compose.yml)은 서버와 worker에 privileged 권한을 요청한다. 격리 기능에 필요한 커널 자원 접근이 호스트 전체에 영향을 줄 수 있으므로 학교 웹 호스트에 그대로 설치하지 않는다. 별도 VM의 네트워크 차단·자원 제한과 패치 검증은 [보안 기준](../docs/SECURITY.md)을 따른다.

전용 호스트가 검증된 뒤에만 관리자가 `/languages`로 C, Python, Java 버전과 ID를 확인한다. worker 전용 JUDGE_URL, JUDGE_TOKEN, JUDGE_LANGUAGE_C, JUDGE_LANGUAGE_PYTHON, JUDGE_LANGUAGE_JAVA, 비공개 케이스와 인증이 필요하다. 실제 경로에는 judge 프로필과 JUDGE_MODE=judge0, JUDGE_ENABLED=true, JUDGE_ISOLATION_VERIFIED=true가 모두 필요하다. 지금은 시연 설정을 유지한다.
