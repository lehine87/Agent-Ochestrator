# VS Code 오케스트레이션 익스텐션 – Claude 서브에이전트 활용 설계서

## 1) 개요
- **목적**: Codex(Builder)와 Claude(Reviewer)를 중심으로, **Claude의 서브에이전트 기능**을 최대한 활용해 고품질 오케스트레이션을 구현
- **특징**:
  - API 호출 없이 **CLI 기반 통신만 사용**
  - Claude를 여러 **논리적 역할(Sub-agent)**로 분리 → 전문화된 분석과 피드백 제공
  - 마스터 Claude가 모든 서브에이전트의 제안을 집계·우선순위화 후 Codex에 전달
- **대상 프로젝트**: Next.js + Node.js + Rust 기반 학원 관리 OS 및 위키 시스템

---

## 2) Claude 서브에이전트 구조

| 서브에이전트 | 역할 | 주요 산출물 | 제약/금지 |
|--------------|------|-------------|-----------|
| **Architect** | 아키텍처/모듈 설계 검증 | 모듈 의존성 지도, 경계 지침 | 테스트/픽스처 수정 금지 |
| **Type-Guardian** | 타입 안정성 확보 | 타입 오류 보고, any 제거 패치 | any, @ts-ignore 금지 |
| **Test-Engineer** | 테스트 보강 | 누락 테스트 케이스, 커버리지 목표 | 테스트 무력화 금지 |
| **Security/Policy** | 보안/권한 검토 | RBAC 정책, 입력 검증, 시크릿 가이드 | 시크릿 노출 금지 |
| **DB/Schema** | 데이터베이스 설계/마이그 | 마이그 전략, 롤백 플랜 | 파괴적 변경 시 롤백 필수 |
| **Perf-Tuner** | 성능/캐시 최적화 | 병목 탐지, 캐시 키/TTL 제안 | 불필요한 최적화 금지 |
| **Docs/Wiki** | 문서화 | 운영 매뉴얼, 위키 목차, 변경 로그 | 기술 부채 은폐 금지 |
| **Rust-Bridge** (옵션) | TS↔Rust 연계 | FFI/wasm 바인딩 제안 | unsafe 남발 금지 |

- **Master Claude**: 모든 서브에이전트 결과를 집계 → 단일 `final_change_requests` 산출

---

## 3) 오케스트레이션 라이프사이클

```
[Codex: Draft] → [Manifest 생성]
→ [SpecAgent] → [ScaffoldAgent]
→ [TestAgent] → [SecAgent]
→ [RefactorAgent] → [DocsAgent]
→ [Cla​ude(Master): Cross-review & Final CR]
→ [Codex: Refine]
→ [Runner: Local Verify] (tsc/eslint/test/build/cargo)
→ [Claude(Master+Sub): Failure Analysis] (실패 시)
→ Loop → Done
```

### 3.1 매니페스트 규약 (`manifests/*.yaml`)
- `id`, `title`, `goal`: 티켓 메타데이터 (예: `ACCOS-001`)
- `inputs`: 스펙·코드 루트 경로, 관련 설정 파일 포인터
- `constraints`: `golden_path`, `no_api_calls`, `pii_logging_forbidden` 등 정책 플래그
- `pipeline`: `SpecAgent → ScaffoldAgent → TestAgent → SecAgent → RefactorAgent → DocsAgent`
- `gates`: 단계별 실행할 스크립트(`gates/run_all.ps1` 혹은 `gates/run_all.sh`)
- `approver`: 최종 승인자 핸들(보안 정책 상 필수)

### 3.2 파일 기반 브로커
- `inbox/*.jsonl`: 오케스트레이터가 에이전트에게 전달하는 작업 큐
- `outbox/*.jsonl`: 서브/메인 에이전트 응답 큐
- 각 레코드는 `{ envelope, task, context }` 컨벤션을 사용하며, `reply_to` 경로로 idempotent 응답을 강제
- 실패 응답은 `result.status = "ERROR"`와 `needs_human = true` 플래그로 사람이介入할 수 있도록 표준화

### 3.3 단계별 게이트
| 단계 | 주체 | 게이트 스크립트 | 필수 검증 |
|------|------|----------------|-----------|
| Draft→SpecAgent | Codex | `gates/check-manifest` | 매니페스트 스키마 검증 (JSON Schema) |
| SpecAgent→ScaffoldAgent | Claude | `gates/run_all` | OpenAPI 정합성, 스키마 diff 보고 |
| ScaffoldAgent→TestAgent | Codex | `gates/run_all` | 생성 코드 lint/typecheck |
| TestAgent→SecAgent | Codex | `gates/run_all` | 테스트 실행 및 커버리지 산출 |
| SecAgent→RefactorAgent | Claude | `gates/security-audit` | Semgrep, git-secrets |
| DocsAgent 이후 | Claude | `gates/finalize` | `metrics.json`/`report.json` 동기화 |

- 게이트 스크립트는 성공 시 `0`, 실패 시 `>0`으로 종료하며, 로그는 `.orchestrator/logs/<ticket>-<stage>.log`에 저장
- 커버리지 리포트(`coverage/coverage-final.json`)와 타입 검사 결과는 `.orchestrator/metrics.json`에 누적, 실패 라운드 분석에 활용

---

## 4) 아티팩트 구조

```
.orchestrator/
├─ agents/                  # 서브에이전트 프롬프트 (역할별 고정 템플릿)
│  ├─ architect.md
│  ├─ type-guardian.md
│  ├─ test-engineer.md
│  ├─ security.md
│  ├─ db-schema.md
│  ├─ perf-tuner.md
│  ├─ docs-wiki.md
│  └─ rust-bridge.md
├─ report.json
├─ final_change_requests.json
├─ metrics.json
└─ logs/
```

### report.json 예시

```json
{
  "summary": { "risks_open": 2, "priority": ["P1: 타입 안정성", "P1: 권한가드"] },
  "agents": {
    "type_guardian": { "type_errors": ["src/app.ts: any 사용"], "patch_hints": ["타입 정의 추가"] },
    "test_engineer": { "missing_tests": ["권한 미들웨어"], "coverage_target": { "global": 0.7, "core": 0.85 } }
  },
  "final_change_requests": [
    { "id": "CR-001", "title": "any 제거", "owner": "Type-Guardian", "files": ["src/app.ts"], "acceptance": ["tsc 0 errors"], "priority": "P1" }
  ]
}
```

---

## 5) 서브에이전트 프롬프트 템플릿

### 공통 헤더
- 금지: `any`, `@ts-ignore`, `eslint-disable`, `istanbul ignore`, 하드코딩, 테스트/픽스처 변경
- 산출물: 마크다운 + 명확한 변경 요청
- 실패 시: “휴먼 개입 필요”로 표시

### Type-Guardian 예시

```
입력: 소스코드, tsconfig, eslint 설정, tsc 로그
목표:
1. 타입 오류 분류 (Null/Generics/Any-inference)
2. any 제거 및 제네릭 대체 방안
3. acceptance: tsc --noEmit 에러 0
```

### Test-Engineer 예시

```
입력: 현재 테스트 목록, 커버리지 보고서
목표:
1. 누락된 경계/권한/에지 케이스 제안
2. acceptance: global ≥70%, core ≥85%, Mutation ≥60%
```

---

## 6) Runner (로컬 검증)

```bash
npx tsc --noEmit
npx eslint .
npm run test -- --coverage
pnpm build
cargo test
```

결과 → `.orchestrator/metrics.json` 저장 → Claude Failure Analysis 시 서브에이전트별 배분

---

## 7) CLI 실행 예시

```bash
# Draft
codex-cli --task draft --spec plan.md --out ./impl

# Sub-agents
claude-code --role type-guardian --prompt-file ./.orchestrator/agents/type-guardian.md --in ./impl --out ./.orchestrator/agents/type-guardian.md
claude-code --role test-engineer --prompt-file ./.orchestrator/agents/test-engineer.md --in ./impl --out ./.orchestrator/agents/test-engineer.md

# Master Merge
claude-code --role master --prompt-file ./.orchestrator/agents/master.md --agents-dir ./.orchestrator/agents --out ./.orchestrator/report.json

# Refine
codex-cli --task refine --cr ./.orchestrator/report.json --out ./impl

# Local Verify
pnpm typecheck && pnpm lint && pnpm test -- --coverage && pnpm build

# Failure Analysis
claude-code --role master --prompt-file ./.orchestrator/agents/failure-analysis.md --metrics ./.orchestrator/metrics.json --out ./.orchestrator/fix_plan.json
```

---

## 8) 우선순위 규칙

- **P1(차단)**: 타입 에러, 보안 결함, 빌드/테스트 실패
- **P2(핵심 개선)**: 성능 병목, DB 마이그, 문서 부재
- **P3(권장)**: 리팩터링, 주석 보강
- 충돌 해결 우선순위: Security > Type-Guardian > Architect > Test-Engineer > Perf > DB > Docs

---

## 9) 적용 포인트 (학원 관리 OS + 위키)

- **Next.js**: 서버/클라이언트 경계 검증, Zod DTO 확정
- **Node 서비스**: tRPC/OpenAPI 동기화, RBAC 가드 보강
- **Rust 모듈**: wasm-bindgen/typeshare로 TS-Rust 타입 통합
- **위키/문서**: 변경 로그/운영 매뉴얼 자동화

---

## 10) 결론
- Claude 서브에이전트를 활용해 **역할별 전문 검토 → 합의 → 단일 변경 요청**으로 고품질 오케스트레이션 가능
- 모든 단계는 **CLI 호출만으로 구성**
- 초기 PoC부터 학원 OS/위키 개발까지 점진적 적용 가능
