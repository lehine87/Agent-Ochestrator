/**
 * Agent Platform Mapping Configuration
 *
 * Defines which platform each agent should run on based on their capabilities
 */

import { AgentType } from '../types/agent';

export type AgentExecutionPlatform = 'claude-code' | 'codex-cli';

export interface AgentPlatformConfig {
  agent: AgentType;
  platform: AgentExecutionPlatform;
  model: string;
  priority: number;
  capabilities: string[];
  reasoning: string;
}

export const AGENT_PLATFORM_MAPPING: Record<AgentType, AgentPlatformConfig> = {
  // === ANALYSIS AGENTS → Claude Code ===
  // These agents require deep reasoning, complex analysis, and comprehensive understanding

  'architect': {
    agent: 'architect',
    platform: 'claude-code',
    model: 'sonnet',
    priority: 1,
    capabilities: ['analysis', 'reasoning', 'architecture'],
    reasoning: 'Complex architectural analysis requires deep reasoning and pattern recognition'
  },

  'type-guardian': {
    agent: 'type-guardian',
    platform: 'claude-code',
    model: 'sonnet',
    priority: 1,
    capabilities: ['analysis', 'type-safety', 'static-analysis'],
    reasoning: 'TypeScript type system analysis requires sophisticated understanding of type theory'
  },

  'test-engineer': {
    agent: 'test-engineer',
    platform: 'claude-code',
    model: 'sonnet',
    priority: 1,
    capabilities: ['analysis', 'test-strategy', 'coverage-analysis'],
    reasoning: 'Test strategy and coverage analysis requires understanding of code paths and edge cases'
  },

  'security': {
    agent: 'security',
    platform: 'claude-code',
    model: 'opus', // Use highest model for security
    priority: 1,
    capabilities: ['analysis', 'security', 'policy', 'vulnerability-detection'],
    reasoning: 'Security analysis is critical and benefits from the most advanced reasoning capabilities'
  },

  'db-schema': {
    agent: 'db-schema',
    platform: 'claude-code',
    model: 'sonnet',
    priority: 1,
    capabilities: ['analysis', 'database', 'schema-design', 'migration-safety'],
    reasoning: 'Database design and migration analysis requires understanding of data relationships and constraints'
  },

  'perf-tuner': {
    agent: 'perf-tuner',
    platform: 'claude-code',
    model: 'sonnet',
    priority: 1,
    capabilities: ['analysis', 'performance', 'optimization', 'bottleneck-detection'],
    reasoning: 'Performance analysis requires deep understanding of execution patterns and system behavior'
  },

  'docs-wiki': {
    agent: 'docs-wiki',
    platform: 'claude-code',
    model: 'sonnet', // Cost-effective for documentation
    priority: 2,
    capabilities: ['analysis', 'documentation', 'content-quality'],
    reasoning: 'Documentation quality analysis benefits from reasoning but can use cost-effective model'
  },

  'rust-bridge': {
    agent: 'rust-bridge',
    platform: 'claude-code',
    model: 'sonnet',
    priority: 1,
    capabilities: ['analysis', 'ffi', 'cross-language', 'safety'],
    reasoning: 'FFI analysis requires understanding of both TypeScript and Rust type systems'
  },

  // === IMPLEMENTATION AGENTS → Codex CLI ===
  // These agents focus on code generation, file modification, and concrete implementations

  'refactor-agent': {
    agent: 'refactor-agent',
    platform: 'codex-cli',
    model: 'gpt-5-codex',
    priority: 2,
    capabilities: ['implementation', 'refactoring', 'code-transformation'],
    reasoning: 'Code refactoring is repetitive and benefits from Codex\'s code generation specialization'
  },

  'scaffold-agent': {
    agent: 'scaffold-agent',
    platform: 'codex-cli',
    model: 'gpt-5-codex',
    priority: 2,
    capabilities: ['implementation', 'code-generation', 'boilerplate', 'templating'],
    reasoning: 'Scaffolding is template-based code generation, perfect for Codex\'s strengths'
  },

  'sec-agent': {
    agent: 'sec-agent',
    platform: 'codex-cli',
    model: 'gpt-5-codex',
    priority: 2,
    capabilities: ['implementation', 'security-fixes', 'hardening'],
    reasoning: 'Security implementation (not analysis) involves applying known patterns and fixes'
  },

  'test-agent': {
    agent: 'test-agent',
    platform: 'codex-cli',
    model: 'gpt-5-codex',
    priority: 2,
    capabilities: ['implementation', 'test-generation', 'test-cases'],
    reasoning: 'Test case implementation is code generation following established patterns'
  },

  'spec-agent': {
    agent: 'spec-agent',
    platform: 'codex-cli',
    model: 'gpt-5-codex',
    priority: 2,
    capabilities: ['implementation', 'api-specs', 'documentation-generation'],
    reasoning: 'API specification generation is structured code/document generation'
  },

  'docs-agent': {
    agent: 'docs-agent',
    platform: 'codex-cli',
    model: 'gpt-5-codex',
    priority: 3,
    capabilities: ['implementation', 'documentation-writing', 'content-generation'],
    reasoning: 'Documentation implementation is content generation with standard patterns'
  }
};

/**
 * Get platform configuration for an agent
 */
export function getAgentPlatformConfig(agent: AgentType): AgentPlatformConfig {
  const config = AGENT_PLATFORM_MAPPING[agent];
  if (!config) {
    throw new Error(`No platform configuration found for agent: ${agent}`);
  }
  return config;
}

/**
 * Get all agents for a specific platform
 */
export function getAgentsByPlatform(platform: AgentExecutionPlatform): AgentType[] {
  return Object.values(AGENT_PLATFORM_MAPPING)
    .filter(config => config.platform === platform)
    .map(config => config.agent);
}

/**
 * Get agents by capability
 */
export function getAgentsByCapability(capability: string): AgentType[] {
  return Object.values(AGENT_PLATFORM_MAPPING)
    .filter(config => config.capabilities.includes(capability))
    .map(config => config.agent);
}

/**
 * Get analysis agents (Claude Code platform)
 */
export function getAnalysisAgents(): AgentType[] {
  return getAgentsByPlatform('claude-code');
}

/**
 * Get implementation agents (Codex CLI platform)
 */
export function getImplementationAgents(): AgentType[] {
  return getAgentsByPlatform('codex-cli');
}

/**
 * Validate that all agent types have platform mapping
 */
export function validatePlatformMapping(agentTypes: readonly AgentType[]): boolean {
  const mappedAgents = new Set(Object.keys(AGENT_PLATFORM_MAPPING));
  const allAgents = new Set(agentTypes);

  for (const agent of allAgents) {
    if (!mappedAgents.has(agent)) {
      throw new Error(`Agent ${agent} is missing platform mapping`);
    }
  }

  for (const agent of mappedAgents) {
    if (!allAgents.has(agent as AgentType)) {
      throw new Error(`Platform mapping exists for unknown agent: ${agent}`);
    }
  }

  return true;
}

/**
 * Get execution order based on priority and dependencies
 */
export function getExecutionOrder(agents: AgentType[]): {
  analysisPhase: AgentType[];
  implementationPhase: AgentType[];
} {
  const analysisPhase = agents
    .filter(agent => AGENT_PLATFORM_MAPPING[agent].platform === 'claude-code')
    .sort((a, b) => AGENT_PLATFORM_MAPPING[a].priority - AGENT_PLATFORM_MAPPING[b].priority);

  const implementationPhase = agents
    .filter(agent => AGENT_PLATFORM_MAPPING[agent].platform === 'codex-cli')
    .sort((a, b) => AGENT_PLATFORM_MAPPING[a].priority - AGENT_PLATFORM_MAPPING[b].priority);

  return { analysisPhase, implementationPhase };
}