/**
 * Agent Utilities
 *
 * Helper functions for working with agents
 */

import { AgentType, AGENT_TYPES, OrchestratorAgentType, ORCHESTRATOR_AGENT_TYPES, AnyAgentType, ChangeRequestOwner } from '../types/agent';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Check if a string is a valid AgentType
 */
export function isValidAgentType(value: string): value is AgentType {
  return AGENT_TYPES.includes(value as AgentType);
}

export function isValidOrchestratorAgentType(value: string): value is OrchestratorAgentType {
  return ORCHESTRATOR_AGENT_TYPES.includes(value as OrchestratorAgentType);
}

export function isValidAnyAgentType(value: string): value is AnyAgentType {
  return isValidAgentType(value) || isValidOrchestratorAgentType(value);
}

/**
 * Get all available agent types
 */
export function getAllAgentTypes(): readonly AgentType[] {
  return AGENT_TYPES;
}

/**
 * Discover available agents by checking for prompt files
 */
export function discoverAvailableAgents(promptsDir: string): {
  subAgents: AgentType[];
  orchestratorAgents: OrchestratorAgentType[];
  unknown: string[];
} {
  if (!fs.existsSync(promptsDir)) {
    return { subAgents: [], orchestratorAgents: [], unknown: [] };
  }

  const files = fs.readdirSync(promptsDir);
  const subAgents: AgentType[] = [];
  const orchestratorAgents: OrchestratorAgentType[] = [];
  const unknown: string[] = [];

  files.forEach(file => {
    if (file.endsWith('.md')) {
      const agentName = file.replace('.md', '');
      if (isValidAgentType(agentName)) {
        subAgents.push(agentName);
      } else if (isValidOrchestratorAgentType(agentName)) {
        orchestratorAgents.push(agentName);
      } else {
        unknown.push(agentName);
      }
    }
  });

  return { subAgents, orchestratorAgents, unknown };
}

/**
 * Validate that all enabled agents have corresponding prompt files
 */
export function validateAgentPrompts(
  enabledAgents: AgentType[],
  promptsDir: string
): { valid: boolean; missing: AgentType[] } {
  const missing: AgentType[] = [];

  enabledAgents.forEach(agent => {
    const promptFile = path.join(promptsDir, `${agent}.md`);
    if (!fs.existsSync(promptFile)) {
      missing.push(agent);
    }
  });

  return {
    valid: missing.length === 0,
    missing
  };
}

export function validateAgentTypesSync(
  promptsDir: string
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];

  if (!fs.existsSync(promptsDir)) {
    issues.push(`Prompts directory does not exist: ${promptsDir}`);
    return { valid: false, issues };
  }

  const discovered = discoverAvailableAgents(promptsDir);

  const definedSubAgents = new Set(AGENT_TYPES);
  const discoveredSubAgents = new Set(discovered.subAgents);

  definedSubAgents.forEach(agent => {
    if (!discoveredSubAgents.has(agent)) {
      issues.push(`AGENT_TYPES includes '${agent}' but ${agent}.md not found`);
    }
  });

  discoveredSubAgents.forEach(agent => {
    if (!definedSubAgents.has(agent)) {
      issues.push(`Found ${agent}.md but '${agent}' not in AGENT_TYPES`);
    }
  });

  const definedOrchestratorAgents = new Set(ORCHESTRATOR_AGENT_TYPES);
  const discoveredOrchestratorAgents = new Set(discovered.orchestratorAgents);

  definedOrchestratorAgents.forEach(agent => {
    if (!discoveredOrchestratorAgents.has(agent)) {
      issues.push(`ORCHESTRATOR_AGENT_TYPES includes '${agent}' but ${agent}.md not found`);
    }
  });

  discoveredOrchestratorAgents.forEach(agent => {
    if (!definedOrchestratorAgents.has(agent)) {
      issues.push(`Found ${agent}.md but '${agent}' not in ORCHESTRATOR_AGENT_TYPES`);
    }
  });

  if (discovered.unknown.length > 0) {
    issues.push(`Unknown prompt files: ${discovered.unknown.join(', ')}`);
  }

  return {
    valid: issues.length === 0,
    issues
  };
}

/**
 * Get human-readable agent name
 */
export function getAgentDisplayName(agent: AgentType): string {
  const names: Record<AgentType, string> = {
    'architect': 'Architect',
    'db-schema': 'Database Schema',
    'docs-agent': 'Documentation Agent',
    'docs-wiki': 'Documentation & Wiki',
    'perf-tuner': 'Performance Tuner',
    'refactor-agent': 'Refactor Agent',
    'rust-bridge': 'Rust Bridge',
    'scaffold-agent': 'Scaffold Agent',
    'sec-agent': 'Security Agent',
    'security': 'Security & Policy',
    'spec-agent': 'Specification Agent',
    'test-agent': 'Test Agent',
    'test-engineer': 'Test Engineer',
    'type-guardian': 'Type Guardian'
  };

  return names[agent] || agent;
}

/**
 * Get agent description
 */
export function getAgentDescription(agent: AgentType): string {
  const descriptions: Record<AgentType, string> = {
    'architect': 'Validates architecture and module design',
    'db-schema': 'Reviews database design and migration safety',
    'docs-agent': 'Implements documentation updates and maintenance',
    'docs-wiki': 'Maintains documentation and changelogs',
    'perf-tuner': 'Detects bottlenecks and suggests optimizations',
    'refactor-agent': 'Executes code refactoring and restructuring',
    'rust-bridge': 'Manages TypeScript ↔ Rust FFI integration',
    'scaffold-agent': 'Generates boilerplate code and project structure',
    'sec-agent': 'Implements security fixes and hardening',
    'security': 'Reviews RBAC policies and security vulnerabilities',
    'spec-agent': 'Manages API specifications and contracts',
    'test-agent': 'Implements test cases and coverage improvements',
    'test-engineer': 'Identifies missing test cases and enforces coverage',
    'type-guardian': 'Ensures type safety and eliminates any types'
  };

  return descriptions[agent] || 'Unknown agent';
}

export function getOrchestratorAgentDescription(agent: OrchestratorAgentType): string {
  const descriptions: Record<OrchestratorAgentType, string> = {
    'failure-analysis': 'Analyzes validation failures and suggests fixes',
    'master': 'Aggregates sub-agent results and resolves conflicts'
  };

  return descriptions[agent] || 'Unknown orchestrator agent';
}

export function getAnyAgentDescription(agent: AnyAgentType): string {
  if (isValidAgentType(agent)) {
    return getAgentDescription(agent);
  }
  if (isValidOrchestratorAgentType(agent)) {
    return getOrchestratorAgentDescription(agent);
  }
  return 'Unknown agent';
}

export function serializeOwner(owner: ChangeRequestOwner): string {
  if (typeof owner === 'string') {
    return owner;
  }

  if (owner.kind === 'merged') {
    return `merged:${JSON.stringify(owner.agents)}`;
  }

  if (owner.kind === 'external') {
    return `external:${JSON.stringify({ id: owner.id, name: owner.name ?? null })}`;
  }

  return 'unknown';
}

export function deserializeOwner(serialized: string): ChangeRequestOwner {
  if (serialized === 'human' || serialized === 'orchestrator') {
    return serialized;
  }

  if (isValidAnyAgentType(serialized)) {
    return serialized as ChangeRequestOwner;
  }

  if (serialized.startsWith('merged:')) {
    try {
      const agents = JSON.parse(serialized.slice('merged:'.length)) as string[];
      const validAgents = agents.filter(isValidAgentType) as AgentType[];
      if (validAgents.length > 0) {
        return { kind: 'merged', agents: validAgents };
      }
    } catch (error) {
      // fall through
    }
  }

  if (serialized.startsWith('external:')) {
    try {
      const payload = JSON.parse(serialized.slice('external:'.length)) as { id: string; name: string | null };
      if (typeof payload?.id === 'string' && payload.id.length > 0) {
        return {
          kind: 'external',
          id: payload.id,
          name: payload.name ?? undefined
        };
      }
    } catch (error) {
      // fall through
    }
  }

  return {
    kind: 'external',
    id: serialized,
    name: undefined
  };
}

export function formatOwnerForDisplay(owner: ChangeRequestOwner): string {
  if (typeof owner === 'string') {
    return owner;
  }

  if (owner.kind === 'merged') {
    return `Merged (${owner.agents.join(', ')})`;
  }

  if (owner.kind === 'external') {
    return owner.name ? `${owner.name} (${owner.id})` : owner.id;
  }

  return 'Unknown';
}
