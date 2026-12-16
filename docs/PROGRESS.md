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

## 2026-12-17 채점 준비와 실행 보류

- VMware 설정과 사용자가 제공한 게스트 출력에서 Ubuntu 26.04와 cgroup v2를 확인했다. 기존 실습 자산과 웹 VM을 보존했다. 새 VM 생성, 실습 VM 패키지 설치와 부팅·네트워크 설정 변경, 두 VM의 채점 연동은 수행하지 않았다.
- [비실행 설정 검사](https://github.com/mellonmusk1010-design/TeamTree_/actions/runs/49843096706)가 통과했다. 별도 CI에서 고정된 Judge0 CE 1.13.1 이미지의 설정 모듈과 컨테이너 제약만 검사했다. API와 실행기는 기동하지 않았다. 실습 VM에서 실제 제출을 실행하기 위한 격리 검증은 완료되지 않았다.
- Windows에서 lint, typecheck, 단위 검사 11개, worker 비활성 종료를 확인했다. 브라우저의 실제 웹 VM 문제 목록에 공개 문제 5개와 코드 미실행 표시가 유지됐다. 상태 API에서 DB 정상과 시연 모드를 확인했다.
- 저장소 밖에서 문제별 12개씩 총 60개의 비공개 입출력을 준비했다. 제약 조건과 정답을 별도 계산으로 확인했다. 전용 경로를 지정한 형식 검사와 60건씩의 모의 정답·오답 비교, 문제별 전체 통과 및 마지막 케이스 실패 집계를 검증했다. 시연 DB에는 등록하지 않았다.
- 독립적으로 재계산한 출력을 로컬 모의 API가 반환하도록 하여 C·Python·Java 요청 각각 60건씩 총 180건의 요청 직렬화, 비동기 조회와 집계를 확인했다. 실제 언어 실행과 언어별 자원 한도 실측은 포함하지 않았다.
- [fe07672 통합 검증](https://github.com/mellonmusk1010-design/TeamTree_/actions/runs/49844618936)에서 프로덕션 빌드, 브라우저, PostgreSQL·Redis·worker 통합, 비공개 입력 누락과 중복 거부, Linux 복원 및 VMware 시연 구성 검사가 통과했다. CI는 임시 테스트 데이터를 사용했다.

## 2026-12-17 VMware 임시 서버 준비

- VMware의 두 번째 Ubuntu 서버를 시연 대상으로 확인했다. 게스트 점검에서 논리 CPU 2개, Ubuntu 26.04, RAM 가용 2.8GiB, Docker 설치 후 디스크 여유 5.9GiB를 확인했다. 네트워크는 NAT다. VM 연결 정보와 실제 환경 파일은 저장소에서 제외한다.
- `1cb9133`에서 독립 프로젝트와 전용 볼륨, 사설 주소 바인딩, 메모리·디스크·포트 및 이름 충돌 검사, 웹 이미지 공유, PostgreSQL 초기화, Redis 확인과 백업을 추가했다. 설치와 이전 절차는 [VMware 안내](../deploy/VMWARE.md)에 있다.
- [첫 Ubuntu 실행](https://github.com/mellonmusk1010-design/TeamTree_/actions/runs/49837736134)에서 일반 배포와 전체 검증 작업은 통과했다. VM 구성도 빌드, DB 초기화, 문제 5개, Redis, 시연 제출과 기록 조회를 통과했다. 백업 명령이 버전 문자열도 표준 출력에 기록해 경로 검사가 실패했다. 버전 출력은 표준 오류로 분리했다.
- Windows에서 lint, typecheck, 단위 검사 9개, 문제 5개 검증, Prisma 스키마 검사, 비활성 worker 종료를 확인했다. WSL에서 Compose 구성과 셸 문법을 확인했다. VM 구성은 JUDGE_MODE=demo, JUDGE_ENABLED=false로 고정한다.
- 별도 채점 서버 연결은 보류했다. worker는 격리 승인 누락이나 응답 정책 불일치 시 전송을 막는다. Judge0의 일반 문자열 버전 응답과 설정 검사는 모의 API로만 확인했다.

- 개인 VMware Ubuntu에 Docker 29.1.3과 Compose 2.40.3을 설치한 뒤 시연 서비스를 기동했다. Windows Chrome에서 NAT 사설 주소의 3100번 포트에 접속해 공개 문제 5개와 ‘중계 창구’ 편집기를 확인했다. 시연 제출 후 새로고침해도 제출 기록이 남았다. 상태 API는 `ok=true`, `database=ok`, `judge=demo`를 반환했다. 실제 코드 실행과 인터넷 공개는 보류했다.
- [백업 출력 수정 후 Ubuntu 검증](https://github.com/mellonmusk1010-design/TeamTree_/actions/runs/49838587670)에서 `b06e077`의 세 작업이 모두 통과했다. lint, typecheck, 단위 검사, 문제 검증, 빌드, Chromium 화면 검사, 통합 검사, VM 구성의 백업 생성과 일반 Linux 구성의 별도 DB 복원을 확인했다. 개인 VM의 데이터베이스에는 복원 작업을 수행하지 않았다.

## 2026-12-17 공식 저장소 전환 및 시연 검증

[TeamTree_ main](https://github.com/mellonmusk1010-design/TeamTree_)이 유일한 원격이다. 이전 저장소와 새 저장소의 초기 커밋은 각각 `ccbce98`, `05911cf`였고 README 한 개씩만 있었다. 이전 브랜치의 커밋 4개와 미커밋 파일 14개를 로컬 `codex/platform-foundation`의 `63989a1`까지 보존했다. 공개용 사본은 학교 이메일을 GitHub 비공개 주소로 바꾸고 각 커밋의 파일 트리를 대조했다. 두 루트를 포함한 `77d83b7`과 원본 작업의 파일 차이는 없다. 새 원격에만 일반 푸시했다.

- `b9d397e`에서 저장소 주소를 전환했다. `b668ce2`에서 문제 2개, 게스트 기록과 시연 제출, 상태 API, Linux 배포와 검증 작업을 추가했다.
- 로컬 파일 시연에서는 문제를 파일에서 읽고 시연 기록은 SQLite에 보관한다. DB를 설정하면 공개 상태는 PostgreSQL에서만 확인한다. DEMO는 실제 판정이 없으며 큐에 들어가지 않는다.
- Windows Node 24.19.0에서 `npm run lint`, `npm run typecheck`, `npm run build`, `npx prisma validate` 통과. OneDrive 빌드 캐시 권한 오류와 Next 페이지 인자 오류를 해결하고 재검증했다.
- `npm test` 8개와 `npm run problems:validate` 공개 문제 5개 통과. 기본 `npm run worker`는 실행 비활성 안내 후 정상 종료했다.
- `npm run test:e2e` Chrome 6개 통과. 처음에는 로컬 요청 출처 정규화로 제출 2건이 거절되었다. 실제 호스트와 포트 검사를 보완했다. Monaco 입력·언어별 복원, 예제와 시연 제출, 상세 새로고침, 다른 세션 접근 거절, 허위 판정과 분당 제한을 확인했다. 1280×800과 375×812 화면을 직접 확인하고 모바일 기록을 두 줄로 정리했다.
- 임시 PostgreSQL 18.7과 WSL Redis 7.4.7에서 `npm run test:integration` 2개 통과. migration과 문제 가져오기를 두 번 실행했다. 첫 검사 후 Redis 종료 시 임시 도우미가 재연결을 시도해 정리했고 재실행에서는 정상 종료까지 확인했다. 서명된 테스트 세션과 모의 Judge를 사용했다.
- 로컬 `/api/health`는 ok=true, database=unconfigured, judge=demo였다. 공개 문제 5개와 상세 HTTP 200을 확인했다. WSL Compose v2.39.4에서 두 구성과 셸 문법을 검사했다. 로컬 Docker 데몬이 없어 `compose ps`는 연결 실패했다.
- [첫 Linux 검증](https://github.com/mellonmusk1010-design/TeamTree_/actions/runs/49831858995)에서 마이그레이션은 성공했지만 웹 기동 중 연결이 끊겼고 상세 화면 전환 도중 새로고침 검사가 실패했다. `6525ccb`에서 상태 확인 재시도와 상세 URL·결과 확인 후 새로고침을 추가했다.
- [수정 후 Ubuntu 검증](https://github.com/mellonmusk1010-design/TeamTree_/actions/runs/49832633813)에서 verify와 linux-demo가 모두 성공했다. Chrome 계열 브라우저 6개, 통합 2개, Compose 빌드와 기동, migrate 종료 0, 상태 응답 database=ok 및 judge=demo, 시연 제출을 확인했다. 기동 직후 첫 연결 종료를 스크립트가 재시도해 복구했다. pg_dump 백업을 별도 DB에 pg_restore한 뒤 공개 문제 5개를 확인했다.
- 배포 가이드의 Bash 명령 블록 7개와 셸 스크립트 구문 검사를 통과했다. SQLite 무결성 검사는 ok였고 시연 테이블에 소스와 판정 열이 없음을 확인했다.
- Git 제외 규칙과 변경 파일 목록 및 공개 이력의 비밀값 패턴을 검사했다. 실제 환경 파일, 비공개 케이스, 정답 풀이, 시연 DB는 추적하지 않는다. CI에는 테스트 전용 값만 있다.
- 학교 서버 배포, 실제 도메인·인증서, GitHub OAuth, 전용 채점 VM의 격리·언어별 실행은 미검증이다. [배포 순서](../deploy/DEPLOYMENT.md)를 참고한다.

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

## 2026-11-20 당시 남은 운영 검증

1. 실제 GitHub OAuth App으로 로그인·콜백·로그아웃을 확인한다. 현재 통합 검증은 서명된 테스트 세션을 사용했다.
2. 전용 VM에서 격리·네트워크 차단·자원 제한과 C/Python/Java의 실제 판정을 검증한다. 호스트의 메모리 초과 보고 방식과 언어별 제한은 실측 전이다.
3. 학교 Linux 환경에서 Compose 기동, HTTPS 프록시, 백업 복원, 소스 보관기간을 확인한다. 학교 공개 배포와 원격 CI 실행은 보류 상태다.

로컬 개발 서버에서도 127.0.0.1:3000의 문제 목록 API가 3개를 반환했고, 첫 문제 상세가 HTTP 200과 채점 비활성 안내를 반환했다.
