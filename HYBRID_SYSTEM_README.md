# 🚀 하이브리드 에이전트 시스템

Claude Code와 Codex CLI의 강점을 최적화하여 분석과 구현을 효율적으로 분리한 하이브리드 오케스트레이션 시스템입니다.

## 📋 시스템 개요

### **핵심 아키텍처**
```
분석 페이즈 (Claude Code) → 구현 페이즈 (Codex CLI)
    병렬 실행               순차 실행
```

### **플랫폼별 역할 분담**

| 플랫폼 | 담당 영역 | 강점 | 에이전트 |
|--------|-----------|------|----------|
| **Claude Code** | 분석 및 추론 | 깊은 이해, 복잡한 분석, 정책 검토 | architect, type-guardian, security, test-engineer, db-schema, perf-tuner, docs-wiki, rust-bridge |
| **Codex CLI** | 구현 및 생성 | 빠른 코드 생성, 파일 수정, 템플릿 적용 | refactor-agent, scaffold-agent, sec-agent, test-agent, spec-agent, docs-agent |

## 🎯 사용 방법

### **기본 설정**

```typescript
import { HybridOrchestrator } from './src/orchestrator/HybridOrchestrator';

const orchestrator = new HybridOrchestrator({
  workspaceRoot: process.cwd(),
  enabledAgents: [
    // 분석 에이전트 (Claude Code)
    'type-guardian', 'security', 'architect',
    // 구현 에이전트 (Codex CLI)
    'refactor-agent', 'test-agent'
  ],
  executionMode: 'hybrid',
  enableFallback: true,
  claudeCode: {
    defaultModel: 'claude-4-sonnet',
    claudeCli: 'claude'
  },
  codexCli: {
    wslCommand: 'wsl',
    codexCommand: 'codex'
  }
});
```

### **실행**

```typescript
const context = {
  workspaceRoot: process.cwd(),
  files: [
    {
      path: 'src/example.ts',
      content: 'const user: any = { name: "test" };'
    }
  ]
};

const result = await orchestrator.orchestrate(context);
console.log(`Agents executed: ${result.summary.agents_executed.length}`);
console.log(`Change requests: ${result.final_change_requests.length}`);
```

## 📊 모델 선택 전략

### **Claude Code 모델 매핑**
- **claude-4-opus**: 보안 분석 (최고 성능 필요)
- **claude-4-sonnet**: 아키텍처, 타입, DB, 성능 분석 (균형잡힌 성능)
- **claude-3.5-sonnet**: 문서 분석 (비용 효율적)

### **Codex CLI 모델**
- **gpt-5-codex**: 모든 구현 작업 (코드 생성 특화)

## 🔧 주요 기능

### **1. 단계별 실행**
```
Phase 1: 분석 (Claude Code 병렬)
├─ architect: 아키텍처 분석
├─ type-guardian: 타입 안전성 검증
├─ security: 보안 취약점 탐지
└─ test-engineer: 테스트 전략 수립

Phase 2: 구현 (Codex CLI 순차)
├─ refactor-agent: 코드 리팩터링
├─ test-agent: 테스트 케이스 구현
└─ sec-agent: 보안 수정 적용
```

### **2. 폴백 메커니즘**
```typescript
// 플랫폼 실패 시 자동 폴백
try {
  result = await claudeRunner.runAgent(agent, context);
} catch (error) {
  console.log('⚠️ Claude failed, trying Codex...');
  result = await codexRunner.runAgent(agent, context);
}
```

### **3. 플랫폼 가용성 검증**
```typescript
// 실행 전 플랫폼 상태 확인
const claudeAvailable = await claudeRunner.isAvailable();
const codexAvailable = await codexRunner.isAvailable();
```

## 🚦 실행 모드

### **Hybrid (기본값)**
- 분석 페이즈: Claude Code 병렬 실행
- 구현 페이즈: Codex CLI 순차 실행

### **Sequential**
- 모든 에이전트 순차 실행

### **Phase-Parallel**
- 각 페이즈 내에서 병렬 실행

## 📈 성능 및 비용 최적화

### **예상 성과**
- **성능**: 분석 품질 +40%, 구현 속도 +60%
- **비용**: 작업별 최적 모델 사용으로 -30% 절약
- **품질**: Claude의 분석 + Codex의 구현 = 최고 품질
- **안정성**: 플랫폼별 폴백으로 99%+ 성공률

### **비용 효율성**
```typescript
// 예: 보안 분석은 최고 성능 모델
'security': { platform: 'claude-code', model: 'claude-4-opus' }

// 문서는 비용 효율적 모델
'docs-wiki': { platform: 'claude-code', model: 'claude-3.5-sonnet' }

// 구현은 특화 모델
'refactor-agent': { platform: 'codex-cli', model: 'gpt-5-codex' }
```

## 🔍 모니터링 및 로깅

### **하이브리드 메트릭스**
```json
{
  "metrics": {
    "hybrid_execution": {
      "claude_agents": 3,
      "claude_success": 2,
      "codex_agents": 2,
      "codex_success": 2,
      "fallback_used": 1,
      "execution_mode": "hybrid"
    }
  }
}
```

### **로그 파일 구조**
```
.orchestrator/
├─ agents/
│  ├─ type-guardian_2025-09-29T10-30-00.log
│  └─ refactor-agent_2025-09-29T10-35-00.log
└─ test-hybrid/
   └─ execution_summary.json
```

## 🛠️ 환경 설정

### **필수 요구사항**

1. **Claude Code CLI**
   ```bash
   npm install -g @anthropic/claude-code
   claude --version
   ```

2. **Codex CLI (WSL)**
   ```bash
   # WSL에서 설치
   npm install -g @openai/codex
   codex --version
   ```

3. **TypeScript 컴파일 확인**
   ```bash
   npx tsc --noEmit
   ```

### **테스트 실행**
```bash
# 하이브리드 시스템 테스트
cd test
npx ts-node hybrid-orchestrator-test.ts

# 개별 플랫폼 테스트
npx ts-node claude-cli-test.js
npx ts-node codex-integration-test.js
```

## 📚 예제

### **타입 안전성 강화 예제**
```typescript
// 1. 분석 페이즈: Claude가 타입 문제 탐지
const analysisResult = await typeGuardian.analyze({
  files: [{ path: 'auth.ts', content: 'const user: any = {...}' }]
});

// 2. 구현 페이즈: Codex가 타입 수정 구현
const implementationResult = await refactorAgent.implement({
  changeRequests: analysisResult.change_requests
});
```

### **보안 강화 워크플로우**
```typescript
// 1. Claude Opus가 보안 분석 (최고 성능)
const securityFindings = await securityAgent.analyze(codebase);

// 2. Codex가 보안 수정 자동 구현
const securityFixes = await securityImplementationAgent.apply(
  securityFindings.change_requests
);
```

## 🚨 문제 해결

### **일반적인 이슈**

1. **"Claude CLI not found"**
   ```bash
   # 설치 확인
   npm list -g | grep claude
   which claude
   ```

2. **"WSL Codex connection failed"**
   ```bash
   # WSL 연결 테스트
   wsl -- codex --version
   ```

3. **"Prompt file not found"**
   - `.orchestrator/prompts/` 디렉토리에 에이전트별 `.md` 파일 확인

4. **"Both platforms failed"**
   - 폴백 비활성화: `enableFallback: false`
   - 개별 플랫폼 테스트로 원인 분석

이 하이브리드 시스템을 통해 각 도구의 강점을 최대한 활용하여 효율적이고 고품질의 코드 분석 및 구현이 가능합니다.