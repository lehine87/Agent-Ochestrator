#!/usr/bin/env node

/**
 * Minimal Claude Code Test - Force analytical mode
 */

import { ClaudeCodeRunner } from '../src/agents/runners/ClaudeCodeRunner';
import { AgentContext } from '../src/types/agent';
import * as path from 'path';

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
};

function log(message: string, color: keyof typeof colors = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

/**
 * Test Claude Code with minimal direct execution
 */
async function testMinimalClaude() {
  log('\n=== Minimal Claude Code Test ===', 'blue');

  const workspaceRoot = process.cwd();
  const outputDir = path.join(workspaceRoot, 'test', '.orchestrator', 'minimal');

  const runner = new ClaudeCodeRunner({
    outputDir,
    claudeCode: {
      claudeCli: 'claude',
      defaultModel: 'sonnet',
      promptsDir: path.join(workspaceRoot, '.orchestrator', 'prompts')
    }
  });

  const context: AgentContext = {
    workspaceRoot,
    files: [
      {
        path: 'minimal-test.ts',
        content: 'export const data: any = { id: 123 };'
      }
    ]
  };

  try {
    log('🚀 Running type-guardian agent...', 'yellow');

    const result = await runner.runAgent('type-guardian', context);

    log('✓ Agent execution completed', 'green');
    log('✓ Status: ' + result.status, result.status === 'completed' ? 'green' : 'red');
    log('✓ Agent: ' + result.agent, 'blue');
    log('✓ Findings: ' + result.findings.length, 'blue');

    if (result.change_requests) {
      log('✓ Change requests: ' + result.change_requests.length, 'blue');
    }

    return { success: true, result };
  } catch (error) {
    log(`✗ Agent execution failed: ${error}`, 'red');
    console.error(error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

// Run test if executed directly
if (require.main === module) {
  testMinimalClaude().then((result) => {
    if (result.success) {
      log('✅ Minimal Claude test PASSED', 'green');
      process.exit(0);
    } else {
      log('❌ Minimal Claude test FAILED', 'red');
      process.exit(1);
    }
  }).catch((error) => {
    log(`Fatal error: ${error.message}`, 'red');
    console.error(error);
    process.exit(1);
  });
}

export { testMinimalClaude };