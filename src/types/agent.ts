/**
 * Agent Types and Interfaces
 */

// Single source of truth for sub-agent types
export const AGENT_TYPES = [
  'architect',
  'db-schema',
  'docs-agent',
  'docs-wiki',
  'perf-tuner',
  'refactor-agent',
  'rust-bridge',
  'scaffold-agent',
  'sec-agent',
  'security',
  'spec-agent',
  'test-agent',
  'test-engineer',
  'type-guardian'
] as const;

export type AgentType = typeof AGENT_TYPES[number];

// Orchestrator-specific agent types (not sub-agents but use same prompt mechanism)
export const ORCHESTRATOR_AGENT_TYPES = [
  'failure-analysis',
  'master'
] as const;

export type OrchestratorAgentType = typeof ORCHESTRATOR_AGENT_TYPES[number];

// All agent types that can have prompts
export type AnyAgentType = AgentType | OrchestratorAgentType;

export type AgentStatus = 'pending' | 'running' | 'completed' | 'failed' | 'needs_human';

export type Priority = 'P1' | 'P2' | 'P3';

export type FindingSeverity = 'critical' | 'high' | 'medium' | 'low';

// Owner can be an agent, human, orchestrator, or external entity
export type ChangeRequestOwner =
  | AgentType
  | OrchestratorAgentType
  | 'human'
  | 'orchestrator'
  | { kind: 'external'; id: string; name?: string }
  | { kind: 'merged'; agents: AgentType[] };

export interface AgentConfig {
  type: AgentType;
  enabled: boolean;
  timeout?: number;
  retries?: number;
}

// Concrete types for test results
export interface JestTestResults {
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  numPendingTests: number;
  testResults: Array<{
    testFilePath: string;
    numFailingTests: number;
    numPassingTests: number;
    failureMessage?: string;
  }>;
}

export interface CoverageReport {
  total: {
    statements: { total: number; covered: number; pct: number };
    branches: { total: number; covered: number; pct: number };
    functions: { total: number; covered: number; pct: number };
    lines: { total: number; covered: number; pct: number };
  };
  files: Record<string, {
    statements: { pct: number };
    branches: { pct: number };
    functions: { pct: number };
    lines: { pct: number };
  }>;
}

export interface AgentContext {
  workspaceRoot: string;
  files?: Array<{
    path: string;
    content: string;
  }>;
  analysisResults?: {
    tscErrors?: string[];
    eslintErrors?: string[];
    testResults?: JestTestResults;
    coverageReport?: CoverageReport;
  };
  previousFindings?: AgentOutput[];
}

export interface Finding {
  type: string;
  severity: FindingSeverity;
  location: string;
  description: string;
  impact?: string;
}

export interface ChangeRequest {
  id: string;
  title: string;
  owner: ChangeRequestOwner;
  priority: Priority;
  files: string[];
  description: string;
  implementation_steps?: string[];
  patch_hint?: string;
  acceptance_criteria: string[];
  dependencies?: string[];
  estimated_effort?: string;
  risk?: 'low' | 'medium' | 'high';
}

export interface AgentOutput {
  agent: AgentType;
  status: AgentStatus;
  timestamp: string;
  findings?: Finding[];
  change_requests?: ChangeRequest[];
  metrics?: Record<string, unknown>;
  error?: string;
  needs_human_reason?: string;
}

export interface AggregatedReport {
  summary: {
    total_findings: number;
    critical_issues: number;
    agents_executed: AgentType[];
    conflicts_resolved: number;
    priority_breakdown: {
      P1: number;
      P2: number;
      P3: number;
    };
  };
  sub_agent_results: Partial<Record<AgentType, {
    status: AgentStatus;
    findings_count: number;
    critical_issues: number;
  }>>;
  conflicts?: Array<{
    between: AgentType[];
    issue: string;
    resolution: string;
    rationale: string;
  }>;
  final_change_requests: ChangeRequest[];
  deferred_items?: Array<{
    id: string;
    title: string;
    owner: AgentType;
    priority: Priority;
    reason: string;
  }>;
  escalations?: Array<{
    agent: AgentType;
    reason: string;
    recommendation: string;
  }>;
  metrics: {
    estimated_total_effort?: string;
    risk_assessment?: 'low' | 'medium' | 'high';
    blocking_issues?: number;
    hybrid_execution?: {
      claude_agents: number;
      claude_success: number;
      codex_agents: number;
      codex_success: number;
      fallback_used: number;
      execution_mode: string;
    };
  };
  next_steps?: string[];
}
