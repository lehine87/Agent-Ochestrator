# ConflictResolver 개선 기획안

## 📋 개요

ConflictResolver 모듈의 충돌 감지 로직과 우선순위 관리 체계를 개선하여 더 정확하고 유연한 충돌 해결 시스템을 구축합니다.

## 🎯 개선 목표

1. **정확한 충돌 감지**: 과도하게 보수적인 현재 로직을 개선
2. **동적 우선순위 관리**: 하드코딩된 우선순위를 설정 기반으로 전환
3. **충돌 유형 세분화**: 단순 파일 충돌 외 의미적 충돌 구분
4. **병합 전략 강화**: 더 많은 케이스에서 안전한 병합 지원

## 📊 현재 문제점 분석

### 1. 충돌 감지 로직의 한계

```typescript
// 현재: 키워드 겹침 비율로 판단 (너무 보수적)
private areConflicting(changeRequests: ChangeRequest[]): boolean {
  // 30% 미만 키워드 공유 + 다른 우선순위 = 충돌
  // 문제: "Change from security"와 "Change from type-guardian"는
  // 키워드가 비슷해서 충돌로 인식 안됨
}
```

**문제점:**
- 같은 파일 = 충돌이 아니라 키워드 분석에 의존
- 휴리스틱이 부정확하여 실제 충돌을 놓침
- 의미적 충돌을 감지 못함

### 2. 하드코딩된 우선순위

```typescript
private readonly priorityOrder: AgentType[] = [
  'docs-wiki',
  'rust-bridge',
  // ... 하드코딩된 순서
];
```

**문제점:**
- 프로젝트별 우선순위 조정 불가
- 새 에이전트 추가 시 코드 수정 필요
- 런타임 우선순위 변경 불가

## 🚀 개선 방안

### 1. 충돌 감지 전략 개선

#### 1.1 충돌 유형 정의

```typescript
enum ConflictType {
  FILE_OVERLAP = 'file_overlap',        // 같은 파일 수정
  LINE_OVERLAP = 'line_overlap',        // 같은 라인 수정
  SEMANTIC = 'semantic',                // 의미적 모순
  DEPENDENCY = 'dependency',            // 종속성 충돌
  PRIORITY = 'priority'                 // 우선순위 충돌
}

interface EnhancedConflict extends Conflict {
  type: ConflictType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  canAutoResolve: boolean;
}
```

#### 1.2 단계별 충돌 감지

```typescript
class ImprovedConflictDetector {
  detectConflicts(outputs: AgentOutput[]): EnhancedConflict[] {
    const conflicts: EnhancedConflict[] = [];

    // Level 1: 파일 레벨 충돌 (빠른 감지)
    conflicts.push(...this.detectFileConflicts(outputs));

    // Level 2: 라인 레벨 충돌 (정밀 감지)
    conflicts.push(...this.detectLineConflicts(outputs));

    // Level 3: 의미적 충돌 (논리적 모순)
    conflicts.push(...this.detectSemanticConflicts(outputs));

    // Level 4: 종속성 충돌 (실행 순서)
    conflicts.push(...this.detectDependencyConflicts(outputs));

    return this.prioritizeConflicts(conflicts);
  }
}
```

#### 1.3 충돌 판단 규칙

```typescript
interface ConflictRule {
  id: string;
  name: string;
  detect: (cr1: ChangeRequest, cr2: ChangeRequest) => boolean;
  severity: () => 'low' | 'medium' | 'high' | 'critical';
}

const CONFLICT_RULES: ConflictRule[] = [
  {
    id: 'same-file-different-action',
    name: '같은 파일 다른 액션',
    detect: (cr1, cr2) => {
      const sameFile = cr1.files.some(f => cr2.files.includes(f));
      const oppositeAction = this.hasOppositeActions(cr1, cr2);
      return sameFile && oppositeAction;
    },
    severity: () => 'high'
  },
  {
    id: 'type-vs-performance',
    name: '타입 안전성 vs 성능',
    detect: (cr1, cr2) => {
      const typeRelated = cr1.owner === 'type-guardian';
      const perfRelated = cr2.owner === 'perf-tuner';
      return typeRelated && perfRelated && /* 추가 로직 */;
    },
    severity: () => 'medium'
  }
];
```

### 2. 동적 우선순위 시스템

#### 2.1 우선순위 설정 파일

```yaml
# .orchestrator/config/priority.yaml
agent_priority:
  # 기본 우선순위 (높을수록 우선)
  default:
    - security: 100
    - type-guardian: 90
    - architect: 80
    - test-engineer: 70
    - perf-tuner: 60
    - db-schema: 50
    - rust-bridge: 40
    - docs-wiki: 30

  # 컨텍스트별 우선순위
  contexts:
    production:
      security: 100
      perf-tuner: 85  # 프로덕션에서는 성능 우선순위 상승

    development:
      type-guardian: 95  # 개발 중에는 타입 안전성 우선
      test-engineer: 90

  # 파일 패턴별 우선순위
  file_patterns:
    "*.auth.ts":
      security: 100
    "*.perf.ts":
      perf-tuner: 95
    "*.test.ts":
      test-engineer: 100
```

#### 2.2 우선순위 로더

```typescript
class PriorityManager {
  private config: PriorityConfig;

  constructor(configPath: string = '.orchestrator/config/priority.yaml') {
    this.config = this.loadConfig(configPath);
  }

  getAgentPriority(
    agent: AgentType,
    context?: string,
    filePath?: string
  ): number {
    // 1. 파일 패턴 우선순위 확인
    if (filePath) {
      const patternPriority = this.getPatternPriority(agent, filePath);
      if (patternPriority) return patternPriority;
    }

    // 2. 컨텍스트 우선순위 확인
    if (context && this.config.contexts[context]) {
      const contextPriority = this.config.contexts[context][agent];
      if (contextPriority) return contextPriority;
    }

    // 3. 기본 우선순위
    return this.config.default[agent] || 0;
  }

  private getPatternPriority(agent: AgentType, filePath: string): number | null {
    for (const [pattern, priorities] of Object.entries(this.config.file_patterns)) {
      if (minimatch(filePath, pattern)) {
        return priorities[agent] || null;
      }
    }
    return null;
  }
}
```

### 3. 향상된 병합 전략

#### 3.1 병합 가능성 분석

```typescript
interface MergeAnalysis {
  canMerge: boolean;
  confidence: number;  // 0-100
  strategy: 'combine' | 'sequence' | 'parallel' | 'reject';
  risks: string[];
}

class MergeAnalyzer {
  analyze(recommendations: ChangeRequest[]): MergeAnalysis {
    const checks = [
      this.checkFileCompatibility,
      this.checkActionCompatibility,
      this.checkDependencyOrder,
      this.checkSideEffects
    ];

    const results = checks.map(check => check(recommendations));

    return {
      canMerge: results.every(r => r.compatible),
      confidence: this.calculateConfidence(results),
      strategy: this.determineStrategy(results),
      risks: results.flatMap(r => r.risks || [])
    };
  }

  private checkActionCompatibility(recs: ChangeRequest[]): CheckResult {
    // 액션 호환성 분석
    const actions = recs.map(r => this.extractAction(r));

    // 보완적 액션: add + test, refactor + document
    const complementary = this.areComplementary(actions);

    // 순차적 액션: create → modify → test
    const sequential = this.areSequential(actions);

    // 충돌 액션: delete vs modify
    const conflicting = this.areConflicting(actions);

    return {
      compatible: (complementary || sequential) && !conflicting,
      risks: conflicting ? ['Conflicting actions detected'] : []
    };
  }
}
```

#### 3.2 스마트 병합 실행

```typescript
class SmartMerger {
  merge(
    recommendations: ChangeRequest[],
    analysis: MergeAnalysis
  ): ChangeRequest {
    switch (analysis.strategy) {
      case 'combine':
        return this.combineRequests(recommendations);

      case 'sequence':
        return this.sequenceRequests(recommendations);

      case 'parallel':
        return this.parallelizeRequests(recommendations);

      default:
        throw new Error('Cannot merge incompatible requests');
    }
  }

  private combineRequests(recs: ChangeRequest[]): ChangeRequest {
    return {
      id: this.generateMergedId(recs),
      title: this.generateCombinedTitle(recs),
      owner: { kind: 'merged', agents: recs.map(r => r.owner) },
      priority: this.selectHighestPriority(recs),
      files: this.unionFiles(recs),
      description: this.combineDescriptions(recs),
      implementation_steps: this.mergeSteps(recs),
      acceptance_criteria: this.mergeUniqueCriteria(recs),
      estimated_effort: this.sumEfforts(recs),
      risk: this.assessCombinedRisk(recs),
      merge_metadata: {
        strategy: 'combine',
        confidence: analysis.confidence,
        risks: analysis.risks
      }
    };
  }
}
```

### 4. 충돌 해결 전략 개선

#### 4.1 컨텍스트 인식 해결

```typescript
class ContextAwareResolver {
  resolve(
    conflict: EnhancedConflict,
    context: ResolutionContext
  ): ResolvedConflict {
    // 1. 특별 규칙 확인
    const specialRule = this.checkSpecialRules(conflict, context);
    if (specialRule) return specialRule;

    // 2. 자동 해결 가능 여부
    if (conflict.canAutoResolve) {
      return this.autoResolve(conflict, context);
    }

    // 3. 우선순위 기반 해결
    return this.priorityBasedResolve(conflict, context);
  }

  private checkSpecialRules(
    conflict: EnhancedConflict,
    context: ResolutionContext
  ): ResolvedConflict | null {
    // 보안 관련은 항상 우선
    if (this.isSecurityRelated(conflict)) {
      return this.securityFirstRule(conflict);
    }

    // 프로덕션 환경에서는 안정성 우선
    if (context.environment === 'production') {
      return this.stabilityFirstRule(conflict);
    }

    // 테스트 파일에서는 테스트 에이전트 우선
    if (this.isTestFile(conflict.affectedFiles[0])) {
      return this.testAgentFirstRule(conflict);
    }

    return null;
  }
}
```

## 📝 구현 계획

### Phase 1: 충돌 감지 개선 (1주)
- [ ] ConflictType enum 추가
- [ ] EnhancedConflict 인터페이스 구현
- [ ] 단계별 충돌 감지 로직 구현
- [ ] 충돌 규칙 시스템 구현
- [ ] 유닛 테스트 작성

### Phase 2: 동적 우선순위 (1주)
- [ ] priority.yaml 스키마 정의
- [ ] PriorityManager 클래스 구현
- [ ] 설정 파일 로더 구현
- [ ] 컨텍스트/패턴 기반 우선순위 로직
- [ ] 통합 테스트

### Phase 3: 스마트 병합 (1주)
- [ ] MergeAnalyzer 구현
- [ ] SmartMerger 구현
- [ ] 병합 전략 알고리즘
- [ ] 병합 메타데이터 추가
- [ ] 병합 테스트 케이스

### Phase 4: 통합 및 최적화 (3일)
- [ ] 기존 ConflictResolver 리팩토링
- [ ] 새 컴포넌트 통합
- [ ] 성능 최적화
- [ ] 문서화
- [ ] E2E 테스트

## 🎯 기대 효과

1. **정확도 향상**: 충돌 감지 정확도 70% → 95%
2. **유연성 증가**: 프로젝트별 우선순위 커스터마이징 가능
3. **병합률 증가**: 자동 병합 가능 케이스 30% → 60%
4. **유지보수성**: 설정 기반 관리로 코드 수정 최소화
5. **확장성**: 새로운 에이전트/규칙 추가 용이

## 📊 성공 지표

- 충돌 감지 테스트 커버리지 > 90%
- 잘못된 충돌 감지율 < 5%
- 병합 가능 케이스 자동 처리율 > 60%
- 우선순위 설정 변경 시 재컴파일 불필요
- 새 에이전트 추가 시 코드 변경 라인 < 10

## 🔄 마이그레이션 전략

1. **하위 호환성 유지**: 기존 API 유지하며 새 기능 추가
2. **점진적 전환**: 기능별로 단계적 적용
3. **설정 자동 생성**: 현재 하드코딩된 값으로 초기 설정 생성
4. **롤백 계획**: 기능 플래그로 새/구 로직 전환 가능

---

**작성일**: 2024-12-29
**작성자**: Claude Code Assistant
**검토 필요**: 프로젝트 리드, 아키텍트