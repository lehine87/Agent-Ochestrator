# 서브에이전트 공통 출력 스키마

모든 `.orchestrator/agents/*.md` 프롬프트는 다음 JSON 스키마를 만족하는 단일 객체를 반환해야 한다. 값이 없는 필드는 빈 배열(`[]`) 또는 빈 객체(`{}`)로 유지하며, `null`은 사용하지 않는다. 기본적으로 문자열은 **영어** 문장을 사용하고, 최종 집계(`master`) 단계에서 한국어 보고서로 변환한다.

```jsonc
{
  "agent": "architect",                 // 서브에이전트 식별자 (snake_case)
  "status": "completed | needs_human",  // 처리 결과
  "summary": [                            // 핵심 요약 bullet (한국어)
    "요약 1",
    "요약 2"
  ],
  "findings": [                          // 역할별 트러블스팟 목록 (없으면 [])
    {
      "type": "role_specific_type",
      "severity": "P1 | P2 | P3",
      "location": "파일경로:라인",
      "description": "문제 설명",
      "impact": "영향/위험",
      "references": ["관련 링크", "로그 경로"]
    }
  ],
  "artifacts": {                          // 생성/수정된 산출물 경로 (patch, log 등)
    "patch_path": "outbox/ACCOS-001_role.patch",
    "log_paths": [".orchestrator/logs/ACCOS-001_role.log"]
  },
  "change_requests": [                    // final_change_requests.json으로 바로 옮길 구조
    {
      "id": "CR-ARCH-001",
      "title": "간단한 제목",
      "files": ["src/..."],
      "description": "상세 설명",
      "acceptance_criteria": ["검증 조건"],
      "priority": "P1 | P2 | P3",
      "handoff_to": "sec-agent | codex-cli | claude-code",
      "metrics_update": [".orchestrator/metrics.json::gates"],
      "requires_human": false
    }
  ],
  "follow_up": [                          // 남은 TODO, 라운드 이후 작업
    "TODO 항목"
  ],
  "metrics_update": [                     // metrics.json에 반영해야 할 항목 경로
    ".orchestrator/metrics.json::gates"
  ],
  "role_specific": {                      // 역할별 세부 데이터 (스키마는 각 프롬프트에서 정의)
    "architect": {
      "dependency_map": { ... }
    }
  },
  "notes": ["추가 메모"],
  "references": ["Docs/Specs/..."],
  "timestamp": "2025-09-27T05:20:00Z"
}
```

## 통일된 규칙
- **언어**: 기본은 영어(agents 간 협업 최적화), 최종 집계(`master`)는 한국어 보고서를 출력한다.
- **형태**: JSON 단일 객체. Markdown 섹션이나 패치 텍스트는 `artifacts.patch_path`에 저장된 파일로 제공.
- **우선순위**: `severity`, `priority`는 P1(차단), P2(핵심), P3(권장) 기준 사용.
- **metrics 연동**: 품질 게이트/검증 결과는 반드시 `metrics_update` 또는 `artifacts.log_paths`로 명시.
- **handoff**: 후속 담당자(에이전트/인간)를 `change_requests[].handoff_to` 또는 `follow_up`에 지정.
- **휴먼 개입**: 사람이 처리해야 할 경우 `status = "needs_human"` + `change_requests[].requires_human = true` 조합으로 표현.
- **로그·재현 경로**: 모든 에러/검증 로그는 `.orchestrator/logs/...` 경로를 `artifacts.log_paths`에, 재실행 명령은 `role_specific.<agent>.rerun_commands`에 기재한다.
- **참조 문서**: golden path, 정책 문서는 `references` 배열에 추가.

각 역할 프롬프트는 위 공통 스키마를 준수하며, `role_specific` 필드를 통해 필요한 맞춤 정보를 추가한다.
