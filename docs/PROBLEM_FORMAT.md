# 문제 작성과 가져오기

각 문제는 problems/번호/metadata.json, problem.md, samples/01.in 및 01.out을 갖는다. 형식 예시는 problems/1001이다. metadata에는 number(1~999999), slug(영문 소문자·숫자·하이픈), title, difficulty(입문·기초·도전), tags, timeLimitMs(100~10000), memoryLimitMb(32~512)를 둔다. 본문은 문제 설명·입력·출력·제한·예제 설명 순서의 Markdown이다. 수식은 달러 기호, 코드는 fenced block을 쓴다.

비공개 케이스는 Git에서 제외된 private-problems/번호/tests/에 같은 형식으로 둔다. 참고 풀이를 보관할 때는 private-problems/번호/reference.py를 사용한다. importer는 참고 풀이를 실행하지 않는다. 각 그룹의 입력·출력 쌍은 1~100개, 공개 파일과 출력 파일은 각 256 KiB 이하이며 공백뿐인 파일은 허용하지 않는다. 비공개 입력은 최대 크기의 그래프를 수용하도록 파일당 3 MiB, 문제별 비공개 입출력 합계는 16 MiB까지 허용한다. 파일 번호와 짝이 맞아야 한다. 입출력에는 일반 UTF-8 파일을 사용한다.

```sh
npm run problems:validate
npm run problems:import
npm run problems:import -- --publish-new
```

마지막 옵션은 새로 등록한 문제만 공개한다. 기존 문제 공개 여부는 보존한다. 내용을 변경하면 단일 트랜잭션에서 revision과 케이스를 함께 바꾼다. 비공개 폴더가 마운트되지 않았으면 DB의 기존 비공개 케이스를 유지한다. 동일한 내용을 반복하면 케이스 ID와 수정 시각도 유지한다. 기존 번호의 slug 변경 및 중복 slug는 실패한다. 동시 수정 때문에 실패하면 전체 입력을 확인하고 재실행한다.

## 별도 보관한 공식 채점 데이터 확인

실제 입출력은 원격 저장소, 웹 이미지, 공용 동기화 폴더에 넣지 않는다. 비공개 데이터의 최상위 절대 경로 아래에 `문제번호/tests/01.in`, `문제번호/tests/01.out` 형식으로 배치한다. 예제 외에 최소 한 쌍씩 모든 문제를 준비한다. 경로와 내용은 로그에 남기지 않는다.

```bash
read -r -p '비공개 데이터 최상위 절대 경로 ' case_dir
test -d "$case_dir" && TEAMTREE_PRIVATE_ROOT="$case_dir" npm run problems:validate -- --require-private
```

이 명령은 DB를 갱신하지 않는다. 별도 경로를 지정하거나 `--require-private`을 사용하면 전체 문제의 비공개 파일 존재 여부를 검사하고 앞뒤 공백과 줄바꿈 차이만 있는 중복 입력도 거부한다. 형식 검사는 정답의 정확성을 보장하지 않으므로 독립적으로 재계산해 검증한다.

승인된 운영 DB에 반영할 때는 백업 후 채점을 일시 중단하고, 가져오기 작업에만 폴더를 읽기 전용으로 연결한다. 다음은 일반 Linux Compose 배포용이다. 실습 VM이나 현재 시연 DB에는 적용하지 않는다. 컨테이너의 node 사용자가 파일을 읽을 수 있어야 한다.

```bash
(
  set -eu
  test -d "$case_dir"
  case "$case_dir" in /*) ;; *) exit 1 ;; esac
  for step in problems:validate problems:import; do
    docker compose run --rm --no-deps \
      -v "$case_dir:/cases:ro" -e TEAMTREE_PRIVATE_ROOT=/cases \
      migrate npm run "$step" -- --require-private
  done
)
```

한 번의 요청에는 한 케이스의 입력만 Base64로 담는다. 운영 전 채점 API와 프록시가 최대 입력의 인코딩 크기와 소스, JSON을 포함한 요청을 수용하는지 확인한다. 정답 출력은 worker가 비교하며 채점 서버에 보내지 않는다.
