# 문제 작성과 가져오기

각 문제는 problems/번호/metadata.json, problem.md, samples/01.in 및 01.out을 갖는다. 형식 예시는 problems/1001이다. metadata에는 number(1~999999), slug(영문 소문자·숫자·하이픈), title, difficulty(입문·기초·도전), tags, timeLimitMs(100~10000), memoryLimitMb(32~512)를 둔다. 본문은 문제 설명·입력·출력·제한·예제 설명 순서의 Markdown이다. 수식은 달러 기호, 코드는 fenced block을 쓴다.

비공개 케이스는 Git에서 제외된 private-problems/번호/tests/에 같은 형식으로 둔다. 참고 풀이를 보관할 때는 private-problems/번호/reference.py를 사용한다. importer는 참고 풀이를 실행하지 않는다. 각 그룹의 입력·출력 쌍은 1~100개, 파일당 256 KiB 이하이며 공백뿐인 파일은 허용하지 않는다. 번호와 짝이 맞아야 한다.

```sh
npm run problems:validate
npm run problems:import
npm run problems:import -- --publish-new
```

마지막 옵션은 새로 등록한 문제만 공개한다. 기존 문제 공개 여부는 보존한다. 내용을 변경하면 단일 트랜잭션에서 revision과 케이스를 함께 바꾼다. 비공개 폴더가 마운트되지 않았으면 DB의 기존 비공개 케이스를 유지한다. 동일한 내용을 반복하면 케이스 ID와 수정 시각도 유지한다. 기존 번호의 slug 변경 및 중복 slug는 실패한다. 동시 수정 때문에 실패하면 전체 입력을 확인하고 재실행한다.
