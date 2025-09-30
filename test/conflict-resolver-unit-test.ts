import { ConflictResolver } from '../src/orchestrator/ConflictResolver';
import { AgentOutput, ChangeRequest, AgentType } from '../src/types/agent';

function createMockChangeRequest(agent: AgentType, file: string): ChangeRequest {
  return {
    id: `CR-${agent.toUpperCase()}-001`,
    title: `${agent} change`,
    owner: agent,
    priority: 'P2',
    files: [file],
    description: `Change from ${agent}`,
    implementation_steps: [],
    acceptance_criteria: [`${agent} criteria`],
    estimated_effort: '1h',
    risk: 'low'
  };
}

function testConflictResolver() {
  console.log('='.repeat(60));
  console.log('ConflictResolver Unit Tests');
  console.log('='.repeat(60));

  const resolver = new ConflictResolver();
  let testsPassed = 0;
  let testsFailed = 0;

  // Test 1: No conflicts with single agent
  console.log('\n📝 Test 1: No conflicts with single agent');
  try {
    const outputs: AgentOutput[] = [{
      agent: 'security',
      status: 'completed',
      timestamp: new Date().toISOString(),
      findings: [],
      change_requests: [createMockChangeRequest('security', 'file1.ts')]
    }];

    const conflicts = resolver.detectConflicts(outputs);
    if (conflicts.length === 0) {
      console.log('  ✅ PASS: No conflicts detected for single agent');
      testsPassed++;
    } else {
      console.log('  ❌ FAIL: Unexpected conflicts detected');
      testsFailed++;
    }
  } catch (error) {
    console.log(`  ❌ FAIL: ${error}`);
    testsFailed++;
  }

  // Test 2: Detect conflicts between two agents on same file
  console.log('\n📝 Test 2: Detect conflicts on same file');
  try {
    const outputs: AgentOutput[] = [
      {
        agent: 'security',
        status: 'completed',
        timestamp: new Date().toISOString(),
        findings: [],
        change_requests: [createMockChangeRequest('security', 'shared.ts')]
      },
      {
        agent: 'type-guardian',
        status: 'completed',
        timestamp: new Date().toISOString(),
        findings: [],
        change_requests: [createMockChangeRequest('type-guardian', 'shared.ts')]
      }
    ];

    const conflicts = resolver.detectConflicts(outputs);
    if (conflicts.length > 0) {
      console.log(`  ✅ PASS: Detected ${conflicts.length} conflict(s)`);
      testsPassed++;
    } else {
      console.log('  ❌ FAIL: Should have detected conflicts');
      testsFailed++;
    }
  } catch (error) {
    console.log(`  ❌ FAIL: ${error}`);
    testsFailed++;
  }

  // Test 3: Security wins in conflict resolution
  console.log('\n📝 Test 3: Security priority in conflicts');
  try {
    const outputs: AgentOutput[] = [
      {
        agent: 'security',
        status: 'completed',
        timestamp: new Date().toISOString(),
        findings: [],
        change_requests: [createMockChangeRequest('security', 'auth.ts')]
      },
      {
        agent: 'perf-tuner',
        status: 'completed',
        timestamp: new Date().toISOString(),
        findings: [],
        change_requests: [createMockChangeRequest('perf-tuner', 'auth.ts')]
      }
    ];

    const conflicts = resolver.detectConflicts(outputs);
    const resolved = resolver.resolveConflicts(conflicts);

    if (resolved.length > 0 && resolved[0].winner === 'security') {
      console.log('  ✅ PASS: Security wins the conflict');
      testsPassed++;
    } else {
      console.log('  ❌ FAIL: Security should have won');
      testsFailed++;
    }
  } catch (error) {
    console.log(`  ❌ FAIL: ${error}`);
    testsFailed++;
  }

  // Test 4: Merged owner type structure
  console.log('\n📝 Test 4: Merged owner type structure');
  try {
    const recommendations = [
      { agent: 'security' as AgentType, changeRequest: createMockChangeRequest('security', 'test.ts') },
      { agent: 'type-guardian' as AgentType, changeRequest: createMockChangeRequest('type-guardian', 'test.ts') }
    ];

    // @ts-ignore - accessing private method for testing
    const merged = resolver.mergeRecommendations(recommendations);

    if (typeof merged.owner === 'object' &&
        'kind' in merged.owner &&
        merged.owner.kind === 'merged' &&
        'agents' in merged.owner &&
        Array.isArray(merged.owner.agents)) {
      console.log('  ✅ PASS: Merged owner has correct structure');
      console.log(`    Owner: ${JSON.stringify(merged.owner)}`);
      testsPassed++;
    } else {
      console.log('  ❌ FAIL: Merged owner has incorrect structure');
      testsFailed++;
    }
  } catch (error) {
    console.log(`  ❌ FAIL: ${error}`);
    testsFailed++;
  }

  // Test 5: Array.from for Set iteration
  console.log('\n📝 Test 5: Set to Array conversion');
  try {
    const recommendations = [
      {
        agent: 'security' as AgentType,
        changeRequest: {
          ...createMockChangeRequest('security', 'test.ts'),
          acceptance_criteria: ['criteria1', 'criteria2']
        }
      },
      {
        agent: 'type-guardian' as AgentType,
        changeRequest: {
          ...createMockChangeRequest('type-guardian', 'test.ts'),
          acceptance_criteria: ['criteria2', 'criteria3']
        }
      }
    ];

    // @ts-ignore - accessing private method for testing
    const merged = resolver.mergeRecommendations(recommendations);

    if (Array.isArray(merged.acceptance_criteria)) {
      const unique = [...new Set(['criteria1', 'criteria2', 'criteria2', 'criteria3'])];
      console.log('  ✅ PASS: acceptance_criteria is an array');
      console.log(`    Criteria: ${merged.acceptance_criteria.join(', ')}`);
      testsPassed++;
    } else {
      console.log('  ❌ FAIL: acceptance_criteria should be an array');
      testsFailed++;
    }
  } catch (error) {
    console.log(`  ❌ FAIL: ${error}`);
    testsFailed++;
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log(`Results: ${testsPassed} passed, ${testsFailed} failed`);
  console.log('='.repeat(60));

  if (testsFailed === 0) {
    console.log('✅ All ConflictResolver unit tests passed!');
  } else {
    console.log('❌ Some tests failed. Review the implementation.');
  }

  process.exit(testsFailed > 0 ? 1 : 0);
}

if (require.main === module) {
  testConflictResolver();
}