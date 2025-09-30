/**
 * ClaudeCodeRunner
 *
 * Executes agents via Claude Code CLI with enhanced model selection and JSON parsing
 */

import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { AgentType, AgentContext, AgentOutput, AgentStatus } from '../../types/agent';
import { BaseAgentRunner, AgentRunnerConfig, PlatformCapabilities, ModelConfig } from './BaseAgentRunner';

export interface ClaudeCodeRunnerConfig extends AgentRunnerConfig {
  claudeCli?: string;
  promptsDir?: string;
  defaultModel?: string;
}

export class ClaudeCodeRunner extends BaseAgentRunner {
  private claudeCli: string;
  private promptsDir: string;
  private defaultModel: string;

  constructor(config: ClaudeCodeRunnerConfig) {
    super(config);
    this.claudeCli = config.claudeCli || 'claude';
    this.promptsDir = config.promptsDir || path.join(config.workspaceRoot, '.orchestrator', 'prompts');
    this.defaultModel = config.defaultModel || 'claude-4-sonnet';
  }

  getPlatformName(): string {
    return 'claude-code';
  }

  getCapabilities(): PlatformCapabilities {
    return {
      supportsAnalysis: true,
      supportsImplementation: true,
      supportsCodeGeneration: true,
      supportsFileModification: false, // Claude Code는 분석 중심
      supportsConcurrentExecution: true
    };
  }

  getAvailableModels(): ModelConfig[] {
    return [
      {
        name: 'claude-4-opus',
        maxTokens: 32768,
        timeout: 300000, // 5분
      },
      {
        name: 'claude-4-sonnet',
        maxTokens: 65536,
        timeout: 180000, // 3분
      },
      {
        name: 'claude-3.5-sonnet',
        maxTokens: 200000,
        timeout: 120000, // 2분
      },
      {
        name: 'claude-3-opus',
        maxTokens: 200000,
        timeout: 240000, // 4분
      }
    ];
  }

  getDefaultModel(): ModelConfig {
    const models = this.getAvailableModels();
    return models.find(m => m.name === this.defaultModel) || models[1]; // claude-4-sonnet
  }

  async isAvailable(): Promise<boolean> {
    return new Promise((resolve) => {
      const proc = spawn(this.claudeCli, ['--version'], {
        shell: true,
        windowsHide: true,
        timeout: 10000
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
    // Try simplified prompt first, then fall back to standard prompt
    const simplifiedPromptFile = path.join(this.promptsDir, `${agent}-simple.md`);
    const standardPromptFile = path.join(this.promptsDir, `${agent}.md`);

    let promptFile: string;
    if (fs.existsSync(simplifiedPromptFile)) {
      promptFile = simplifiedPromptFile;
    } else if (fs.existsSync(standardPromptFile)) {
      promptFile = standardPromptFile;
    } else {
      throw new Error(`Prompt file not found: ${simplifiedPromptFile} or ${standardPromptFile}`);
    }

    // Ensure output directory exists
    if (!fs.existsSync(this.config.outputDir)) {
      fs.mkdirSync(this.config.outputDir, { recursive: true });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const logFile = path.join(this.config.outputDir, `${agent}_${timestamp}.log`);

    return this.executeWithRetry(async () => {
      const prompt = await this.buildPrompt(agent, context, promptFile);
      const result = await this.executeClaude(prompt, model, logFile);

      return this.parseAgentOutput(agent, result);
    });
  }

  private async buildPrompt(agent: AgentType, context: AgentContext, promptFile: string): Promise<string> {
    const promptTemplate = fs.readFileSync(promptFile, 'utf-8');

    // Build context information
    const contextInfo = this.buildContextInfo(context);

    const prompt = `${promptTemplate}

## Context Information
${contextInfo}

Please analyze the provided context and return a JSON response following the specified output format.
Focus on your role's specific responsibilities and constraints.

IMPORTANT: Return ONLY valid JSON. No markdown, no explanation, just the JSON object.`;

    return prompt;
  }

  private buildContextInfo(context: AgentContext): string {
    let info = `Workspace: ${context.workspaceRoot}\n`;

    if (context.files && context.files.length > 0) {
      info += '\n### Files to Analyze:\n';
      context.files.forEach((file, index) => {
        info += `\n#### File ${index + 1}: ${file.path}\n\`\`\`\n${file.content}\n\`\`\`\n`;
      });
    }

    if (context.analysisResults) {
      info += '\n### Analysis Results:\n';
      if (context.analysisResults.tscErrors?.length) {
        info += `TypeScript Errors: ${context.analysisResults.tscErrors.length}\n`;
        info += context.analysisResults.tscErrors.slice(0, 5).join('\n') + '\n';
      }
      if (context.analysisResults.eslintErrors?.length) {
        info += `ESLint Errors: ${context.analysisResults.eslintErrors.length}\n`;
        info += context.analysisResults.eslintErrors.slice(0, 5).join('\n') + '\n';
      }
      if (context.analysisResults.testResults) {
        const tests = context.analysisResults.testResults;
        info += `Tests: ${tests.numPassedTests}/${tests.numTotalTests} passed\n`;
      }
      if (context.analysisResults.coverageReport) {
        const coverage = context.analysisResults.coverageReport.total;
        info += `Coverage: ${coverage.statements.pct}% statements, ${coverage.branches.pct}% branches\n`;
      }
    }

    if (context.previousFindings && context.previousFindings.length > 0) {
      info += '\n### Previous Agent Findings:\n';
      context.previousFindings.forEach(finding => {
        info += `- ${finding.agent}: ${finding.status}\n`;
        if (finding.findings) {
          finding.findings.slice(0, 3).forEach(f => {
            info += `  - ${f.type}: ${f.description}\n`;
          });
        }
      });
    }

    return info;
  }

  private async executeClaude(prompt: string, model: ModelConfig, logFile: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const args = [
        '--print',
        '--dangerously-skip-permissions',
        '--output-format', 'json',
        '--model', model.name,
        '--',
        prompt
      ];

      const proc = spawn(this.claudeCli, args, {
        shell: true,
        timeout: model.timeout || this.config.timeout,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      });

      let stdout = '';
      let stderr = '';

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
          args,
          code,
          signal,
          stdout: stdout.slice(0, 2000), // Truncate for logs
          stderr: stderr.slice(0, 1000)
        };

        try {
          fs.writeFileSync(logFile, JSON.stringify(logData, null, 2));
        } catch (logError) {
          console.warn(`Failed to write log file: ${logError}`);
        }

        if (signal) {
          reject(new Error(`Claude CLI timed out (signal: ${signal})`));
          return;
        }

        if (code === 0) {
          resolve(stdout);
        } else {
          reject(new Error(`Claude CLI failed with code ${code}: ${stderr}`));
        }
      });

      proc.on('error', (error) => {
        reject(new Error(`Failed to execute Claude CLI: ${error.message}`));
      });
    });
  }

  private parseAgentOutput(agent: AgentType, rawOutput: string): AgentOutput {
    const parsed = this.parseJsonSafely(rawOutput);

    if (parsed.error) {
      return {
        agent,
        status: 'failed' as AgentStatus,
        timestamp: new Date().toISOString(),
        error: `JSON parsing failed: ${parsed.error}`,
        findings: [],
        change_requests: []
      };
    }

    const json = parsed.json as any;

    // Extract actual result if wrapped by Claude CLI
    const actualResult = json.result || json;

    // Validate required fields
    if (!actualResult || typeof actualResult !== 'object') {
      return {
        agent,
        status: 'failed' as AgentStatus,
        timestamp: new Date().toISOString(),
        error: 'Invalid JSON structure',
        findings: [],
        change_requests: []
      };
    }

    // Ensure required fields exist
    const output: AgentOutput = {
      agent,
      status: actualResult.status || 'completed' as AgentStatus,
      timestamp: actualResult.timestamp || new Date().toISOString(),
      findings: actualResult.findings || [],
      change_requests: actualResult.change_requests || [],
      metrics: actualResult.metrics || {},
      error: actualResult.error,
      needs_human_reason: actualResult.needs_human_reason
    };

    return output;
  }
}