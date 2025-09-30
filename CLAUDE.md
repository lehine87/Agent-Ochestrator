# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is an orchestration system for VS Code extensions that leverages Claude sub-agents for code review and quality assurance. The system is designed for a Next.js + Node.js + Rust based academy management OS and wiki system.

## Architecture

The orchestration follows a multi-agent architecture where:

- **Master Claude**: Aggregates all sub-agent results, resolves conflicts, and produces a unified `final_change_requests` output
- **Codex (Builder)**: Generates initial drafts and refinements based on Master Claude's change requests
- **Sub-agents**: Specialized Claude instances with specific responsibilities

### Sub-Agent Roles

1. **Architect**: Validates architecture and module design, produces dependency maps
2. **Type-Guardian**: Ensures type safety, eliminates `any` types, reports type errors
3. **Test-Engineer**: Identifies missing test cases, enforces coverage targets (global ≥70%, core ≥85%, mutation ≥60%)
4. **Security/Policy**: Reviews RBAC policies, input validation, and secret management
5. **DB/Schema**: Reviews database design and migration strategies with rollback plans
6. **Perf-Tuner**: Detects bottlenecks and suggests caching strategies
7. **Docs/Wiki**: Maintains operational manuals and changelogs
8. **Rust-Bridge** (optional): Manages TypeScript↔Rust FFI/wasm bindings

## Lifecycle

```
[Codex: Draft] → [Claude(Master): Execute Sub-agents]
  ├─ All sub-agents analyze in parallel
  └─ Results aggregated, conflicts resolved, priorities assigned
→ [Codex: Refine] (applies change requests)
→ [Runner: Local Verify] (runs validation commands)
→ [Claude(Master+Sub): Failure Analysis] (if failures occur)
→ Loop until done
```

## Artifacts Structure

All orchestration outputs are stored in `.orchestrator/`:

```
.orchestrator/
├─ agents/           # Individual sub-agent reports
├─ report.json       # Aggregated analysis
├─ final_change_requests.json
├─ metrics.json      # Validation results
└─ logs/
```

## Priority Rules

- **P1 (Blocking)**: Type errors, security flaws, build/test failures
- **P2 (Core)**: Performance bottlenecks, DB migrations, missing docs
- **P3 (Recommended)**: Refactoring, code comments

Conflict resolution order: Security > Type-Guardian > Architect > Test-Engineer > Perf > DB > Docs

## Constraints

All sub-agents must follow these prohibitions:
- No `any`, `@ts-ignore`, `eslint-disable`, `istanbul ignore`
- No hardcoding of secrets or credentials
- No modifying tests/fixtures to pass requirements
- No unsafe code proliferation in Rust
- No premature optimization
- No hiding technical debt

## Target Stack

- **Next.js**: Server/client boundary validation, Zod DTOs
- **Node.js**: tRPC/OpenAPI synchronization, RBAC guards
- **Rust**: wasm-bindgen/typeshare for TS-Rust type integration
- **Wiki/Docs**: Automated changelog and operational manuals

## Validation Commands

When code exists, run these validation steps:

```bash
npx tsc --noEmit
npx eslint .
npm run test -- --coverage
pnpm build
cargo test
```

Results should be saved to `.orchestrator/metrics.json`.