# 기술 결정

- Next.js 16.4.6 App Router, React 19.3.1, TypeScript와 Tailwind 3을 사용한다. npm lockfile로 전이 의존성을 고정했다. Prisma 7.10.1의 새 클라이언트 생성기와 PostgreSQL 드라이버 어댑터를 사용한다. 초기 의존성 감사 결과에 따라 Prisma·Effect·KaTeX를 수정 버전으로 올렸다. [Next.js 설치](https://nextjs.org/docs/app/getting-started/installation) · [Prisma 7 이전 문서](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7)
- GitHub OAuth는 Auth.js 5.0.0-beta.32다. 서버가 공급자 계정 ID로 사용자를 연결하고 매 요청마다 현재 관리자 ID 목록을 검사한다. 인증 비밀이 없는 환경에서는 익명 탐색을 제공한다. [Auth.js GitHub 공급자](https://authjs.dev/getting-started/providers/github)
- BullMQ 5.81.5를 전용 프로세스에서 사용한다. PostgreSQL 대기 행을 영속 원본으로 삼아 웹 커밋과 큐 등록 사이의 장애를 복구한다. [BullMQ 작업 ID](https://docs.bullmq.io/guide/jobs/job-ids)
- Monaco 0.52.2 AMD 자산을 로컬에서 제공한다. 공통 버튼은 shadcn/ui 방식의 CVA 변형만 두고 필터와 언어 선택은 네이티브 컨트롤을 사용한다. 검색·편집기를 먼저 배치했다. NEXT JUDGE에서는 풀이 흐름을 참고했고 저장소 코드를 가져오지 않았다. [NEXT JUDGE](https://github.com/suinkimme/next-judge)
- 확인한 Judge0 CE 공식 최신 릴리스는 v1.13.1이다. 프로젝트가 공개한 샌드박스 탈출 관련 보안 공지와 운영 격리 요구 때문에 기본 실행을 껐다. 배포 대상의 실제 패치 적용 여부는 호스트 확보 후 검증한다. [공식 릴리스](https://github.com/judge0/judge0/releases/tag/v1.13.1) · [공식 보안 공지](https://github.com/judge0/judge0/security/advisories)
