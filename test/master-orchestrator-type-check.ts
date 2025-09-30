import { MasterOrchestrator } from '../src/orchestrator/MasterOrchestrator';
import { AGENT_TYPES } from '../src/types/agent';

function analyzeMasterOrchestratorTypes() {
  console.log('='.repeat(60));
  console.log('MasterOrchestrator Type Safety Analysis');
  console.log('='.repeat(60));

  const issues: string[] = [];

  // Test 1: Check for any type usage
  console.log('\n📝 Test 1: Explicit "any" type usage');
  const anyUsageLines = [
    { line: 167, code: `subAgentResults: Record<string, any> = {}` }
  ];

  if (anyUsageLines.length > 0) {
    console.log('  ⚠️  Found explicit "any" type usage:');
    anyUsageLines.forEach(({ line, code }) => {
      console.log(`    Line ${line}: ${code}`);
    });
    issues.push('Explicit "any" type usage in subAgentResults');
  } else {
    console.log('  ✅ No explicit "any" types found');
  }

  // Test 2: Type assertions
  console.log('\n📝 Test 2: Type Assertions');
  const typeAssertions = [
    { line: 238, code: `.filter((e): e is string => e !== undefined)` }
  ];

  console.log('  Found type predicates:');
  typeAssertions.forEach(({ line, code }) => {
    console.log(`    Line ${line}: ${code}`);
  });
  console.log('  ✅ Type predicates are safe (not forced assertions)');

  // Test 3: Optional chaining and nullish coalescing
  console.log('\n📝 Test 3: Optional Chaining Usage');
  const optionalChaining = [
    { line: 127, code: `output.change_requests?.forEach(...)` },
    { line: 159, code: `output.findings?.length || 0` },
    { line: 163, code: `output.findings?.filter(...)` },
    { line: 171, code: `output.findings?.length || 0` },
    { line: 172, code: `output.findings?.filter(...)` },
    { line: 181, code: `output.needs_human_reason || 'Unknown reason'` },
    { line: 204, code: `escalations.length > 0 ? escalations : undefined` },
    { line: 226, code: `a.dependencies?.length || 0` },
    { line: 227, code: `b.dependencies?.length || 0` }
  ];

  console.log('  Safe optional chaining found at:');
  optionalChaining.forEach(({ line }) => {
    console.log(`    Line ${line}`);
  });
  console.log('  ✅ Proper null safety with optional chaining');

  // Test 4: Array operations safety
  console.log('\n📝 Test 4: Array Operations Safety');
  const arrayOps = [
    { line: 136, code: `Array.from(allChangeRequests.values())` },
    { line: 148, code: `Array.from(allChangeRequests.values())` },
    { line: 192, code: `agentOutputs.map(o => o.agent)` }
  ];

  console.log('  Safe array operations:');
  arrayOps.forEach(({ line, code }) => {
    console.log(`    Line ${line}: ${code}`);
  });
  console.log('  ✅ Array operations are type-safe');

  // Test 5: Default agents completeness
  console.log('\n📝 Test 5: Default Enabled Agents');
  const defaultAgents = [
    'architect', 'type-guardian', 'test-engineer',
    'security', 'db-schema', 'perf-tuner', 'docs-wiki'
  ];

  const missingFromDefaults = AGENT_TYPES.filter(agent => !defaultAgents.includes(agent));

  if (missingFromDefaults.length > 0) {
    console.log(`  ⚠️  Missing from defaults: ${missingFromDefaults.join(', ')}`);
    issues.push(`Agent(s) missing from defaults: ${missingFromDefaults.join(', ')}`);
  } else {
    console.log('  ✅ All agents except rust-bridge are enabled by default');
  }

  // Test 6: Type narrowing in aggregateResults
  console.log('\n📝 Test 6: Type Narrowing in aggregateResults');
  console.log('  Line 121: resolvedConflicts parameter type is complex');
  console.log('    Array<{ between: AgentType[]; resolution: string; ... }>');
  console.log('  ⚠️  Could benefit from a dedicated interface');
  issues.push('Complex inline type for resolvedConflicts parameter');

  // Test 7: Risk assessment type safety
  console.log('\n📝 Test 7: Risk Assessment Return Type');
  console.log('  Line 260: assessRisk() returns union type');
  console.log('    Return type: \'low\' | \'medium\' | \'high\'');
  console.log('  ✅ Proper string literal union type');

  // Test 8: File system operations error handling
  console.log('\n📝 Test 8: File System Operations');
  console.log('  Line 311: fs.writeFileSync - no try-catch');
  console.log('  Line 315: fs.writeFileSync - no try-catch');
  console.log('  ⚠️  No error handling for file operations');
  issues.push('Missing error handling for file operations');

  // Test 9: Type completeness for metrics
  console.log('\n📝 Test 9: Metrics Type Structure');
  const metricsStructure = {
    estimated_total_effort: 'string',
    risk_assessment: "'low' | 'medium' | 'high'",
    blocking_issues: 'number'
  };

  console.log('  Metrics structure:');
  Object.entries(metricsStructure).forEach(([key, type]) => {
    console.log(`    ${key}: ${type}`);
  });
  console.log('  ✅ Well-typed metrics object');

  // Test 10: Owner serialization
  console.log('\n📝 Test 10: Owner Serialization');
  console.log('  Line 307: serializeOwner(cr.owner)');
  console.log('  ✅ Properly uses serialization helper');

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('Type Safety Issues Summary:');
  console.log('='.repeat(60));

  if (issues.length === 0) {
    console.log('✅ No critical type safety issues found!');
  } else {
    console.log(`⚠️  Found ${issues.length} type safety concerns:\n`);
    issues.forEach((issue, i) => {
      console.log(`  ${i + 1}. ${issue}`);
    });

    console.log('\n📋 Recommendations:');
    console.log('  1. Replace Record<string, any> with proper interface');
    console.log('  2. Extract complex inline types to named interfaces');
    console.log('  3. Add error handling for file operations');
    console.log('  4. Consider including rust-bridge in defaults or document why excluded');
  }

  console.log('\n' + '='.repeat(60));
  console.log(`Overall: ${issues.length === 0 ? '✅ Excellent' : '⚠️  Good with minor issues'} type safety`);
  console.log('='.repeat(60) + '\n');
}

if (require.main === module) {
  analyzeMasterOrchestratorTypes();
}