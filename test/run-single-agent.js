#!/usr/bin/env node

/**
 * Run a single sub-agent with a real prompt file
 *
 * Usage:
 *   node test/run-single-agent.js type-guardian
 *   node test/run-single-agent.js architect
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CLAUDE_CLI = 'claude';
const PROMPT_DIR = path.join(__dirname, '..', '.orchestrator', 'prompts');
const OUTPUT_DIR = path.join(__dirname, '..', '.orchestrator', 'agents');

// Colors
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

async function runAgent(agentName, mockContext = null) {
  log(`\n${'='.repeat(60)}`, 'cyan');
  log(`Running Sub-Agent: ${agentName}`, 'cyan');
  log('='.repeat(60), 'cyan');

  // Load prompt file
  const promptFile = path.join(PROMPT_DIR, `${agentName}.md`);

  if (!fs.existsSync(promptFile)) {
    log(`✗ Prompt file not found: ${promptFile}`, 'red');
    return { success: false, error: 'Prompt file not found' };
  }

  const promptTemplate = fs.readFileSync(promptFile, 'utf-8');
  log(`✓ Loaded prompt template (${promptTemplate.length} bytes)`, 'green');

  // Create mock context for testing
  const context = mockContext || createMockContext(agentName);

  // Build full prompt
  const fullPrompt = buildPrompt(promptTemplate, context);

  log(`\nExecuting agent with Claude CLI...`, 'yellow');
  log(`Context: ${JSON.stringify(context, null, 2)}`, 'blue');

  return new Promise((resolve, reject) => {
    // Create a system prompt to enforce JSON output
    const systemPrompt = `You are a specialized code analysis agent. You MUST respond with ONLY valid JSON matching the exact schema provided in the prompt. Do NOT include any markdown formatting, explanations, or conversational text. Your entire response must be parseable as JSON.`;

    const proc = spawn(CLAUDE_CLI, [
      '--print',
      '--dangerously-skip-permissions',
      '--output-format', 'text',
      '--model', 'opus',
      '--append-system-prompt', systemPrompt
    ], {
      shell: true,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],  // pipe stdin for long prompts
      cwd: require('os').tmpdir()
    });

    let stdout = '';
    let stderr = '';

    // Write prompt to stdin
    proc.stdin.write(fullPrompt);
    proc.stdin.end();

    proc.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      if (code === 0) {
        try {
          const cleaned = stripAnsi(stdout).trim();

          // Try to extract JSON from the response
          let jsonStr = cleaned;

          // Remove markdown code blocks if present
          if (cleaned.includes('```json')) {
            const match = cleaned.match(/```json\s*([\s\S]*?)\s*```/);
            if (match) jsonStr = match[1].trim();
          } else if (cleaned.includes('```')) {
            const match = cleaned.match(/```\s*([\s\S]*?)\s*```/);
            if (match) jsonStr = match[1].trim();
          }

          // Find the last JSON object if there's extra text
          const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            jsonStr = jsonMatch[0];
          }

          const result = JSON.parse(jsonStr);

          // Save output
          const outputFile = path.join(OUTPUT_DIR, `${agentName}.json`);
          fs.writeFileSync(outputFile, JSON.stringify(result, null, 2));

          log(`\n✓ Agent execution successful`, 'green');
          log(`✓ Output saved to: ${outputFile}`, 'green');
          log(`\nResponse:`, 'cyan');
          console.log(JSON.stringify(result, null, 2));

          resolve({ success: true, result, outputFile });
        } catch (error) {
          log(`✗ Failed to parse JSON response: ${error.message}`, 'red');
          log(`\nRaw output:`, 'yellow');
          console.log(stdout);
          resolve({ success: false, error: error.message, stdout, stderr });
        }
      } else {
        log(`✗ Agent execution failed with code ${code}`, 'red');
        log(`Stderr: ${stderr}`, 'red');
        resolve({ success: false, code, stdout, stderr });
      }
    });

    proc.on('error', (error) => {
      log(`✗ Error executing agent: ${error.message}`, 'red');
      reject(error);
    });
  });
}

function createMockContext(agentName) {
  const contexts = {
    'type-guardian': {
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
}
          `.trim()
        }
      ],
      tscErrors: [
        'src/user-service.ts(2,19): error TS7006: Parameter implicitly has an "any" type.',
        'src/user-service.ts(8,12): error TS7006: Parameter "user" implicitly has an "any" type.'
      ]
    },
    'architect': {
      modules: [
        { name: 'user-service', imports: ['database', 'auth'] },
        { name: 'auth', imports: ['user-service', 'crypto'] },
        { name: 'database', imports: [] }
      ],
      circularDeps: [
        'user-service → auth → user-service'
      ]
    },
    'test-engineer': {
      coverageReport: {
        global: { statements: 62, branches: 55, functions: 68, lines: 62 },
        files: [
          { path: 'src/auth.ts', statements: 45, branches: 40, functions: 50, lines: 45 }
        ]
      },
      testFiles: ['tests/auth.test.ts', 'tests/user.test.ts']
    },
    'security': {
      files: [
        {
          path: 'src/routes/admin.ts',
          content: `
app.get('/api/admin/users', async (req, res) => {
  const users = await db.users.findAll();
  res.json(users);
});
          `.trim()
        }
      ],
      endpoints: [
        { path: '/api/admin/users', method: 'GET', auth: false }
      ]
    }
  };

  return contexts[agentName] || { note: 'No mock context defined for this agent' };
}

function buildPrompt(template, context) {
  return `
You are a specialized code analysis agent. Follow the instructions below EXACTLY.

${template}

---

## TASK: ANALYZE THE FOLLOWING CODE

${JSON.stringify(context, null, 2)}

---

## INSTRUCTIONS

1. Read the prompt template above carefully
2. Analyze the code/context provided
3. Return ONLY a valid JSON object following the exact "Output Format" structure defined above
4. Do NOT add any explanation or markdown - ONLY the JSON object
5. All fields must be present (use empty arrays [] or objects {} if no data)

BEGIN YOUR JSON RESPONSE NOW:
  `.trim();
}

// Main execution
if (require.main === module) {
  const agentName = process.argv[2];

  if (!agentName) {
    log('Usage: node test/run-single-agent.js <agent-name>', 'yellow');
    log('\nAvailable agents:', 'cyan');
    log('  - type-guardian', 'blue');
    log('  - architect', 'blue');
    log('  - test-engineer', 'blue');
    log('  - security', 'blue');
    log('  - db-schema', 'blue');
    log('  - perf-tuner', 'blue');
    log('  - docs-wiki', 'blue');
    log('  - rust-bridge', 'blue');
    process.exit(1);
  }

  runAgent(agentName).catch(error => {
    log(`Fatal error: ${error.message}`, 'red');
    console.error(error);
    process.exit(1);
  });
}

module.exports = { runAgent, createMockContext, buildPrompt };