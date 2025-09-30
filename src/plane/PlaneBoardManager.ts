import { EventEmitter } from 'events';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';

interface PlaneConfig {
  plane: {
    workspace: {
      slug: string;
      api_key: string;
      api_host: string;
    };
    project: {
      name: string;
      description: string;
      identifier: string;
    };
  };
  issue_types: Record<string, any>;
  states: Record<string, any>;
  priorities: Record<string, any>;
  agent_labels: Record<string, any>;
  automation: {
    transitions: any[];
    issue_creation: any[];
  };
}

interface Issue {
  id?: string;
  title: string;
  description: string;
  type: string;
  state: string;
  priority: string;
  labels: string[];
  assignee?: string;
  parent?: string;
  metadata?: Record<string, any>;
}

interface SubAgentResult {
  agent: string;
  status: 'success' | 'failure' | 'warning';
  findings: any[];
  priority: string;
}

interface ValidationResult {
  passed: boolean;
  errors: string[];
  warnings: string[];
  metrics: Record<string, any>;
}

/**
 * PlaneBoardManager handles all interactions with Plane MCP for project management
 * It creates issues, updates states, and syncs with the orchestration pipeline
 */
export class PlaneBoardManager extends EventEmitter {
  private config: PlaneConfig;
  private mcpClient: any; // Will be replaced with actual MCP client
  private issueCache: Map<string, Issue> = new Map();
  private currentCycle?: string;

  constructor(configPath?: string) {
    super();
    const defaultConfigPath = path.join(process.cwd(), '.orchestrator', 'plane-config.yml');
    this.config = this.loadConfig(configPath || defaultConfigPath);
  }

  /**
   * Load Plane configuration from YAML file
   */
  private loadConfig(configPath: string): PlaneConfig {
    try {
      const configContent = fs.readFileSync(configPath, 'utf8');
      const config = yaml.load(configContent) as PlaneConfig;

      // Replace environment variables
      const configStr = JSON.stringify(config);
      const replacedStr = configStr.replace(/\$\{(\w+)\}/g, (_, key) => {
        return process.env[key] || '';
      });

      return JSON.parse(replacedStr);
    } catch (error) {
      throw new Error(`Failed to load Plane config: ${error}`);
    }
  }

  /**
   * Initialize connection to Plane MCP server
   */
  async initialize(): Promise<void> {
    try {
      // TODO: Initialize actual MCP client connection
      // this.mcpClient = await createMCPClient(this.config.plane);

      // Create project if it doesn't exist
      await this.ensureProjectExists();

      // Set up issue types, states, and labels
      await this.setupWorkspaceSchema();

      // Initialize current cycle
      await this.initializeCycle();

      this.emit('initialized');
    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Ensure project exists in Plane workspace
   */
  private async ensureProjectExists(): Promise<void> {
    // TODO: Check if project exists, create if not
    const projectData = {
      name: this.config.plane.project.name,
      description: this.config.plane.project.description,
      identifier: this.config.plane.project.identifier
    };

    // await this.mcpClient.call('create_project', projectData);
  }

  /**
   * Set up issue types, states, and labels in workspace
   */
  private async setupWorkspaceSchema(): Promise<void> {
    // Set up issue types
    for (const [key, issueType] of Object.entries(this.config.issue_types)) {
      // await this.mcpClient.call('create_issue_type', issueType);
    }

    // Set up states
    for (const [key, state] of Object.entries(this.config.states)) {
      // await this.mcpClient.call('create_state', state);
    }

    // Set up labels
    for (const [key, label] of Object.entries(this.config.agent_labels)) {
      // await this.mcpClient.call('create_label', label);
    }
  }

  /**
   * Initialize or get current cycle
   */
  private async initializeCycle(): Promise<void> {
    // TODO: Get or create current sprint cycle
    // this.currentCycle = await this.mcpClient.call('get_current_cycle');
  }

  /**
   * Create issue from orchestrator requirement
   */
  async createRequirementIssue(requirement: {
    title: string;
    description: string;
    priority: string;
  }): Promise<string> {
    const issue: Issue = {
      title: requirement.title,
      description: requirement.description,
      type: 'requirement',
      state: 'todo',
      priority: this.mapPriority(requirement.priority),
      labels: ['orchestrator-created']
    };

    return await this.createIssue(issue);
  }

  /**
   * Create issue for sub-agent task
   */
  async createSubAgentTask(agent: string, parentIssueId?: string): Promise<string> {
    const issue: Issue = {
      title: `[${agent}] Code analysis task`,
      description: `Automated task for ${agent} sub-agent analysis`,
      type: 'sub_agent_task',
      state: 'todo',
      priority: 'medium',
      labels: [agent, 'automated'],
      parent: parentIssueId
    };

    const issueId = await this.createIssue(issue);

    // Auto-transition to analyzing when created
    await this.updateIssueState(issueId, 'analyzing');

    return issueId;
  }

  /**
   * Create issue for validation error
   */
  async createValidationError(error: {
    title: string;
    description: string;
    severity: string;
    agent: string;
  }): Promise<string> {
    const issue: Issue = {
      title: `[Validation] ${error.title}`,
      description: error.description,
      type: 'validation_error',
      state: 'todo',
      priority: this.mapSeverityToPriority(error.severity),
      labels: [error.agent, 'validation-failure'],
      metadata: {
        severity: error.severity,
        detected_by: error.agent
      }
    };

    return await this.createIssue(issue);
  }

  /**
   * Create issue for conflicts between sub-agents
   */
  async createConflictIssue(conflict: {
    agents: string[];
    description: string;
    priority: string;
  }): Promise<string> {
    const issue: Issue = {
      title: `[Conflict] ${conflict.agents.join(' vs ')}`,
      description: conflict.description,
      type: 'conflict',
      state: 'todo',
      priority: this.mapPriority(conflict.priority),
      labels: [...conflict.agents, 'conflict'],
      metadata: {
        conflicting_agents: conflict.agents
      }
    };

    return await this.createIssue(issue);
  }

  /**
   * Update issue state based on orchestration events
   */
  async updateIssueState(issueId: string, newState: string): Promise<void> {
    try {
      // TODO: Call MCP to update issue state
      // await this.mcpClient.call('update_issue', { id: issueId, state: newState });

      const issue = this.issueCache.get(issueId);
      if (issue) {
        issue.state = newState;
        this.emit('issue-updated', { issueId, newState });
      }
    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Process sub-agent results and update issues
   */
  async processSubAgentResults(results: SubAgentResult[]): Promise<void> {
    for (const result of results) {
      // Find or create issue for this agent
      const issueId = await this.findOrCreateAgentIssue(result.agent);

      if (result.status === 'success') {
        await this.updateIssueState(issueId, 'done');
      } else if (result.status === 'failure') {
        await this.updateIssueState(issueId, 'failed');

        // Create validation error issues for each finding
        for (const finding of result.findings) {
          await this.createValidationError({
            title: finding.title || 'Sub-agent finding',
            description: finding.description,
            severity: finding.severity || 'medium',
            agent: result.agent
          });
        }
      }
    }
  }

  /**
   * Process validation results and update board
   */
  async processValidationResults(results: ValidationResult): Promise<void> {
    if (results.passed) {
      // Mark all validation issues as resolved
      await this.resolveValidationIssues();
    } else {
      // Create issues for each error
      for (const error of results.errors) {
        await this.createValidationError({
          title: 'Validation Error',
          description: error,
          severity: 'high',
          agent: 'validator'
        });
      }
    }

    // Update metrics in Plane
    await this.updateProjectMetrics(results.metrics);
  }

  /**
   * Sync with GitHub events
   */
  async syncWithGitHub(event: {
    type: 'commit' | 'pr_opened' | 'pr_merged' | 'pr_closed';
    data: any;
  }): Promise<void> {
    switch (event.type) {
      case 'commit':
        // Update related issues to "implementing"
        await this.updateIssuesFromCommit(event.data);
        break;

      case 'pr_opened':
        // Update related issues to "review"
        await this.updateIssuesFromPR(event.data, 'review');
        break;

      case 'pr_merged':
        // Update related issues to "done"
        await this.updateIssuesFromPR(event.data, 'done');
        break;

      case 'pr_closed':
        // Update related issues back to "implementing"
        await this.updateIssuesFromPR(event.data, 'implementing');
        break;
    }
  }

  /**
   * Generate sprint report
   */
  async generateSprintReport(): Promise<any> {
    // TODO: Aggregate metrics from Plane
    const report = {
      cycle: this.currentCycle,
      issues_created: 0,
      issues_closed: 0,
      validation_failures: 0,
      sub_agent_performance: {},
      improvement_velocity: 0
    };

    return report;
  }

  // Helper methods

  private async createIssue(issue: Issue): Promise<string> {
    try {
      // TODO: Call MCP to create issue
      // const response = await this.mcpClient.call('create_issue', issue);
      // const issueId = response.id;

      const issueId = `ORCH-${Date.now()}`; // Temporary ID
      issue.id = issueId;
      this.issueCache.set(issueId, issue);

      this.emit('issue-created', issue);
      return issueId;
    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  private async findOrCreateAgentIssue(agent: string): Promise<string> {
    // Check cache first
    for (const [id, issue] of this.issueCache) {
      if (issue.labels.includes(agent) && issue.type === 'sub_agent_task') {
        return id;
      }
    }

    // Create new issue
    return await this.createSubAgentTask(agent);
  }

  private async resolveValidationIssues(): Promise<void> {
    for (const [id, issue] of this.issueCache) {
      if (issue.type === 'validation_error' && issue.state !== 'done') {
        await this.updateIssueState(id, 'done');
      }
    }
  }

  private async updateIssuesFromCommit(commitData: any): Promise<void> {
    // Extract issue IDs from commit message
    const issueIds = this.extractIssueIds(commitData.message);

    for (const issueId of issueIds) {
      await this.updateIssueState(issueId, 'implementing');
    }
  }

  private async updateIssuesFromPR(prData: any, newState: string): Promise<void> {
    // Extract issue IDs from PR title and body
    const issueIds = [
      ...this.extractIssueIds(prData.title),
      ...this.extractIssueIds(prData.body)
    ];

    for (const issueId of issueIds) {
      await this.updateIssueState(issueId, newState);
    }
  }

  private async updateProjectMetrics(metrics: Record<string, any>): Promise<void> {
    // TODO: Update project custom fields with metrics
    // await this.mcpClient.call('update_project_metrics', metrics);
  }

  private extractIssueIds(text: string): string[] {
    const pattern = /ORCH-\d+/g;
    return text.match(pattern) || [];
  }

  private mapPriority(priority: string): string {
    const mapping = this.config.priorities[priority];
    return mapping ? mapping.plane_priority : 'medium';
  }

  private mapSeverityToPriority(severity: string): string {
    const severityMap: Record<string, string> = {
      'critical': 'urgent',
      'high': 'high',
      'medium': 'medium',
      'low': 'low'
    };
    return severityMap[severity] || 'medium';
  }
}