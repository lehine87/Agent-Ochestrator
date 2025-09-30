/**
 * BaseAgentRunner
 *
 * Abstract base class for agent execution platforms
 */

import { AgentType, AgentContext, AgentOutput } from '../../types/agent';

export interface AgentRunnerConfig {
  workspaceRoot: string;
  outputDir?: string;
  timeout?: number;
  retries?: number;
}

export interface PlatformCapabilities {
  supportsAnalysis: boolean;
  supportsImplementation: boolean;
  supportsCodeGeneration: boolean;
  supportsFileModification: boolean;
  supportsConcurrentExecution: boolean;
}

export interface ModelConfig {
  name: string;
  maxTokens?: number;
  temperature?: number;
  timeout?: number;
}

export abstract class BaseAgentRunner {
  protected config: Required<AgentRunnerConfig>;

  constructor(config: AgentRunnerConfig) {
    this.config = {
      workspaceRoot: config.workspaceRoot,
      outputDir: config.outputDir || '.orchestrator/agents',
      timeout: config.timeout || 120000,
      retries: config.retries || 2
    };
  }

  /**
   * Execute an agent with the given context
   */
  abstract runAgent(agent: AgentType, context: AgentContext, modelConfig?: ModelConfig): Promise<AgentOutput>;

  /**
   * Check if this runner is available and properly configured
   */
  abstract isAvailable(): Promise<boolean>;

  /**
   * Get the platform name (e.g., 'claude-code', 'codex-cli')
   */
  abstract getPlatformName(): string;

  /**
   * Get platform capabilities
   */
  abstract getCapabilities(): PlatformCapabilities;

  /**
   * Get available models for this platform
   */
  abstract getAvailableModels(): ModelConfig[];

  /**
   * Get the default model for this platform
   */
  abstract getDefaultModel(): ModelConfig;

  /**
   * Validate agent context before execution
   */
  protected validateContext(context: AgentContext): boolean {
    if (!context.workspaceRoot) {
      throw new Error('AgentContext must have workspaceRoot');
    }
    return true;
  }

  /**
   * Execute with retry logic
   */
  protected async executeWithRetry<T>(
    operation: () => Promise<T>,
    retries: number = this.config.retries
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (attempt < retries) {
          const delay = Math.min(1000 * Math.pow(2, attempt), 10000);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError || new Error('Operation failed after retries');
  }

  /**
   * Safe JSON parsing with fallback
   */
  protected parseJsonSafely(text: string): { json?: unknown; error?: string; raw: string } {
    const cleaned = text.replace(/\x1B\[[0-9;]*m/g, '').trim();

    if (!cleaned) {
      return { error: 'Empty response', raw: cleaned };
    }

    // Try direct parsing first
    try {
      return { json: JSON.parse(cleaned), raw: cleaned };
    } catch (error) {
      // Try to extract last JSON object
      const lastJsonBlock = this.findLastJsonBlock(cleaned);
      if (lastJsonBlock) {
        try {
          return { json: JSON.parse(lastJsonBlock), raw: lastJsonBlock };
        } catch (innerError) {
          return { error: `Invalid JSON: ${innerError}`, raw: lastJsonBlock };
        }
      }
    }

    return { error: 'No valid JSON found', raw: cleaned };
  }

  /**
   * Find the last complete JSON object in text
   */
  private findLastJsonBlock(text: string): string | null {
    let depth = 0;
    let inString = false;
    let escape = false;
    let startIndex = -1;
    let candidate = null;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];

      if (inString) {
        if (escape) {
          escape = false;
        } else if (char === '\\') {
          escape = true;
        } else if (char === '"') {
          inString = false;
        }
        continue;
      }

      if (char === '"') {
        inString = true;
        continue;
      }

      if (char === '{') {
        if (depth === 0) startIndex = i;
        depth++;
      } else if (char === '}') {
        if (depth > 0) {
          depth--;
          if (depth === 0 && startIndex !== -1) {
            candidate = text.slice(startIndex, i + 1);
            startIndex = -1;
          }
        }
      }
    }

    return candidate;
  }
}