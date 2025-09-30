/**
 * SubAgentRunner
 *
 * Executes individual sub-agents via Claude CLI
 */

import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { AgentType, AgentContext, AgentOutput } from '../types/agent';
import { findLastJsonObject, stripAnsi } from '../utils/text';

export interface SubAgentRunnerConfig {
  claudeCli?: string;
  promptsDir?: string;
  outputDir?: string;
  timeout?: number;
  model?: string;
}

export class SubAgentRunner {
  private config: Required<SubAgentRunnerConfig>;

  constructor(config: SubAgentRunnerConfig = {}) {
    this.config = {
      claudeCli: config.claudeCli || 'claude-code',
      promptsDir: config.promptsDir || path.join(process.cwd(), '.orchestrator', 'prompts'),
      outputDir: config.outputDir || path.join(process.cwd(), '.orchestrator', 'agents'),
      timeout: config.timeout || 120000, // 2 minutes
      model: config.model || 'opus'
    };

    // Ensure output directory exists
    if (!fs.existsSync(this.config.outputDir)) {
      fs.mkdirSync(this.config.outputDir, { recursive: true });
    }
  }

  /**
   * Run a single sub-agent
   */
  async runAgent(agentType: AgentType, context: AgentContext): Promise<AgentOutput> {
    const startTime = Date.now();

    try {
      // Load prompt template
      const promptTemplate = this.loadPromptTemplate(agentType);

      // Build full prompt with context
      const fullPrompt = this.buildPrompt(promptTemplate, context);

      // Execute via Claude CLI
      const result = await this.executeClaude(fullPrompt, agentType);

      // Parse and validate output
      const output = this.parseOutput(result, agentType);

      // Save output
      await this.saveOutput(agentType, output);

      return output;

    } catch (error) {
      const errorOutput: AgentOutput = {
        agent: agentType,
        status: 'failed',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : String(error)
      };

      await this.saveOutput(agentType, errorOutput);
      return errorOutput;
    }
  }

  /**
   * Run multiple agents in parallel
   */
  async runAgents(agents: AgentType[], context: AgentContext): Promise<AgentOutput[]> {
    const promises = agents.map(agent => this.runAgent(agent, context));
    return Promise.all(promises);
  }

  /**
   * Load prompt template for an agent
   */
  private loadPromptTemplate(agentType: AgentType): string {
    const promptFile = path.join(this.config.promptsDir, `${agentType}.md`);

    if (!fs.existsSync(promptFile)) {
      throw new Error(`Prompt file not found: ${promptFile}`);
    }

    return fs.readFileSync(promptFile, 'utf-8');
  }

  /**
   * Build full prompt with context
   */
  private buildPrompt(template: string, context: AgentContext): string {
    return `
You are a specialized code analysis agent. Follow the instructions below EXACTLY.

${template}

---

## TASK: ANALYZE THE FOLLOWING CODE

${JSON.stringify(context, null, 2)}

---

## INSTRUCTIONS

1. Read the prompt template above carefully
2. Analyze the code/context provided
3. Return ONLY a valid JSON object following the exact "Output Format" structure defined above
4. Do NOT add any explanation or markdown - ONLY the JSON object
5. All fields must be present (use empty arrays [] or objects {} if no data)

BEGIN YOUR JSON RESPONSE NOW:
    `.trim();
  }

  /**
   * Execute Claude CLI
   */
  private async executeClaude(prompt: string, agentType: AgentType): Promise<string> {
    return new Promise((resolve, reject) => {
      const systemPrompt = `You are a specialized code analysis agent. You MUST respond with ONLY valid JSON matching the exact schema provided in the prompt. Do NOT include any markdown formatting, explanations, or conversational text. Your entire response must be parseable as JSON.`;

      const proc = spawn(this.config.claudeCli, [
        '--print',
        '--dangerously-skip-permissions',
        '--output-format', 'text',
        '--model', this.config.model,
        '--append-system-prompt', systemPrompt
      ], {
        shell: true,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
        cwd: require('os').tmpdir() // Avoid CLAUDE.md interference
      });

      let stdout = '';
      let stderr = '';

      // Write prompt to stdin
      proc.stdin.write(prompt);
      proc.stdin.end();

      proc.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      proc.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      const timeout = setTimeout(() => {
        proc.kill('SIGTERM');
        reject(new Error(`Agent ${agentType} timed out after ${this.config.timeout}ms`));
      }, this.config.timeout);

      proc.on('close', (code) => {
        clearTimeout(timeout);

        if (code === 0) {
          resolve(stdout);
        } else {
          reject(new Error(`Claude CLI exited with code ${code}. Stderr: ${stderr}`));
        }
      });

      proc.on('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
  }

  /**
   * Parse agent output from Claude response
   */
  private parseOutput(rawOutput: string, agentType: AgentType): AgentOutput {
    // Strip ANSI codes
    const cleaned = stripAnsi(rawOutput).trim();

    // Try to extract JSON
    let jsonStr = cleaned;

    // Remove markdown code blocks if present
    if (cleaned.includes('```json')) {
      const match = cleaned.match(/```json\s*([\s\S]*?)\s*```/);
      if (match) jsonStr = match[1].trim();
    } else if (cleaned.includes('```')) {
      const match = cleaned.match(/```\s*([\s\S]*?)\s*```/);
      if (match) jsonStr = match[1].trim();
    }

    // Find the last JSON object if there's extra text
    const lastJson = findLastJsonObject(jsonStr);
    if (lastJson) {
      jsonStr = lastJson;
    }

    try {
      const parsed = JSON.parse(jsonStr);

      // Validate required fields
      if (!parsed.agent || !parsed.status) {
        throw new Error('Missing required fields: agent, status');
      }

      // Add timestamp if not present
      if (!parsed.timestamp) {
        parsed.timestamp = new Date().toISOString();
      }

      return parsed as AgentOutput;

    } catch (error) {
      // If parsing fails, return error output
      return {
        agent: agentType,
        status: 'failed',
        timestamp: new Date().toISOString(),
        error: `Failed to parse JSON output: ${error instanceof Error ? error.message : String(error)}`,
        findings: [{
          type: 'parse_error',
          severity: 'high',
          location: 'agent_output',
          description: `Agent returned invalid JSON. Raw output: ${cleaned.slice(0, 500)}`
        }]
      };
    }
  }

  /**
   * Save agent output to file
   */
  private async saveOutput(agentType: AgentType, output: AgentOutput): Promise<void> {
    const outputFile = path.join(this.config.outputDir, `${agentType}.json`);
    fs.writeFileSync(outputFile, JSON.stringify(output, null, 2));
  }

  /**
   * Load saved agent output
   */
  loadOutput(agentType: AgentType): AgentOutput | null {
    const outputFile = path.join(this.config.outputDir, `${agentType}.json`);

    if (!fs.existsSync(outputFile)) {
      return null;
    }

    try {
      const content = fs.readFileSync(outputFile, 'utf-8');
      return JSON.parse(content) as AgentOutput;
    } catch (error) {
      console.error(`Failed to load output for ${agentType}:`, error);
      return null;
    }
  }
}
