#!/usr/bin/env node

/**
 * Claude CLI Integration Test
 *
 * This script tests basic communication with Claude Code CLI
 * to verify sub-agent prompt execution works correctly.
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// Configuration
const CLAUDE_CLI = 'claude';
const PROMPT_DIR = path.join(__dirname, '..', '.orchestrator', 'prompts');
const OUTPUT_DIR = path.join(__dirname, '..', '.orchestrator', 'agents');
const TIMEOUT_MS = 120000; // 2 minutes

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function stripAnsi(text) {
  return text.replace(/\x1B\[[0-9;]*m/g, '');
}

function findLastJsonBlock(text) {
  let depth = 0;
  let inString = false;
  let escape = false;
  let startIndex = -1;
  let candidate = null;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (inString) {
      if (escape) {
        escape = false;
      } else if (char === '\\') {
        escape = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }

    if (char === '{') {
      if (depth === 0) startIndex = i;
      depth++;
    } else if (char === '}') {
      if (depth > 0) {
        depth--;
        if (depth === 0 && startIndex !== -1) {
          candidate = text.slice(startIndex, i + 1);
          startIndex = -1;
        }
      }
    }
  }

  return candidate;
}

function parseJsonFromOutput(output) {
  const cleaned = stripAnsi(output).trim();

  if (!cleaned) {
    return { error: 'Empty response', raw: cleaned };
  }

  try {
    return { json: JSON.parse(cleaned), raw: cleaned };
  } catch (error) {
    // Fall through to try extracting the last JSON object
  }

  const lastBlock = findLastJsonBlock(cleaned);

  if (!lastBlock) {
    return { error: 'No JSON object found in response', raw: cleaned };
  }

  try {
    return { json: JSON.parse(lastBlock), raw: lastBlock };
  } catch (error) {
    return { error: `Invalid JSON: ${error.message}`, raw: lastBlock };
  }
}

/**
 * Check if Claude Code CLI is available
 */
async function checkClaudeCLI() {
  return new Promise((resolve) => {
    const proc = spawn(CLAUDE_CLI, ['--version'], {
      shell: true,  // Use shell for better Windows compatibility
      windowsHide: true
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      if (code === 0 || stdout.trim().length > 0) {
        const version = stdout.trim() || stderr.trim();
        log(`Claude CLI version: ${version}`, 'blue');
        resolve(true);
      } else {
        resolve(false);
      }
    });

    proc.on('error', (err) => {
      log(`Error checking CLI: ${err.message}`, 'red');
      resolve(false);
    });
  });
}

/**
 * Execute a simple prompt with Claude Code CLI
 */
async function testSimplePrompt() {
  log('\n=== Test 1: Simple Prompt ===', 'cyan');

  const simplePrompt = 'What is 2 + 2? Reply with just the number.';

  return new Promise((resolve, reject) => {
    const proc = spawn(CLAUDE_CLI, [
      '--print',
      '--dangerously-skip-permissions',
      '--output-format', 'text',
      '--',  // Separator to ensure prompt is treated as argument
      simplePrompt
    ], {
      shell: true,
      timeout: TIMEOUT_MS,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code, signal) => {
      if (signal) {
        log(`✗ Simple prompt timed out after ${TIMEOUT_MS}ms (signal: ${signal})`, 'red');
        resolve({ success: false, stdout, stderr, code, signal, timeout: true });
        return;
      }

      if (code === 0) {
        const cleaned = stripAnsi(stdout).trim();
        log(`✓ Simple prompt succeeded`, 'green');
        log(`Response: ${cleaned}`, 'blue');
        resolve({ success: true, stdout: cleaned, stderr });
      } else {
        log(`✗ Simple prompt failed with code ${code}`, 'red');
        log(`Stderr: ${stderr}`, 'red');
        resolve({ success: false, stdout, stderr, code });
      }
    });

    proc.on('error', (error) => {
      log(`✗ Error executing Claude CLI: ${error.message}`, 'red');
      reject(error);
    });
  });
}

/**
 * Test loading a sub-agent prompt file
 */
async function testPromptFileLoad() {
  log('\n=== Test 2: Load Prompt File ===', 'cyan');

  const promptFile = path.join(PROMPT_DIR, 'type-guardian.md');

  if (!fs.existsSync(promptFile)) {
    log(`✗ Prompt file not found: ${promptFile}`, 'red');
    return { success: false, error: 'File not found' };
  }

  const promptContent = fs.readFileSync(promptFile, 'utf-8');
  log(`✓ Successfully loaded prompt file (${promptContent.length} bytes)`, 'green');

  // Check if prompt has required sections
  const requiredSections = ['## Role', '## Constraints', '## Objectives', '## Output Format'];
  const missingSections = requiredSections.filter(section => !promptContent.includes(section));

  if (missingSections.length > 0) {
    log(`⚠ Missing sections: ${missingSections.join(', ')}`, 'yellow');
    return { success: false, missingSections };
  }

  log(`✓ All required sections present`, 'green');
  return { success: true, promptContent };
}

/**
 * Test executing a sub-agent with mock context and JSON output
 */
async function testSubAgentExecution() {
  log('\n=== Test 3: Sub-Agent Execution (JSON Mode) ===', 'cyan');

  // Create a simple mock context
  const mockContext = {
    agent: 'type_guardian',
    files: [
      {
        path: 'src/example.ts',
        content: 'const user: any = { name: "test" };'
      }
    ],
    task: 'Analyze the provided TypeScript code for type safety issues. Focus only on `any` usage.'
  };

  const prompt = `
You are a Type-Guardian agent analyzing TypeScript code.

Task: ${mockContext.task}

Code to analyze:
\`\`\`typescript
${mockContext.files[0].content}
\`\`\`

Return ONLY a valid JSON object with this exact structure (no markdown, no extra text):
{
  "agent": "type_guardian",
  "status": "completed",
  "any_usage": [
    {
      "location": "src/example.ts:1",
      "context": "const user: any"
    }
  ]
}
  `.trim();

  return new Promise((resolve, reject) => {
    const proc = spawn(CLAUDE_CLI, [
      '--print',
      '--dangerously-skip-permissions',
      '--output-format', 'json',
      '--',
      prompt
    ], {
      shell: true,
      timeout: TIMEOUT_MS,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code, signal) => {
      if (signal) {
        log(`✗ Sub-agent execution timed out after ${TIMEOUT_MS}ms (signal: ${signal})`, 'red');
        resolve({ success: false, code, stdout, stderr, signal, timeout: true });
        return;
      }

      if (code === 0) {
        log(`✓ Sub-agent execution succeeded`, 'green');

        const parsed = parseJsonFromOutput(stdout);

        if (parsed.json) {
          // Extract actual response from Claude CLI wrapper
          const actualResult = parsed.json.result || parsed.json;
          log(`✓ Valid JSON response received`, 'green');
          log(`Response: ${typeof actualResult === 'string' ? actualResult : JSON.stringify(actualResult, null, 2)}`, 'blue');
          resolve({ success: true, result: parsed.json, actualResult, stdout, stderr });
        } else {
          log(`⚠ JSON parsing failed: ${parsed.error}`, 'yellow');
          log(`Raw output: ${parsed.raw ?? stdout}`, 'blue');
          resolve({ success: false, error: parsed.error, stdout, stderr });
        }
      } else {
        log(`✗ Sub-agent execution failed with code ${code}`, 'red');
        log(`Stderr: ${stderr}`, 'red');
        resolve({ success: false, code, stdout, stderr });
      }
    });

    proc.on('error', (error) => {
      log(`✗ Error executing sub-agent: ${error.message}`, 'red');
      reject(error);
    });
  });
}

/**
 * Test streaming JSON output (for future use)
 */
async function testStreamingJson() {
  log('\n=== Test 4: Streaming JSON Output ===', 'cyan');

  const prompt = 'Count from 1 to 5, outputting each number. Return JSON: {"numbers": [1,2,3,4,5]}';

  return new Promise((resolve, reject) => {
    const proc = spawn(CLAUDE_CLI, [
      '--print',
      '--dangerously-skip-permissions',
      '--verbose',  // Required for stream-json
      '--output-format', 'stream-json',
      '--',
      prompt
    ], {
      shell: true,
      timeout: TIMEOUT_MS,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';
    const chunks = [];

    proc.stdout.on('data', (data) => {
      const chunk = data.toString();
      stdout += chunk;
      chunks.push(chunk);
      // In real implementation, parse each chunk as NDJSON
    });

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code, signal) => {
      if (signal) {
        log(`✗ Streaming test timed out after ${TIMEOUT_MS}ms (signal: ${signal})`, 'red');
        resolve({ success: false, code, stdout, stderr, signal, timeout: true });
        return;
      }

      if (code === 0) {
        log(`✓ Streaming execution succeeded`, 'green');
        log(`Received ${chunks.length} chunks`, 'blue');

        // Try to parse the final output
        const parsed = parseJsonFromOutput(stdout);

        if (parsed.json) {
          log(`✓ Valid JSON response received`, 'green');
          resolve({ success: true, result: parsed.json, stdout, stderr, chunks });
        } else {
          log(`⚠ JSON parsing failed: ${parsed.error}`, 'yellow');
          log(`Raw output (first 500 chars): ${stdout.slice(0, 500)}`, 'blue');
          resolve({ success: false, error: parsed.error, stdout, stderr, chunks });
        }
      } else {
        log(`✗ Streaming execution failed with code ${code}`, 'red');
        log(`Stderr: ${stderr}`, 'red');
        resolve({ success: false, code, stdout, stderr });
      }
    });

    proc.on('error', (error) => {
      log(`✗ Error executing streaming test: ${error.message}`, 'red');
      reject(error);
    });
  });
}

/**
 * Test saving output to agents directory
 */
async function testOutputSave() {
  log('\n=== Test 5: Save Output ===', 'cyan');

  // Ensure output directory exists
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    log(`✓ Created output directory: ${OUTPUT_DIR}`, 'green');
  }

  const testOutput = {
    agent: 'test',
    timestamp: new Date().toISOString(),
    status: 'completed',
    message: 'This is a test output'
  };

  const outputFile = path.join(OUTPUT_DIR, 'test-output.json');

  try {
    fs.writeFileSync(outputFile, JSON.stringify(testOutput, null, 2));
    log(`✓ Successfully wrote output to: ${outputFile}`, 'green');

    // Verify we can read it back
    const readBack = JSON.parse(fs.readFileSync(outputFile, 'utf-8'));
    if (JSON.stringify(readBack) === JSON.stringify(testOutput)) {
      log(`✓ Output file verified`, 'green');
      return { success: true, outputFile };
    } else {
      log(`✗ Output file content mismatch`, 'red');
      return { success: false, error: 'Content mismatch' };
    }
  } catch (error) {
    log(`✗ Failed to save output: ${error.message}`, 'red');
    return { success: false, error: error.message };
  }
}

/**
 * Main test runner
 */
async function runTests() {
  log('='.repeat(60), 'cyan');
  log('Claude CLI Integration Test Suite', 'cyan');
  log('='.repeat(60), 'cyan');

  const results = {
    total: 0,
    passed: 0,
    failed: 0,
    skipped: 0
  };

  // Check if Claude CLI is available
  log('\nChecking Claude CLI availability...', 'yellow');
  const cliAvailable = await checkClaudeCLI();

  if (!cliAvailable) {
    log('✗ Claude Code CLI not found in PATH', 'red');
    log('Please install Claude Code CLI or ensure it is in your PATH', 'yellow');
    log('Skipping CLI-dependent tests...', 'yellow');
  } else {
    log('✓ Claude Code CLI found', 'green');
  }

  // Test 1: Simple prompt
  if (cliAvailable) {
    results.total++;
    try {
      const result = await testSimplePrompt();
      if (result.success) results.passed++;
      else results.failed++;
    } catch (error) {
      log(`✗ Test failed with error: ${error.message}`, 'red');
      results.failed++;
    }
  } else {
    results.skipped++;
  }

  // Test 2: Load prompt file (doesn't require CLI)
  results.total++;
  try {
    const result = await testPromptFileLoad();
    if (result.success) results.passed++;
    else results.failed++;
  } catch (error) {
    log(`✗ Test failed with error: ${error.message}`, 'red');
    results.failed++;
  }

  // Test 3: Sub-agent execution with JSON
  if (cliAvailable) {
    results.total++;
    try {
      const result = await testSubAgentExecution();
      if (result.success) results.passed++;
      else results.failed++;
    } catch (error) {
      log(`✗ Test failed with error: ${error.message}`, 'red');
      results.failed++;
    }
  } else {
    results.skipped++;
  }

  // Test 4: Streaming JSON (optional, may not work as expected)
  if (cliAvailable) {
    results.total++;
    try {
      const result = await testStreamingJson();
      if (result.success) results.passed++;
      else results.failed++;
    } catch (error) {
      log(`✗ Test failed with error: ${error.message}`, 'red');
      results.failed++;
    }
  } else {
    results.skipped++;
  }

  // Test 5: Save output (doesn't require CLI)
  results.total++;
  try {
    const result = await testOutputSave();
    if (result.success) results.passed++;
    else results.failed++;
  } catch (error) {
    log(`✗ Test failed with error: ${error.message}`, 'red');
    results.failed++;
  }

  // Summary
  log('\n' + '='.repeat(60), 'cyan');
  log('Test Summary', 'cyan');
  log('='.repeat(60), 'cyan');
  log(`Total:   ${results.total}`, 'blue');
  log(`Passed:  ${results.passed}`, 'green');
  log(`Failed:  ${results.failed}`, results.failed > 0 ? 'red' : 'blue');
  log(`Skipped: ${results.skipped}`, 'yellow');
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

module.exports = {
  checkClaudeCLI,
  testSimplePrompt,
  testPromptFileLoad,
  testSubAgentExecution,
  testStreamingJson,
  testOutputSave
};