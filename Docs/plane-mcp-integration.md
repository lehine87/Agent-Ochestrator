# Plane MCP Integration Guide

## Overview

This guide documents the integration of Plane MCP (Model Context Protocol) into the orchestration system, transforming static markdown-based project management into a dynamic, automated project tracking system.

## Architecture

### Components

1. **Plane MCP Server** - Provides API access to Plane project management
2. **GitHub GraphQL MCP** - Monitors repository activity
3. **PlaneBoardManager** - TypeScript class managing Plane interactions
4. **GitHubSyncService** - Synchronizes GitHub events with Plane
5. **Automation Rules** - Event-driven automation configuration

### Data Flow

```
Git Push → GitHub GraphQL MCP → GitHubSyncService
    ↓                                    ↓
Repository Events              Extract Metadata
    ↓                                    ↓
                 PlaneBoardManager
                         ↓
                 Update Plane Board
                         ↓
                 Trigger Sub-Agents
```

## Installation

### Prerequisites

1. Node.js 16+ and npm/pnpm
2. Plane workspace account
3. GitHub repository with admin access
4. Claude/Codex CLI configured

### Step 1: Install MCP Servers

```bash
# Install Plane MCP server
uvx --from git+https://github.com/makeplane/plane-mcp-server plane-mcp-server

# Install GitHub GraphQL MCP (if using Node.js version)
npm install github-graphql-mcp-server

# Install Serena MCP for code operations
uvx --from git+https://github.com/oraios/serena serena project index
```

### Step 2: Configure Environment Variables

Create `.env` file in project root:

```bash
# Plane Configuration
PLANE_API_KEY=your-plane-api-key
PLANE_WORKSPACE_SLUG=your-workspace-slug
PLANE_API_HOST_URL=https://api.plane.so

# GitHub Configuration
GITHUB_TOKEN=your-github-personal-access-token
GITHUB_OWNER=your-github-username
GITHUB_REPO=your-repo-name

# Optional: Slack Integration
SLACK_WEBHOOK_URL=your-slack-webhook-url
```

### Step 3: Initialize Configuration

```bash
# Create orchestrator directory structure
mkdir -p .orchestrator/{agents,logs}

# Configuration files are already created:
# - .orchestrator/plane-config.yml
# - .orchestrator/mcp-servers.json
# - .orchestrator/automation-rules.json
```

### Step 4: Start MCP Servers

For Claude Code integration:
```bash
claude mcp add plane -- uvx --from git+https://github.com/makeplane/plane-mcp-server \
  plane-mcp-server start --context ide-assistant
```

For Codex CLI integration:
```bash
# Add to ~/.codex/config.toml
[mcp_servers.plane]
command = "uvx"
args = ["--from", "git+https://github.com/makeplane/plane-mcp-server", "plane-mcp-server", "start"]
```

## Configuration

### Plane Workspace Setup

1. **Create Project**
   - Name: "Code Orchestration Pipeline"
   - Identifier: "ORCH"
   - Description: Set in config

2. **Configure Issue Types**
   - Requirement
   - Sub-Agent Task
   - Validation Error
   - Conflict
   - Improvement

3. **Set Up Workflow States**
   - Todo → Analyzing → Implementing → Validating → Review → Done/Failed

4. **Create Labels** (auto-created by system)
   - Agent labels: architect, type-safety, testing, security, etc.
   - Priority labels: P1-blocking, P2-core, P3-recommended
   - Status labels: validated, needs-attention, auto-generated

### Automation Rules

The system uses `automation-rules.json` to define:

- **Git Event Triggers**: Push, PR events
- **Orchestrator Event Triggers**: Validation failures, conflicts
- **Plane Event Triggers**: Issue creation, sprint management
- **Scheduled Triggers**: Daily standups, weekly metrics

## Usage

### Basic Operations

#### 1. Initialize the System

```typescript
import { PlaneBoardManager } from './src/plane/PlaneBoardManager';
import { GitHubSyncService } from './src/github/GitHubSyncService';

// Initialize Plane manager
const planeManager = new PlaneBoardManager();
await planeManager.initialize();

// Initialize GitHub sync
const githubSync = new GitHubSyncService(
  { owner: 'user', repo: 'repo', token: 'token' },
  planeManager
);
await githubSync.initialize();
```

#### 2. Create Requirements

```typescript
// Create a new requirement issue
const issueId = await planeManager.createRequirementIssue({
  title: 'Implement user authentication',
  description: 'Add JWT-based auth system',
  priority: 'high'
});
```

#### 3. Track Sub-Agent Work

```typescript
// Create task for specific sub-agent
const taskId = await planeManager.createSubAgentTask('type-guardian');

// Update when agent completes
await planeManager.updateIssueState(taskId, 'done');
```

#### 4. Handle Validation Results

```typescript
// Process validation results
await planeManager.processValidationResults({
  passed: false,
  errors: ['Type error in auth.ts:42'],
  warnings: ['Unused variable'],
  metrics: { coverage: 75, typeErrors: 1 }
});
```

### Automated Workflows

#### Standard Development Flow

1. **Requirement Creation**
   - User or agent creates requirement in Plane
   - System auto-assigns to appropriate agents

2. **Agent Execution**
   - Each agent gets dedicated task
   - Progress tracked in real-time
   - Results synchronized to board

3. **Validation & Refinement**
   - Validation errors create new issues
   - Refinement loop tracked visually
   - Conflicts escalated automatically

4. **Completion**
   - PR merge triggers state updates
   - Issues auto-closed on success
   - Metrics calculated and stored

#### Git-Plane Synchronization

- **Commit with issue reference**: `git commit -m "fix: resolve ORCH-123"`
  - Automatically updates issue ORCH-123 to "implementing"

- **PR with keywords**: PR description with `[validation-required]`
  - Creates validation task in Plane
  - Assigns to appropriate agent

- **PR merge**: Merging PR linked to issues
  - Closes related issues
  - Triggers post-merge validation
  - Updates sprint metrics

## Monitoring & Reporting

### Dashboard Metrics

The system tracks:
- Issues created/closed per sprint
- Sub-agent performance (success rate, speed)
- Validation failure trends
- Conflict resolution time
- Coverage and quality metrics

### Generated Reports

1. **Daily Standup** (9 AM weekdays)
   - In-progress items
   - Blocked issues
   - Yesterday's completions

2. **Weekly Metrics** (Fridays)
   - Agent accuracy scores
   - Performance trends
   - Optimization suggestions

3. **Sprint Reports** (End of cycle)
   - Velocity and burndown
   - Agent efficiency
   - Improvement recommendations

## Troubleshooting

### Common Issues

1. **MCP Connection Failed**
   ```bash
   # Check MCP server status
   ps aux | grep plane-mcp

   # Restart MCP server
   killall plane-mcp-server
   uvx --from git+https://github.com/makeplane/plane-mcp-server plane-mcp-server start
   ```

2. **API Rate Limiting**
   - GitHub: Max 5000 requests/hour
   - Plane: Check your plan limits
   - Solution: Increase polling intervals in config

3. **Synchronization Delays**
   - Check `syncInterval` in mcp-servers.json
   - Verify webhook configuration if enabled
   - Review automation-rules.json for conflicts

### Debug Mode

Enable debug logging:
```typescript
process.env.DEBUG = 'plane:*,github:*,orchestrator:*';
```

Check logs:
```bash
tail -f .orchestrator/logs/plane-sync.log
tail -f .orchestrator/logs/github-events.log
```

## Best Practices

### 1. Issue Naming Conventions
- Requirements: `[Feature] Description`
- Bugs: `[Bug] Component: Description`
- Tasks: `[Agent-Name] Task description`

### 2. Commit Message Format
- Include issue ID: `fix: resolve auth bug ORCH-123`
- Use conventional commits
- Reference agents when relevant

### 3. Priority Management
- P1: Blocking issues, security vulnerabilities
- P2: Core functionality, failing tests
- P3: Improvements, refactoring
- P4: Nice-to-have, documentation

### 4. Sprint Planning
- Keep sprint capacity realistic
- Account for validation/refinement time
- Reserve 20% capacity for urgent issues

## API Reference

### PlaneBoardManager

```typescript
class PlaneBoardManager {
  // Initialize connection
  initialize(): Promise<void>

  // Issue management
  createRequirementIssue(req: Requirement): Promise<string>
  createSubAgentTask(agent: string, parent?: string): Promise<string>
  createValidationError(error: ValidationError): Promise<string>
  createConflictIssue(conflict: Conflict): Promise<string>

  // State management
  updateIssueState(id: string, state: string): Promise<void>

  // Processing
  processSubAgentResults(results: SubAgentResult[]): Promise<void>
  processValidationResults(results: ValidationResult): Promise<void>

  // Synchronization
  syncWithGitHub(event: GitHubEvent): Promise<void>

  // Reporting
  generateSprintReport(): Promise<Report>
}
```

### GitHubSyncService

```typescript
class GitHubSyncService {
  // Initialize and start monitoring
  initialize(): Promise<void>
  stop(): void

  // Metrics
  getRepositoryMetrics(): Promise<Metrics>
}
```

## Migration from Markdown

### Before (Static Markdown)
```
Docs/Project/
├── requirements.md    # Manual updates
├── progress.md        # Often outdated
└── issues.md          # No automation
```

### After (Dynamic Plane)
```
Plane Workspace
├── Automated issue tracking
├── Real-time progress updates
├── GitHub synchronized states
└── Agent performance metrics
```

### Migration Steps

1. Export existing markdown documentation
2. Create initial Plane issues from docs
3. Tag with appropriate labels
4. Enable automation rules
5. Archive markdown files

## Future Enhancements

1. **AI-Powered Planning**
   - Auto-generate sprint plans
   - Predict issue complexity
   - Suggest optimal agent assignments

2. **Advanced Analytics**
   - ML-based performance optimization
   - Predictive failure detection
   - Resource allocation optimization

3. **Extended Integrations**
   - Jira migration tools
   - Discord notifications
   - VS Code extension UI

## Support

- **Documentation**: This guide
- **Issues**: Create in Plane with label 'orchestrator-meta'
- **Logs**: Check `.orchestrator/logs/`
- **Community**: GitHub Discussions

## License

This integration is part of the Orchestration System project.
Follow the main project license terms.