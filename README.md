# TeamTree

공식 저장소는 [mellonmusk1010-design/TeamTree_](https://github.com/mellonmusk1010-design/TeamTree_)의 `main`이다.

선린인터넷고등학교 팀로그의 알고리즘 온라인 저지. 공개 문제 3개를 읽고 C·Python·Java 풀이를 작성할 수 있다.

## 바로 실행

Node.js 24 환경에서 다음 명령을 실행하고 [로컬 문제 목록](http://localhost:3000)을 연다.

```sh
npm ci
npm run dev -- -H 127.0.0.1
```

환경 변수 없이 문제 검색, 난이도·태그 필터, 수식과 공개 예제, Monaco 편집기와 브라우저 초안 저장이 동작한다. 채점 서버 미구축 상태가 기본값이다.

## DB와 서버 채점

PostgreSQL과 Redis를 포함한 개발 환경은 `.env.example`에서 설정을 복사하고 DB 암호를 지정한 후 `docker compose up --build -d`로 시작한다. GitHub OAuth에는 별도 앱 자격증명이 필요하다. 검증된 전용 Judge 호스트가 준비되어야 예제 실행과 제출을 활성화할 수 있다.

## 프로젝트 문서

- [설치·실행·테스트](docs/DEV_SETUP.md)
- [서비스 구조와 API](docs/ARCHITECTURE.md)
- [실행 격리와 판정 기준](docs/SECURITY.md)
- [문제 파일 및 import](docs/PROBLEM_FORMAT.md)
- [화면 설계](docs/DESIGN_GUIDELINES.md)와 [기술 결정](docs/DECISIONS.md)
- [시연 시나리오](docs/DEMO.md)와 [검증 결과·남은 작업](docs/PROGRESS.md)
