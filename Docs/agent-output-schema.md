# 에이전트 출력 스키마 및 파싱 시스템

## 1. 출력 스키마 정의

### 1.1 Codex 출력 스키마
```typescript
// src/schemas/codexOutput.ts
import { z } from 'zod';

export const CodexOutputSchema = z.object({
  metadata: z.object({
    version: z.string(),
    timestamp: z.string().datetime(),
    iterationCount: z.number(),
    confidence: z.number().min(0).max(1)
  }),
  
  planning: z.object({
    approach: z.string(),
    assumptions: z.array(z.string()),
    dependencies: z.array(z.string()),
    estimatedComplexity: z.enum(['simple', 'moderate', 'complex'])
  }),
  
  artifacts: z.object({
    files: z.array(z.object({
      path: z.string(),
      content: z.string(),
      language: z.string(),
      purpose: z.string(),
      lineCount: z.number()
    })),
    
    components: z.array(z.object({
      name: z.string(),
      type: z.enum(['component', 'page', 'api', 'hook', 'util']),
      exports: z.array(z.string()),
      dependencies: z.array(z.string())
    }))
  }),
  
  tests: z.object({
    unit: z.array(z.object({
      path: z.string(),
      content: z.string(),
      targetFile: z.string(),
      coverage: z.number().optional()
    })),
    integration: z.array(z.object({
      path: z.string(),
      content: z.string(),
      scenario: z.string()
    }))
  }),
  
  documentation: z.object({
    readme: z.string().optional(),
    apiDocs: z.array(z.object({
      endpoint: z.string(),
      method: z.string(),
      description: z.string(),
      parameters: z.array(z.any()),
      response: z.any()
    })).optional()
  }),
  
  nextSteps: z.array(z.string())
});

export type CodexOutput = z.infer<typeof CodexOutputSchema>;
```

### 1.2 Claude 출력 스키마
```typescript
// src/schemas/claudeOutput.ts
import { z } from 'zod';

export const ClaudeOutputSchema = z.object({
  metadata: z.object({
    version: z.string(),
    timestamp: z.string().datetime(),
    reviewDepth: z.enum(['surface', 'standard', 'deep']),
    confidence: z.number().min(0).max(1)
  }),
  
  analysis: z.object({
    architecturalIssues: z.array(z.object({
      severity: z.enum(['critical', 'high', 'medium', 'low']),
      category: z.enum(['design', 'performance', 'security', 'maintainability']),
      location: z.string(),
      description: z.string(),
      impact: z.string()
    })),
    
    codeQuality: z.object({
      cyclomaticComplexity: z.record(z.string(), z.number()),
      duplications: z.array(z.object({
        files: z.array(z.string()),
        lines: z.number(),
        tokens: z.number()
      })),
      codeSmells: z.array(z.object({
        type: z.string(),
        file: z.string(),
        line: z.number(),
        description: z.string()
      }))
    }),
    
    testCoverage: z.object({
      overall: z.number(),
      byFile: z.record(z.string(), z.number()),
      uncoveredLines: z.array(z.object({
        file: z.string(),
        lines: z.array(z.number())
      })),
      missingTests: z.array(z.string())
    }),
    
    securityRisks: z.array(z.object({
      type: z.enum(['injection', 'xss', 'csrf', 'exposure', 'misconfiguration', 'other']),
      severity: z.enum(['critical', 'high', 'medium', 'low']),
      location: z.string(),
      description: z.string(),
      recommendation: z.string()
    })),
    
    performanceIssues: z.array(z.object({
      type: z.enum(['n+1', 'memory-leak', 'blocking-io', 'inefficient-algorithm', 'other']),
      location: z.string(),
      estimatedImpact: z.string(),
      suggestion: z.string()
    }))
  }),
  
  refactoring: z.object({
    suggestions: z.array(z.object({
      priority: z.enum(['must', 'should', 'could']),
      type: z.enum(['extract', 'inline', 'rename', 'move', 'simplify']),
      target: z.string(),
      reason: z.string(),
      diff: z.string()
    })),
    
    patches: z.array(z.object({
      file: z.string(),
      hunks: z.array(z.object({
        oldStart: z.number(),
        oldLines: z.number(),
        newStart: z.number(),
        newLines: z.number(),
        lines: z.array(z.string())
      }))
    }))
  }),
  
  testEnhancements: z.object({
    newTests: z.array(z.object({
      path: z.string(),
      content: z.string(),
      purpose: z.string(),
      coverage: z.array(z.string())
    })),
    
    improvedTests: z.array(z.object({
      path: z.string(),
      changes: z.string(),
      reason: z.string()
    }))
  }),
  
  recommendations: z.object({
    immediate: z.array(z.string()),
    shortTerm: z.array(z.string()),
    longTerm: z.array(z.string())
  }),
  
  verdict: z.object({
    passed: z.boolean(),
    confidence: z.number(),
    blockingIssues: z.array(z.string()),
    warnings: z.array(z.string())
  })
});

export type ClaudeOutput = z.infer<typeof ClaudeOutputSchema>;
```

### 1.3 Gemini 출력 스키마
```typescript
// src/schemas/geminiOutput.ts
import { z } from 'zod';

export const GeminiOutputSchema = z.object({
  metadata: z.object({
    version: z.string(),
    timestamp: z.string().datetime(),
    executionTime: z.number(),
    environment: z.object({
      os: z.string(),
      node: z.string(),
      npm: z.string()
    })
  }),
  
  buildResults: z.object({
    success: z.boolean(),
    duration: z.number(),
    artifacts: z.array(z.object({
      path: z.string(),
      size: z.number(),
      hash: z.string()
    })),
    warnings: z.array(z.object({
      file: z.string(),
      line: z.number(),
      message: z.string()
    })),
    errors: z.array(z.object({
      file: z.string(),
      line: z.number(),
      message: z.string(),
      stack: z.string().optional()
    }))
  }),
  
  lintResults: z.object({
    passed: z.boolean(),
    errorCount: z.number(),
    warningCount: z.number(),
    fixableCount: z.number(),
    results: z.array(z.object({
      file: z.string(),
      messages: z.array(z.object({
        ruleId: z.string(),
        severity: z.enum(['error', 'warning']),
        line: z.number(),
        column: z.number(),
        message: z.string(),
        fixable: z.boolean()
      }))
    }))
  }),
  
  typeCheckResults: z.object({
    passed: z.boolean(),
    errorCount: z.number(),
    errors: z.array(z.object({
      file: z.string(),
      line: z.number(),
      column: z.number(),
      code: z.string(),
      message: z.string()
    }))
  }),
  
  testResults: z.object({
    passed: z.boolean(),
    stats: z.object({
      suites: z.number(),
      tests: z.number(),
      passes: z.number(),
      failures: z.number(),
      pending: z.number(),
      skipped: z.number(),
      duration: z.number()
    }),
    coverage: z.object({
      lines: z.number(),
      statements: z.number(),
      functions: z.number(),
      branches: z.number()
    }),
    failures: z.array(z.object({
      suite: z.string(),
      test: z.string(),
      error: z.string(),
      stack: z.string()
    }))
  }),
  
  performanceMetrics: z.object({
    bundleSize: z.object({
      total: z.number(),
      gzipped: z.number(),
      byChunk: z.record(z.string(), z.number())
    }),
    buildTime: z.number(),
    memoryUsage: z.object({
      peak: z.number(),
      average: z.number()
    }),
    cpuUsage: z.object({
      peak: z.number(),
      average: z.number()
    })
  }),
  
  deploymentReadiness: z.object({
    ready: z.boolean(),
    checklist: z.array(z.object({
      item: z.string(),
      passed: z.boolean(),
      details: z.string()
    })),
    risks: z.array(z.string())
  })
});

export type GeminiOutput = z.infer<typeof GeminiOutputSchema>;
```

## 2. 프롬프트 템플릿 시스템

### 2.1 구조화된 프롬프트 생성
```typescript
// src/orchestrator/promptBuilder.ts
export class PromptBuilder {
  private templates = new Map<string, string>();
  
  constructor() {
    this.loadTemplates();
  }
  
  private loadTemplates() {
    // Codex 프롬프트 템플릿
    this.templates.set('codex:draft', `
You are a code generator. Follow this EXACT output format:

<output>
<metadata>
  <version>1.0.0</version>
  <timestamp>{timestamp}</timestamp>
  <iterationCount>{iteration}</iterationCount>
  <confidence>{confidence}</confidence>
</metadata>

<planning>
  <approach>{your approach}</approach>
  <assumptions>
    <item>{assumption 1}</item>
    <item>{assumption 2}</item>
  </assumptions>
  <dependencies>
    <item>{dependency 1}</item>
    <item>{dependency 2}</item>
  </dependencies>
  <estimatedComplexity>{simple|moderate|complex}</estimatedComplexity>
</planning>

<artifacts>
  <files>
    <file>
      <path>{relative/path/to/file.ts}</path>
      <content><![CDATA[
{actual code content}
      ]]></content>
      <language>typescript</language>
      <purpose>{what this file does}</purpose>
      <lineCount>{number}</lineCount>
    </file>
  </files>
  
  <components>
    <component>
      <name>{ComponentName}</name>
      <type>{component|page|api|hook|util}</type>
      <exports>
        <item>{export1}</item>
        <item>{export2}</item>
      </exports>
      <dependencies>
        <item>{dep1}</item>
        <item>{dep2}</item>
      </dependencies>
    </component>
  </components>
</artifacts>

<tests>
  <unit>
    <test>
      <path>{test/file/path.test.ts}</path>
      <content><![CDATA[
{test code}
      ]]></content>
      <targetFile>{file being tested}</targetFile>
      <coverage>{optional coverage %}</coverage>
    </test>
  </unit>
</tests>

<documentation>
  <readme><![CDATA[
{readme content if any}
  ]]></readme>
</documentation>

<nextSteps>
  <item>{next step 1}</item>
  <item>{next step 2}</item>
</nextSteps>
</output>

IMPORTANT:
- Use CDATA for all code content
- All fields are required unless marked optional
- Confidence must be between 0 and 1
- Do not include any text outside the <output> tags
`);

    // Claude 프롬프트 템플릿
    this.templates.set('claude:review', `
You are a code reviewer. Analyze the provided code and respond in this EXACT format:

<output>
<metadata>
  <version>1.0.0</version>
  <timestamp>{timestamp}</timestamp>
  <reviewDepth>{surface|standard|deep}</reviewDepth>
  <confidence>{0-1}</confidence>
</metadata>

<analysis>
  <architecturalIssues>
    <issue>
      <severity>{critical|high|medium|low}</severity>
      <category>{design|performance|security|maintainability}</category>
      <location>{file:line}</location>
      <description>{issue description}</description>
      <impact>{impact description}</impact>
    </issue>
  </architecturalIssues>
  
  <codeQuality>
    <cyclomaticComplexity>
      <file path="{filepath}" complexity="{number}"/>
    </cyclomaticComplexity>
    <duplications>
      <duplication>
        <files>
          <file>{filepath1}</file>
          <file>{filepath2}</file>
        </files>
        <lines>{number}</lines>
        <tokens>{number}</tokens>
      </duplication>
    </duplications>
  </codeQuality>
  
  <securityRisks>
    <risk>
      <type>{injection|xss|csrf|exposure|misconfiguration|other}</type>
      <severity>{critical|high|medium|low}</severity>
      <location>{file:line}</location>
      <description>{description}</description>
      <recommendation>{how to fix}</recommendation>
    </risk>
  </securityRisks>
</analysis>

<refactoring>
  <suggestions>
    <suggestion>
      <priority>{must|should|could}</priority>
      <type>{extract|inline|rename|move|simplify}</type>
      <target>{what to refactor}</target>
      <reason>{why}</reason>
      <diff><![CDATA[
{unified diff format}
      ]]></diff>
    </suggestion>
  </suggestions>
</refactoring>

<verdict>
  <passed>{true|false}</passed>
  <confidence>{0-1}</confidence>
  <blockingIssues>
    <item>{blocking issue if any}</item>
  </blockingIssues>
</verdict>
</output>

RULES:
- Be specific with line numbers and file paths
- Use CDATA for code/diff content
- Provide actionable recommendations
- Output ONLY the XML structure, no other text
`);

    // Gemini 프롬프트 템플릿
    this.templates.set('gemini:execute', `
Execute the following commands and report results in this EXACT format:

<output>
<metadata>
  <version>1.0.0</version>
  <timestamp>{timestamp}</timestamp>
  <executionTime>{ms}</executionTime>
  <environment>
    <os>{operating system}</os>
    <node>{node version}</node>
    <npm>{npm version}</npm>
  </environment>
</metadata>

<buildResults>
  <success>{true|false}</success>
  <duration>{ms}</duration>
  <artifacts>
    <artifact>
      <path>{build/output/path}</path>
      <size>{bytes}</size>
      <hash>{sha256}</hash>
    </artifact>
  </artifacts>
  <errors>
    <error>
      <file>{filepath}</file>
      <line>{number}</line>
      <message>{error message}</message>
      <stack><![CDATA[{stack trace}]]></stack>
    </error>
  </errors>
</buildResults>

<lintResults>
  <passed>{true|false}</passed>
  <errorCount>{number}</errorCount>
  <warningCount>{number}</warningCount>
  <results>
    <result>
      <file>{filepath}</file>
      <messages>
        <message>
          <ruleId>{rule-id}</ruleId>
          <severity>{error|warning}</severity>
          <line>{number}</line>
          <column>{number}</column>
          <message>{message text}</message>
          <fixable>{true|false}</fixable>
        </message>
      </messages>
    </result>
  </results>
</lintResults>

<testResults>
  <passed>{true|false}</passed>
  <stats>
    <suites>{number}</suites>
    <tests>{number}</tests>
    <passes>{number}</passes>
    <failures>{number}</failures>
    <duration>{ms}</duration>
  </stats>
  <coverage>
    <lines>{percentage}</lines>
    <statements>{percentage}</statements>
    <functions>{percentage}</functions>
    <branches>{percentage}</branches>
  </coverage>
</testResults>

<deploymentReadiness>
  <ready>{true|false}</ready>
  <checklist>
    <item>
      <name>{check item}</name>
      <passed>{true|false}</passed>
      <details>{details}</details>
    </item>
  </checklist>
</deploymentReadiness>
</output>

Commands to execute:
1. npm run build
2. npm run lint
3. npm run typecheck
4. npm test
5. npm run coverage

Report all results in the XML format above.
`);
  }
  
  buildPrompt(
    agent: 'codex' | 'claude' | 'gemini',
    action: string,
    context: any
  ): string {
    const templateKey = `${agent}:${action}`;
    const template = this.templates.get(templateKey);
    
    if (!template) {
      throw new Error(`No template found for ${templateKey}`);
    }
    
    // 컨텍스트 값으로 플레이스홀더 치환
    return template.replace(/\{(\w+)\}/g, (match, key) => {
      return context[key] || match;
    });
  }
}
```

## 3. 파서 구현

### 3.1 XML 파서
```typescript
// src/parsers/xmlParser.ts
import { XMLParser, XMLBuilder } from 'fast-xml-parser';

export class OutputParser {
  private xmlParser: XMLParser;
  
  constructor() {
    this.xmlParser = new XMLParser({
      ignoreAttributes: false,
      parseAttributeValue: true,
      trimValues: true,
      parseTrueNumberOnly: true,
      parseTagValue: true,
      allowBooleanAttributes: true,
      cdataPropName: '__cdata'
    });
  }
  
  parseCodexOutput(raw: string): CodexOutput {
    try {
      // XML 출력 부분만 추출
      const xmlMatch = raw.match(/<output>[\s\S]*<\/output>/);
      if (!xmlMatch) {
        throw new Error('No valid output XML found');
      }
      
      const parsed = this.xmlParser.parse(xmlMatch[0]);
      return this.transformCodexXMLToSchema(parsed.output);
      
    } catch (error) {
      // 폴백: JSON 시도
      try {
        return this.parseCodexJSON(raw);
      } catch {
        throw new Error(`Failed to parse Codex output: ${error.message}`);
      }
    }
  }
  
  parseClaudeOutput(raw: string): ClaudeOutput {
    try {
      const xmlMatch = raw.match(/<output>[\s\S]*<\/output>/);
      if (!xmlMatch) {
        throw new Error('No valid output XML found');
      }
      
      const parsed = this.xmlParser.parse(xmlMatch[0]);
      return this.transformClaudeXMLToSchema(parsed.output);
      
    } catch (error) {
      // 폴백: Markdown 파싱
      return this.parseClaudeMarkdown(raw);
    }
  }
  
  parseGeminiOutput(raw: string): GeminiOutput {
    try {
      const xmlMatch = raw.match(/<output>[\s\S]*<\/output>/);
      if (!xmlMatch) {
        throw new Error('No valid output XML found');
      }
      
      const parsed = this.xmlParser.parse(xmlMatch[0]);
      return this.transformGeminiXMLToSchema(parsed.output);
      
    } catch (error) {
      // 폴백: 로그 파싱
      return this.parseGeminiLogs(raw);
    }
  }
  
  private transformCodexXMLToSchema(xml: any): CodexOutput {
    // XML 구조를 Zod 스키마에 맞게 변환
    const transformed = {
      metadata: {
        version: xml.metadata.version,
        timestamp: xml.metadata.timestamp,
        iterationCount: xml.metadata.iterationCount,
        confidence: xml.metadata.confidence
      },
      planning: {
        approach: xml.planning.approach,
        assumptions: this.arrayify(xml.planning.assumptions?.item),
        dependencies: this.arrayify(xml.planning.dependencies?.item),
        estimatedComplexity: xml.planning.estimatedComplexity
      },
      artifacts: {
        files: this.arrayify(xml.artifacts?.files?.file).map(f => ({
          path: f.path,
          content: f.content.__cdata || f.content,
          language: f.language,
          purpose: f.purpose,
          lineCount: f.lineCount
        })),
        components: this.arrayify(xml.artifacts?.components?.component).map(c => ({
          name: c.name,
          type: c.type,
          exports: this.arrayify(c.exports?.item),
          dependencies: this.arrayify(c.dependencies?.item)
        }))
      },
      tests: {
        unit: this.arrayify(xml.tests?.unit?.test).map(t => ({
          path: t.path,
          content: t.content.__cdata || t.content,
          targetFile: t.targetFile,
          coverage: t.coverage
        })),
        integration: []
      },
      documentation: {
        readme: xml.documentation?.readme?.__cdata || xml.documentation?.readme
      },
      nextSteps: this.arrayify(xml.nextSteps?.item)
    };
    
    // Zod 검증
    return CodexOutputSchema.parse(transformed);
  }
  
  private arrayify(value: any): any[] {
    if (Array.isArray(value)) return value;
    if (value === undefined || value === null) return [];
    return [value];
  }
  
  // 폴백 파서들
  private parseCodexJSON(raw: string): CodexOutput {
    const jsonMatch = raw.match(/```json\n([\s\S]+?)\n```/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[1]);
      return CodexOutputSchema.parse(parsed);
    }
    throw new Error('No valid JSON found');
  }
  
  private parseClaudeMarkdown(raw: string): ClaudeOutput {
    // Markdown 형식 파싱 로직
    const sections = this.extractMarkdownSections(raw);
    // ... 섹션별 파싱
    return ClaudeOutputSchema.parse(/* transformed data */);
  }
  
  private parseGeminiLogs(raw: string): GeminiOutput {
    // 터미널 로그 파싱 로직
    const logLines = raw.split('\n');
    // ... 로그 분석
    return GeminiOutputSchema.parse(/* transformed data */);
  }
}
```

## 4. 검증 및 재시도 시스템

### 4.1 출력 검증기
```typescript
// src/validators/outputValidator.ts
export class OutputValidator {
  validateCodexOutput(output: any): ValidationResult {
    try {
      CodexOutputSchema.parse(output);
      return { valid: true, errors: [] };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return {
          valid: false,
          errors: error.errors.map(e => ({
            path: e.path.join('.'),
            message: e.message,
            code: e.code
          }))
        };
      }
      return {
        valid: false,
        errors: [{ path: '', message: error.message, code: 'UNKNOWN' }]
      };
    }
  }
  
  suggestFixes(errors: ValidationError[]): string[] {
    const suggestions: string[] = [];
    
    for (const error of errors) {
      if (error.code === 'invalid_type') {
        suggestions.push(`Ensure ${error.path} is of the correct type`);
      } else if (error.code === 'missing_property') {
        suggestions.push(`Add missing property: ${error.path}`);
      } else if (error.code === 'invalid_enum_value') {
        suggestions.push(`Use one of the allowed values for ${error.path}`);
      }
    }
    
    return suggestions;
  }
}
```

### 4.2 재시도 메커니즘
```typescript
// src/orchestrator/retryManager.ts
export class RetryManager {
  async executeWithRetry<T>(
    agent: AgentType,
    prompt: string,
    parser: (raw: string) => T,
    maxAttempts: number = 3
  ): Promise<T> {
    let lastError: Error;
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        // 프롬프트에 재시도 정보 추가
        const enhancedPrompt = attempt > 1 
          ? this.addRetryContext(prompt, lastError, attempt)
          : prompt;
        
        // 에이전트 실행
        const raw = await this.executeAgent(agent, enhancedPrompt);
        
        // 파싱 시도
        return parser(raw);
        
      } catch (error) {
        lastError = error;
        
        if (attempt === maxAttempts) {
          throw new Error(
            `Failed after ${maxAttempts} attempts: ${error.message}`
          );
        }
        
        // 재시도 전 대기
        await this.delay(Math.pow(2, attempt) * 1000);
      }
    }
    
    throw lastError;
  }
  
  private addRetryContext(
    prompt: string,
    error: Error,
    attempt: number
  ): string {
    return `${prompt}

RETRY ATTEMPT ${attempt}:
Previous attempt failed with error: ${error.message}
Please ensure your output follows the EXACT format specified.
Common issues to check:
- All required fields are present
- XML/JSON structure is valid
- Values are of the correct type
- CDATA sections are properly formatted
`;
  }
}
```

## 5. 어댑터 업데이트

### 5.1 개선된 Codex 어댑터
```typescript
// src/adapters/codexAdapter.ts
export class CodexAdapter {
  private promptBuilder: PromptBuilder;
  private parser: OutputParser;
  private validator: OutputValidator;
  private retryManager: RetryManager;
  
  async draft(spec: string, context: SharedContext): Promise<CodexOutput> {
    // 구조화된 프롬프트 생성
    const prompt = this.promptBuilder.buildPrompt('codex', 'draft', {
      spec,
      timestamp: new Date().toISOString(),
      iteration: context.previousIterations.length + 1,
      ...context
    });
    
    // 재시도 로직과 함께 실행
    return this.retryManager.executeWithRetry(
      'codex',
      prompt,
      (raw) => this.parser.parseCodexOutput(raw),
      3
    );
  }
  
  async refine(
    feedback: ClaudeOutput,
    original: CodexOutput,
    context: SharedContext
  ): Promise<CodexOutput> {
    const prompt = this.buildRefinementPrompt(feedback, original, context);
    
    return this.retryManager.executeWithRetry(
      'codex',
      prompt,
      (raw) => this.parser.parseCodexOutput(raw),
      3
    );
  }
  
  private buildRefinementPrompt(
    feedback: ClaudeOutput,
    original: CodexOutput,
    context: SharedContext
  ): string {
    return `
Based on the review feedback, refine the code following the EXACT output format.

ORIGINAL OUTPUT:
${JSON.stringify(original, null, 2)}

REVIEW FEEDBACK:
${JSON.stringify(feedback, null, 2)}

REQUIRED CHANGES:
${feedback.refactoring.suggestions
  .filter(s => s.priority === 'must')
  .map(s => `- ${s.target}: ${s.reason}`)
  .join('\n')}

${this.promptBuilder.buildPrompt('codex', 'draft', context)}
`;
  }
}
```

## 6. 통합 오케스트레이터

### 6.1 메인 오케스트레이션 로직
```typescript
// src/orchestrator/mainOrchestrator.ts
export class MainOrchestrator {
  private codex: CodexAdapter;
  private claude: ClaudeAdapter;
  private gemini: GeminiAdapter;
  private stateStore: StateStore;
  
  async runCycle(spec: string): Promise<CycleResult> {
    const context = await this.buildContext();
    
    // 1. Codex 초안 생성 (구조화된 출력)
    const draft = await this.codex.draft(spec, context);
    await this.stateStore.saveDraft(draft);
    
    // 2. Claude 리뷰 (구조화된 출력)
    const review = await this.claude.review(draft, context);
    await this.stateStore.saveReview(review);
    
    // 3. 품질 게이트 체크
    if (!review.verdict.passed) {
      // 4. Codex 개선 (구조화된 출력)
      const refined = await this.codex.refine(review, draft, context);
      await this.stateStore.saveRefined(refined);
      
      // 5. Gemini 검증 (구조화된 출력)
      const verification = await this.gemini.verify(refined, context);
      await this.stateStore.saveVerification(verification);
      
      return this.evaluateResults(refined, review, verification);
    }
    
    return { success: true, output: draft };
  }
  
  private evaluateResults(
    code: CodexOutput,
    review: ClaudeOutput,
    verification: GeminiOutput
  ): CycleResult {
    // 모든 구조화된 데이터를 기반으로 평가
    const qualityScore = this.calculateQualityScore(code, review, verification);
    const passed = this.checkQualityGates(verification);
    
    return {
      success: passed,
      output: code,
      metrics: {
        coverage: verification.testResults.coverage,
        complexity: review.analysis.codeQuality.cyclomaticComplexity,
        performance: verification.performanceMetrics,
        security: review.analysis.securityRisks
      },
      nextActions: this.determineNextActions(qualityScore, passed)
    };
  }
}
```

## 7. 모니터링 대시보드 업데이트

### 7.1 구조화된 데이터 시각화
```typescript
// src/views/structuredDashboard.ts
export class StructuredDashboard {
  renderCodexOutput(output: CodexOutput): vscode.WebviewPanel {
    const html = `
      <div class="codex-output">
        <h2>Codex Output (Iteration ${output.metadata.iterationCount})</h2>
        <div class="confidence">
          Confidence: ${(output.metadata.confidence * 100).toFixed(1)}%
        </div>
        
        <h3>Files Generated</h3>
        <ul>
          ${output.artifacts.files.map(f => `
            <li>
              <strong>${f.path}</strong> 
              (${f.lineCount} lines, ${f.language})
              <div class="purpose">${f.purpose}</div>
            </li>
          `).join('')}
        </ul>
        
        <h3>Components</h3>
        <ul>
          ${output.artifacts.components.map(c => `
            <li>
              <strong>${c.name}</strong> (${c.type})
              <div>Exports: ${c.exports.join(', ')}</div>
            </li>
          `).join('')}
        </ul>
      </div>
    `;
    
    return this.createWebview('Codex Output', html);
  }
  
  renderClaudeReview(review: ClaudeOutput): vscode.WebviewPanel {
    const criticalIssues = review.analysis.architecturalIssues
      .filter(i => i.severity === 'critical');
    
    const html = `
      <div class="claude-review">
        <h2>Claude Review</h2>
        <div class="verdict ${review.verdict.passed ? 'passed' : 'failed'}">
          ${review.verdict.passed ? '✅ PASSED' : '❌ FAILED'}
          (Confidence: ${(review.verdict.confidence * 100).toFixed(1)}%)
        </div>
        
        ${criticalIssues.length > 0 ? `
          <div class="critical-issues">
            <h3>⚠️ Critical Issues</h3>
            ${criticalIssues.map(i => `
              <div class="issue">
                <strong>${i.category}</strong> at ${i.location}
                <p>${i.description}</p>
                <p>Impact: ${i.impact}</p>
              </div>
            `).join('')}
          </div>
        ` : ''}
        
        <h3>Security Risks</h3>
        ${review.analysis.securityRisks.map(r => `
          <div class="risk ${r.severity}">
            <strong>${r.type}</strong> (${r.severity})
            <p>${r.description}</p>
            <p>Fix: ${r.recommendation}</p>
          </div>
        `).join('')}
      </div>
    `;
    
    return this.createWebview('Claude Review', html);
  }
}
```

## 결론

이 시스템을 통해:

1. **완벽한 출력 통제**: 각 에이전트가 정확히 지정된 형식으로만 출력
2. **자동 검증**: Zod 스키마로 실시간 검증
3. **스마트 재시도**: 파싱 실패 시 자동으로 재시도
4. **데이터 기반 결정**: 구조화된 데이터로 정확한 품질 평가
5. **시각화 개선**: 구조화된 데이터를 바탕으로 명확한 대시보드

이제 각 에이전트의 출력이 **100% 예측 가능**하고 **자동 처리 가능**합니다!