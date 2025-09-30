import { EventEmitter } from 'events';
import { PlaneBoardManager } from '../plane/PlaneBoardManager';

interface GitHubConfig {
  owner: string;
  repo: string;
  token: string;
  pollingInterval?: number;
}

interface CommitInfo {
  sha: string;
  message: string;
  author: string;
  timestamp: Date;
  files: string[];
}

interface PullRequestInfo {
  number: number;
  title: string;
  body: string;
  state: 'open' | 'closed' | 'merged';
  author: string;
  reviewers: string[];
  labels: string[];
  commits: string[];
}

interface GitHubEvent {
  type: 'push' | 'pr_opened' | 'pr_closed' | 'pr_merged' | 'pr_review' | 'issue_created';
  timestamp: Date;
  data: any;
}

/**
 * GitHubSyncService uses GitHub GraphQL MCP to monitor repository activity
 * and synchronize with Plane boards for real-time project tracking
 */
export class GitHubSyncService extends EventEmitter {
  private config: GitHubConfig;
  private planeManager: PlaneBoardManager;
  private mcpClient: any; // GitHub GraphQL MCP client
  private pollingTimer?: NodeJS.Timer;
  private lastSyncTime: Date;
  private processedEvents: Set<string> = new Set();

  constructor(config: GitHubConfig, planeManager: PlaneBoardManager) {
    super();
    this.config = config;
    this.planeManager = planeManager;
    this.lastSyncTime = new Date();
  }

  /**
   * Initialize GitHub GraphQL MCP connection and start monitoring
   */
  async initialize(): Promise<void> {
    try {
      // TODO: Initialize GitHub GraphQL MCP client
      // this.mcpClient = await createGitHubMCPClient(this.config);

      // Start polling for changes
      this.startPolling();

      // Perform initial sync
      await this.performInitialSync();

      this.emit('initialized');
    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Start polling GitHub for changes
   */
  private startPolling(): void {
    const interval = this.config.pollingInterval || 30000; // Default 30 seconds

    this.pollingTimer = setInterval(async () => {
      await this.checkForUpdates();
    }, interval);
  }

  /**
   * Stop polling
   */
  stop(): void {
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = undefined;
    }
  }

  /**
   * Perform initial sync to get current state
   */
  private async performInitialSync(): Promise<void> {
    // Get recent commits
    const recentCommits = await this.getRecentCommits(10);
    await this.processCommits(recentCommits);

    // Get open PRs
    const openPRs = await this.getOpenPullRequests();
    await this.processPullRequests(openPRs);

    // Get recent issues
    const recentIssues = await this.getRecentIssues(20);
    await this.processIssues(recentIssues);
  }

  /**
   * Check for updates since last sync
   */
  private async checkForUpdates(): Promise<void> {
    try {
      const events = await this.getEventsSince(this.lastSyncTime);

      for (const event of events) {
        if (!this.processedEvents.has(event.id)) {
          await this.processEvent(event);
          this.processedEvents.add(event.id);
        }
      }

      this.lastSyncTime = new Date();
    } catch (error) {
      this.emit('error', error);
    }
  }

  /**
   * Get events since specified time using GitHub GraphQL
   */
  private async getEventsSince(since: Date): Promise<any[]> {
    const query = `
      query GetRecentActivity($owner: String!, $repo: String!, $since: DateTime!) {
        repository(owner: $owner, name: $repo) {
          ref(qualifiedName: "refs/heads/main") {
            target {
              ... on Commit {
                history(since: $since, first: 100) {
                  edges {
                    node {
                      oid
                      message
                      committedDate
                      author {
                        name
                        email
                      }
                    }
                  }
                }
              }
            }
          }
          pullRequests(last: 50, orderBy: {field: UPDATED_AT, direction: DESC}) {
            edges {
              node {
                number
                title
                body
                state
                merged
                createdAt
                updatedAt
                author {
                  login
                }
                commits(last: 100) {
                  edges {
                    node {
                      commit {
                        oid
                        message
                      }
                    }
                  }
                }
                labels(first: 10) {
                  edges {
                    node {
                      name
                    }
                  }
                }
              }
            }
          }
          issues(last: 50, orderBy: {field: UPDATED_AT, direction: DESC}) {
            edges {
              node {
                number
                title
                body
                state
                createdAt
                updatedAt
                author {
                  login
                }
                labels(first: 10) {
                  edges {
                    node {
                      name
                    }
                  }
                }
              }
            }
          }
        }
      }
    `;

    // TODO: Execute GraphQL query via MCP
    // const response = await this.mcpClient.call('graphql_query', { query, variables: { owner, repo, since } });
    // return this.parseGraphQLResponse(response);

    return []; // Temporary
  }

  /**
   * Get recent commits
   */
  private async getRecentCommits(count: number): Promise<CommitInfo[]> {
    const query = `
      query GetRecentCommits($owner: String!, $repo: String!, $count: Int!) {
        repository(owner: $owner, name: $repo) {
          defaultBranchRef {
            target {
              ... on Commit {
                history(first: $count) {
                  edges {
                    node {
                      oid
                      message
                      committedDate
                      author {
                        name
                        email
                      }
                      additions
                      deletions
                      changedFiles
                    }
                  }
                }
              }
            }
          }
        }
      }
    `;

    // TODO: Execute query
    return [];
  }

  /**
   * Get open pull requests
   */
  private async getOpenPullRequests(): Promise<PullRequestInfo[]> {
    const query = `
      query GetOpenPRs($owner: String!, $repo: String!) {
        repository(owner: $owner, name: $repo) {
          pullRequests(states: OPEN, first: 100) {
            edges {
              node {
                number
                title
                body
                state
                author {
                  login
                }
                reviewRequests(first: 10) {
                  edges {
                    node {
                      requestedReviewer {
                        ... on User {
                          login
                        }
                      }
                    }
                  }
                }
                reviews(first: 10) {
                  edges {
                    node {
                      state
                      author {
                        login
                      }
                    }
                  }
                }
                labels(first: 10) {
                  edges {
                    node {
                      name
                    }
                  }
                }
              }
            }
          }
        }
      }
    `;

    // TODO: Execute query
    return [];
  }

  /**
   * Get recent issues
   */
  private async getRecentIssues(count: number): Promise<any[]> {
    const query = `
      query GetRecentIssues($owner: String!, $repo: String!, $count: Int!) {
        repository(owner: $owner, name: $repo) {
          issues(first: $count, orderBy: {field: CREATED_AT, direction: DESC}) {
            edges {
              node {
                number
                title
                body
                state
                author {
                  login
                }
                labels(first: 10) {
                  edges {
                    node {
                      name
                    }
                  }
                }
                linkedPullRequests(first: 5) {
                  edges {
                    node {
                      number
                      state
                    }
                  }
                }
              }
            }
          }
        }
      }
    `;

    // TODO: Execute query
    return [];
  }

  /**
   * Process a GitHub event and update Plane
   */
  private async processEvent(event: GitHubEvent): Promise<void> {
    switch (event.type) {
      case 'push':
        await this.handlePushEvent(event.data);
        break;

      case 'pr_opened':
        await this.handlePROpened(event.data);
        break;

      case 'pr_closed':
        await this.handlePRClosed(event.data);
        break;

      case 'pr_merged':
        await this.handlePRMerged(event.data);
        break;

      case 'pr_review':
        await this.handlePRReview(event.data);
        break;

      case 'issue_created':
        await this.handleIssueCreated(event.data);
        break;
    }

    this.emit('event-processed', event);
  }

  /**
   * Handle push event (new commits)
   */
  private async handlePushEvent(data: any): Promise<void> {
    const commits = data.commits || [];

    for (const commit of commits) {
      // Extract orchestrator-related keywords from commit message
      const keywords = this.extractKeywords(commit.message);

      if (keywords.includes('fix') || keywords.includes('resolve')) {
        // Update related Plane issues to "validating"
        await this.planeManager.syncWithGitHub({
          type: 'commit',
          data: commit
        });
      }

      // Check for sub-agent mentions
      const agents = this.extractAgentMentions(commit.message);
      for (const agent of agents) {
        const issueId = await this.planeManager.createSubAgentTask(agent);
        this.emit('agent-task-created', { agent, issueId, commit: commit.sha });
      }
    }
  }

  /**
   * Handle PR opened event
   */
  private async handlePROpened(data: any): Promise<void> {
    await this.planeManager.syncWithGitHub({
      type: 'pr_opened',
      data
    });

    // Check PR description for orchestrator metadata
    const metadata = this.extractOrchestratorMetadata(data.body);
    if (metadata.validation_required) {
      // Create validation task in Plane
      const issueId = await this.planeManager.createValidationError({
        title: `Validation required for PR #${data.number}`,
        description: `Pull request requires validation before merge`,
        severity: 'medium',
        agent: 'pr-validator'
      });

      this.emit('validation-required', { pr: data.number, issueId });
    }
  }

  /**
   * Handle PR closed event
   */
  private async handlePRClosed(data: any): Promise<void> {
    if (data.merged) {
      await this.handlePRMerged(data);
    } else {
      await this.planeManager.syncWithGitHub({
        type: 'pr_closed',
        data
      });
    }
  }

  /**
   * Handle PR merged event
   */
  private async handlePRMerged(data: any): Promise<void> {
    await this.planeManager.syncWithGitHub({
      type: 'pr_merged',
      data
    });

    // Trigger post-merge validation
    this.emit('trigger-validation', { pr: data.number });
  }

  /**
   * Handle PR review event
   */
  private async handlePRReview(data: any): Promise<void> {
    if (data.state === 'changes_requested') {
      // Create improvement issue in Plane
      const issueId = await this.planeManager.createRequirementIssue({
        title: `Address review comments for PR #${data.pr_number}`,
        description: data.body || 'Changes requested in code review',
        priority: 'high'
      });

      this.emit('review-changes-requested', { pr: data.pr_number, issueId });
    }
  }

  /**
   * Handle new issue created
   */
  private async handleIssueCreated(data: any): Promise<void> {
    // Check if issue is orchestrator-related
    const labels = data.labels.map((l: any) => l.name);

    if (labels.includes('orchestrator') || labels.includes('sub-agent')) {
      // Create corresponding Plane issue
      const issueId = await this.planeManager.createRequirementIssue({
        title: data.title,
        description: data.body || '',
        priority: this.determinePriority(labels)
      });

      this.emit('github-issue-synced', { githubIssue: data.number, planeIssue: issueId });
    }
  }

  /**
   * Process commits batch
   */
  private async processCommits(commits: CommitInfo[]): Promise<void> {
    for (const commit of commits) {
      await this.handlePushEvent({ commits: [commit] });
    }
  }

  /**
   * Process pull requests batch
   */
  private async processPullRequests(prs: PullRequestInfo[]): Promise<void> {
    for (const pr of prs) {
      if (pr.state === 'open') {
        await this.handlePROpened(pr);
      }
    }
  }

  /**
   * Process issues batch
   */
  private async processIssues(issues: any[]): Promise<void> {
    for (const issue of issues) {
      await this.handleIssueCreated(issue);
    }
  }

  /**
   * Get repository metrics for reporting
   */
  async getRepositoryMetrics(): Promise<any> {
    const query = `
      query GetRepoMetrics($owner: String!, $repo: String!) {
        repository(owner: $owner, name: $repo) {
          issues {
            totalCount
          }
          pullRequests {
            totalCount
          }
          stargazerCount
          forkCount
          defaultBranchRef {
            target {
              ... on Commit {
                history {
                  totalCount
                }
              }
            }
          }
        }
      }
    `;

    // TODO: Execute query
    return {
      total_issues: 0,
      total_prs: 0,
      stars: 0,
      forks: 0,
      total_commits: 0
    };
  }

  // Helper methods

  private extractKeywords(text: string): string[] {
    const keywords = ['fix', 'resolve', 'implement', 'refactor', 'test', 'docs'];
    const found: string[] = [];

    for (const keyword of keywords) {
      if (text.toLowerCase().includes(keyword)) {
        found.push(keyword);
      }
    }

    return found;
  }

  private extractAgentMentions(text: string): string[] {
    const agents = [
      'architect',
      'type-guardian',
      'test-engineer',
      'security-policy',
      'db-schema',
      'perf-tuner',
      'docs-wiki',
      'rust-bridge'
    ];

    const mentioned: string[] = [];
    for (const agent of agents) {
      if (text.toLowerCase().includes(agent)) {
        mentioned.push(agent);
      }
    }

    return mentioned;
  }

  private extractOrchestratorMetadata(text: string): any {
    const metadata: any = {
      validation_required: false,
      agents_mentioned: [],
      priority: 'medium'
    };

    // Check for validation tags
    if (text.includes('[validation-required]') || text.includes('[needs-validation]')) {
      metadata.validation_required = true;
    }

    // Extract agent mentions
    metadata.agents_mentioned = this.extractAgentMentions(text);

    // Extract priority
    if (text.includes('[P1]') || text.includes('[urgent]')) {
      metadata.priority = 'urgent';
    } else if (text.includes('[P2]') || text.includes('[high]')) {
      metadata.priority = 'high';
    } else if (text.includes('[P3]') || text.includes('[low]')) {
      metadata.priority = 'low';
    }

    return metadata;
  }

  private determinePriority(labels: string[]): string {
    if (labels.includes('urgent') || labels.includes('P1')) return 'urgent';
    if (labels.includes('high') || labels.includes('P2')) return 'high';
    if (labels.includes('low') || labels.includes('P3')) return 'low';
    return 'medium';
  }
}