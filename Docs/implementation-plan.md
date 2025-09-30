# VS Code Orchestration Extension - Implementation Plan

## Overview

This document outlines the implementation plan for building a VS Code extension that orchestrates code quality through Claude sub-agents. Based on the specification in `subagents_spec.md`, this plan breaks down the development into manageable phases.

## Phase 1: Foundation (Week 1-2)

### 1.1 Project Setup
**Goal**: Establish basic VS Code extension structure

**Tasks**:
- Initialize VS Code extension project with TypeScript
  - `yo code` generator or manual setup
  - Configure `package.json` with extension metadata
  - Set up `tsconfig.json` for strict mode
- Set up build toolchain (esbuild or webpack)
- Configure development environment
  - ESLint, Prettier
  - Testing framework (Vitest or Jest)
- Create basic extension activation and commands

**Deliverables**:
- `src/extension.ts` - Extension entry point
- `.vscode/launch.json` - Debug configuration
- `package.json` - Extension manifest with commands

**Acceptance Criteria**:
- Extension activates in VS Code
- Can invoke test command via Command Palette
- TypeScript builds without errors

---

### 1.2 Artifact Manager
**Goal**: Implement `.orchestrator/` directory management

**Tasks**:
- Create `ArtifactManager` class
  - Initialize `.orchestrator/` structure
  - Create subdirectories (agents/, logs/)
  - Handle JSON read/write operations
- Implement artifact schemas (TypeScript interfaces)
  - `report.json` schema
  - `final_change_requests.json` schema
  - `metrics.json` schema
- Add file system utilities

**Deliverables**:
- `src/artifact/manager.ts`
- `src/artifact/schemas.ts`
- Unit tests for file operations

**Acceptance Criteria**:
- Can create `.orchestrator/` structure
- Can read/write JSON artifacts with type safety
- Handles errors gracefully (permissions, disk space)

---

## Phase 2: Claude Integration (Week 3-4)

### 2.1 Claude Client Interface
**Goal**: Establish communication with Claude Code CLI

**Tasks**:
- Design `ClaudeClient` interface
  - Execute prompt with context
  - Stream output handling
  - Error handling and retries
- Implement CLI invocation
  - Spawn child process for `claude-code`
  - Pass prompt files and context
  - Capture stdout/stderr
- Create prompt context builder
  - Gather workspace files
  - Include relevant configuration
  - Format for Claude consumption

**Deliverables**:
- `src/claude/client.ts`
- `src/claude/context-builder.ts`
- Integration tests with mock CLI

**Acceptance Criteria**:
- Can invoke Claude Code CLI successfully
- Receives and parses JSON responses
- Handles timeout and error scenarios

---

### 2.2 Sub-Agent Runner
**Goal**: Execute individual sub-agents with prompts

**Tasks**:
- Implement `SubAgentRunner` class
  - Load prompt from `.orchestrator/prompts/`
  - Inject project context
  - Execute via Claude client
  - Parse and validate output JSON
- Create sub-agent registry
  - Map agent type to prompt file
  - Define execution order and dependencies
- Add result caching mechanism

**Deliverables**:
- `src/agents/runner.ts`
- `src/agents/registry.ts`
- Tests for each sub-agent type

**Acceptance Criteria**:
- Can run single sub-agent successfully
- Output conforms to schema (from `agent-output-schema.md`)
- Failed agents return proper error status

---

## Phase 3: Code Analysis Tools (Week 5-6)

### 3.1 TypeScript Analysis
**Goal**: Integrate TypeScript compiler and AST tools

**Tasks**:
- Implement TypeScript compiler integration
  - Run `tsc --noEmit` programmatically
  - Parse compiler diagnostics
  - Extract type errors with locations
- Add AST parsing for Type-Guardian
  - Detect `any` usage
  - Find missing type annotations
  - Identify unsafe type assertions
- Create TypeScript utilities for other agents

**Deliverables**:
- `src/analysis/typescript.ts`
- `src/analysis/ast-walker.ts`
- Type error classification logic

**Acceptance Criteria**:
- Accurately detects all `tsc` errors
- Categorizes type issues (null safety, generics, any)
- Provides line/column locations

---

### 3.2 Dependency Analysis
**Goal**: Analyze module dependencies for Architect agent

**Tasks**:
- Integrate dependency analysis tool
  - Option A: `dependency-cruiser`
  - Option B: `madge`
  - Option C: Custom AST-based analysis
- Implement circular dependency detection
- Generate module dependency graph
- Detect layer violations

**Deliverables**:
- `src/analysis/dependencies.ts`
- Dependency graph data structure
- Visualization helper (optional)

**Acceptance Criteria**:
- Detects all circular dependencies
- Produces dependency graph JSON
- Identifies architectural boundary violations

---

### 3.3 Test Coverage & Security
**Goal**: Integrate test coverage and security scanning

**Tasks**:
- Implement coverage report parser
  - Support for `nyc`, `c8`, `jest --coverage`
  - Parse `lcov.info` or JSON reports
  - Calculate per-file and global coverage
- Add security scanning
  - Run `npm audit` or `pnpm audit`
  - Integrate with `snyk` (optional)
  - Parse vulnerability reports
- Create analysis result aggregator

**Deliverables**:
- `src/analysis/coverage.ts`
- `src/analysis/security.ts`
- Unified analysis result format

**Acceptance Criteria**:
- Parses coverage reports accurately
- Identifies files below coverage thresholds
- Detects security vulnerabilities with severity

---

## Phase 4: Orchestration Engine (Week 7-8)

### 4.1 Master Orchestrator
**Goal**: Implement master agent coordination logic

**Tasks**:
- Create `MasterOrchestrator` class
  - Execute all sub-agents in parallel
  - Collect and aggregate results
  - Detect conflicts between agents
  - Apply priority rules
- Implement conflict resolution
  - Use priority hierarchy (Security > Type > Arch...)
  - Log resolution decisions
  - Escalate unresolvable conflicts
- Generate unified report

**Deliverables**:
- `src/orchestrator/master.ts`
- `src/orchestrator/conflict-resolver.ts`
- `src/orchestrator/report-generator.ts`

**Acceptance Criteria**:
- Runs all applicable sub-agents
- Resolves conflicts per spec rules
- Produces `final_change_requests.json`

---

### 4.2 Validation Runner
**Goal**: Execute local validation commands

**Tasks**:
- Implement `ValidationRunner` class
  - Run `tsc --noEmit`
  - Run `eslint .`
  - Run test suite with coverage
  - Run build command
  - Run `cargo test` (if Rust exists)
- Parse validation results
  - Extract errors and warnings
  - Calculate metrics
  - Save to `metrics.json`
- Create failure analyzer

**Deliverables**:
- `src/validation/runner.ts`
- `src/validation/metrics.ts`
- `src/validation/failure-analyzer.ts`

**Acceptance Criteria**:
- All validation commands run successfully
- Metrics saved to `.orchestrator/metrics.json`
- Failures trigger appropriate sub-agents

---

### 4.3 Refinement Loop
**Goal**: Implement iterative refinement until validation passes

**Tasks**:
- Create `RefinementLoop` controller
  - Run validation → detect failures → trigger sub-agents
  - Apply change requests incrementally
  - Track iteration count and convergence
- Implement circuit breaker
  - Max iterations (default: 3)
  - Detect infinite loops
  - Escalate to human if stuck
- Add progress tracking

**Deliverables**:
- `src/orchestrator/refinement-loop.ts`
- Iteration state management
- Progress UI hooks

**Acceptance Criteria**:
- Iterates until validation passes or max iterations
- Each iteration improves metrics
- Stops on convergence or escalates

---

## Phase 5: VS Code UI Integration (Week 9-10)

### 5.1 Commands & Menus
**Goal**: Expose orchestration via VS Code UI

**Tasks**:
- Register extension commands
  - `orchestrator.analyze` - Run all sub-agents
  - `orchestrator.runAgent` - Run specific agent
  - `orchestrator.validate` - Run validation only
  - `orchestrator.viewReport` - Show aggregated report
- Add context menu items
  - Right-click on file/folder → "Analyze with Orchestrator"
- Create Command Palette entries

**Deliverables**:
- `package.json` - Command contributions
- `src/commands/` - Command handlers
- Keyboard shortcuts (optional)

**Acceptance Criteria**:
- All commands visible in Command Palette
- Commands execute orchestration pipeline
- Show progress notifications

---

### 5.2 Output Channels & Diagnostics
**Goal**: Display results in VS Code UI

**Tasks**:
- Create Output Channel for logs
  - Stream sub-agent execution logs
  - Show validation results
  - Display final report summary
- Implement Diagnostic integration
  - Convert findings to VS Code Diagnostics
  - Show inline errors/warnings
  - Link to change requests
- Add Problem Matcher (optional)

**Deliverables**:
- `src/ui/output-channel.ts`
- `src/ui/diagnostics.ts`
- Diagnostic severity mapping

**Acceptance Criteria**:
- Logs appear in Output Channel
- Findings shown in Problems panel
- Can navigate to issues from UI

---

### 5.3 WebView for Reports
**Goal**: Rich report visualization

**Tasks**:
- Create WebView panel
  - Display aggregated report
  - Show dependency graph visualization
  - Interactive change request list
- Implement report UI (React or Svelte)
  - Priority filters (P1/P2/P3)
  - Agent filter
  - Expandable change request details
- Add export functionality (HTML, PDF)

**Deliverables**:
- `src/ui/report-webview.ts`
- `webview/` - Frontend assets
- Webpack config for webview bundling

**Acceptance Criteria**:
- Report opens in VS Code panel
- All findings displayed with proper styling
- Can filter and navigate findings

---

## Phase 6: Polish & Optimization (Week 11-12)

### 6.1 Configuration & Settings
**Goal**: Make extension configurable

**Tasks**:
- Add VS Code settings
  - Coverage thresholds (global, core)
  - Enabled sub-agents
  - Validation commands
  - Max refinement iterations
- Create settings UI contributions
- Implement workspace vs user settings

**Deliverables**:
- `package.json` - Configuration contributions
- `src/config/settings.ts`
- Settings validation

**Acceptance Criteria**:
- Settings appear in VS Code settings UI
- Changes take effect immediately
- Proper defaults for all settings

---

### 6.2 Performance Optimization
**Goal**: Ensure fast execution and low memory usage

**Tasks**:
- Implement incremental analysis
  - Only analyze changed files
  - Cache sub-agent results
  - Debounce on file changes
- Optimize Claude API calls
  - Batch requests where possible
  - Reuse context between calls
  - Implement request queue
- Add progress cancellation

**Deliverables**:
- Cache implementation
- Incremental analysis logic
- Cancellation token support

**Acceptance Criteria**:
- Analysis <10s for medium projects (100 files)
- Memory usage <200MB
- Can cancel in-progress operations

---

### 6.3 Testing & Documentation
**Goal**: Comprehensive testing and user documentation

**Tasks**:
- Write unit tests (target: 80% coverage)
  - All core classes
  - Claude client (mocked)
  - Artifact manager
- Write integration tests
  - End-to-end orchestration flow
  - Sample project fixtures
- Create user documentation
  - README with setup instructions
  - Configuration guide
  - Troubleshooting section
- Record demo video (optional)

**Deliverables**:
- `tests/` - Test suite
- `README.md` - User documentation
- `DEVELOPMENT.md` - Developer guide

**Acceptance Criteria**:
- All tests pass
- >80% code coverage
- Documentation complete and accurate

---

## Phase 7: Deployment & Iteration (Week 13+)

### 7.1 Packaging & Distribution
**Goal**: Publish to VS Code Marketplace

**Tasks**:
- Package extension with `vsce`
- Create marketplace listing
  - Extension description
  - Screenshots
  - Feature highlights
- Set up CI/CD pipeline
  - GitHub Actions for tests
  - Automated publishing
- Create GitHub releases

**Deliverables**:
- `.vsix` package
- Marketplace listing
- CI/CD workflows

**Acceptance Criteria**:
- Extension available on VS Code Marketplace
- Automated tests run on PRs
- Releases tagged in GitHub

---

### 7.2 User Feedback & Iteration
**Goal**: Improve based on real-world usage

**Tasks**:
- Set up telemetry (optional, with consent)
- Create issue templates
- Monitor user feedback
- Iterate on features
- Fix bugs

**Deliverables**:
- Issue templates
- Roadmap for future features
- Bug fixes

**Acceptance Criteria**:
- Active issue tracking
- Regular releases with improvements
- Responsive to user feedback

---

## Technical Architecture

### Core Components

```
src/
├── extension.ts           # Entry point
├── commands/              # VS Code command handlers
├── orchestrator/          # Master orchestrator & refinement loop
│   ├── master.ts
│   ├── conflict-resolver.ts
│   └── refinement-loop.ts
├── agents/                # Sub-agent execution
│   ├── runner.ts
│   └── registry.ts
├── claude/                # Claude Code CLI integration
│   ├── client.ts
│   └── context-builder.ts
├── analysis/              # Code analysis tools
│   ├── typescript.ts
│   ├── dependencies.ts
│   ├── coverage.ts
│   └── security.ts
├── validation/            # Local validation runner
│   ├── runner.ts
│   └── metrics.ts
├── artifact/              # .orchestrator/ management
│   ├── manager.ts
│   └── schemas.ts
├── ui/                    # VS Code UI components
│   ├── output-channel.ts
│   ├── diagnostics.ts
│   └── report-webview.ts
└── config/                # Configuration
    └── settings.ts
```

### Data Flow

```
1. User triggers command
   ↓
2. Gather project context (files, config, existing code)
   ↓
3. Run sub-agents in parallel via Claude Code CLI
   ├─ Load prompt from .orchestrator/prompts/
   ├─ Inject analysis results (tsc, coverage, etc.)
   └─ Execute and collect JSON outputs
   ↓
4. Master orchestrator aggregates results
   ├─ Resolve conflicts per priority rules
   └─ Generate final_change_requests.json
   ↓
5. Apply changes (manual or automated)
   ↓
6. Run validation (tsc, eslint, tests, build)
   ↓
7. If failures → Failure analysis → Loop to step 3
   ↓
8. Display report in VS Code UI
```

---

## Dependencies

### Runtime Dependencies
- `vscode` - VS Code API
- TypeScript compiler API
- `dependency-cruiser` or `madge` - Dependency analysis
- Child process for CLI invocation

### Development Dependencies
- `@types/vscode` - VS Code type definitions
- `esbuild` or `webpack` - Bundler
- `vitest` or `jest` - Testing
- `eslint`, `prettier` - Linting & formatting
- `@vscode/vsce` - Packaging

### External Tools (invoked via CLI)
- `claude-code` - Claude Code CLI
- `tsc` - TypeScript compiler
- `eslint` - Linter
- Test runners (jest, vitest, etc.)
- `cargo` - Rust toolchain (optional)

---

## Risk Mitigation

### Risk: Claude Code CLI reliability
**Mitigation**:
- Implement retry logic with exponential backoff
- Fallback to cached results if available
- Graceful degradation (run subset of agents)

### Risk: Performance on large codebases
**Mitigation**:
- Incremental analysis (only changed files)
- Parallel sub-agent execution
- Caching and memoization
- Allow disabling expensive agents

### Risk: Complex conflict resolution
**Mitigation**:
- Clear priority hierarchy
- Log all resolution decisions
- Human escalation for P1 conflicts

### Risk: User adoption
**Mitigation**:
- Clear onboarding documentation
- Demo video and examples
- Provide sample configurations
- Responsive support

---

## Success Metrics

### Technical Metrics
- Analysis time <10s for 100-file projects
- <5% false positive rate in findings
- >80% test coverage
- Extension activation time <1s

### User Metrics
- Marketplace installs (target: 1000 in first 3 months)
- Positive ratings (target: 4.0+/5.0)
- GitHub stars (target: 100 in first 6 months)
- Active issues/PRs indicating engagement

### Quality Metrics
- Reduction in P1 issues caught in code review
- Improved test coverage in projects using extension
- Faster onboarding for new developers

---

## Future Enhancements (Post-MVP)

### 1. Codex Integration
- Integrate with GitHub Copilot or Cody
- Auto-apply change requests
- Draft code based on sub-agent recommendations

### 2. Custom Sub-Agents
- Allow users to define custom agents
- Plugin system for domain-specific checks
- Community-contributed agents

### 3. Team Collaboration
- Shared orchestration configurations
- Team dashboard for aggregate metrics
- Integration with CI/CD pipelines

### 4. AI-Powered Fixes
- Auto-generate fixes for common issues
- Suggest refactorings
- Intelligent code migrations

### 5. Multi-Language Support
- Extend beyond TypeScript/JavaScript
- Python, Go, Java support
- Language-agnostic architecture checks

---

## Appendix

### A. Prompt Engineering Guidelines
- Keep prompts focused and specific
- Include clear acceptance criteria
- Provide relevant context only
- Use JSON schema for structured output
- Test prompts iteratively

### B. CLI Integration Patterns
- Always check process exit codes
- Handle stdout/stderr separately
- Set appropriate timeouts
- Clean up child processes
- Log all invocations for debugging

### C. Testing Strategy
- Unit tests for pure logic
- Integration tests with mock Claude responses
- E2E tests with sample projects
- Manual testing on real codebases
- Performance benchmarks

---

## Conclusion

This implementation plan provides a structured path from initial setup to production-ready VS Code extension. By following these phases, we'll build a robust orchestration system that leverages Claude sub-agents to maintain code quality.

**Estimated Timeline**: 13+ weeks for MVP
**Team Size**: 1-2 developers
**First Release Target**: Phase 6 completion