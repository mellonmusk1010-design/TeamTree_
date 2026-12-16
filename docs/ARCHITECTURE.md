# 구조와 데이터 흐름

```mermaid
flowchart LR
  U[브라우저] -->|HTTPS| P[운영 리버스 프록시]
  P --> W[Next.js · Auth.js]
  W --> D[(PostgreSQL)]
  W --> Q[(Redis · BullMQ)]
  Q --> O[Node worker]
  O --> D
  O -->|토큰 인증 HTTPS| J[전용 VM의 Judge0]
```

브라우저에는 공개 문제와 예제만 보낸다. 언어별 초안은 사용자·문제·언어로 키를 나눠 localStorage에 보관한다. DB가 설정되지 않은 로컬 시연에서는 동일한 공개 파일 계약을 읽는다.

시연 모드에서는 인증 계정 또는 게스트 쿠키로 요청자를 식별한다. 공개 문제와 입력 검증 후 소스나 판정을 제외한 요청 정보만 SQLite에 기록한다. 같은 소유자는 분당 6회, 전체는 분당 180회로 제한한다. Compose의 demo 볼륨은 단일 웹 인스턴스를 기준으로 한다. 프로덕션 프록시 예시에는 IP별 요청 제한이 있다.

실제 채점 모드에서는 웹이 GitHub 세션을 확인하고 사용자 행을 잠가 동시 제출과 분당 쿼터를 검사한다. Submission에는 문제 revision과 모드를 저장하고, 큐에는 ID만 넣는다. DB 커밋 후 큐 추가가 실패하면 worker가 5초마다 미완료 행을 재등록한다. 동일한 BullMQ job ID는 중복 등록을 흡수한다. 실행 시도마다 새 토큰을 기록하고 최신 시도의 결과만 DB에 반영한다. 이미 끝난 행은 다시 실행하지 않는다. 장애 복구 시 동일한 케이스가 VM에서 재실행될 수 있다.

공식 제출은 비공개 케이스, 예제 실행은 공개 케이스만 사용한다. 서버가 모든 출력을 비교하고 첫 실패에서 중단한다. 예제 실행 결과는 해결 문제 집계에서 제외한다. worker가 DB와 Judge 버전 엔드포인트에 연결되어야 Redis 준비 신호가 갱신된다. 20초 동안 갱신이 없으면 웹이 요청을 차단한다. 준비 신호와 호스트 보안 검증은 별도의 조건이다.

## API

| 메서드와 경로 | 권한 | 입력·응답 |
|---|---|---|
| GET /api/health | 공개 | 앱과 DB 상태, judge 상태. 저장소 오류 시 503 |
| GET /api/problems | 공개 | query, difficulty, tag, page. items, total, tags, page, pages. 페이지당 15개 |
| GET /api/problems/[slug] | 공개 | 메타데이터, statementMd, samples. 비공개·미존재 404 |
| POST /api/submissions | 시연 게스트 또는 로그인 | problemSlug, language, sourceCode만 허용. 시연은 201과 DEMO, 실제 수락은 202와 QUEUED |
| POST /api/sample-runs | 시연 게스트 또는 로그인 | 같은 입력, 시연은 DEMO, 실제 실행은 공개 예제만 사용 |
| GET /api/submissions/[id] | 시연은 본인, 실제 제출은 소유자·운영자 | 상태, 모드, 판정, 시간·메모리, 요약. 접근 불가 404 |
| GET /api/submissions 또는 /api/me/submissions | 본인 | 시연은 최근 7일 내 최대 20개. 실제 기록은 cursor 선택. items와 nextCursor. 20개씩 |
| PATCH /api/admin/problems/[slug] | 운영자 | JSON isPublished. 신규 등록·케이스 수정은 운영 CLI |

401은 로그인 필요, 403은 운영 권한·출처 거부, 400은 필드 오류, 409는 진행 중인 제출 또는 미등록 케이스, 429는 분당 한도, 503은 채점 또는 저장 서비스 사용 불가다. 결과 조회는 2초 주기이며 최종 판정에서 종료한다.
