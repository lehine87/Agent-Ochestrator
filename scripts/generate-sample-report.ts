import * as fs from 'fs';
import * as path from 'path';
import { MasterOrchestrator } from '../src/orchestrator/MasterOrchestrator';
import { AgentOutput } from '../src/types/agent';

(async () => {
  const workspaceRoot = path.join(__dirname, '..', '.orchestrator', 'test-workspace');
  const orchestratorDir = path.join(workspaceRoot, '.orchestrator');
  const agentsDir = path.join(orchestratorDir, 'agents');

  fs.mkdirSync(agentsDir, { recursive: true });

  const now = new Date().toISOString();

  const typeGuardianOutput: AgentOutput = {
    agent: 'type-guardian',
    status: 'completed',
    timestamp: now,
    summary: [
      'Auth 서비스에서 any 사용 2건을 발견했습니다.',
      '학생 상담 API 타입 선언이 누락돼 있습니다.'
    ],
    findings: [
      {
        type: 'tsc_failure',
        severity: 'high',
        location: 'src/services/auth.ts:42:12',
        description: "Type 'string' is not assignable to type 'UserId'",
        impact: '잘못된 타입으로 인해 런타임 오류 발생 가능'
      }
    ],
    change_requests: [
      {
        id: 'CR-TYPE-001',
        title: 'Auth 서비스 타입 보강',
        owner: 'type-guardian',
        priority: 'P1',
        files: ['src/services/auth.ts'],
        description: 'UserId 타입을 도입하고 any 사용을 제거합니다.',
        implementation_steps: [
          'types/shared.ts에 UserId 타입 정의',
          'auth 서비스에서 문자열 ID를 UserId로 변환',
          '관련 테스트 보강'
        ],
        acceptance_criteria: [
          'pnpm typecheck 0 오류',
          'any 사용 0건'
        ],
        estimated_effort: '1h',
        risk: 'low'
      }
    ],
    metrics: {
      total_any: 2,
      untyped_functions: 2
    }
  } as unknown as AgentOutput;

  const securityOutput: AgentOutput = {
    agent: 'security',
    status: 'completed',
    timestamp: now,
    summary: [
      '관리자 API 권한 검증 누락 1건 발견',
      '하드코딩된 DB 비밀번호 노출 발견'
    ],
    findings: [
      {
        type: 'auth_bypass',
        severity: 'high',
        location: 'src/routes/admin.ts:12',
        description: 'requireRole 미들웨어가 적용되어 있지 않습니다.',
        impact: '권한 없는 사용자가 관리자 기능을 호출할 수 있습니다.'
      }
    ],
    change_requests: [
      {
        id: 'CR-SEC-001',
        title: '관리자 API 권한 검증 추가',
        owner: 'security',
        priority: 'P1',
        files: ['src/routes/admin.ts', 'src/middleware/requireRole.ts'],
        description: '모든 관리자 엔드포인트에 requireRole("ADMIN") 미들웨어를 적용합니다.',
        implementation_steps: [
          '공통 requireRole 미들웨어 작성',
          '모든 관리자 라우트에 미들웨어 적용',
          '권한 관련 테스트 추가'
        ],
        acceptance_criteria: [
          '권한 없는 요청 403 반환',
          'Semgrep rbac 규칙 통과'
        ],
        estimated_effort: '1.5h',
        risk: 'medium'
      }
    ],
    metrics: {
      rbac_gaps: 1,
      secret_exposures: 1
    }
  } as unknown as AgentOutput;

  fs.writeFileSync(path.join(agentsDir, 'type-guardian.json'), JSON.stringify(typeGuardianOutput, null, 2));
  fs.writeFileSync(path.join(agentsDir, 'security.json'), JSON.stringify(securityOutput, null, 2));

  const orchestrator = new MasterOrchestrator({
    workspaceRoot,
    enabledAgents: ['type-guardian', 'security'],
    runInParallel: true
  });

  const aggregate = (orchestrator as any).aggregateResults([
    typeGuardianOutput,
    securityOutput
  ], []);

  await (orchestrator as any).saveReport(aggregate);

  console.log('Sample aggregated report created at', path.join(orchestratorDir, 'report.json'));
})();
