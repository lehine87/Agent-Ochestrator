# 게이트 스크립트 가이드

## run_all.sh
- 학원 OS/위키 프로젝트의 기본 품질 게이트.
- 실행 명령: `TICKET_ID=ACCOS-001 GATE_STAGE=spec-to-scaffold ./gates/run_all.sh`
- 수행 내용:
  1. `pnpm typecheck`
  2. `pnpm lint`
  3. `pnpm test -- --coverage`
  4. `pnpm build`
  5. `cargo test`
- 각 명령 로그는 `.orchestrator/logs/<ticket>_<stage>_<name>.log`에 저장된다.
- 실행 결과는 `.orchestrator/metrics.json`의 `gates` 배열에 append된다.

## 환경 변수
- `TICKET_ID`: 라운드/티켓 식별자. 기본값 `unknown-ticket`.
- `GATE_STAGE`: 현재 게이트 단계 이름. 기본값 `run_all`.

## security-audit.sh
- 보안/시크릿 스캔 전용 게이트.
- 실행 명령: `TICKET_ID=ACCOS-001 ./gates/security-audit.sh`
- 필요 도구: `semgrep`, `git-secrets` (사전 설치 및 기본 설정 필요).
- 로그는 `.orchestrator/logs/<ticket>_security-audit.log`에 기록된다.
- 도구가 설치되지 않은 경우 비정상 종료하며 설치 안내를 로그에 남긴다.

## 기타
- 실패 시 스크립트는 즉시 중단하며, 마지막 명령의 로그 경로와 메시지를 stderr로 출력한다.
- Windows 환경에서는 PowerShell 버전을 별도로 준비해야 하며, bash 스크립트를 WSL에서 실행하는 것을 권장한다.
