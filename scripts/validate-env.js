#!/usr/bin/env node

/**
 * Environment Validation Script for Agent Orchestrator
 * Tests all environment variables and service connections
 */

require('dotenv').config();
const https = require('https');
const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function colorize(text, color) {
  return `${colors[color]}${text}${colors.reset}`;
}

// Validation results
const results = {
  required: [],
  optional: [],
  connections: [],
  warnings: [],
  errors: []
};

// Required environment variables
const requiredVars = [
  {
    name: 'PLANE_API_KEY',
    description: 'Plane API token for project management',
    pattern: /^plane_api_/,
    sensitive: true
  },
  {
    name: 'PLANE_WORKSPACE_SLUG',
    description: 'Plane workspace identifier',
    pattern: /^[a-z0-9-]+$/,
    sensitive: false
  },
  {
    name: 'GITHUB_TOKEN',
    description: 'GitHub Personal Access Token',
    pattern: /^ghp_/,
    sensitive: true
  },
  {
    name: 'GITHUB_OWNER',
    description: 'GitHub repository owner',
    pattern: /^[a-zA-Z0-9-]+$/,
    sensitive: false
  },
  {
    name: 'GITHUB_REPO',
    description: 'GitHub repository name',
    pattern: /^[a-zA-Z0-9-_]+$/,
    sensitive: false
  },
  {
    name: 'ANTHROPIC_API_KEY',
    description: 'Anthropic API key for Claude',
    pattern: /^sk-ant-/,
    sensitive: true
  }
];

// Optional environment variables
const optionalVars = [
  {
    name: 'SLACK_WEBHOOK_URL',
    description: 'Slack webhook for notifications',
    pattern: /^https:\/\/hooks\.slack\.com/,
    sensitive: true
  },
  {
    name: 'SNYK_TOKEN',
    description: 'Snyk token for security scanning',
    sensitive: true
  },
  {
    name: 'LOG_LEVEL',
    description: 'Application log level',
    values: ['error', 'warn', 'info', 'debug'],
    default: 'info'
  }
];

// Helper functions
function makeRequest(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: 'GET',
      headers: {
        'User-Agent': 'Agent-Orchestrator-Validator/1.0',
        ...headers
      },
      timeout: 10000
    };

    const protocol = urlObj.protocol === 'https:' ? https : http;

    const req = protocol.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data
        });
      });
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    req.end();
  });
}

function execCommand(command, args = []) {
  return new Promise((resolve, reject) => {
    const proc = spawn(command, args, {
      stdio: 'pipe',
      timeout: 30000
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', data => stdout += data);
    proc.stderr.on('data', data => stderr += data);

    proc.on('close', code => {
      resolve({ code, stdout, stderr });
    });

    proc.on('error', reject);
  });
}

function maskSensitive(value) {
  if (!value || value.length < 8) return value;
  return value.substring(0, 4) + '*'.repeat(Math.max(0, value.length - 8)) + value.substring(value.length - 4);
}

// Validation functions
async function validateRequiredVars() {
  console.log(colorize('\n🔍 Validating Required Environment Variables', 'cyan'));
  console.log('='.repeat(50));

  for (const varConfig of requiredVars) {
    const value = process.env[varConfig.name];
    const result = {
      name: varConfig.name,
      description: varConfig.description,
      status: 'fail',
      message: '',
      value: value ? (varConfig.sensitive ? maskSensitive(value) : value) : undefined
    };

    if (!value) {
      result.message = 'Missing required environment variable';
      results.errors.push(`${varConfig.name} is required but not set`);
    } else if (varConfig.pattern && !varConfig.pattern.test(value)) {
      result.message = 'Invalid format';
      results.errors.push(`${varConfig.name} has invalid format`);
    } else {
      result.status = 'pass';
      result.message = 'Valid';
    }

    results.required.push(result);

    const statusIcon = result.status === 'pass' ? '✅' : '❌';
    const valueDisplay = result.value || 'Not set';
    console.log(`${statusIcon} ${varConfig.name}: ${valueDisplay} - ${result.message}`);
  }
}

async function validateOptionalVars() {
  console.log(colorize('\n🔧 Validating Optional Environment Variables', 'yellow'));
  console.log('='.repeat(50));

  for (const varConfig of optionalVars) {
    const value = process.env[varConfig.name];
    const result = {
      name: varConfig.name,
      description: varConfig.description,
      status: 'skip',
      message: '',
      value: value ? (varConfig.sensitive ? maskSensitive(value) : value) : undefined
    };

    if (!value) {
      result.message = `Optional (default: ${varConfig.default || 'none'})`;
    } else if (varConfig.pattern && !varConfig.pattern.test(value)) {
      result.status = 'warn';
      result.message = 'Invalid format';
      results.warnings.push(`${varConfig.name} has invalid format`);
    } else if (varConfig.values && !varConfig.values.includes(value)) {
      result.status = 'warn';
      result.message = `Invalid value. Expected: ${varConfig.values.join(', ')}`;
      results.warnings.push(`${varConfig.name} has invalid value`);
    } else {
      result.status = 'pass';
      result.message = 'Valid';
    }

    results.optional.push(result);

    const statusIcon = result.status === 'pass' ? '✅' :
                      result.status === 'warn' ? '⚠️' : '⏭️';
    const valueDisplay = result.value || 'Not set';
    console.log(`${statusIcon} ${varConfig.name}: ${valueDisplay} - ${result.message}`);
  }
}

async function testPlaneConnection() {
  const apiKey = process.env.PLANE_API_KEY;
  const workspace = process.env.PLANE_WORKSPACE_SLUG;
  const apiHost = process.env.PLANE_API_HOST_URL || 'https://api.plane.so';

  if (!apiKey || !workspace) {
    return {
      service: 'Plane',
      status: 'skip',
      message: 'Missing required configuration'
    };
  }

  try {
    const response = await makeRequest(`${apiHost}/api/v1/users/me/`, {
      'Authorization': `Bearer ${apiKey}`
    });

    if (response.statusCode === 200) {
      const user = JSON.parse(response.body);
      return {
        service: 'Plane',
        status: 'pass',
        message: `Connected as ${user.email || user.username || 'user'}`
      };
    } else {
      return {
        service: 'Plane',
        status: 'fail',
        message: `HTTP ${response.statusCode}: ${response.body}`
      };
    }
  } catch (error) {
    return {
      service: 'Plane',
      status: 'fail',
      message: error.message
    };
  }
}

async function testGitHubConnection() {
  const token = process.env.GITHUB_TOKEN;
  const owner = process.env.GITHUB_OWNER;
  const repo = process.env.GITHUB_REPO;

  if (!token || !owner || !repo) {
    return {
      service: 'GitHub',
      status: 'skip',
      message: 'Missing required configuration'
    };
  }

  try {
    // Test user authentication
    const userResponse = await makeRequest('https://api.github.com/user', {
      'Authorization': `token ${token}`,
      'Accept': 'application/vnd.github.v3+json'
    });

    if (userResponse.statusCode !== 200) {
      return {
        service: 'GitHub',
        status: 'fail',
        message: `Authentication failed: HTTP ${userResponse.statusCode}`
      };
    }

    // Test repository access
    const repoResponse = await makeRequest(`https://api.github.com/repos/${owner}/${repo}`, {
      'Authorization': `token ${token}`,
      'Accept': 'application/vnd.github.v3+json'
    });

    if (repoResponse.statusCode === 200) {
      const repoData = JSON.parse(repoResponse.body);
      return {
        service: 'GitHub',
        status: 'pass',
        message: `Repository access confirmed: ${repoData.full_name}`
      };
    } else if (repoResponse.statusCode === 404) {
      return {
        service: 'GitHub',
        status: 'warn',
        message: 'Repository not found or no access'
      };
    } else {
      return {
        service: 'GitHub',
        status: 'fail',
        message: `Repository access failed: HTTP ${repoResponse.statusCode}`
      };
    }
  } catch (error) {
    return {
      service: 'GitHub',
      status: 'fail',
      message: error.message
    };
  }
}

async function testClaudeConnection() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const claudePath = process.env.CLAUDE_CODE_PATH || 'claude-code';

  if (!apiKey) {
    return {
      service: 'Claude/Anthropic',
      status: 'skip',
      message: 'Missing API key'
    };
  }

  try {
    // Test Claude Code CLI
    const result = await execCommand(claudePath, ['--version']);

    if (result.code === 0) {
      return {
        service: 'Claude/Anthropic',
        status: 'pass',
        message: `Claude Code CLI available: ${result.stdout.trim()}`
      };
    } else {
      return {
        service: 'Claude/Anthropic',
        status: 'warn',
        message: 'API key present but CLI not found'
      };
    }
  } catch (error) {
    return {
      service: 'Claude/Anthropic',
      status: 'warn',
      message: 'API key present but CLI not accessible'
    };
  }
}

async function testMCPServers() {
  const services = ['plane-mcp-server', 'serena'];
  const mcpResults = [];

  for (const service of services) {
    try {
      const result = await execCommand('uvx', ['--help']);
      if (result.code === 0) {
        mcpResults.push({
          service: `${service} (uvx)`,
          status: 'pass',
          message: 'uvx available for MCP server management'
        });
      } else {
        mcpResults.push({
          service: `${service} (uvx)`,
          status: 'warn',
          message: 'uvx not found - install with: curl -LsSf https://astral.sh/uv/install.sh | sh'
        });
      }
      break; // Only test uvx once
    } catch (error) {
      mcpResults.push({
        service: 'MCP Servers',
        status: 'warn',
        message: 'uvx not found - MCP servers may not be available'
      });
      break;
    }
  }

  return mcpResults;
}

async function testConnections() {
  console.log(colorize('\n🌐 Testing Service Connections', 'magenta'));
  console.log('='.repeat(50));

  const tests = [
    testPlaneConnection(),
    testGitHubConnection(),
    testClaudeConnection(),
    testMCPServers()
  ];

  const connectionResults = await Promise.all(tests);

  // Flatten MCP results
  const flatResults = connectionResults.flat();

  for (const result of flatResults) {
    results.connections.push(result);

    const statusIcon = result.status === 'pass' ? '✅' :
                      result.status === 'warn' ? '⚠️' :
                      result.status === 'skip' ? '⏭️' : '❌';

    console.log(`${statusIcon} ${result.service}: ${result.message}`);

    if (result.status === 'fail') {
      results.errors.push(`${result.service} connection failed: ${result.message}`);
    } else if (result.status === 'warn') {
      results.warnings.push(`${result.service}: ${result.message}`);
    }
  }
}

async function checkFileStructure() {
  console.log(colorize('\n📁 Checking File Structure', 'blue'));
  console.log('='.repeat(50));

  const requiredPaths = [
    '.orchestrator',
    '.orchestrator/prompts',
    '.orchestrator/plane-config.yml',
    '.orchestrator/mcp-servers.json',
    '.orchestrator/automation-rules.json',
    'src/plane/PlaneBoardManager.ts',
    'src/github/GitHubSyncService.ts',
    'package.json'
  ];

  for (const filePath of requiredPaths) {
    const fullPath = path.join(process.cwd(), filePath);
    const exists = fs.existsSync(fullPath);
    const isDirectory = exists && fs.statSync(fullPath).isDirectory();

    const statusIcon = exists ? '✅' : '❌';
    const typeIndicator = isDirectory ? '(directory)' : '(file)';

    console.log(`${statusIcon} ${filePath} ${typeIndicator}`);

    if (!exists) {
      results.errors.push(`Missing required path: ${filePath}`);
    }
  }
}

function printSummary() {
  console.log(colorize('\n📊 Validation Summary', 'bright'));
  console.log('='.repeat(50));

  const totalRequired = results.required.length;
  const passedRequired = results.required.filter(r => r.status === 'pass').length;
  const totalConnections = results.connections.length;
  const passedConnections = results.connections.filter(r => r.status === 'pass').length;

  console.log(`Required Variables: ${colorize(`${passedRequired}/${totalRequired}`, passedRequired === totalRequired ? 'green' : 'red')}`);
  console.log(`Service Connections: ${colorize(`${passedConnections}/${totalConnections}`, passedConnections === totalConnections ? 'green' : 'yellow')}`);
  console.log(`Warnings: ${colorize(results.warnings.length.toString(), results.warnings.length === 0 ? 'green' : 'yellow')}`);
  console.log(`Errors: ${colorize(results.errors.length.toString(), results.errors.length === 0 ? 'green' : 'red')}`);

  if (results.warnings.length > 0) {
    console.log(colorize('\n⚠️  Warnings:', 'yellow'));
    results.warnings.forEach(warning => console.log(`   ${warning}`));
  }

  if (results.errors.length > 0) {
    console.log(colorize('\n❌ Errors:', 'red'));
    results.errors.forEach(error => console.log(`   ${error}`));
  }

  console.log('\n' + '='.repeat(50));

  if (results.errors.length === 0) {
    console.log(colorize('🎉 Environment validation passed!', 'green'));
    console.log('\nNext steps:');
    console.log('1. npm install');
    console.log('2. npm run setup-mcp');
    console.log('3. npm start');
  } else {
    console.log(colorize('❌ Environment validation failed!', 'red'));
    console.log('\nPlease fix the errors above and run validation again.');
    console.log('For help, see: Docs/environment-setup.md');
  }
}

async function main() {
  console.log(colorize('🚀 Agent Orchestrator Environment Validation', 'bright'));
  console.log('='.repeat(50));

  try {
    await validateRequiredVars();
    await validateOptionalVars();
    await testConnections();
    await checkFileStructure();
    printSummary();

    // Exit with appropriate code
    process.exit(results.errors.length > 0 ? 1 : 0);
  } catch (error) {
    console.error(colorize(`\n💥 Validation failed with error: ${error.message}`, 'red'));
    process.exit(1);
  }
}

// Handle interrupts gracefully
process.on('SIGINT', () => {
  console.log(colorize('\n\n👋 Validation interrupted', 'yellow'));
  process.exit(130);
});

main();