# Judge0 비실행 점검

현재 결정은 **실행 보류**다. 기존 실습 VM에서는 호스트 상태만 확인한다. 웹 VM은 시연 모드를 유지한다. 이 절차에는 채점 서비스 시작이나 두 VM 연결 단계가 없다.

## 실습 VM에서 확인할 사항

아래 명령은 일반 사용자로 실행한다. 이미 상태를 확인했다면 반복할 필요가 없다. 명령 결과에는 사설 주소와 서비스 이름이 포함될 수 있으므로 공개 저장소에 올리지 않는다.

```sh
cat /etc/os-release
uname -r
free -h
df -h /
stat -fc %T /sys/fs/cgroup
ip -br -4 a
ip -4 route show default
ip -6 route show default
ss -lntu
command -v docker
```

저장소가 준비된 환경에서는 `sh scripts/judge-host-check.sh`로 공유 마운트 유형 및 실행 서비스 목록도 확인한다. 스크립트는 Docker 데몬에 접속하지 않는다. 종료 코드 0은 조회 완료만 의미한다. 서비스명은 포트 번호만으로 확정하지 않는다.

- [Judge0 CE 1.13.1 설치 문서](https://github.com/judge0/judge0/releases/tag/v1.13.1)는 Ubuntu 22.04와 기존 cgroup 계층 사용을 안내한다. [Ubuntu 26.04 변경 사항](https://documentation.ubuntu.com/release-notes/26.04/changes-since-previous-interim/)에 따르면 cgroup v1 지원이 종료됐다. `cgroup2fs`에서 [알려진 호환성 문제](https://github.com/judge0/judge0/issues/543)를 무시하거나 GRUB을 수정하지 않는다.
- [기본 Compose](https://github.com/judge0/judge0/blob/v1.13.1/docker-compose.yml)는 API와 worker에 특권을 부여하고 API 포트를 게시한다. 실습 자산과 함께 운영하기에 부적합하다. 실습 파일을 이동하거나 서비스, 네트워크 어댑터, 패키지, 방화벽을 변경하지 않는다.
- 웹 VM과 같은 NAT 서브넷의 인터페이스 두 개는 독립된 격리망을 구성하지 않는다. 현재 외부 송신 및 내부망 접근 차단은 미확인이다. 기존 실습 서비스가 필요한 동안 호스트 전체에 차단 규칙을 적용하지 않는다.

## 별도 테스트 환경에서 수행하는 검사

[전용 워크플로](../.github/workflows/judge0-offline.yml)는 관련 파일을 변경한 main 푸시 또는 수동 실행 시 일회용 Ubuntu 러너에서 동작한다. [비실행 Compose](judge0-offline.compose.yaml)는 다른 Compose 파일과 병합하지 않는다. 실습 VM으로 이미지를 내려받을 필요가 없다. 이미지 압축 레이어 합계만 약 3.30GB이며 해제 공간이 추가로 필요하다.

1. 실행 전에 구성에 단일 검사 컨테이너만 있는지 확인한다. 호스트 포트, 볼륨, 장치, 특권, 추가 capability 및 호스트 PID·IPC 공유를 허용하지 않는다.
2. Docker가 해시로 고정한 공식 이미지를 가져온다. 네트워크 차단 범위는 검사 컨테이너다. 러너의 이미지 다운로드까지 차단하는 구성은 아니다.
3. 기본 진입점 대신 고정된 검사 코드로 [Judge0의 설정 모듈](https://github.com/judge0/judge0/blob/v1.13.1/app/helpers/config.rb)을 읽는다. 사용자 입력과 제출 소스, 실습 데이터, 인증 토큰을 전달하지 않는다. Rails, DB, Redis, worker, 컴파일러는 시작하지 않는다.
4. 컨테이너에서 루프백 단독 구성, 읽기 전용 루트, 비루트 UID, 유효 capability 제거와 권한 상승 금지를 확인한다. 유지보수 모드 켜짐, 외부 통신·콜백·추가 파일·옵션 등 꺼짐과 설정 상한을 검사한 후 종료한다.

## 실제 채점 승인과 분리

이 검사는 실행 샌드박스의 안전성을 증명하지 않는다. 유지보수 모드가 켜져 있으므로 TeamTree worker의 준비 검사도 통과할 수 없다. 웹 VM의 시연 구성, worker 프로필과 격리 승인 값을 그대로 유지한다.

추후에는 기존 실습 자산과 분리된 환경에서 지원되는 커널과 런타임, 패치 이력, 호스트 외부의 통신 차단 정책, 제한된 관리 경로와 인증을 검증해야 한다. [운영 보안 기준](../docs/SECURITY.md)에 따라 CPU·메모리·프로세스·출력·디스크 제한과 장애 복구도 독립적으로 확인한다. 검증 기록과 승인이 준비되기 전에는 실제 제출을 보내지 않는다.
