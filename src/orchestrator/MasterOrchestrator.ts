/**
 * MasterOrchestrator
 *
 * Coordinates sub-agents, resolves conflicts, and produces unified output
 */

import * as fs from 'fs';
import * as path from 'path';
import { SubAgentRunner } from '../agents/SubAgentRunner';
import { ConflictResolver, ResolvedConflict } from './ConflictResolver';
import {
  AgentType,
  AgentContext,
  AgentOutput,
  AgentStatus,
  AggregatedReport,
  ChangeRequest,
  Priority,
  AGENT_TYPES
} from '../types/agent';
import { validateAgentPrompts, serializeOwner } from '../utils/agent-utils';

export interface MasterOrchestratorConfig {
  workspaceRoot: string;
  outputDir?: string;
  enabledAgents?: AgentType[];
  runInParallel?: boolean;
}

export class MasterOrchestrator {
  private subAgentRunner: SubAgentRunner;
  private conflictResolver: ConflictResolver;
  private config: Required<MasterOrchestratorConfig>;

  constructor(config: MasterOrchestratorConfig) {
    this.config = {
      workspaceRoot: config.workspaceRoot,
      outputDir: config.outputDir || path.join(config.workspaceRoot, '.orchestrator'),
      enabledAgents: config.enabledAgents || [
        'architect',
        'type-guardian',
        'test-engineer',
        'security',
        'db-schema',
        'perf-tuner',
        'docs-wiki'
        // 'rust-bridge' - Optional: Enable when Rust integration is needed
      ],
      runInParallel: config.runInParallel ?? true
    };

    const promptsDir = path.join(this.config.outputDir, 'prompts');

    const validation = validateAgentPrompts(this.config.enabledAgents, promptsDir);
    if (!validation.valid) {
      console.warn(`⚠️  Missing prompt files for agents: ${validation.missing.join(', ')}`);
    }

    this.subAgentRunner = new SubAgentRunner({
      promptsDir,
      outputDir: path.join(this.config.outputDir, 'agents')
    });

    this.conflictResolver = new ConflictResolver();
  }

  /**
   * Execute full orchestration workflow
   */
  async orchestrate(context: AgentContext): Promise<AggregatedReport> {
    console.log('🎭 Starting orchestration...\n');

    // Step 1: Run all sub-agents
    console.log(`📊 Running ${this.config.enabledAgents.length} sub-agents...`);
    const agentOutputs = await this.runSubAgents(context);

    // Step 2: Detect conflicts
    console.log('\n🔍 Detecting conflicts...');
    const conflicts = this.conflictResolver.detectConflicts(agentOutputs);
    console.log(`Found ${conflicts.length} conflicts`);

    // Step 3: Resolve conflicts
    console.log('\n⚖️  Resolving conflicts...');
    const resolvedConflicts = this.conflictResolver.resolveConflicts(conflicts);
    console.log(`Resolved ${resolvedConflicts.length} conflicts`);

    // Step 4: Aggregate results
    console.log('\n📋 Aggregating results...');
    const report = this.aggregateResults(agentOutputs, resolvedConflicts);

    // Step 5: Save report
    console.log('\n💾 Saving report...');
    await this.saveReport(report);

    console.log('\n✅ Orchestration complete!\n');

    return report;
  }

  /**
   * Run all enabled sub-agents
   */
  private async runSubAgents(context: AgentContext): Promise<AgentOutput[]> {
    if (this.config.runInParallel) {
      return this.subAgentRunner.runAgents(this.config.enabledAgents, context);
    } else {
      const outputs: AgentOutput[] = [];
      for (const agent of this.config.enabledAgents) {
        console.log(`  Running ${agent}...`);
        const output = await this.subAgentRunner.runAgent(agent, context);
        console.log(`  ✓ ${agent} completed (${output.status})`);
        outputs.push(output);
      }
      return outputs;
    }
  }

  /**
   * Aggregate all results into final report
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

    // Generate next steps
    const nextSteps = this.generateNextSteps(sortedChangeRequests, escalations.length > 0);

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
        blocking_issues: priorityBreakdown.P1
      },
      next_steps: nextSteps
    };
  }

  /**
   * Sort change requests by priority and dependencies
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
   * Estimate total effort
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
   * Assess overall risk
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
   * Generate next steps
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
   * Save aggregated report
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