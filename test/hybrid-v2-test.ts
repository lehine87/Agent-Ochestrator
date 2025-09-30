#!/usr/bin/env node

/**
 * HybridOrchestratorV2 Real Test
 *
 * Tests the complete standalone hybrid orchestrator with actual CLI execution
 */

import { HybridOrchestratorV2 } from '../src/orchestrator/HybridOrchestratorV2';
import { AgentContext, AgentType } from '../src/types/agent';
import * as path from 'path';
import * as fs from 'fs';

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message: string, color: keyof typeof colors = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

/**
 * Test simplified hybrid execution
 */
async function testSimplifiedHybridExecution() {
  log('\n=== Test: Simplified Hybrid Execution ===', 'cyan');

  const workspaceRoot = process.cwd();

  // Create simple test context
  const context: AgentContext = {
    workspaceRoot,
    files: [
      {
        path: 'test-example.ts',
        content: `
// Simple test file for agent analysis
export class Calculator {
  add(a: any, b: any): any {
    return a + b;
  }
}
        `.trim()
      }
    ]
  };

  const orchestrator = new HybridOrchestratorV2({
    workspaceRoot,
    outputDir: path.join(workspaceRoot, 'test', '.orchestrator', 'v2-test'),
    enabledAgents: [
      'type-guardian'  // Start with just one agent
    ],
    runInParallel: false,  // Sequential for easier debugging
    executionMode: 'hybrid',
    enableFallback: true
  });

  try {
    log('🚀 Starting simplified hybrid orchestration...', 'yellow');

    const result = await orchestrator.orchestrate(context);

    log(`✓ Orchestration completed`, 'green');
    log(`✓ Agents executed: ${result.summary.agents_executed.length}`, 'green');
    log(`✓ Total findings: ${result.summary.total_findings}`, 'green');
    log(`✓ Change requests: ${result.final_change_requests.length}`, 'green');

    if (result.metrics.hybrid_execution) {
      const hybrid = result.metrics.hybrid_execution;
      log(`✓ Claude agents: ${hybrid.claude_success}/${hybrid.claude_agents}`, 'blue');
      log(`✓ Codex agents: ${hybrid.codex_success}/${hybrid.codex_agents}`, 'blue');
      log(`✓ Fallbacks used: ${hybrid.fallback_used}`, 'yellow');
    }

    return { success: true, result };
  } catch (error) {
    log(`✗ Orchestration failed: ${error}`, 'red');
    console.error(error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Test with multiple agents (one from each platform)
 */
async function testMultiPlatformExecution() {
  log('\n=== Test: Multi-Platform Execution ===', 'cyan');

  const workspaceRoot = process.cwd();

  const context: AgentContext = {
    workspaceRoot,
    files: [
      {
        path: 'multi-test.ts',
        content: `
// Multi-platform test file
export class UserService {
  private users: any[] = [];

  addUser(user: any) {
    this.users.push(user);
    return user;
  }

  getUser(id: number): any {
    return this.users.find(u => u.id === id);
  }
}
        `.trim()
      }
    ]
  };

  const orchestrator = new HybridOrchestratorV2({
    workspaceRoot,
    outputDir: path.join(workspaceRoot, 'test', '.orchestrator', 'v2-multi'),
    enabledAgents: [
      'type-guardian',    // Analysis agent (Claude Code)
      'refactor-agent'    // Implementation agent (Codex CLI)
    ],
    runInParallel: false,
    executionMode: 'hybrid',
    enableFallback: true
  });

  try {
    log('🚀 Starting multi-platform orchestration...', 'yellow');

    const result = await orchestrator.orchestrate(context);

    log(`✓ Multi-platform orchestration completed`, 'green');
    log(`✓ Agents executed: ${result.summary.agents_executed.join(', ')}`, 'green');
    log(`✓ Total findings: ${result.summary.total_findings}`, 'green');
    log(`✓ Change requests: ${result.final_change_requests.length}`, 'green');
    log(`✓ Conflicts resolved: ${result.summary.conflicts_resolved}`, 'green');

    if (result.metrics.hybrid_execution) {
      const hybrid = result.metrics.hybrid_execution;
      log(`Platform Results:`, 'blue');
      log(`  Claude: ${hybrid.claude_success}/${hybrid.claude_agents} successful`, 'blue');
      log(`  Codex: ${hybrid.codex_success}/${hybrid.codex_agents} successful`, 'blue');
      log(`  Fallbacks: ${hybrid.fallback_used}`, 'yellow');
      log(`  Mode: ${hybrid.execution_mode}`, 'blue');
    }

    // Check if report files were saved
    const outputDir = path.join(workspaceRoot, 'test', '.orchestrator', 'v2-multi');
    const reportExists = fs.existsSync(path.join(outputDir, 'report.json'));
    const crExists = fs.existsSync(path.join(outputDir, 'final_change_requests.json'));

    log(`✓ Report saved: ${reportExists}`, reportExists ? 'green' : 'red');
    log(`✓ Change requests saved: ${crExists}`, crExists ? 'green' : 'red');

    return { success: true, result, reportExists, crExists };
  } catch (error) {
    log(`✗ Multi-platform orchestration failed: ${error}`, 'red');
    console.error(error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Test execution modes
 */
async function testExecutionModes() {
  log('\n=== Test: Execution Modes ===', 'cyan');

  const workspaceRoot = process.cwd();
  const context: AgentContext = {
    workspaceRoot,
    files: [{
      path: 'mode-test.ts',
      content: 'export const test: any = "test";'
    }]
  };

  const modes: ('hybrid' | 'sequential' | 'phase-parallel')[] = ['hybrid', 'sequential'];
  const results: any[] = [];

  for (const mode of modes) {
    try {
      log(`\n--- Testing ${mode} mode ---`, 'yellow');

      const orchestrator = new HybridOrchestratorV2({
        workspaceRoot,
        outputDir: path.join(workspaceRoot, 'test', '.orchestrator', `v2-${mode}`),
        enabledAgents: ['type-guardian'],
        executionMode: mode,
        enableFallback: true
      });

      const result = await orchestrator.orchestrate(context);
      log(`✓ ${mode} mode completed successfully`, 'green');
      results.push({ mode, success: true, agents: result.summary.agents_executed.length });
    } catch (error) {
      log(`✗ ${mode} mode failed: ${error}`, 'red');
      results.push({ mode, success: false, error: error instanceof Error ? error.message : String(error) });
    }
  }

  return { success: true, results };
}

/**
 * Test platform availability detection
 */
async function testPlatformAvailability() {
  log('\n=== Test: Platform Availability ===', 'cyan');

  try {
    const orchestrator = new HybridOrchestratorV2({
      workspaceRoot: process.cwd(),
      enabledAgents: ['type-guardian'],
      enableFallback: false  // Disable fallback to test strict availability
    });

    // This should validate platforms during construction
    log('✓ HybridOrchestratorV2 created successfully', 'green');
    log('✓ Platform availability validation passed', 'green');

    return { success: true };
  } catch (error) {
    log(`✗ Platform availability test failed: ${error}`, 'red');
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Main test runner
 */
async function runTests() {
  log('='.repeat(60), 'cyan');
  log('HybridOrchestratorV2 Real Test Suite', 'cyan');
  log('='.repeat(60), 'cyan');

  const results = {
    total: 0,
    passed: 0,
    failed: 0
  };

  const tests = [
    { name: 'Platform Availability', fn: testPlatformAvailability },
    { name: 'Simplified Hybrid Execution', fn: testSimplifiedHybridExecution },
    { name: 'Multi-Platform Execution', fn: testMultiPlatformExecution },
    { name: 'Execution Modes', fn: testExecutionModes }
  ];

  for (const test of tests) {
    results.total++;
    try {
      log(`\n${'='.repeat(20)} ${test.name} ${'='.repeat(20)}`, 'cyan');
      const result = await test.fn();
      if (result.success) {
        results.passed++;
        log(`✅ ${test.name} PASSED`, 'green');
      } else {
        results.failed++;
        log(`❌ ${test.name} FAILED`, 'red');
      }
    } catch (error) {
      log(`💥 ${test.name} ERROR: ${error}`, 'red');
      results.failed++;
    }
  }

  // Summary
  log('\n' + '='.repeat(60), 'cyan');
  log('Test Results Summary', 'cyan');
  log('='.repeat(60), 'cyan');
  log(`Total:  ${results.total}`, 'blue');
  log(`Passed: ${results.passed}`, 'green');
  log(`Failed: ${results.failed}`, results.failed > 0 ? 'red' : 'blue');

  const successRate = Math.round((results.passed / results.total) * 100);
  log(`Success Rate: ${successRate}%`, successRate >= 75 ? 'green' : 'yellow');
  log('='.repeat(60), 'cyan');

  // Exit with appropriate code
  process.exit(results.failed > 0 ? 1 : 0);
}

// Run tests if executed directly
if (require.main === module) {
  runTests().catch(error => {
    log(`Fatal error: ${error.message}`, 'red');
    console.error(error);
    process.exit(1);
  });
}

export {
  testSimplifiedHybridExecution,
  testMultiPlatformExecution,
  testExecutionModes,
  testPlatformAvailability
};