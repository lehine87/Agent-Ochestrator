import * as path from 'path';
import * as fs from 'fs';
import { MasterOrchestrator } from '../src/orchestrator/MasterOrchestrator';
import { SubAgentRunner } from '../src/agents/SubAgentRunner';

function checkPromptDirectories() {
  console.log('='.repeat(60));
  console.log('Prompt Directory Configuration Check');
  console.log('='.repeat(60));

  // 1. Check default configurations
  console.log('\n📁 Default Directory Configurations:');
  console.log('─'.repeat(40));

  // SubAgentRunner default
  console.log('\n1️⃣ SubAgentRunner (when no config provided):');
  console.log(`   Default: path.join(process.cwd(), '.orchestrator', 'prompts')`);
  console.log(`   Resolved: ${path.join(process.cwd(), '.orchestrator', 'prompts')}`);

  // MasterOrchestrator flow
  console.log('\n2️⃣ MasterOrchestrator flow:');
  const testWorkspaceRoot = 'C:\\Project\\TestWorkspace';
  console.log(`   If workspaceRoot = "${testWorkspaceRoot}"`);
  console.log(`   outputDir = workspaceRoot + '.orchestrator' = "${path.join(testWorkspaceRoot, '.orchestrator')}"`);
  console.log(`   promptsDir = outputDir + 'prompts' = "${path.join(testWorkspaceRoot, '.orchestrator', 'prompts')}"`);

  // 2. Check actual current setup
  console.log('\n📂 Current Project Setup:');
  console.log('─'.repeat(40));

  const currentWorkspaceRoot = process.cwd();
  console.log(`   Current working directory: ${currentWorkspaceRoot}`);

  // Test with actual MasterOrchestrator
  const testConfig = {
    workspaceRoot: currentWorkspaceRoot
  };

  console.log('\n🔍 MasterOrchestrator with current directory:');
  console.log(`   workspaceRoot: ${testConfig.workspaceRoot}`);

  // Calculate expected paths
  const expectedOutputDir = path.join(testConfig.workspaceRoot, '.orchestrator');
  const expectedPromptsDir = path.join(expectedOutputDir, 'prompts');

  console.log(`   Expected outputDir: ${expectedOutputDir}`);
  console.log(`   Expected promptsDir: ${expectedPromptsDir}`);

  // 3. Check actual prompt files
  console.log('\n📄 Actual Prompt Files:');
  console.log('─'.repeat(40));

  if (fs.existsSync(expectedPromptsDir)) {
    console.log(`✅ Prompts directory exists: ${expectedPromptsDir}`);

    const files = fs.readdirSync(expectedPromptsDir);
    const mdFiles = files.filter(f => f.endsWith('.md'));

    console.log(`\n   Found ${mdFiles.length} prompt files:`);
    mdFiles.forEach(file => {
      const fullPath = path.join(expectedPromptsDir, file);
      const stats = fs.statSync(fullPath);
      console.log(`   📝 ${file} (${stats.size} bytes)`);
    });
  } else {
    console.log(`❌ Prompts directory does NOT exist: ${expectedPromptsDir}`);
  }

  // 4. Test different scenarios
  console.log('\n🧪 Directory Resolution Scenarios:');
  console.log('─'.repeat(40));

  const scenarios = [
    {
      name: 'Default (no config)',
      workspaceRoot: process.cwd(),
      outputDir: undefined
    },
    {
      name: 'Custom workspace',
      workspaceRoot: 'C:\\CustomProject',
      outputDir: undefined
    },
    {
      name: 'Custom output dir',
      workspaceRoot: process.cwd(),
      outputDir: 'C:\\CustomOutput'
    }
  ];

  scenarios.forEach((scenario, index) => {
    console.log(`\n${index + 1}. ${scenario.name}:`);
    console.log(`   workspaceRoot: ${scenario.workspaceRoot}`);
    console.log(`   outputDir: ${scenario.outputDir || '(default)'}`);

    const outputDir = scenario.outputDir || path.join(scenario.workspaceRoot, '.orchestrator');
    const promptsDir = path.join(outputDir, 'prompts');

    console.log(`   → Resolved promptsDir: ${promptsDir}`);
  });

  // 5. Check for test workspace
  console.log('\n🔬 Test Workspace Check:');
  console.log('─'.repeat(40));

  const testWorkspacePromptDir = path.join(process.cwd(), '.orchestrator', 'test-workspace', '.orchestrator', 'prompts');
  if (fs.existsSync(testWorkspacePromptDir)) {
    console.log(`✅ Test workspace prompts exist: ${testWorkspacePromptDir}`);
    const files = fs.readdirSync(testWorkspacePromptDir);
    console.log(`   Contains: ${files.join(', ')}`);
  } else {
    console.log(`ℹ️  No test workspace prompts at: ${testWorkspacePromptDir}`);
  }

  // 6. Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 SUMMARY');
  console.log('='.repeat(60));

  console.log('\n🎯 Key Findings:');
  console.log(`1. MasterOrchestrator reads prompts from:`);
  console.log(`   {workspaceRoot}/.orchestrator/prompts/`);
  console.log(`\n2. If workspaceRoot is not specified, it uses current directory`);
  console.log(`\n3. Current project prompts are in:`);
  console.log(`   ${expectedPromptsDir}`);
  console.log(`\n4. Each agent needs a corresponding .md file:`);
  console.log(`   - architect.md, type-guardian.md, security.md, etc.`);

  // 7. Validate loadPromptTemplate logic
  console.log('\n🔎 LoadPromptTemplate Logic:');
  console.log('─'.repeat(40));
  console.log('SubAgentRunner.loadPromptTemplate(agentType):');
  console.log('1. Constructs path: {promptsDir}/{agentType}.md');
  console.log('2. Checks if file exists');
  console.log('3. Reads file content as UTF-8');
  console.log('4. Returns prompt template string');

  console.log('\n' + '='.repeat(60) + '\n');
}

if (require.main === module) {
  checkPromptDirectories();
}