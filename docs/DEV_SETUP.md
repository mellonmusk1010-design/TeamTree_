# 로컬 실행

## 공개 파일 시연

Node.js 24와 npm에서 저장소 루트로 이동한다. Windows PowerShell 또는 WSL의 Linux 파일시스템에서 다음을 실행한다.

```sh
npm ci
npm run dev -- -H 127.0.0.1
```

브라우저에서 http://localhost:3000 을 연다. 환경 파일이 없어도 공개 문제 5개와 게스트 시연 제출, 편집기가 동작한다. Monaco 파일은 설치 시 프로젝트 내부에 복사되며 브라우저가 외부 CDN에서 편집기를 내려받지 않는다. DATABASE_URL을 설정하면 PostgreSQL이 문제의 유일한 원본이 된다. 연결 실패는 화면 오류로 표시한다.

## DB를 사용하는 개발 환경

Docker Desktop의 WSL Integration 또는 Linux Docker Compose가 필요하다. 저장소 루트에서 다음을 실행한다.

```sh
cp -n .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

출력값을 로컬 .env의 POSTGRES_PASSWORD에 입력한다. 예시 구성의 접속 URL에는 영숫자 암호를 사용한다. 인증을 사용할 때는 별도로 생성한 AUTH_SECRET과 GitHub OAuth App의 AUTH_GITHUB_ID, AUTH_GITHUB_SECRET을 입력한다. 로컬 콜백은 `http://localhost:3000/api/auth/callback/github`다. 관리자는 ADMIN_GITHUB_IDS에 GitHub 숫자 ID를 쉼표로 구분해 설정한다.

```sh
docker compose up --build -d
docker compose ps -a
docker compose logs migrate web
sh scripts/health-check.sh
```

migrate가 DB 스키마와 신규 공개 문제를 준비한다. 기본 시연에서는 worker를 시작하지 않는다. 웹 포트는 루프백에만 바인딩한다. DB·Redis 볼륨은 `docker compose down`으로 종료한 후에도 유지된다. 문제 파일 변경 후 이미지를 다시 빌드하고 migrate를 다시 실행한다. 운영 비공개 데이터는 importer에만 별도 읽기 전용 마운트한다.

## 검증

```sh
npm run lint
npm run typecheck
npm test
npm run problems:validate
npm run build
npx playwright install chromium
npm run test:e2e
```

설치된 Chrome을 쓰려면 PowerShell에서 `$env:PLAYWRIGHT_CHANNEL='chrome'`을 설정한다. 웹 E2E는 3207번 포트에서 프로덕션 서버를 직접 시작하고 종료한다.

DB 통합 테스트는 **폐기 가능한 전용 PostgreSQL DB와 Redis 인스턴스**에서 실행한다. DATABASE_URL에 127.0.0.1의 이름이 `_test`로 끝나는 DB를, REDIS_URL에 127.0.0.1의 전용 Redis 15번 DB를 지정하고 `npm run test:integration`을 실행한다. 3211번 포트에서 두 차례 migration·import, 서명된 테스트 세션과 실제 worker를 사용한다. Judge 응답은 테스트 자식 프로세스에서만 제공한다. CI가 두 서비스를 준비하는 예제를 제공한다.

## 학교 Linux 서버 인계

[공식 저장소와 배포 절차](../deploy/DEPLOYMENT.md)를 따른다. HTTPS 프록시에서 공개 호스트를 고정하고 전달 헤더를 덮어쓴다. AUTH_URL과 OAuth 콜백을 해당 HTTPS 주소에 맞춘다. 내부 DB·Redis를 외부에 게시하지 않는다. 배포 전 볼륨 백업과 별도 DB로의 복원을 확인한다. 전용 Judge VM과 방화벽 검증은 SECURITY.md 절차를 따른다. 개발 Compose를 그대로 인터넷에 공개하지 않는다.
