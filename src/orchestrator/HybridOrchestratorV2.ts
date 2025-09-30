/**
 * HybridOrchestratorV2
 *
 * Complete standalone orchestrator with multi-platform support
 * Combines MasterOrchestrator features with hybrid execution
 */

import * as fs from 'fs';
import * as path from 'path';
import { ClaudeCodeRunner } from '../agents/runners/ClaudeCodeRunner';
import { CodexCliRunner } from '../agents/runners/CodexCliRunner';
import { BaseAgentRunner } from '../agents/runners/BaseAgentRunner';
import { ConflictResolver, ResolvedConflict } from './ConflictResolver';
import {
  AgentType,
  AgentContext,
  AgentOutput,
  AgentStatus,
  AggregatedReport,
  ChangeRequest,
  Priority
} from '../types/agent';
import {
  AGENT_PLATFORM_MAPPING,
  getAgentPlatformConfig,
  getExecutionOrder,
  getAnalysisAgents,
  getImplementationAgents
} from '../config/agent-platform-mapping';
import { validateAgentPrompts, serializeOwner } from '../utils/agent-utils';

export interface HybridOrchestratorConfig {
  workspaceRoot: string;
  outputDir?: string;
  enabledAgents?: AgentType[];
  runInParallel?: boolean;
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

export class HybridOrchestratorV2 {
  private claudeRunner: ClaudeCodeRunner;
  private codexRunner: CodexCliRunner;
  private conflictResolver: ConflictResolver;
  private config: Required<HybridOrchestratorConfig>;

  constructor(config: HybridOrchestratorConfig) {
    this.config = {
      workspaceRoot: config.workspaceRoot,
      outputDir: config.outputDir || path.join(config.workspaceRoot, '.orchestrator'),
      enabledAgents: config.enabledAgents || [
        'architect', 'type-guardian', 'test-engineer', 'security',
        'db-schema', 'perf-tuner', 'refactor-agent', 'test-agent'
      ],
      runInParallel: config.runInParallel ?? true,
      claudeCode: {
        claudeCli: config.claudeCode?.claudeCli || 'claude',
        defaultModel: config.claudeCode?.defaultModel || 'claude-4-sonnet',
        promptsDir: config.claudeCode?.promptsDir || path.join(config.workspaceRoot, '.orchestrator', 'prompts')
      },
      codexCli: {
        wslCommand: config.codexCli?.wslCommand || 'wsl',
        codexCommand: config.codexCli?.codexCommand || 'codex',
        promptsDir: config.codexCli?.promptsDir || path.join(config.workspaceRoot, '.orchestrator', 'prompts')
      },
      executionMode: config.executionMode || 'hybrid',
      enableFallback: config.enableFallback ?? true
    };

    // Validate prompt files
    const promptsDir = this.config.claudeCode.promptsDir!;  // Non-null assertion since we set default
    const validation = validateAgentPrompts(this.config.enabledAgents, promptsDir);
    if (!validation.valid) {
      console.warn(`⚠️  Missing prompt files for agents: ${validation.missing.join(', ')}`);
    }

    // Initialize platform runners
    this.claudeRunner = new ClaudeCodeRunner({
      workspaceRoot: config.workspaceRoot,
      outputDir: path.join(this.config.outputDir, 'agents'),
      claudeCli: this.config.claudeCode.claudeCli,
      defaultModel: this.config.claudeCode.defaultModel,
      promptsDir: this.config.claudeCode.promptsDir
    });

    this.codexRunner = new CodexCliRunner({
      workspaceRoot: config.workspaceRoot,
      outputDir: path.join(this.config.outputDir, 'agents'),
      wslCommand: this.config.codexCli.wslCommand,
      codexCommand: this.config.codexCli.codexCommand,
      promptsDir: this.config.codexCli.promptsDir
    });

    this.conflictResolver = new ConflictResolver();
  }

  /**
   * Main orchestration workflow
   */
  async orchestrate(context: AgentContext): Promise<AggregatedReport> {
    console.log('🚀 Starting Hybrid Orchestration\n');

    // Step 1: Validate platforms
    await this.validatePlatforms();

    // Step 2: Execute agents by phase
    const allResults = await this.executeAgentsByMode(context);

    // Step 3: Detect and resolve conflicts
    console.log('\n🔍 Detecting conflicts...');
    const conflicts = this.conflictResolver.detectConflicts(allResults);
    console.log(`Found ${conflicts.length} conflicts`);

    console.log('\n⚖️  Resolving conflicts...');
    const resolvedConflicts = this.conflictResolver.resolveConflicts(conflicts);
    console.log(`Resolved ${resolvedConflicts.length} conflicts`);

    // Step 4: Aggregate results
    console.log('\n📋 Aggregating results...');
    const report = this.aggregateResults(allResults, resolvedConflicts);

    // Step 5: Save results
    console.log('\n💾 Saving report...');
    await this.saveReport(report);

    console.log('\n✅ Hybrid Orchestration complete!\n');
    return report;
  }

  /**
   * Execute agents based on execution mode
   */
  private async executeAgentsByMode(context: AgentContext): Promise<AgentOutput[]> {
    const { analysisPhase, implementationPhase } = getExecutionOrder(this.config.enabledAgents);

    console.log(`📊 Analysis Phase: ${analysisPhase.length} agents (Claude Code)`);
    console.log(`⚙️ Implementation Phase: ${implementationPhase.length} agents (Codex CLI)`);

    switch (this.config.executionMode) {
      case 'hybrid':
        return this.executeHybridMode(analysisPhase, implementationPhase, context);
      case 'sequential':
        return this.executeSequentialMode([...analysisPhase, ...implementationPhase], context);
      case 'phase-parallel':
        return this.executePhaseParallelMode(analysisPhase, implementationPhase, context);
      default:
        throw new Error(`Unknown execution mode: ${this.config.executionMode}`);
    }
  }

  /**
   * Hybrid mode: Analysis parallel, then Implementation sequential
   */
  private async executeHybridMode(
    analysisPhase: AgentType[],
    implementationPhase: AgentType[],
    context: AgentContext
  ): Promise<AgentOutput[]> {
    // Phase 1: Analysis (parallel)
    const analysisResults = await this.executeAnalysisPhase(analysisPhase, context);

    // Phase 2: Implementation (sequential with enriched context)
    const enrichedContext = this.createEnrichedContext(context, analysisResults);
    const implementationResults = await this.executeImplementationPhase(implementationPhase, enrichedContext);

    return [...analysisResults, ...implementationResults];
  }

  /**
   * Sequential mode: All agents one by one
   */
  private async executeSequentialMode(agents: AgentType[], context: AgentContext): Promise<AgentOutput[]> {
    console.log('\n🔄 === SEQUENTIAL EXECUTION ===');
    const results: AgentOutput[] = [];

    for (const agent of agents) {
      try {
        console.log(`🔧 Executing ${agent}...`);
        const result = await this.executeAgentWithPlatform(agent, context);
        results.push(result);
        console.log(`✅ ${agent}: ${result.status}`);

        // Add result to context for next agents
        context.previousFindings = [...(context.previousFindings || []), result];
      } catch (error) {
        console.log(`❌ ${agent}: ${error}`);
        results.push(this.createFailedOutput(agent, error));
      }
    }

    return results;
  }

  /**
   * Phase parallel mode: Both phases run in parallel
   */
  private async executePhaseParallelMode(
    analysisPhase: AgentType[],
    implementationPhase: AgentType[],
    context: AgentContext
  ): Promise<AgentOutput[]> {
    console.log('\n⚡ === PHASE PARALLEL EXECUTION ===');

    const [analysisResults, implementationResults] = await Promise.all([
      this.executeAnalysisPhase(analysisPhase, context),
      this.executeImplementationPhase(implementationPhase, context)
    ]);

    return [...analysisResults, ...implementationResults];
  }

  /**
   * Execute analysis phase with Claude Code
   */
  private async executeAnalysisPhase(agents: AgentType[], context: AgentContext): Promise<AgentOutput[]> {
    console.log('\n📊 === ANALYSIS PHASE (Claude Code) ===');

    if (agents.length === 0) {
      console.log('No analysis agents enabled');
      return [];
    }

    const results = await this.executeAgentsInParallel(agents, context);
    console.log(`📊 Analysis Phase Complete: ${results.filter(r => r.status === 'completed').length}/${results.length} successful`);
    return results;
  }

  /**
   * Execute implementation phase with Codex CLI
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

        // Update context with implementation results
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
   * Execute agents in parallel
   */
  private async executeAgentsInParallel(agents: AgentType[], context: AgentContext): Promise<AgentOutput[]> {
    if (this.config.runInParallel) {
      const promises = agents.map(agent => this.executeAgentWithPlatform(agent, context));
      const settledResults = await Promise.allSettled(promises);

      return settledResults.map((result, index) => {
        const agent = agents[index];
        if (result.status === 'fulfilled') {
          console.log(`✅ ${agent}: ${result.value.status}`);
          return result.value;
        } else {
          console.log(`❌ ${agent}: ${result.reason}`);
          return this.createFailedOutput(agent, result.reason);
        }
      });
    } else {
      const results: AgentOutput[] = [];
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
      return results;
    }
  }

  /**
   * Execute agent on appropriate platform
   */
  private async executeAgentWithPlatform(agent: AgentType, context: AgentContext): Promise<AgentOutput> {
    const platformConfig = getAgentPlatformConfig(agent);
    const runner = this.getRunnerForPlatform(platformConfig.platform);

    console.log(`🚀 ${agent} → ${platformConfig.platform} (${platformConfig.model})`);

    try {
      return await runner.runAgent(agent, context, { name: platformConfig.model });
    } catch (error) {
      if (this.config.enableFallback) {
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
      previousFindings: analysisResults
    };
  }

  /**
   * Validate platform availability
   */
  private async validatePlatforms(): Promise<void> {
    console.log('🔍 Validating platform availability...');

    const claudeAvailable = await this.claudeRunner.isAvailable();
    const codexAvailable = await this.codexRunner.isAvailable();

    console.log(`Claude Code: ${claudeAvailable ? '✅' : '❌'}`);
    console.log(`Codex CLI: ${codexAvailable ? '✅' : '❌'}`);

    const analysisAgents = getAnalysisAgents().filter(agent => this.config.enabledAgents.includes(agent));
    const implementationAgents = getImplementationAgents().filter(agent => this.config.enabledAgents.includes(agent));

    if (analysisAgents.length > 0 && !claudeAvailable && !this.config.enableFallback) {
      throw new Error('Claude Code CLI not available but required for analysis agents');
    }

    if (implementationAgents.length > 0 && !codexAvailable && !this.config.enableFallback) {
      throw new Error('Codex CLI not available but required for implementation agents');
    }

    if (!claudeAvailable && !codexAvailable) {
      throw new Error('No platforms available');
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
   * Aggregate results with conflict resolution (from MasterOrchestrator)
   */
  private aggregateResults(
    agentOutputs: AgentOutput[],
    resolvedConflicts: ResolvedConflict[]
  ): AggregatedReport {
    // Collect all change requests
    const allChangeRequests = new Map<string, ChangeRequest>();

    agentOutputs.forEach(output => {
      output.change_requests?.forEach(cr => {
        allChangeRequests.set(cr.id, cr);
      });
    });

    // Replace conflicting change requests with resolved ones
    resolvedConflicts.forEach(conflict => {
      // Remove original conflicting requests
      conflict.selectedChangeRequest.files.forEach(file => {
        Array.from(allChangeRequests.values()).forEach(cr => {
          if (cr.files.includes(file) && cr.id !== conflict.selectedChangeRequest.id) {
            allChangeRequests.delete(cr.id);
          }
        });
      });

      // Add resolved request
      allChangeRequests.set(conflict.selectedChangeRequest.id, conflict.selectedChangeRequest);
    });

    // Sort by priority
    const sortedChangeRequests = this.sortByPriority(Array.from(allChangeRequests.values()));

    // Build priority breakdown
    const priorityBreakdown = {
      P1: sortedChangeRequests.filter(cr => cr.priority === 'P1').length,
      P2: sortedChangeRequests.filter(cr => cr.priority === 'P2').length,
      P3: sortedChangeRequests.filter(cr => cr.priority === 'P3').length
    };

    // Count findings
    const totalFindings = agentOutputs.reduce((sum, output) =>
      sum + (output.findings?.length || 0), 0
    );

    const criticalIssues = agentOutputs.reduce((sum, output) =>
      sum + (output.findings?.filter(f => f.severity === 'critical' || f.severity === 'high').length || 0), 0
    );

    // Build sub-agent results summary
    const subAgentResults: Partial<Record<AgentType, {
      status: AgentStatus;
      findings_count: number;
      critical_issues: number;
    }>> = {};
    agentOutputs.forEach(output => {
      subAgentResults[output.agent] = {
        status: output.status,
        findings_count: output.findings?.length || 0,
        critical_issues: output.findings?.filter(f => f.severity === 'critical' || f.severity === 'high').length || 0
      };
    });

    // Check for escalations
    const escalations = agentOutputs
      .filter(output => output.status === 'needs_human')
      .map(output => ({
        agent: output.agent,
        reason: output.needs_human_reason || 'Unknown reason',
        recommendation: 'Human intervention required'
      }));

    // Add hybrid execution metrics
    const claudeResults = agentOutputs.filter(r => {
      const config = AGENT_PLATFORM_MAPPING[r.agent];
      return config && config.platform === 'claude-code';
    });

    const codexResults = agentOutputs.filter(r => {
      const config = AGENT_PLATFORM_MAPPING[r.agent];
      return config && config.platform === 'codex-cli';
    });

    const fallbackCount = agentOutputs.filter(r => r.metrics?.fallback_used).length;

    return {
      summary: {
        total_findings: totalFindings,
        critical_issues: criticalIssues,
        agents_executed: agentOutputs.map(o => o.agent),
        conflicts_resolved: resolvedConflicts.length,
        priority_breakdown: priorityBreakdown
      },
      sub_agent_results: subAgentResults,
      conflicts: resolvedConflicts.map(c => ({
        between: c.between,
        issue: `Change requests conflict`,
        resolution: c.resolution,
        rationale: c.rationale
      })),
      final_change_requests: sortedChangeRequests,
      escalations: escalations.length > 0 ? escalations : undefined,
      metrics: {
        estimated_total_effort: this.estimateTotalEffort(sortedChangeRequests),
        risk_assessment: this.assessRisk(sortedChangeRequests),
        blocking_issues: priorityBreakdown.P1,
        hybrid_execution: {
          claude_agents: claudeResults.length,
          claude_success: claudeResults.filter(r => r.status === 'completed').length,
          codex_agents: codexResults.length,
          codex_success: codexResults.filter(r => r.status === 'completed').length,
          fallback_used: fallbackCount,
          execution_mode: this.config.executionMode
        }
      },
      next_steps: this.generateNextSteps(sortedChangeRequests, escalations.length > 0)
    };
  }

  /**
   * Sort change requests by priority and dependencies (from MasterOrchestrator)
   */
  private sortByPriority(changeRequests: ChangeRequest[]): ChangeRequest[] {
    const priorityOrder: Record<Priority, number> = { P1: 3, P2: 2, P3: 1 };

    return changeRequests.sort((a, b) => {
      // First by priority
      const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
      if (priorityDiff !== 0) return priorityDiff;

      // Then by dependencies (items with no dependencies first)
      const aDeps = a.dependencies?.length || 0;
      const bDeps = b.dependencies?.length || 0;
      return aDeps - bDeps;
    });
  }

  /**
   * Estimate total effort (from MasterOrchestrator)
   */
  private estimateTotalEffort(changeRequests: ChangeRequest[]): string {
    const efforts = changeRequests
      .map(cr => cr.estimated_effort)
      .filter((e): e is string => e !== undefined);

    if (efforts.length === 0) return 'Unknown';

    // Simple sum of hours (assuming format like "2h", "30m", etc.)
    let totalMinutes = 0;
    efforts.forEach(effort => {
      const hours = effort.match(/(\d+)h/);
      const minutes = effort.match(/(\d+)m/);
      if (hours) totalMinutes += parseInt(hours[1]) * 60;
      if (minutes) totalMinutes += parseInt(minutes[1]);
    });

    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;

    return `${hours}h ${mins}m`;
  }

  /**
   * Assess overall risk (from MasterOrchestrator)
   */
  private assessRisk(changeRequests: ChangeRequest[]): 'low' | 'medium' | 'high' {
    const hasHighRisk = changeRequests.some(cr => cr.risk === 'high');
    const hasMediumRisk = changeRequests.some(cr => cr.risk === 'medium');
    const hasP1 = changeRequests.some(cr => cr.priority === 'P1');

    if (hasHighRisk || (hasP1 && changeRequests.length > 5)) return 'high';
    if (hasMediumRisk || hasP1) return 'medium';
    return 'low';
  }

  /**
   * Generate next steps (from MasterOrchestrator)
   */
  private generateNextSteps(changeRequests: ChangeRequest[], hasEscalations: boolean): string[] {
    const steps: string[] = [];

    if (hasEscalations) {
      steps.push('Review escalations requiring human intervention');
    }

    const p1Requests = changeRequests.filter(cr => cr.priority === 'P1');
    if (p1Requests.length > 0) {
      steps.push(`Implement ${p1Requests.length} P1 (blocking) change requests`);
    }

    steps.push('Run validation suite (tsc, eslint, tests)');

    const p2Requests = changeRequests.filter(cr => cr.priority === 'P2');
    if (p2Requests.length > 0) {
      steps.push(`Implement ${p2Requests.length} P2 (core) change requests if P1 passes`);
    }

    steps.push('Generate final metrics report');

    return steps;
  }

  /**
   * Save aggregated report (from MasterOrchestrator)
   */
  private async saveReport(report: AggregatedReport): Promise<void> {
    const reportFile = path.join(this.config.outputDir, 'report.json');
    const crFile = path.join(this.config.outputDir, 'final_change_requests.json');

    try {
      const serializedReport = {
        ...report,
        final_change_requests: report.final_change_requests.map(cr => ({
          ...cr,
          owner: serializeOwner(cr.owner)
        }))
      };

      // Ensure output directory exists
      if (!fs.existsSync(this.config.outputDir)) {
        fs.mkdirSync(this.config.outputDir, { recursive: true });
      }

      fs.writeFileSync(reportFile, JSON.stringify(serializedReport, null, 2));
      console.log(`  Report saved to: ${reportFile}`);

      fs.writeFileSync(crFile, JSON.stringify(serializedReport.final_change_requests, null, 2));
      console.log(`  Change requests saved to: ${crFile}`);
    } catch (error) {
      console.error(`  ❌ Failed to save report: ${error}`);
      throw new Error(`Failed to save orchestration report: ${error}`);
    }
  }
}