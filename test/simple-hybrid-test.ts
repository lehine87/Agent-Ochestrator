#!/usr/bin/env node

/**
 * Simple HybridOrchestratorV2 Test
 *
 * Test with simplified prompt and timeout settings
 */

import { HybridOrchestratorV2 } from '../src/orchestrator/HybridOrchestratorV2';
import { AgentContext } from '../src/types/agent';
import * as path from 'path';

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
 * Test with simple prompt and short timeout
 */
async function testSimpleExecution() {
  log('\n=== Simple Hybrid Test ===', 'cyan');

  const workspaceRoot = process.cwd();

  // Simple test context
  const context: AgentContext = {
    workspaceRoot,
    files: [
      {
        path: 'simple-test.ts',
        content: `export const user: any = { name: "test" };`
      }
    ]
  };

  const orchestrator = new HybridOrchestratorV2({
    workspaceRoot,
    outputDir: path.join(workspaceRoot, 'test', '.orchestrator', 'simple-test'),
    enabledAgents: ['type-guardian'],
    runInParallel: false,
    executionMode: 'hybrid',
    enableFallback: true,
    claudeCode: {
      promptsDir: path.join(workspaceRoot, '.orchestrator', 'prompts'), // Will try type-guardian-simple.md
      defaultModel: 'sonnet',
      claudeCli: 'claude'
    },
    codexCli: {
      wslCommand: 'wsl',
      codexCommand: 'codex'
    }
  });

  try {
    log('🚀 Starting simple hybrid test...', 'yellow');

    const result = await orchestrator.orchestrate(context);

    log(`✓ Test completed`, 'green');
    log(`✓ Agents executed: ${result.summary.agents_executed.length}`, 'green');
    log(`✓ Total findings: ${result.summary.total_findings}`, 'green');

    if (result.metrics.hybrid_execution) {
      const hybrid = result.metrics.hybrid_execution;
      log(`✓ Claude: ${hybrid.claude_success}/${hybrid.claude_agents}`, 'blue');
      log(`✓ Codex: ${hybrid.codex_success}/${hybrid.codex_agents}`, 'blue');
      log(`✓ Fallbacks: ${hybrid.fallback_used}`, 'yellow');
    }

    return { success: true, result };
  } catch (error) {
    log(`✗ Test failed: ${error}`, 'red');
    console.error(error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

// Run test if executed directly
if (require.main === module) {
  testSimpleExecution().then(result => {
    if (result.success) {
      log('✅ Simple test PASSED', 'green');
      process.exit(0);
    } else {
      log('❌ Simple test FAILED', 'red');
      process.exit(1);
    }
  }).catch(error => {
    log(`Fatal error: ${error.message}`, 'red');
    console.error(error);
    process.exit(1);
  });
}

export { testSimpleExecution };