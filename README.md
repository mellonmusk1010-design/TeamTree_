# TeamTree

공식 저장소는 [mellonmusk1010-design/TeamTree_](https://github.com/mellonmusk1010-design/TeamTree_)의 `main`이다.

선린인터넷고등학교 팀로그의 알고리즘 온라인 저지. 공개 문제 5개를 읽고 C·Python·Java 풀이를 작성할 수 있다.

## VMware Ubuntu 시연

[개인 VM 설치와 Windows 접속](deploy/VMWARE.md)에서 최초 설치, 상태 확인, 학교 서버 이전 순서를 확인한다. VM 전용 구성은 사설 IP의 3100번을 사용하고 실제 코드 실행은 차단한다.

## 바로 실행

Node.js 24 환경에서 다음 명령을 실행하고 [로컬 문제 목록](http://127.0.0.1:3000)을 연다.

```sh
npm ci
npm run dev -- -H 127.0.0.1
```

환경 변수 없이 문제 검색, 난이도·태그 필터, 수식과 공개 예제, Monaco 편집기와 브라우저 초안 저장이 동작한다. 기본값은 **시연 모드**다. 문제를 열고 ‘예제 시연’ 또는 ‘시연 제출’을 누르면 코드 실행 없이 DEMO 기록을 남긴다. [제출 기록](http://127.0.0.1:3000/submissions)에서 최근 요청을 확인할 수 있다. 게스트는 같은 브라우저의 쿠키를 유지해야 한다. 초안은 브라우저에만, 시연 메타데이터는 `.teamtree/demo.sqlite`에 저장한다.

## DB와 서버 채점

[학교 Linux 배포, 백업 및 복구](deploy/DEPLOYMENT.md) · [상태 확인](http://127.0.0.1:3000/api/health)

PostgreSQL과 Redis를 포함한 개발 환경은 `.env.example`에서 설정을 복사하고 DB 암호를 지정한 후 `docker compose up --build -d`로 시작한다. GitHub OAuth에는 별도 앱 자격증명이 필요하다. 검증된 전용 Judge 호스트가 준비되어야 실제 예제 실행과 채점을 활성화할 수 있다.

## 프로젝트 문서

- [설치·실행·테스트](docs/DEV_SETUP.md)
- [서비스 구조와 API](docs/ARCHITECTURE.md)
- [실행 격리와 판정 기준](docs/SECURITY.md)
- [Judge0 비실행 점검과 VM 호환성](deploy/JUDGE0-OFFLINE.md)
- [문제 파일 및 import](docs/PROBLEM_FORMAT.md)
- [화면 설계](docs/DESIGN_GUIDELINES.md)와 [기술 결정](docs/DECISIONS.md)
- [시연 시나리오](docs/DEMO.md)와 [검증 결과·남은 작업](docs/PROGRESS.md)
