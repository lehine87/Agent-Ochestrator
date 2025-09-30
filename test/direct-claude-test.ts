#!/usr/bin/env node

/**
 * Direct Claude Code Test
 *
 * Test Claude Code with simple, direct prompts
 */

import * as fs from 'fs';
import * as path from 'path';
import { spawn } from 'child_process';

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
 * Test Claude Code with simple direct prompt
 */
async function testDirectClaude() {
  log('\n=== Direct Claude Code Test ===', 'blue');

  const simplePrompt = `
Analyze this TypeScript code for any type issues:

\`\`\`typescript
export const user: any = { name: "test" };
\`\`\`

Return ONLY a JSON object with this structure:
{
  "agent": "type-guardian",
  "status": "completed",
  "findings": [
    {
      "type": "any_usage",
      "severity": "medium",
      "location": "file.ts:line",
      "description": "Found any type usage"
    }
  ],
  "change_requests": []
}

Return ONLY the JSON object, no markdown, no explanation.
`;

  return new Promise((resolve, reject) => {
    const proc = spawn('claude', [
      '--print',
      '--model', 'sonnet',
      '--output-format', 'text'
    ], {
      shell: true,
      windowsHide: true,
      timeout: 30000
    });

    let stdout = '';
    let stderr = '';

    // Send prompt to stdin
    proc.stdin?.write(simplePrompt);
    proc.stdin?.end();

    proc.stdout?.on('data', (data) => {
      stdout += data.toString();
    });

    proc.stderr?.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      if (code === 0) {
        log('✓ Claude Code responded successfully', 'green');
        console.log('Response:', stdout);

        try {
          // Try to parse as JSON
          const response = JSON.parse(stdout);
          log('✓ Response is valid JSON', 'green');
          resolve({ success: true, response });
        } catch (error) {
          log('⚠️ Response is not valid JSON', 'yellow');
          resolve({ success: false, error: 'Invalid JSON', stdout });
        }
      } else {
        log(`✗ Claude Code failed with exit code ${code}`, 'red');
        console.error('stderr:', stderr);
        reject({ success: false, code, stderr });
      }
    });

    proc.on('error', (error) => {
      log(`✗ Claude Code process error: ${error.message}`, 'red');
      reject({ success: false, error: error.message });
    });
  });
}

// Run test if executed directly
if (require.main === module) {
  testDirectClaude().then((result: any) => {
    if (result.success) {
      log('✅ Direct Claude test PASSED', 'green');
      process.exit(0);
    } else {
      log('❌ Direct Claude test FAILED', 'red');
      process.exit(1);
    }
  }).catch((error) => {
    log(`Fatal error: ${error.error || error.message}`, 'red');
    console.error(error);
    process.exit(1);
  });
}

export { testDirectClaude };