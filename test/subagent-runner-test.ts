import { SubAgentRunner } from '../src/agents/SubAgentRunner';
import { AgentContext } from '../src/types/agent';
import * as path from 'path';
import * as fs from 'fs';

async function testSubAgentRunner() {
  console.log('='.repeat(60));
  console.log('SubAgentRunner Configuration Test');
  console.log('='.repeat(60));

  const runner = new SubAgentRunner();

  // Test 1: Check default CLI path
  console.log('\n📝 Test 1: Default CLI Configuration');
  // @ts-ignore - accessing private property for testing
  const config = runner.config;
  console.log(`  CLI Path: ${config.claudeCli}`);
  console.log(`  Expected: claude-code`);
  console.log(`  Result: ${config.claudeCli === 'claude-code' ? '✅ PASS' : '❌ FAIL'}`);

  // Test 2: Test text parsing with ANSI codes
  console.log('\n📝 Test 2: ANSI Code Stripping');
  const ansiText = '\x1B[31mError\x1B[0m: \x1B[33m{"agent":"test","status":"completed"}\x1B[0m';
  // @ts-ignore - accessing private method for testing
  const parsed = runner.parseOutput(ansiText, 'type-guardian');
  console.log(`  Input: ${ansiText.replace(/\x1B/g, '\\x1B')}`);
  console.log(`  Parsed agent: ${parsed.agent}`);
  console.log(`  Parsed status: ${parsed.status}`);
  console.log(`  Result: ${(parsed as any).agent === 'test' && parsed.status === 'completed' ? '✅ PASS' : '❌ FAIL'}`);

  // Test 3: Test finding last JSON object
  console.log('\n📝 Test 3: Last JSON Extraction');
  const multiJsonText = 'Some text {"first":1} more text {"agent":"security","status":"completed","findings":[]}';
  // @ts-ignore - accessing private method for testing
  const parsed2 = runner.parseOutput(multiJsonText, 'security');
  console.log(`  Input: Multiple JSON objects`);
  console.log(`  Extracted agent: ${parsed2.agent}`);
  console.log(`  Result: ${parsed2.agent === 'security' ? '✅ PASS' : '❌ FAIL'}`);

  // Test 4: Test with markdown code blocks
  console.log('\n📝 Test 4: Markdown Code Block Extraction');
  const markdownText = `
Some preamble text
\`\`\`json
{
  "agent": "architect",
  "status": "completed",
  "findings": []
}
\`\`\`
Some trailing text
  `;
  // @ts-ignore - accessing private method for testing
  const parsed3 = runner.parseOutput(markdownText, 'architect');
  console.log(`  Input: JSON in markdown code block`);
  console.log(`  Extracted agent: ${parsed3.agent}`);
  console.log(`  Result: ${parsed3.agent === 'architect' ? '✅ PASS' : '❌ FAIL'}`);

  // Test 5: Verify prompt directory
  console.log('\n📝 Test 5: Prompt Directory Configuration');
  const expectedPromptsDir = path.join(process.cwd(), '.orchestrator', 'prompts');
  console.log(`  Expected: ${expectedPromptsDir}`);
  console.log(`  Actual: ${config.promptsDir}`);
  console.log(`  Result: ${config.promptsDir === expectedPromptsDir ? '✅ PASS' : '❌ FAIL'}`);

  console.log('\n' + '='.repeat(60));
  console.log('All tests completed');
  console.log('='.repeat(60) + '\n');
}

if (require.main === module) {
  testSubAgentRunner().catch(console.error);
}