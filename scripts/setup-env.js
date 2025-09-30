#!/usr/bin/env node

/**
 * Environment Setup Script for Agent Orchestrator
 * This script helps you configure your .env file interactively
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Configuration sections
const configSections = {
  plane: {
    title: '🔧 Plane Configuration',
    description: 'Configure Plane.so integration for project management',
    fields: [
      {
        key: 'PLANE_API_KEY',
        prompt: 'Enter your Plane API key (from Profile Settings -> API Tokens)',
        required: true,
        type: 'secret'
      },
      {
        key: 'PLANE_WORKSPACE_SLUG',
        prompt: 'Enter your Plane workspace slug (found in URL)',
        required: true,
        type: 'text'
      },
      {
        key: 'PLANE_API_HOST_URL',
        prompt: 'Plane API host URL',
        default: 'https://api.plane.so',
        required: false,
        type: 'url'
      }
    ]
  },
  github: {
    title: '🐙 GitHub Configuration',
    description: 'Configure GitHub integration for repository monitoring',
    fields: [
      {
        key: 'GITHUB_TOKEN',
        prompt: 'Enter your GitHub Personal Access Token (repo, read:org permissions)',
        required: true,
        type: 'secret'
      },
      {
        key: 'GITHUB_OWNER',
        prompt: 'GitHub username/organization',
        default: 'lehine87',
        required: true,
        type: 'text'
      },
      {
        key: 'GITHUB_REPO',
        prompt: 'Repository name',
        default: 'Agent-Ochestrator',
        required: true,
        type: 'text'
      }
    ]
  },
  claude: {
    title: '🤖 Claude/AI Configuration',
    description: 'Configure AI services',
    fields: [
      {
        key: 'ANTHROPIC_API_KEY',
        prompt: 'Enter your Anthropic API key (for Claude)',
        required: true,
        type: 'secret'
      },
      {
        key: 'CLAUDE_CODE_PATH',
        prompt: 'Path to Claude Code CLI (leave empty if in PATH)',
        required: false,
        type: 'path'
      }
    ]
  },
  project: {
    title: '📦 Project Settings',
    description: 'Configure project-specific settings',
    fields: [
      {
        key: 'PROJECT_NAME',
        prompt: 'Project name',
        default: 'Agent-Orchestrator',
        required: true,
        type: 'text'
      },
      {
        key: 'PROJECT_ROOT',
        prompt: 'Project root path',
        default: process.cwd(),
        required: true,
        type: 'path'
      },
      {
        key: 'MIN_COVERAGE_GLOBAL',
        prompt: 'Minimum global test coverage (%)',
        default: '70',
        required: false,
        type: 'number'
      },
      {
        key: 'MIN_COVERAGE_CORE',
        prompt: 'Minimum core module coverage (%)',
        default: '85',
        required: false,
        type: 'number'
      }
    ]
  },
  optional: {
    title: '🔔 Optional Integrations',
    description: 'Configure optional services (can be skipped)',
    fields: [
      {
        key: 'SLACK_WEBHOOK_URL',
        prompt: 'Slack webhook URL for notifications (optional)',
        required: false,
        type: 'url'
      },
      {
        key: 'SNYK_TOKEN',
        prompt: 'Snyk token for security scanning (optional)',
        required: false,
        type: 'secret'
      }
    ]
  }
};

// Helper functions
function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

function validateRequired(value, field) {
  if (field.required && (!value || value.trim() === '')) {
    return `${field.key} is required`;
  }
  return null;
}

function validateType(value, field) {
  if (!value) return null;

  switch (field.type) {
    case 'url':
      try {
        new URL(value);
        return null;
      } catch {
        return `${field.key} must be a valid URL`;
      }

    case 'number':
      if (isNaN(parseInt(value))) {
        return `${field.key} must be a number`;
      }
      return null;

    case 'path':
      if (value.includes(' ') && !value.startsWith('"')) {
        return `${field.key} with spaces should be quoted`;
      }
      return null;

    default:
      return null;
  }
}

function maskSecret(value) {
  if (!value || value.length < 8) return value;
  return value.substring(0, 4) + '*'.repeat(value.length - 8) + value.substring(value.length - 4);
}

async function setupSection(sectionKey, section) {
  console.log(`\n${section.title}`);
  console.log('='.repeat(section.title.length));
  console.log(section.description);
  console.log('');

  const config = {};

  for (const field of section.fields) {
    let value = '';
    let isValid = false;

    while (!isValid) {
      const defaultText = field.default ? ` [default: ${field.default}]` : '';
      const requiredText = field.required ? ' (required)' : ' (optional)';
      const prompt = `${field.prompt}${defaultText}${requiredText}: `;

      value = await question(prompt);

      if (!value && field.default) {
        value = field.default;
      }

      const requiredError = validateRequired(value, field);
      if (requiredError) {
        console.log(`❌ ${requiredError}`);
        continue;
      }

      const typeError = validateType(value, field);
      if (typeError) {
        console.log(`❌ ${typeError}`);
        continue;
      }

      if (value) {
        config[field.key] = value;
        const displayValue = field.type === 'secret' ? maskSecret(value) : value;
        console.log(`✅ ${field.key}: ${displayValue}`);
      } else {
        console.log(`⏭️  ${field.key}: (skipped)`);
      }

      isValid = true;
    }
  }

  return config;
}

async function confirmConfiguration(allConfig) {
  console.log('\n📋 Configuration Summary');
  console.log('========================');

  Object.entries(allConfig).forEach(([key, value]) => {
    const isSecret = key.includes('TOKEN') || key.includes('KEY') || key.includes('WEBHOOK');
    const displayValue = isSecret ? maskSecret(value) : value;
    console.log(`${key}: ${displayValue}`);
  });

  console.log('');
  const confirm = await question('Do you want to save this configuration? (y/N): ');
  return confirm.toLowerCase() === 'y' || confirm.toLowerCase() === 'yes';
}

function generateEnvFile(config) {
  const envPath = path.join(process.cwd(), '.env');
  const examplePath = path.join(process.cwd(), '.env.example');

  // Read the example file to preserve comments and structure
  let envContent = '';
  if (fs.existsSync(examplePath)) {
    envContent = fs.readFileSync(examplePath, 'utf8');
  }

  // Replace values in the content
  Object.entries(config).forEach(([key, value]) => {
    const regex = new RegExp(`^${key}=.*$`, 'm');
    const replacement = `${key}=${value}`;

    if (envContent.match(regex)) {
      envContent = envContent.replace(regex, replacement);
    } else {
      envContent += `\n${replacement}`;
    }
  });

  fs.writeFileSync(envPath, envContent);
  console.log(`\n✅ Configuration saved to ${envPath}`);
}

async function checkExistingEnv() {
  const envPath = path.join(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    console.log('⚠️  .env file already exists!');
    const confirm = await question('Do you want to overwrite it? (y/N): ');
    if (!(confirm.toLowerCase() === 'y' || confirm.toLowerCase() === 'yes')) {
      console.log('Setup cancelled.');
      return false;
    }
  }
  return true;
}

async function main() {
  console.log('🚀 Agent Orchestrator Environment Setup');
  console.log('=====================================');
  console.log('This script will help you configure your environment variables.\n');

  // Check if we should proceed
  const shouldProceed = await checkExistingEnv();
  if (!shouldProceed) {
    rl.close();
    return;
  }

  let allConfig = {};

  // Setup each section
  for (const [sectionKey, section] of Object.entries(configSections)) {
    const sectionConfig = await setupSection(sectionKey, section);
    allConfig = { ...allConfig, ...sectionConfig };
  }

  // Confirm and save
  const confirmed = await confirmConfiguration(allConfig);
  if (confirmed) {
    generateEnvFile(allConfig);

    console.log('\n🎉 Setup complete!');
    console.log('\nNext steps:');
    console.log('1. Review your .env file');
    console.log('2. Run: npm install');
    console.log('3. Run: npm run validate-env');
    console.log('4. Start the orchestrator: npm run start');
  } else {
    console.log('\n❌ Setup cancelled.');
  }

  rl.close();
}

// Handle interrupts gracefully
process.on('SIGINT', () => {
  console.log('\n\n👋 Setup interrupted. Goodbye!');
  rl.close();
  process.exit(0);
});

// Run the setup
main().catch(console.error);