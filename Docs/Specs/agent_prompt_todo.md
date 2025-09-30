# 서브에이전트 프롬프트 개선 TODO

본 문서는 `.orchestrator/agents/*.md` 프롬프트를 프로젝트(학원 관리 OS + Wiki) 기준에 맞춰 재정비하기 위한 분석 결과와 개선 할 일을 정리한다. 우선순위는 P1(즉시), P2(조정), P3(체크)로 표기한다.

## 공통 개선 사항
- [x] P1 모든 프롬프트에 "결과는 한국어" 지시 추가 (System guardrail과 일관성 유지)
- [x] P1 출력 스키마에 `.orchestrator/report.json` / `final_change_requests.json` 필드명 매핑 가이드 추가
- [x] P2 실패 시 "휴먼 개입" 기준 통일 및 로그/metrics 참조 방법 명시
- [x] P2 품질 게이트(`gates/run_all.sh`, `metrics.json`)와 연동 근거 각 프롬프트에 추가
- [x] P3 golden path(템플릿/스캐폴드 규칙) 링크 또는 TODO 연결

## 프롬프트별 분석 및 TODO

### architect.md
- Observed: 영어 중심, 아키텍처 레이어에 대한 프로젝트 맥락(Next.js app/router, Node services, Rust bridge) 부재
- [x] P1 분석 결과를 `.orchestrator/report.json.agents.architect` 구조에 맞춰 요약하도록 명시
- [x] P1 한국어 결과 요구 및 중요 용어(레이어, 경계) 정의 추가
- [x] P2 Next.js / Node / Rust 모듈 경계 체크리스트 삽입
- [x] P3 depgraph 생성 명령 예시 제공 (`pnpm depcruise` 등)

### db-schema.md
- Observed: 아주 장문, Postgres/Prisma/Supabase 맥락 부족, 한국어 지시 없음
- [x] P1 Postgres + Prisma + Supabase 기준 검사 항목 정리
- [x] P1 출력 JSON 필드 정돈 (너무 많은 카테고리 → 핵심 4~5 그룹으로 축약)
- [x] P2 마이그레이션 게이트(`pnpm prisma migrate`) 또는 `cargo` 브리지 언급
- [x] P3 장문을 섹션별 bullet·테이블로 가독성 개선

### docs-agent.md
- Observed: 검증 결과 요약 있지만 `report.json`/`final_change_requests.json` 연계 문구 미흡
- [x] P1 `verification` 섹션을 `.orchestrator/metrics.json.gates` 참고하도록 업데이트
- [x] P1 Follow-up 항목을 `final_change_requests.json` 초안으로 직결하도록 지시
- [x] P2 PR 요약 템플릿을 docstring 스타일(문장형)로 보완

### docs-wiki.md
- Observed: 범용 문서 체크리스트, Academy OS 특화 없음, 출력 스키마 복잡
- [x] P1 학원 Wiki 구조(과목, 수업, 상담 등) 기반 TOC 체크 항목 추가
- [x] P2 내부 RAG 인덱싱을 위한 메타데이터 필드 요구
- [x] P2 결과를 한국어 bullet로 정리하도록 명시
- [x] P3 운영 매뉴얼/런북 연결 TODO 추가

### failure-analysis.md
- Observed: 영문, 입력/출력 구조 미흡, `metrics.json` 활용 언급 적음
- [x] P1 입력으로 `.orchestrator/logs`·`metrics.json` 명시 및 출력에 재시도 여부/티켓 추천 포함
- [x] P1 한국어 보고 지시
- [x] P2 오류 유형 분류(타입/린트/테스트/빌드/보안) 필드 추가

### master.md
- Observed: 상세하지만 한국어 지시 없음, `final_change_requests.json` 연동 설명 불명확
- [x] P1 출력에 `report.json`·`final_change_requests.json` 업데이트 프로토콜 명시
- [x] P1 결과 언어 한국어
- [x] P2 충돌 해소시 선언적 체크리스트 추가 (Security 우선순위 등)
- [x] P3 승인 프로세스와 Slack/metrics 연동 TODO 추가

### perf-tuner.md
- Observed: 영어 위주, Next.js/Rust 성능 지표 미반영
- [x] P1 핵심 성능 지표(p95, cache hit, Supabase connection) 명시
- [x] P2 로그 위치(`.orchestrator/logs`) 및 벤치 스크립트 지시
- [x] P2 결과 한국어, change_requests 구조화

### refactor-agent.md
- Observed: 범용 지침, golden path 준수 강조 부족
- [x] P1 골든패스 위배 여부 체크 리스트 추가
- [x] P1 출력에 리팩터링 영향(테스트/문서) 표 형태 요구
- [x] P2 한국어 결과 지시

### rust-bridge.md
- Observed: FFI 안전성 언급 있지만 TS-Rust 타입 공유 세부 지침 부족
- [x] P1 `wasm-bindgen`, `typeshare` 단계별 검증 항목 명시
- [x] P1 출력에 TS/Rust 동기화 TODO 포함
- [x] P2 결과 한국어, metrics 연계(예: `cargo test` 로그)

### scaffold-agent.md
- Observed: 최근 재작성되어 있으나 출력 diff 예시 부족, 한국어 결과 지시 없음
- [x] P1 결과 한국어 및 diff 예시 규격(git format) 명시 강화
- [x] P1 `.orchestrator/metrics.json` 업데이트용 TODO 항목 추가
- [x] P2 생성 파일에 기본 보안 훅 체크리스트 삽입

### sec-agent.md
- Observed: 보안 수정 담당, `security.md`와 연결 지시 포함 필요
- [x] P1 입력으로 `security.md` 결과 경로 명시, 핵심 취약점 인덱스 참조
- [x] P1 결과 한국어 및 Semgrep/git-secrets 재검증 절차 포함
- [x] P2 환경 변수/시크릿 관리 체크리스트 보강

### security.md (Security/Policy)
- Observed: 포괄적이지만 한국어 지시 없음, Supabase/Auth 규칙 반영 필요
- [x] P1 인증/인가 정책을 학원 OS 도메인(강사/학생/관리자)별 체크리스트로 세분화
- [x] P1 결과 한국어 및 `.orchestrator/report.json.agents.security` 필드 매핑
- [x] P2 취약점 우선순위에 대한 작업 분류 및 Semgrep ruleset 링크 추가

### spec-agent.md
- Observed: 최근 작성, 프로젝트 맥락 반영 양호. 확인 필요 항목: golden path 링크, 출력 JSON 예제.
- [x] P2 golden path 문서 링크 삽입
- [x] P2 wiki 업데이트 항목에 RAG 메타데이터 지시 추가
- [x] P3 스펙 diff 생성 명령 안내

### test-agent.md
- Observed: 출력 diff 요구 있으나 명령 예시 부족, Mutation 테스트 도구 지정 없음
- [x] P1 결과 한국어 명시
- [x] P1 Mutation 테스트 도구(예: `pnpm test:mutation`) 옵션 언급
- [x] P2 커버리지 계산 시 `.orchestrator/metrics.json` 업데이트 지시

### test-engineer.md
- Observed: prompt from old version, needs Korean & Academy OS specifics
- [x] P1 한국어 출력 지시
- [x] P1 커버리지/테스트 누락 보고를 `report.json.agents.test_engineer` 구조에 맞춤
- [x] P2 학원 도메인 필수 시나리오(출결, 상담, 결제 등) 체크리스트 추가

### master/failure-analysis/others not listed 위에서 완료

## 진행 순서 제안
1. 공통 개선 적용 (언어/스키마/metrics) – 모든 프롬프트에 일괄 패치
2. 높은 영향 순(Architect → Security → Spec → Scaffold → Test → Docs → Perf → DB → Rust → Failure)으로 세부 개선
3. 개선 후 `.orchestrator/report.json` 샘플 업데이트 및 문서화
