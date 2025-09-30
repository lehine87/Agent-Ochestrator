# 매니페스트 작성 가이드

```yaml
id: ACCOS-000
title: "Example Ticket"
goal: "스펙 검증 → 스캐폴드 → 테스트 → 보안 → 리팩터 → 문서"
inputs:
  spec_file: "./Docs/openapi.yaml"
  codebase_root: "./apps"
constraints:
  golden_path: true
  no_api_calls: true
  pii_logging_forbidden: true
pipeline:
  - SpecAgent
  - ScaffoldAgent
  - TestAgent
  - SecAgent
  - RefactorAgent
  - DocsAgent
gates:
  - gates/check-manifest
  - gates/run_all
  - gates/security-audit
approver: "@domain-owner"
```

- 모든 매니페스트는 서브에이전트 파이프라인과 일치해야 한다.
- `gates` 항목은 실행 순서를 정의하며, 실제 스크립트 파일과 이름을 맞춘다.
- 신규 파이프라인 추가 시 `Docs/Specs/subagents_spec.md`를 먼저 업데이트한다.
