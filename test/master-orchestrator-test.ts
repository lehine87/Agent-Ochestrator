/**
 * Master Orchestrator Test
 *
 * Tests the full orchestration workflow
 */

import { MasterOrchestrator } from '../src/orchestrator/MasterOrchestrator';
import { AgentContext } from '../src/types/agent';
import { formatOwnerForDisplay } from '../src/utils/agent-utils';
import * as path from 'path';

async function testMasterOrchestrator() {
  console.log('='.repeat(60));
  console.log('Master Orchestrator Test');
  console.log('='.repeat(60));

  // Create test context with buggy code
  const testContext: AgentContext = {
    workspaceRoot: path.join(__dirname, '..', '.orchestrator', 'test-workspace'),
    files: [
      {
        path: 'src/user-service.ts',
        content: `
export class UserService {
  private users: any[] = [];

  getUser(id: string): any {
    return this.users.find((u: any) => u.id === id);
  }

  addUser(user) {
    this.users.push(user);
  }

  // Missing authentication check
  deleteUser(id: string) {
    const index = this.users.findIndex(u => u.id === id);
    if (index >= 0) {
      this.users.splice(index, 1);
    }
  }
}
        `.trim()
      }
    ],
    analysisResults: {
      tscErrors: [
        'src/user-service.ts(2,19): error TS7006: Parameter implicitly has an "any" type.',
        'src/user-service.ts(8,12): error TS7006: Parameter "user" implicitly has an "any" type.'
      ]
    }
  };

  // Create orchestrator
  const orchestrator = new MasterOrchestrator({
    workspaceRoot: testContext.workspaceRoot,
    enabledAgents: [
      'type-guardian',
      'security'
      // Start with just 2 agents for testing
    ],
    runInParallel: true
  });

  try {
    // Run orchestration
    const report = await orchestrator.orchestrate(testContext);

    // Display results
    console.log('\n' + '='.repeat(60));
    console.log('ORCHESTRATION RESULTS');
    console.log('='.repeat(60));

    console.log('\n📊 Summary:');
    console.log(`  Total findings: ${report.summary.total_findings}`);
    console.log(`  Critical issues: ${report.summary.critical_issues}`);
    console.log(`  Agents executed: ${report.summary.agents_executed.join(', ')}`);
    console.log(`  Conflicts resolved: ${report.summary.conflicts_resolved}`);

    console.log('\n🎯 Priority Breakdown:');
    console.log(`  P1 (Blocking): ${report.summary.priority_breakdown.P1}`);
    console.log(`  P2 (Core): ${report.summary.priority_breakdown.P2}`);
    console.log(`  P3 (Recommended): ${report.summary.priority_breakdown.P3}`);

    console.log('\n📋 Change Requests:');
    report.final_change_requests.forEach((cr, index) => {
      console.log(`\n  ${index + 1}. [${cr.priority}] ${cr.title}`);
      console.log(`     Owner: ${formatOwnerForDisplay(cr.owner)}`);
      console.log(`     Files: ${cr.files.join(', ')}`);
      console.log(`     Description: ${cr.description.slice(0, 100)}...`);
    });

    if (report.conflicts && report.conflicts.length > 0) {
      console.log('\n⚖️  Conflicts Resolved:');
      report.conflicts.forEach(conflict => {
        console.log(`\n  Between: ${conflict.between.join(', ')}`);
        console.log(`  Resolution: ${conflict.resolution}`);
        console.log(`  Rationale: ${conflict.rationale}`);
      });
    }

    if (report.escalations && report.escalations.length > 0) {
      console.log('\n⚠️  Escalations:');
      report.escalations.forEach(esc => {
        console.log(`\n  Agent: ${esc.agent}`);
        console.log(`  Reason: ${esc.reason}`);
      });
    }

    console.log('\n📈 Metrics:');
    console.log(`  Estimated effort: ${report.metrics.estimated_total_effort || 'Unknown'}`);
    console.log(`  Risk assessment: ${report.metrics.risk_assessment}`);
    console.log(`  Blocking issues: ${report.metrics.blocking_issues}`);

    console.log('\n🚀 Next Steps:');
    report.next_steps?.forEach((step, index) => {
      console.log(`  ${index + 1}. ${step}`);
    });

    console.log('\n' + '='.repeat(60));
    console.log('✅ Test completed successfully!');
    console.log('='.repeat(60) + '\n');

  } catch (error) {
    console.error('\n❌ Orchestration failed:', error);
    process.exit(1);
  }
}

// Run test
if (require.main === module) {
  testMasterOrchestrator().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}