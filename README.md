# Agent Orchestrator

An intelligent code orchestration system that leverages Claude sub-agents for automated code review, quality assurance, and project management through Plane MCP integration.

## 🚀 Overview

This orchestration system automates code quality management by coordinating multiple specialized AI agents, each focused on specific aspects of code quality. It integrates with Plane for project management and GitHub for repository synchronization.

## 🏗️ Architecture

### Multi-Agent System

- **Master Claude**: Aggregates sub-agent results and produces unified change requests
- **Codex (Builder)**: Generates and refines code based on change requests
- **Specialized Sub-Agents**:
  - **Architect**: Architecture validation and dependency mapping
  - **Type-Guardian**: TypeScript type safety enforcement
  - **Test-Engineer**: Test coverage and quality assurance
  - **Security-Policy**: Security and RBAC compliance
  - **DB-Schema**: Database design and migration strategies
  - **Perf-Tuner**: Performance optimization
  - **Docs-Wiki**: Documentation maintenance
  - **Rust-Bridge**: TypeScript↔Rust integration (optional)

### Project Management Integration

- **Plane MCP**: Dynamic project boards with automated issue tracking
- **GitHub GraphQL MCP**: Real-time repository monitoring
- **Serena MCP**: Precise code editing and symbol-level operations

## 📋 Features

- ✅ Automated code quality analysis through specialized agents
- ✅ Real-time project tracking with Plane integration
- ✅ GitHub repository synchronization
- ✅ Conflict resolution between agent recommendations
- ✅ Iterative refinement until validation passes
- ✅ Comprehensive metrics and reporting
- ✅ Priority-based issue management
- ✅ Sprint planning and tracking

## 🔧 Installation

### Prerequisites

- Node.js 16+ and npm/pnpm
- TypeScript 4.5+
- Git
- Plane workspace account
- GitHub repository access
- Claude/Codex CLI configured

### Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/lehine87/Agent-Ochestrator.git
   cd Agent-Ochestrator
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   pnpm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your credentials
   ```

4. **Initialize MCP servers**
   ```bash
   # Plane MCP
   uvx --from git+https://github.com/makeplane/plane-mcp-server plane-mcp-server start

   # Serena MCP (for code operations)
   uvx --from git+https://github.com/oraios/serena serena project index
   ```

5. **Build the project**
   ```bash
   npm run build
   ```

## 🚦 Usage

### Basic Commands

```bash
# Run full orchestration
npm run orchestrate

# Run specific sub-agent
npm run agent -- --type=type-guardian

# Validate code without changes
npm run validate

# Generate sprint report
npm run report
```

### VS Code Extension

The system includes a VS Code extension for integrated development:

1. Open VS Code
2. Press `F5` to launch extension development host
3. Use Command Palette: `Orchestrator: Analyze Code`

## 📁 Project Structure

```
.orchestrator/              # Orchestration artifacts
├── plane-config.yml       # Plane workspace configuration
├── mcp-servers.json       # MCP server configurations
├── automation-rules.json  # Event-driven automation rules
├── agents/               # Sub-agent reports
├── logs/                # Execution logs
└── metrics.json         # Validation metrics

src/
├── plane/               # Plane integration
│   └── PlaneBoardManager.ts
├── github/              # GitHub synchronization
│   └── GitHubSyncService.ts
├── orchestrator/        # Core orchestration logic
├── agents/             # Sub-agent implementations
└── extension.ts        # VS Code extension entry

Docs/
├── plane-mcp-integration.md  # Plane MCP guide
├── implementation-plan.md     # Development roadmap
└── Specs/                    # Technical specifications
```

## 🔄 Workflow

```
[Requirements] → [Plane Issue Created]
      ↓
[Sub-Agents Analysis] → [Change Requests]
      ↓
[Codex Implementation] → [Code Changes]
      ↓
[Validation] → [Pass/Fail]
      ↓
[Refinement Loop] ← [If Failed]
      ↓
[PR Creation] → [GitHub Sync] → [Plane Update]
      ↓
[Merge & Deploy]
```

## 📊 Metrics & Reporting

The system tracks:
- Sub-agent performance and accuracy
- Code coverage trends
- Type safety violations
- Security vulnerabilities
- Sprint velocity
- Issue resolution time

Reports are generated:
- Daily standup summaries
- Weekly performance metrics
- Sprint retrospectives
- Agent efficiency analysis

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

### Development Setup

```bash
# Install development dependencies
npm install --save-dev

# Run tests
npm test

# Run linter
npm run lint

# Watch mode for development
npm run dev
```

## 📝 Configuration

### Priority Levels

- **P1 (Blocking)**: Type errors, security flaws, build failures
- **P2 (Core)**: Performance issues, missing tests, DB migrations
- **P3 (Recommended)**: Refactoring, documentation updates

### Coverage Thresholds

- Global: ≥70%
- Core modules: ≥85%
- Mutation coverage: ≥60%

## 🔒 Security

- No hardcoded secrets or credentials
- RBAC policy enforcement
- Input validation on all endpoints
- Automated security scanning via sub-agents

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Anthropic](https://anthropic.com) for Claude AI
- [Plane](https://plane.so) for project management
- [Serena MCP](https://github.com/oraios/serena) for code operations
- The MCP (Model Context Protocol) community

## 📧 Contact

For questions or support, please open an issue on GitHub.

---

**Status**: 🚧 Active Development

**Version**: 0.1.0

**Last Updated**: September 2025