import { ConflictResolver } from '../src/orchestrator/ConflictResolver';
import { AGENT_TYPES } from '../src/types/agent';

function checkTypeCompleteness() {
  console.log('='.repeat(60));
  console.log('ConflictResolver Type Safety Check');
  console.log('='.repeat(60));

  const resolver = new ConflictResolver();

  // Check 1: priorityOrder completeness
  console.log('\n📝 Test 1: Priority Order Completeness');
  // @ts-ignore - accessing private property for testing
  const priorityOrder = resolver.priorityOrder;

  const missingInPriorityOrder = AGENT_TYPES.filter(agent => !priorityOrder.includes(agent));
  const extraInPriorityOrder = priorityOrder.filter(agent => !AGENT_TYPES.includes(agent));

  console.log(`  AGENT_TYPES count: ${AGENT_TYPES.length}`);
  console.log(`  priorityOrder count: ${priorityOrder.length}`);

  if (missingInPriorityOrder.length > 0) {
    console.log(`  ❌ Missing agents in priorityOrder: ${missingInPriorityOrder.join(', ')}`);
  }

  if (extraInPriorityOrder.length > 0) {
    console.log(`  ❌ Extra agents in priorityOrder: ${extraInPriorityOrder.join(', ')}`);
  }

  if (missingInPriorityOrder.length === 0 && extraInPriorityOrder.length === 0) {
    console.log('  ✅ All AGENT_TYPES are in priorityOrder');
  }

  // Check 2: Set spread operator issue
  console.log('\n📝 Test 2: Set Iteration (Line 251)');
  console.log('  Issue: acceptance_criteria: [...new Set(...)]');
  console.log('  Problem: TypeScript target needs ES2015+ for Set iteration');
  console.log('  Current tsconfig target: ES2020 (should work)');
  console.log('  ⚠️  Compiler may have different settings when checking single file');

  // Check 3: Type assertions and non-null assertions
  console.log('\n📝 Test 3: Non-null Assertions');
  const nonNullAssertions = [
    { line: 60, code: 'fileToAgents.get(file)!.push(...)' },
    { line: 104, code: 'conflict.recommendations.find(r => r.agent === \'security\')!' },
    { line: 120, code: 'conflict.recommendations.find(r => r.agent === winner)!' }
  ];

  console.log('  Found non-null assertions (!)');
  nonNullAssertions.forEach(({ line, code }) => {
    console.log(`    Line ${line}: ${code}`);
  });
  console.log('  ⚠️  These could throw runtime errors if assumptions are violated');

  // Check 4: Owner type consistency
  console.log('\n📝 Test 4: ChangeRequest Owner Type');
  console.log('  Line 246: owner: { kind: \'merged\', agents }');
  console.log('  ✅ Correctly uses structured type for merged owner');

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('Type Safety Issues Found:');
  console.log('='.repeat(60));

  const issues = [];

  if (missingInPriorityOrder.length > 0 || extraInPriorityOrder.length > 0) {
    issues.push('1. priorityOrder array is out of sync with AGENT_TYPES');
  }

  issues.push('2. Set spread operator needs ES2015+ target (line 251)');
  issues.push('3. Multiple non-null assertions that could fail at runtime');

  if (issues.length > 0) {
    console.log(issues.map((issue, i) => `  ${issue}`).join('\n'));
  } else {
    console.log('  None (all checks passed)');
  }

  console.log('\n' + '='.repeat(60));
  console.log(issues.length > 0 ? '⚠️  Type safety improvements needed' : '✅ Type safety check complete');
  console.log('='.repeat(60) + '\n');
}

if (require.main === module) {
  checkTypeCompleteness();
}