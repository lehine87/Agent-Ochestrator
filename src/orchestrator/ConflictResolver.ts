/**
 * ConflictResolver
 *
 * Resolves conflicts between sub-agent recommendations
 * using priority hierarchy and conflict resolution rules
 */

import { AgentType, AgentOutput, ChangeRequest, Priority, AGENT_TYPES } from '../types/agent';

export interface Conflict {
  between: AgentType[];
  issue: string;
  affectedFiles: string[];
  recommendations: Array<{
    agent: AgentType;
    changeRequest: ChangeRequest;
  }>;
}

export interface ResolvedConflict extends Conflict {
  resolution: string;
  rationale: string;
  winner: AgentType;
  selectedChangeRequest: ChangeRequest;
}

export class ConflictResolver {
  /**
   * Priority hierarchy for conflict resolution
   * Higher index = higher priority
   */
  private readonly priorityOrder: AgentType[] = [
    'docs-wiki',
    'rust-bridge',
    'db-schema',
    'perf-tuner',
    'test-engineer',
    'architect',
    'type-guardian',
    'security'
  ];

  /**
   * Detect conflicts between agent outputs
   */
  detectConflicts(agentOutputs: AgentOutput[]): Conflict[] {
    const conflicts: Conflict[] = [];

    // Group change requests by affected files
    const fileToAgents = new Map<string, Array<{ agent: AgentType; cr: ChangeRequest }>>();

    agentOutputs.forEach(output => {
      if (!output.change_requests) return;

      output.change_requests.forEach(cr => {
        cr.files.forEach(file => {
          if (!fileToAgents.has(file)) {
            fileToAgents.set(file, []);
          }
          const agents = fileToAgents.get(file);
          if (agents) {
            agents.push({ agent: output.agent, cr });
          }
        });
      });
    });

    // Find files with multiple change requests
    fileToAgents.forEach((agentCRs, file) => {
      if (agentCRs.length > 1) {
        // Check if change requests are actually conflicting
        const conflicting = this.areConflicting(agentCRs.map(a => a.cr));

        if (conflicting) {
          conflicts.push({
            between: agentCRs.map(a => a.agent),
            issue: `Multiple agents propose changes to ${file}`,
            affectedFiles: [file],
            recommendations: agentCRs.map(a => ({
              agent: a.agent,
              changeRequest: a.cr
            }))
          });
        }
      }
    });

    // Check for logical conflicts (e.g., opposite recommendations)
    conflicts.push(...this.detectLogicalConflicts(agentOutputs));

    return conflicts;
  }

  /**
   * Resolve conflicts using priority hierarchy
   */
  resolveConflicts(conflicts: Conflict[]): ResolvedConflict[] {
    return conflicts.map(conflict => this.resolveConflict(conflict));
  }

  /**
   * Resolve a single conflict
   */
  private resolveConflict(conflict: Conflict): ResolvedConflict {
    // Special case: Security always wins
    if (conflict.between.includes('security')) {
      const securityRec = conflict.recommendations.find(r => r.agent === 'security');
      if (!securityRec) {
        throw new Error('Security agent in conflict but no recommendation found');
      }
      return {
        ...conflict,
        resolution: 'Security takes precedence',
        rationale: 'Security issues must be addressed before other improvements',
        winner: 'security',
        selectedChangeRequest: securityRec.changeRequest
      };
    }

    // Use priority hierarchy
    const sortedAgents = conflict.between.sort((a, b) => {
      return this.getAgentPriority(b) - this.getAgentPriority(a);
    });

    const winner = sortedAgents[0];
    const winnerRec = conflict.recommendations.find(r => r.agent === winner);
    if (!winnerRec) {
      throw new Error(`Winner agent ${winner} not found in recommendations`);
    }

    // Check if we can merge recommendations
    const canMerge = this.canMergeRecommendations(conflict.recommendations);

    if (canMerge) {
      const merged = this.mergeRecommendations(conflict.recommendations);
      return {
        ...conflict,
        resolution: 'Merged compatible recommendations',
        rationale: `All recommendations are compatible and have been combined`,
        winner: winner,
        selectedChangeRequest: merged
      };
    }

    return {
      ...conflict,
      resolution: `${winner} wins by priority`,
      rationale: `Following priority hierarchy: ${sortedAgents.join(' > ')}`,
      winner: winner,
      selectedChangeRequest: winnerRec.changeRequest
    };
  }

  /**
   * Check if change requests are conflicting
   */
  private areConflicting(changeRequests: ChangeRequest[]): boolean {
    // Simple heuristic: if priorities are different or descriptions differ significantly
    if (changeRequests.length < 2) return false;

    const first = changeRequests[0];

    // Check if all are same priority
    const allSamePriority = changeRequests.every(cr => cr.priority === first.priority);

    // Check if descriptions overlap (simple keyword check)
    const keywords = new Set<string>();
    changeRequests.forEach(cr => {
      const words = cr.description.toLowerCase().split(/\s+/);
      words.forEach(w => keywords.add(w));
    });

    // If they share many keywords, they might be compatible
    const sharedKeywords = changeRequests.map(cr => {
      const words = cr.description.toLowerCase().split(/\s+/);
      return words.filter(w => keywords.has(w)).length;
    });

    const avgShared = sharedKeywords.reduce((a, b) => a + b, 0) / sharedKeywords.length;

    // If they share < 30% keywords and have different priorities, they conflict
    if (avgShared < 0.3 && !allSamePriority) {
      return true;
    }

    return false;
  }

  /**
   * Detect logical conflicts (e.g., contradictory recommendations)
   */
  private detectLogicalConflicts(agentOutputs: AgentOutput[]): Conflict[] {
    const conflicts: Conflict[] = [];

    // Example: Type-Guardian wants strict types, Perf-Tuner wants to remove type checks
    // This is a simplified check - real implementation would be more sophisticated

    const typeGuardian = agentOutputs.find(a => a.agent === 'type-guardian');
    const perfTuner = agentOutputs.find(a => a.agent === 'perf-tuner');

    if (typeGuardian?.change_requests && perfTuner?.change_requests) {
      // Check for contradictions (simplified)
      // In real implementation, we'd analyze actual changes
    }

    return conflicts;
  }

  /**
   * Check if recommendations can be merged
   */
  private canMergeRecommendations(
    recommendations: Array<{ agent: AgentType; changeRequest: ChangeRequest }>
  ): boolean {
    // Recommendations can be merged if:
    // 1. They target same files
    // 2. They have compatible acceptance criteria
    // 3. No logical contradictions

    if (recommendations.length < 2) return false;

    const first = recommendations[0].changeRequest;

    // Check if all target same files
    const allSameFiles = recommendations.every(r =>
      r.changeRequest.files.length === first.files.length &&
      r.changeRequest.files.every(f => first.files.includes(f))
    );

    if (!allSameFiles) return false;

    // Check for contradictory keywords in descriptions
    const hasContradiction = recommendations.some((r1, i) =>
      recommendations.slice(i + 1).some(r2 =>
        this.hasContradictoryKeywords(r1.changeRequest.description, r2.changeRequest.description)
      )
    );

    return !hasContradiction;
  }

  /**
   * Merge compatible recommendations
   */
  private mergeRecommendations(
    recommendations: Array<{ agent: AgentType; changeRequest: ChangeRequest }>
  ): ChangeRequest {
    const first = recommendations[0].changeRequest;
    const agents = recommendations.map(r => r.agent);

    return {
      ...first,
      id: `CR-MERGED-${recommendations.map(r => r.changeRequest.id).join('-')}`,
      title: `Merged: ${recommendations.map(r => r.changeRequest.title).join('; ')}`,
      owner: { kind: 'merged', agents }, // Properly typed merged owner
      description: recommendations.map(r =>
        `[${r.agent}] ${r.changeRequest.description}`
      ).join('\n\n'),
      acceptance_criteria: Array.from(
        new Set(recommendations.flatMap(r => r.changeRequest.acceptance_criteria))
      ),
      priority: this.getMergedPriority(recommendations.map(r => r.changeRequest.priority))
    };
  }

  /**
   * Get priority value for agent (higher = more important)
   */
  private getAgentPriority(agent: AgentType): number {
    return this.priorityOrder.indexOf(agent);
  }

  /**
   * Check if two descriptions have contradictory keywords
   */
  private hasContradictoryKeywords(desc1: string, desc2: string): boolean {
    const contradictions = [
      ['add', 'remove'],
      ['increase', 'decrease'],
      ['strict', 'loose'],
      ['enable', 'disable'],
      ['create', 'delete']
    ];

    const desc1Lower = desc1.toLowerCase();
    const desc2Lower = desc2.toLowerCase();

    return contradictions.some(([word1, word2]) =>
      (desc1Lower.includes(word1) && desc2Lower.includes(word2)) ||
      (desc1Lower.includes(word2) && desc2Lower.includes(word1))
    );
  }

  /**
   * Get merged priority (highest priority wins)
   */
  private getMergedPriority(priorities: Priority[]): Priority {
    if (priorities.includes('P1')) return 'P1';
    if (priorities.includes('P2')) return 'P2';
    return 'P3';
  }
}