# Environment Setup Guide

## Overview

This guide helps you configure the Agent Orchestrator environment variables for proper integration with Plane, GitHub, and AI services.

## Quick Start

### Option 1: Interactive Setup (Recommended)
```bash
node scripts/setup-env.js
```

### Option 2: Manual Setup
```bash
cp .env.example .env
# Edit .env with your values
```

### Option 3: Copy and Paste Template
```bash
# Copy the template below and save as .env
```

## Required Services Setup

### 1. Plane.so Account Setup

1. **Create Account**: Go to [Plane.so](https://plane.so) and create an account
2. **Create Workspace**: Set up your workspace (note the slug in URL)
3. **Generate API Token**:
   - Go to Profile Settings → API Tokens
   - Click "Generate New Token"
   - Copy the token (starts with `plane_api_`)
   - Set permissions: Read/Write for Projects, Issues, Cycles

**Environment Variables:**
```bash
PLANE_API_KEY=plane_api_your-token-here
PLANE_WORKSPACE_SLUG=your-workspace-slug
PLANE_API_HOST_URL=https://api.plane.so
```

### 2. GitHub Personal Access Token

1. **Go to GitHub Settings**: [https://github.com/settings/tokens/new](https://github.com/settings/tokens/new)
2. **Set Token Name**: "Agent Orchestrator"
3. **Select Scopes**:
   - ✅ `repo` (Full control of private repositories)
   - ✅ `read:org` (Read org and team membership)
   - ✅ `read:user` (Read user profile data)
   - ✅ `project` (Read and write project data)
4. **Generate Token**: Copy the token (starts with `ghp_`)

**Environment Variables:**
```bash
GITHUB_TOKEN=ghp_your-token-here
GITHUB_OWNER=your-username
GITHUB_REPO=Agent-Ochestrator
```

### 3. Anthropic API Key (Claude)

1. **Get API Key**: Go to [Anthropic Console](https://console.anthropic.com/)
2. **Create Key**: Generate new API key
3. **Copy Key**: Starts with `sk-ant-`

**Environment Variables:**
```bash
ANTHROPIC_API_KEY=sk-ant-your-api-key
```

### 4. Install Required Tools

```bash
# Install Claude Code CLI
npm install -g @anthropic-ai/claude-code

# Install uvx for MCP servers
curl -LsSf https://astral.sh/uv/install.sh | sh
# or on Windows: powershell -c "irm https://astral.sh/uv/install.ps1 | iex"

# Install Plane MCP
uvx --from git+https://github.com/makeplane/plane-mcp-server plane-mcp-server

# Install Serena MCP
uvx --from git+https://github.com/oraios/serena serena
```

## Environment Variables Reference

### 🔧 Core Configuration

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `PLANE_API_KEY` | ✅ | Plane API token | `plane_api_abc123...` |
| `PLANE_WORKSPACE_SLUG` | ✅ | Workspace identifier | `my-company` |
| `GITHUB_TOKEN` | ✅ | GitHub PAT | `ghp_abc123...` |
| `GITHUB_OWNER` | ✅ | Repository owner | `lehine87` |
| `GITHUB_REPO` | ✅ | Repository name | `Agent-Ochestrator` |
| `ANTHROPIC_API_KEY` | ✅ | Claude API key | `sk-ant-abc123...` |

### ⚙️ Project Settings

| Variable | Default | Description |
|----------|---------|-------------|
| `PROJECT_NAME` | `Agent-Orchestrator` | Project display name |
| `PROJECT_ROOT` | `./` | Project root directory |
| `MIN_COVERAGE_GLOBAL` | `70` | Global test coverage threshold (%) |
| `MIN_COVERAGE_CORE` | `85` | Core module coverage threshold (%) |
| `MAX_TYPE_ERRORS` | `0` | Maximum allowed TypeScript errors |

### 🔔 Optional Integrations

| Variable | Description | Example |
|----------|-------------|---------|
| `SLACK_WEBHOOK_URL` | Slack notifications | `https://hooks.slack.com/...` |
| `DISCORD_WEBHOOK_URL` | Discord notifications | `https://discord.com/api/webhooks/...` |
| `SNYK_TOKEN` | Security scanning | `snyk_token_abc123` |

### 🚀 Advanced Settings

| Variable | Default | Description |
|----------|---------|-------------|
| `LOG_LEVEL` | `info` | Logging level (error, warn, info, debug) |
| `ORCHESTRATOR_MAX_ITERATIONS` | `3` | Max refinement iterations |
| `AGENT_TIMEOUT` | `120000` | Agent timeout (ms) |
| `ENABLE_AUTO_MERGE` | `false` | Enable automatic PR merging |
| `DRY_RUN` | `false` | Test mode without changes |

## Configuration Examples

### Minimal Configuration (.env)
```bash
# Required only
PLANE_API_KEY=plane_api_your-token
PLANE_WORKSPACE_SLUG=your-workspace
GITHUB_TOKEN=ghp_your-token
GITHUB_OWNER=lehine87
GITHUB_REPO=Agent-Ochestrator
ANTHROPIC_API_KEY=sk-ant-your-key
```

### Full Configuration (.env)
```bash
# Core settings
PLANE_API_KEY=plane_api_your-token
PLANE_WORKSPACE_SLUG=your-workspace
PLANE_API_HOST_URL=https://api.plane.so

GITHUB_TOKEN=ghp_your-token
GITHUB_OWNER=lehine87
GITHUB_REPO=Agent-Ochestrator

ANTHROPIC_API_KEY=sk-ant-your-key

# Project settings
PROJECT_NAME=Agent-Orchestrator
PROJECT_ROOT=/Project/Ochestrator
MIN_COVERAGE_GLOBAL=70
MIN_COVERAGE_CORE=85

# Optional notifications
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/WEBHOOK
# DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/YOUR/WEBHOOK

# Development settings
NODE_ENV=development
LOG_LEVEL=info
DEBUG=orchestrator:*
DRY_RUN=false

# Feature flags
ENABLE_PLANE_INTEGRATION=true
ENABLE_GITHUB_SYNC=true
ENABLE_AUTO_MERGE=false
ENABLE_CONFLICT_RESOLUTION=true
```

### Development Configuration (.env.development)
```bash
# Development overrides
NODE_ENV=development
LOG_LEVEL=debug
DEBUG=*
DRY_RUN=true
VERBOSE=true

# Test database
DATABASE_URL=postgresql://localhost:5432/orchestrator_dev

# Reduced timeouts for faster feedback
AGENT_TIMEOUT=60000
MCP_TIMEOUT=15000

# Development features
HOT_RELOAD=true
WATCH_MODE=true
```

### Production Configuration (.env.production)
```bash
# Production overrides
NODE_ENV=production
LOG_LEVEL=warn
DRY_RUN=false

# Production database
DATABASE_URL=postgresql://prod-host:5432/orchestrator

# Production timeouts
AGENT_TIMEOUT=300000
MCP_TIMEOUT=60000

# Production features
ENABLE_METRICS=true
PROMETHEUS_ENABLED=true
CACHE_ENABLED=true
```

## Validation

### Environment Validation Script
```bash
# Validate your configuration
npm run validate-env

# Or manually:
node scripts/validate-env.js
```

### Manual Validation

1. **Test Plane Connection**:
   ```bash
   curl -H "Authorization: Bearer $PLANE_API_KEY" \
        "$PLANE_API_HOST_URL/api/v1/users/me/"
   ```

2. **Test GitHub Connection**:
   ```bash
   curl -H "Authorization: token $GITHUB_TOKEN" \
        "https://api.github.com/user"
   ```

3. **Test Claude Connection**:
   ```bash
   claude-code --version
   ```

## Troubleshooting

### Common Issues

#### 1. Plane API Key Invalid
**Error**: `401 Unauthorized`
**Solution**:
- Regenerate API token in Plane
- Check workspace slug is correct
- Ensure token has proper permissions

#### 2. GitHub Rate Limiting
**Error**: `403 rate limit exceeded`
**Solution**:
- Check token scopes include required permissions
- Wait for rate limit reset
- Increase polling intervals

#### 3. MCP Connection Failed
**Error**: `ECONNREFUSED`
**Solution**:
```bash
# Check MCP server status
ps aux | grep mcp

# Restart MCP servers
killall plane-mcp-server
uvx --from git+https://github.com/makeplane/plane-mcp-server plane-mcp-server start
```

#### 4. Claude Code CLI Not Found
**Error**: `Command not found: claude-code`
**Solution**:
```bash
# Install globally
npm install -g @anthropic-ai/claude-code

# Or set custom path
export CLAUDE_CODE_PATH=/custom/path/to/claude-code
```

### Environment-Specific Issues

#### Windows Users
- Use double quotes for paths with spaces
- Use forward slashes in paths
- Set `NODE_ENV=development` explicitly

#### macOS/Linux Users
- Check file permissions for script execution
- Use `export` for temporary environment variables
- Check PATH includes npm global binaries

## Security Best Practices

### 1. Protect Secrets
```bash
# Never commit .env files
echo ".env*" >> .gitignore

# Use different .env files for different environments
.env.development
.env.staging
.env.production
```

### 2. Rotate Keys Regularly
- Plane API tokens: Every 90 days
- GitHub tokens: Every 90 days
- Anthropic keys: Every 180 days

### 3. Limit Token Permissions
- Use minimum required scopes
- Create service-specific tokens
- Monitor token usage

### 4. Use Environment-Specific Values
```bash
# Development
GITHUB_REPO=Agent-Ochestrator-dev
PLANE_WORKSPACE_SLUG=dev-workspace

# Production
GITHUB_REPO=Agent-Ochestrator
PLANE_WORKSPACE_SLUG=prod-workspace
```

## Next Steps

After setting up your environment:

1. **Validate Configuration**: `npm run validate-env`
2. **Install Dependencies**: `npm install`
3. **Initialize MCP Servers**: `npm run setup-mcp`
4. **Run Initial Test**: `npm run test-connection`
5. **Start Orchestrator**: `npm start`

## Support

- **Documentation Issues**: Open issue in GitHub
- **Configuration Help**: Check logs in `.orchestrator/logs/`
- **API Issues**: Check service status pages
  - Plane: [status.plane.so](https://status.plane.so)
  - GitHub: [status.github.com](https://status.github.com)
  - Anthropic: [status.anthropic.com](https://status.anthropic.com)