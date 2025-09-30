/**
 * HybridOrchestrator
 *
 * Coordinates agents across multiple platforms (Claude Code + Codex CLI)
 * Executes analysis and implementation phases optimally
 */

import * as fs from 'fs';
import * as path from 'path';
import { MasterOrchestrator, MasterOrchestratorConfig } from './MasterOrchestrator';
import { ClaudeCodeRunner } from '../agents/runners/ClaudeCodeRunner';
import { CodexCliRunner } from '../agents/runners/CodexCliRunner';
import { BaseAgentRunner } from '../agents/runners/BaseAgentRunner';
import {
  AgentType,
  AgentContext,
  AgentOutput,
  AgentStatus,
  AggregatedReport,
  ChangeRequest
} from '../types/agent';
import {
  AGENT_PLATFORM_MAPPING,
  getAgentPlatformConfig,
  getExecutionOrder,
  getAnalysisAgents,
  getImplementationAgents
} from '../config/agent-platform-mapping';

export interface HybridOrchestratorConfig extends MasterOrchestratorConfig {
  claudeCode?: {
    claudeCli?: string;
    defaultModel?: string;
    promptsDir?: string;
  };
  codexCli?: {
    wslCommand?: string;
    codexCommand?: string;
    promptsDir?: string;
  };
  executionMode?: 'sequential' | 'phase-parallel' | 'hybrid';
  enableFallback?: boolean;
}

export class HybridOrchestrator extends MasterOrchestrator {
  private claudeRunner: ClaudeCodeRunner;
  private codexRunner: CodexCliRunner;
  private executionMode: 'sequential' | 'phase-parallel' | 'hybrid';
  private enableFallback: boolean;
  protected hybridConfig: Required<HybridOrchestratorConfig>;

  constructor(config: HybridOrchestratorConfig) {
    super(config);

    this.hybridConfig = {
      ...config,
      workspaceRoot: config.workspaceRoot,
      outputDir: config.outputDir || '.orchestrator',
      enabledAgents: config.enabledAgents || [],
      runInParallel: config.runInParallel ?? true,
      executionMode: config.executionMode || 'hybrid',
      enableFallback: config.enableFallback ?? true,
      claudeCode: config.claudeCode || {},
      codexCli: config.codexCli || {}
    };

    this.executionMode = this.hybridConfig.executionMode;
    this.enableFallback = this.hybridConfig.enableFallback;

    // Initialize platform runners
    this.claudeRunner = new ClaudeCodeRunner({
      workspaceRoot: config.workspaceRoot,
      outputDir: this.hybridConfig.outputDir,
      claudeCli: this.hybridConfig.claudeCode?.claudeCli,
      defaultModel: this.hybridConfig.claudeCode?.defaultModel,
      promptsDir: this.hybridConfig.claudeCode?.promptsDir || path.join(config.workspaceRoot, '.orchestrator', 'prompts')
    });

    this.codexRunner = new CodexCliRunner({
      workspaceRoot: config.workspaceRoot,
      outputDir: this.hybridConfig.outputDir,
      wslCommand: this.hybridConfig.codexCli?.wslCommand,
      codexCommand: this.hybridConfig.codexCli?.codexCommand,
      promptsDir: this.hybridConfig.codexCli?.promptsDir || path.join(config.workspaceRoot, '.orchestrator', 'prompts')
    });
  }

  /**
   * Execute orchestration with hybrid platform approach
   */
  async orchestrate(context: AgentContext): Promise<AggregatedReport> {
    console.log('🚀 Starting Hybrid Orchestration');

    // Validate platform availability
    await this.validatePlatforms();

    try {
      const { analysisPhase, implementationPhase } = getExecutionOrder(this.hybridConfig.enabledAgents);

      console.log(`📊 Analysis Phase: ${analysisPhase.length} agents (Claude Code)`);
      console.log(`⚙️ Implementation Phase: ${implementationPhase.length} agents (Codex CLI)`);

      // Phase 1: Analysis (Claude Code) - Parallel execution
      const analysisResults = await this.executeAnalysisPhase(analysisPhase, context);

      // Create enriched context for implementation phase
      const enrichedContext = this.createEnrichedContext(context, analysisResults);

      // Phase 2: Implementation (Codex CLI) - Sequential execution
      const implementationResults = await this.executeImplementationPhase(implementationPhase, enrichedContext);

      // Aggregate and resolve conflicts
      const allResults = [...analysisResults, ...implementationResults];
      return await this.createHybridReport(allResults, context);

    } catch (error) {
      console.error('❌ Hybrid orchestration failed:', error);
      throw error;
    }
  }

  /**
   * Execute analysis phase with Claude Code runners
   */
  private async executeAnalysisPhase(agents: AgentType[], context: AgentContext): Promise<AgentOutput[]> {
    console.log('\n📊 === ANALYSIS PHASE (Claude Code) ===');

    if (agents.length === 0) {
      console.log('No analysis agents enabled');
      return [];
    }

    const results: AgentOutput[] = [];

    if (this.hybridConfig.runInParallel) {
      // Execute analysis agents in parallel
      const promises = agents.map(agent => this.executeAgentWithPlatform(agent, context));
      const settledResults = await Promise.allSettled(promises);

      settledResults.forEach((result, index) => {
        const agent = agents[index];
        if (result.status === 'fulfilled') {
          results.push(result.value);
          console.log(`✅ ${agent}: ${result.value.status}`);
        } else {
          console.log(`❌ ${agent}: ${result.reason}`);
          results.push(this.createFailedOutput(agent, result.reason));
        }
      });
    } else {
      // Execute analysis agents sequentially
      for (const agent of agents) {
        try {
          const result = await this.executeAgentWithPlatform(agent, context);
          results.push(result);
          console.log(`✅ ${agent}: ${result.status}`);
        } catch (error) {
          console.log(`❌ ${agent}: ${error}`);
          results.push(this.createFailedOutput(agent, error));
        }
      }
    }

    console.log(`📊 Analysis Phase Complete: ${results.filter(r => r.status === 'completed').length}/${results.length} successful`);
    return results;
  }

  /**
   * Execute implementation phase with Codex CLI runners
   */
  private async executeImplementationPhase(agents: AgentType[], context: AgentContext): Promise<AgentOutput[]> {
    console.log('\n⚙️ === IMPLEMENTATION PHASE (Codex CLI) ===');

    if (agents.length === 0) {
      console.log('No implementation agents enabled');
      return [];
    }

    const results: AgentOutput[] = [];

    // Implementation agents run sequentially to avoid file conflicts
    for (const agent of agents) {
      try {
        console.log(`🔧 Executing ${agent}...`);
        const result = await this.executeAgentWithPlatform(agent, context);
        results.push(result);
        console.log(`✅ ${agent}: ${result.status}`);

        // Update context with implementation results for next agent
        context.previousFindings = [...(context.previousFindings || []), result];
      } catch (error) {
        console.log(`❌ ${agent}: ${error}`);
        results.push(this.createFailedOutput(agent, error));
      }
    }

    console.log(`⚙️ Implementation Phase Complete: ${results.filter(r => r.status === 'completed').length}/${results.length} successful`);
    return results;
  }

  /**
   * Execute agent on the appropriate platform
   */
  private async executeAgentWithPlatform(agent: AgentType, context: AgentContext): Promise<AgentOutput> {
    const platformConfig = getAgentPlatformConfig(agent);
    const runner = this.getRunnerForPlatform(platformConfig.platform);

    console.log(`🚀 ${agent} → ${platformConfig.platform} (${platformConfig.model})`);

    try {
      return await runner.runAgent(agent, context, { name: platformConfig.model });
    } catch (error) {
      if (this.enableFallback) {
        console.log(`⚠️ ${agent} failed on ${platformConfig.platform}, attempting fallback...`);
        return await this.attemptFallback(agent, context, platformConfig.platform);
      } else {
        throw error;
      }
    }
  }

  /**
   * Attempt fallback to alternative platform
   */
  private async attemptFallback(
    agent: AgentType,
    context: AgentContext,
    failedPlatform: 'claude-code' | 'codex-cli'
  ): Promise<AgentOutput> {
    const fallbackPlatform = failedPlatform === 'claude-code' ? 'codex-cli' : 'claude-code';
    const fallbackRunner = this.getRunnerForPlatform(fallbackPlatform);

    console.log(`🔄 Fallback: ${agent} → ${fallbackPlatform}`);

    try {
      const result = await fallbackRunner.runAgent(agent, context);
      result.metrics = {
        ...result.metrics,
        fallback_used: true,
        original_platform: failedPlatform,
        fallback_platform: fallbackPlatform
      };
      return result;
    } catch (fallbackError) {
      throw new Error(`Both platforms failed. Original: ${failedPlatform}, Fallback: ${fallbackPlatform}`);
    }
  }

  /**
   * Get runner for platform
   */
  private getRunnerForPlatform(platform: 'claude-code' | 'codex-cli'): BaseAgentRunner {
    switch (platform) {
      case 'claude-code':
        return this.claudeRunner;
      case 'codex-cli':
        return this.codexRunner;
      default:
        throw new Error(`Unknown platform: ${platform}`);
    }
  }

  /**
   * Create enriched context with analysis results
   */
  private createEnrichedContext(originalContext: AgentContext, analysisResults: AgentOutput[]): AgentContext {
    return {
      ...originalContext,
      previousFindings: analysisResults,
      analysisResults: {
        ...originalContext.analysisResults,
        // Add any analysis metrics here
      }
    };
  }

  /**
   * Validate that required platforms are available
   */
  private async validatePlatforms(): Promise<void> {
    console.log('🔍 Validating platform availability...');

    const claudeAvailable = await this.claudeRunner.isAvailable();
    const codexAvailable = await this.codexRunner.isAvailable();

    console.log(`Claude Code: ${claudeAvailable ? '✅' : '❌'}`);
    console.log(`Codex CLI: ${codexAvailable ? '✅' : '❌'}`);

    const analysisAgents = getAnalysisAgents().filter(agent => this.hybridConfig.enabledAgents.includes(agent));
    const implementationAgents = getImplementationAgents().filter(agent => this.hybridConfig.enabledAgents.includes(agent));

    if (analysisAgents.length > 0 && !claudeAvailable) {
      if (!this.enableFallback) {
        throw new Error('Claude Code CLI not available but required for analysis agents');
      } else {
        console.warn('⚠️ Claude Code not available, analysis agents will use fallback');
      }
    }

    if (implementationAgents.length > 0 && !codexAvailable) {
      if (!this.enableFallback) {
        throw new Error('Codex CLI not available but required for implementation agents');
      } else {
        console.warn('⚠️ Codex CLI not available, implementation agents will use fallback');
      }
    }
  }

  /**
   * Create failed output for error cases
   */
  private createFailedOutput(agent: AgentType, error: any): AgentOutput {
    return {
      agent,
      status: 'failed' as AgentStatus,
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : String(error),
      findings: [],
      change_requests: []
    };
  }

  /**
   * Create aggregated report with platform metrics
   */
  private async createHybridReport(results: AgentOutput[], context: AgentContext): Promise<AggregatedReport> {
    // Create base aggregated report structure
    const summary = {
      total_findings: results.reduce((sum, r) => sum + (r.findings?.length || 0), 0),
      critical_issues: results.reduce((sum, r) => sum + (r.findings?.filter(f => f.severity === 'critical').length || 0), 0),
      agents_executed: results.map(r => r.agent),
      conflicts_resolved: 0,
      priority_breakdown: {
        P1: results.reduce((sum, r) => sum + (r.change_requests?.filter(cr => cr.priority === 'P1').length || 0), 0),
        P2: results.reduce((sum, r) => sum + (r.change_requests?.filter(cr => cr.priority === 'P2').length || 0), 0),
        P3: results.reduce((sum, r) => sum + (r.change_requests?.filter(cr => cr.priority === 'P3').length || 0), 0)
      }
    };

    const sub_agent_results = results.reduce((acc, result) => {
      acc[result.agent] = {
        status: result.status,
        findings_count: result.findings?.length || 0,
        critical_issues: result.findings?.filter(f => f.severity === 'critical').length || 0
      };
      return acc;
    }, {} as any);

    const final_change_requests = results.flatMap(r => r.change_requests || []);

    const baseReport: AggregatedReport = {
      summary,
      sub_agent_results,
      final_change_requests,
      metrics: {
        estimated_total_effort: '4h',
        risk_assessment: 'medium',
        blocking_issues: summary.priority_breakdown.P1
      }
    };

    // Add hybrid orchestration metrics
    const claudeResults = results.filter(r => {
      const config = AGENT_PLATFORM_MAPPING[r.agent];
      return config && config.platform === 'claude-code';
    });

    const codexResults = results.filter(r => {
      const config = AGENT_PLATFORM_MAPPING[r.agent];
      return config && config.platform === 'codex-cli';
    });

    const fallbackCount = results.filter(r => r.metrics?.fallback_used).length;

    return {
      ...baseReport,
      metrics: {
        ...baseReport.metrics,
        hybrid_execution: {
          claude_agents: claudeResults.length,
          claude_success: claudeResults.filter(r => r.status === 'completed').length,
          codex_agents: codexResults.length,
          codex_success: codexResults.filter(r => r.status === 'completed').length,
          fallback_used: fallbackCount,
          execution_mode: this.executionMode
        }
      }
    };
  }
}