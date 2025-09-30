/**
 * CodexCliRunner
 *
 * Executes implementation agents via Codex CLI running in WSL
 */

import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { AgentType, AgentContext, AgentOutput, AgentStatus } from '../../types/agent';
import { BaseAgentRunner, AgentRunnerConfig, PlatformCapabilities, ModelConfig } from './BaseAgentRunner';

export interface CodexCliRunnerConfig extends AgentRunnerConfig {
  wslCommand?: string;
  codexCommand?: string;
  promptsDir?: string;
}

export class CodexCliRunner extends BaseAgentRunner {
  private wslCommand: string;
  private codexCommand: string;
  private promptsDir: string;

  constructor(config: CodexCliRunnerConfig) {
    super(config);
    this.wslCommand = config.wslCommand || 'wsl';
    this.codexCommand = config.codexCommand || 'codex';
    this.promptsDir = config.promptsDir || path.join(config.workspaceRoot, '.orchestrator', 'prompts');
  }

  getPlatformName(): string {
    return 'codex-cli';
  }

  getCapabilities(): PlatformCapabilities {
    return {
      supportsAnalysis: false,
      supportsImplementation: true,
      supportsCodeGeneration: true,
      supportsFileModification: true, // Codex는 파일 수정 특화
      supportsConcurrentExecution: false // WSL 제한으로 순차 실행
    };
  }

  getAvailableModels(): ModelConfig[] {
    return [
      {
        name: 'gpt-5-codex',
        maxTokens: 32768,
        timeout: 240000, // 4분 - 코드 생성이 오래 걸릴 수 있음
      }
    ];
  }

  getDefaultModel(): ModelConfig {
    return this.getAvailableModels()[0];
  }

  async isAvailable(): Promise<boolean> {
    return new Promise((resolve) => {
      const proc = spawn(this.wslCommand, ['--', this.codexCommand, '--version'], {
        shell: false,
        windowsHide: true,
        timeout: 20000,
        stdio: ['ignore', 'pipe', 'pipe']
      });

      let hasOutput = false;

      proc.stdout.on('data', () => {
        hasOutput = true;
      });

      proc.stderr.on('data', () => {
        hasOutput = true;
      });

      proc.on('close', (code) => {
        resolve(code === 0 || hasOutput);
      });

      proc.on('error', () => {
        resolve(false);
      });
    });
  }

  async runAgent(agent: AgentType, context: AgentContext, modelConfig?: ModelConfig): Promise<AgentOutput> {
    this.validateContext(context);

    const model = modelConfig || this.getDefaultModel();
    const promptFile = path.join(this.promptsDir, `${agent}.md`);

    if (!fs.existsSync(promptFile)) {
      throw new Error(`Prompt file not found: ${promptFile}`);
    }

    // Ensure output directory exists
    if (!fs.existsSync(this.config.outputDir)) {
      fs.mkdirSync(this.config.outputDir, { recursive: true });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const logFile = path.join(this.config.outputDir, `${agent}_${timestamp}.log`);

    return this.executeWithRetry(async () => {
      const prompt = await this.buildImplementationPrompt(agent, context, promptFile);
      const result = await this.executeCodex(prompt, model, logFile, context);

      return this.parseAgentOutput(agent, result);
    });
  }

  private async buildImplementationPrompt(agent: AgentType, context: AgentContext, promptFile: string): Promise<string> {
    const promptTemplate = fs.readFileSync(promptFile, 'utf-8');

    // Build implementation-focused context
    const contextInfo = this.buildImplementationContext(context);

    const prompt = `${promptTemplate}

## Implementation Context
${contextInfo}

## Task Instructions
You are working in a WSL environment. Use the provided context to implement the requested changes.
Make actual file modifications and ensure all changes are properly saved.

Focus on:
1. Code generation and modification
2. File system operations
3. Executable implementations
4. Following change request specifications exactly

Return JSON with implementation results and any generated/modified files.`;

    return prompt;
  }

  private buildImplementationContext(context: AgentContext): string {
    let info = `Workspace: ${this.toWSLPath(context.workspaceRoot)}\n`;

    if (context.files && context.files.length > 0) {
      info += '\n### Files to Modify:\n';
      context.files.forEach((file, index) => {
        const wslPath = this.toWSLPath(path.join(context.workspaceRoot, file.path));
        info += `\n#### File ${index + 1}: ${wslPath}\n\`\`\`\n${file.content}\n\`\`\`\n`;
      });
    }

    // Add change requests from previous analysis if available
    if (context.previousFindings && context.previousFindings.length > 0) {
      info += '\n### Change Requests to Implement:\n';
      context.previousFindings.forEach(finding => {
        if (finding.change_requests && finding.change_requests.length > 0) {
          finding.change_requests.forEach(cr => {
            info += `\n**${cr.id}: ${cr.title}**\n`;
            info += `Priority: ${cr.priority}\n`;
            info += `Description: ${cr.description}\n`;
            info += `Files: ${cr.files.join(', ')}\n`;
            info += `Acceptance Criteria:\n`;
            cr.acceptance_criteria.forEach(ac => {
              info += `- ${ac}\n`;
            });
          });
        }
      });
    }

    return info;
  }

  private toWSLPath(windowsPath: string): string {
    // Convert C:\foo\bar to /mnt/c/foo/bar
    const normalized = windowsPath.replace(/\\/g, '/');
    const match = normalized.match(/^([A-Za-z]):(.*)/);
    if (match) {
      const drive = match[1].toLowerCase();
      const pathPart = match[2];
      return `/mnt/${drive}${pathPart}`;
    }
    return normalized;
  }

  private async executeCodex(prompt: string, model: ModelConfig, logFile: string, context: AgentContext): Promise<string> {
    return new Promise((resolve, reject) => {
      const wslWorkspace = this.toWSLPath(context.workspaceRoot);

      const args = [
        '--',
        this.codexCommand,
        'exec',
        '--full-auto',
        '--model', model.name,
        '--skip-git-repo-check',
        '-C', wslWorkspace
      ];

      const proc = spawn(this.wslCommand, args, {
        shell: false,
        timeout: model.timeout || this.config.timeout,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
        env: {
          ...process.env,
          CODEX_SKIP_GIT_REPO_CHECK: '1',
          CODEX_CLI_SKIP_GIT_REPO_CHECK: '1'
        }
      });

      let stdout = '';
      let stderr = '';

      // Send prompt via stdin to avoid shell escaping issues
      proc.stdin.write(prompt + '\n');
      proc.stdin.end();

      proc.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      proc.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      proc.on('close', (code, signal) => {
        // Log execution details
        const logData = {
          timestamp: new Date().toISOString(),
          model: model.name,
          workspace: wslWorkspace,
          args,
          code,
          signal,
          stdout: stdout.slice(0, 5000), // Larger for implementation logs
          stderr: stderr.slice(0, 2000)
        };

        try {
          fs.writeFileSync(logFile, JSON.stringify(logData, null, 2));
        } catch (logError) {
          console.warn(`Failed to write log file: ${logError}`);
        }

        if (signal) {
          reject(new Error(`Codex CLI timed out (signal: ${signal})`));
          return;
        }

        if (code === 0) {
          resolve(stdout);
        } else {
          reject(new Error(`Codex CLI failed with code ${code}: ${stderr}`));
        }
      });

      proc.on('error', (error) => {
        reject(new Error(`Failed to execute Codex CLI: ${error.message}`));
      });
    });
  }

  private parseAgentOutput(agent: AgentType, rawOutput: string): AgentOutput {
    // Try to extract JSON from Codex output (it often includes logs)
    const parsed = this.parseJsonSafely(rawOutput);

    if (parsed.error) {
      // If no JSON found, create output based on execution success
      const hasErrorKeywords = rawOutput.toLowerCase().includes('error') ||
                              rawOutput.toLowerCase().includes('failed') ||
                              rawOutput.toLowerCase().includes('exception');

      return {
        agent,
        status: hasErrorKeywords ? 'failed' as AgentStatus : 'completed' as AgentStatus,
        timestamp: new Date().toISOString(),
        findings: [
          {
            type: 'implementation_result',
            severity: hasErrorKeywords ? 'high' : 'low' as any,
            location: 'codex_execution',
            description: hasErrorKeywords ? 'Implementation encountered errors' : 'Implementation completed',
            impact: parsed.error
          }
        ],
        change_requests: [],
        metrics: {
          execution_output: rawOutput.slice(0, 1000)
        }
      };
    }

    const json = parsed.json as any;

    // Handle different Codex response formats
    let actualResult = json;
    if (json.result) actualResult = json.result;
    if (json.response) actualResult = json.response;
    if (json.output) actualResult = json.output;

    // Create standardized agent output
    const output: AgentOutput = {
      agent,
      status: this.determineStatus(actualResult, rawOutput),
      timestamp: actualResult.timestamp || new Date().toISOString(),
      findings: this.extractFindings(actualResult, rawOutput),
      change_requests: actualResult.change_requests || [],
      metrics: {
        ...actualResult.metrics,
        execution_output: rawOutput.slice(0, 1000),
        files_modified: this.extractModifiedFiles(rawOutput)
      },
      error: actualResult.error,
      needs_human_reason: actualResult.needs_human_reason
    };

    return output;
  }

  private determineStatus(result: any, rawOutput: string): AgentStatus {
    if (result.status) return result.status;

    const hasError = rawOutput.toLowerCase().includes('error') ||
                    rawOutput.toLowerCase().includes('failed');
    const hasSuccess = rawOutput.toLowerCase().includes('success') ||
                      rawOutput.toLowerCase().includes('completed') ||
                      rawOutput.toLowerCase().includes('done');

    if (hasError && !hasSuccess) return 'failed';
    if (hasSuccess) return 'completed';
    return 'completed'; // Default to completed for Codex
  }

  private extractFindings(result: any, rawOutput: string): any[] {
    if (result.findings) return result.findings;

    const findings = [];

    // Extract file operations
    const fileOperations = this.extractFileOperations(rawOutput);
    if (fileOperations.length > 0) {
      findings.push({
        type: 'file_operations',
        severity: 'low',
        location: 'filesystem',
        description: `Modified ${fileOperations.length} file(s)`,
        impact: `Files changed: ${fileOperations.join(', ')}`
      });
    }

    // Extract any error patterns
    const errorMatch = rawOutput.match(/error[:\s]+(.+)/i);
    if (errorMatch) {
      findings.push({
        type: 'execution_error',
        severity: 'high',
        location: 'codex_execution',
        description: 'Execution error encountered',
        impact: errorMatch[1].slice(0, 200)
      });
    }

    return findings;
  }

  private extractFileOperations(output: string): string[] {
    const operations: string[] = [];

    // Common file operation patterns in Codex output
    const patterns = [
      /(?:created|modified|updated|wrote)\s+(?:file\s+)?([^\s\n]+\.\w+)/gi,
      /writing\s+to\s+([^\s\n]+\.\w+)/gi,
      /saved\s+([^\s\n]+\.\w+)/gi
    ];

    patterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(output)) !== null) {
        operations.push(match[1]);
      }
    });

    return [...new Set(operations)]; // Remove duplicates
  }

  private extractModifiedFiles(output: string): string[] {
    return this.extractFileOperations(output);
  }
}