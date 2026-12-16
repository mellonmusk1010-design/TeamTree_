# 실행 계획과 검증 기록

| 단계 | 변경 범위 | 확인 |
|---|---|---|
| 기반 | Git 브랜치, package.json, CI, 디자인 원칙 | 설치와 버전 고정 |
| 풀이 화면 | problems, app, components | 검색, 필터, 본문, 언어별 초안, 모바일 전환 |
| 서버 | prisma, lib, scripts, app/api | import 반복, 권한, 비공개 데이터 경계 |
| 채점 | worker, compose.yaml | 큐 복구, 제한, 실패 판정, 미구축 상태 |
| 시연 | tests, docs | lint, typecheck, test, build, 브라우저 시나리오 |

원격 main의 ccbce98에는 README.md만 있었다. 기존 이력에서 작업 브랜치를 분기했다.
격리 호스트와 학교 배포 정보는 제공되지 않았다. 기본 모드는 실행 차단이다.

## 2026-11-20 검증 결과

작업 브랜치는 `codex/platform-foundation`이다. 공개 파일만으로 시연할 수 있는 웹과 DB·큐 기반 제출 경로를 구현했다.

| 명령·환경 | 확인한 결과 |
|---|---|
| `npm ci` | Node 24.19.0에서 lockfile 설치, Prisma 클라이언트 생성, Monaco 자산 복사 성공 |
| `npm run lint`, `npm run typecheck`, `npm run build` | 모두 종료 코드 0. App Router의 화면·API 빌드 성공 |
| `npm test`, `npm run problems:validate` | 단위 테스트 7개 통과. 공개 문제 3개의 형식 확인 |
| `npm run test:e2e` | Chrome 시나리오 3개 통과. 검색·빈 결과·필터, Monaco 입력과 언어별 초안 복원, 모바일 예제 탭과 익명 권한 확인 |
| `scripts/integration.mjs` | 임시 PostgreSQL 18.7, WSL Redis 7.4.7에서 통합 테스트 2개 통과. migration·import를 두 번 실행하고 비공개 마운트가 없어도 기존 케이스와 동일 입력의 ID가 유지됨을 확인 |
| 인증·큐 통합 시나리오 | 서명된 테스트 세션으로 운영자 게시 권한, 타인 제출 차단, 위조 판정 거절, 동시 제출·분당 한도, 재등록, 결과 화면을 확인. 실제 BullMQ worker가 모의 Judge 응답을 처리 |
| `npm run worker` | 기본 환경에서 ‘채점 비활성’ 출력 후 정상 종료 |
| Compose CLI `config --services` | db, redis, migrate, web, worker 구성 해석 성공. Docker 데몬에서 컨테이너 기동은 미검증 |
| `npm audit --omit=dev` | 의존성 수정 후 검사 시점에 보고된 런타임 권고 0건 |

## 구현 파일

- `app/`, `components/`에 한국어 문제 목록, 풀이 편집기, 결과 조회, 내 기록, 관리자 공개 설정 및 API가 있다.
- `prisma/`, `lib/`, `worker/`, `scripts/`에 데이터 계약, 접근 제어, 가져오기, 실행 게이트, 큐 복구와 Judge0 어댑터가 있다.
- `problems/`에는 창작 문제의 본문과 공개 예제만 있다. 테스트는 `tests/`, CI 정의는 `.github/workflows/ci.yml`에 있다.

## 남은 운영 검증

1. 실제 GitHub OAuth App으로 로그인·콜백·로그아웃을 확인한다. 현재 통합 검증은 서명된 테스트 세션을 사용했다.
2. 전용 VM에서 격리·네트워크 차단·자원 제한과 C/Python/Java의 실제 판정을 검증한다. 호스트의 메모리 초과 보고 방식과 언어별 제한은 실측 전이다.
3. 학교 Linux 환경에서 Compose 기동, HTTPS 프록시, 백업 복원, 소스 보관기간을 확인한다. 학교 공개 배포와 원격 CI 실행은 보류 상태다.

로컬 개발 서버에서도 127.0.0.1:3000의 문제 목록 API가 3개를 반환했고, 첫 문제 상세가 HTTP 200과 채점 비활성 안내를 반환했다.
