# Repository Guidelines

## 답변언어

한국어로 답변할 것.

## Project Structure & Module Organization

Docs for the orchestration system live under `Docs/Specs`; start with `subagents_spec.md` when updating workflows. Runtime artifacts are written to `.orchestrator/`, where `agents/` holds role-specific reports and JSON summaries (`report.json`, `metrics.json`, `final_change_requests.json`) drive refinement. Keep new prompts in `prompts/` (create when needed) and document automation assumptions inline so downstream services in the Next.js, Node, and Rust stacks can trace changes.

## Build, Test, and Development Commands

Use the shared toolchain below:

- `pnpm typecheck` or `npx tsc --noEmit` – guarantee TypeScript soundness before review cycles.
- `pnpm lint` – enforce ESLint rules; include relevant suppression context in agent notes if linting blocks.
- `pnpm test -- --coverage` – Jest/Testing Library suite with coverage artifacts for Test-Engineer.
- `pnpm build` – Next.js production build parity.
- `cargo test` – validate Rust bridges stay in sync with TypeScript bindings.
  Capture command output paths in `.orchestrator/metrics.json` when handing back to Claude.

## Coding Style & Naming Conventions

Default to 2-space indentation for TypeScript/React and 4 spaces for Rust. Prefer named exports and PascalCase React components, camelCase utilities, and SCREAMING_SNAKE_CASE environment variables. Eliminate `any`, `@ts-ignore`, and global eslint disables per Type-Guardian policy. Keep Rust modules `snake_case` and expose safe interfaces via `wasm-bindgen` or `typeshare`.

## Testing Guidelines

Jest with Testing Library backs the web and service layers; aim for 70% global, 85% core-path coverage, and 60% mutation resilience as specified. Mirror test names after the feature or guard under scrutiny (`<feature> protects <scenario>`). Store coverage results where Test-Engineer can ingest them (`coverage/coverage-final.json`) and link failing snapshots in agent output.

## Commit & Pull Request Guidelines

Use conventional prefixes (`docs:`, `orchestrator:`, `infra:`, `rust:`) followed by a concise imperative summary; keep body paragraphs short and reference affected agents or commands. Pull requests should attach the latest `.orchestrator/report.json`, note any skipped commands with justification, and link tracking issues.

## Agent Workflow Notes

Before drafting responses, consult the priority ladder (Security → Type-Guardian → Architect → Test-Engineer → Perf → DB → Docs). Each agent must return actionable change requests or explicitly flag "휴먼 개입 필요" when blocked. When orchestration loops fail, file metrics under `.orchestrator/metrics.json` and trigger the failure-analysis prompt so the next run starts with concrete evidence.
