import { validateAgentTypesSync, discoverAvailableAgents } from '../src/utils/agent-utils';
import { AGENT_TYPES, ORCHESTRATOR_AGENT_TYPES } from '../src/types/agent';
import * as path from 'path';

function testAgentTypesValidation() {
  console.log('='.repeat(60));
  console.log('Agent Types Validation Test');
  console.log('='.repeat(60));

  const promptsDir = path.join(__dirname, '..', '.orchestrator', 'prompts');

  console.log(`\n📂 Prompts directory: ${promptsDir}`);

  console.log('\n📋 Defined Agent Types:');
  console.log(`  Sub-agents: ${AGENT_TYPES.join(', ')}`);
  console.log(`  Orchestrator agents: ${ORCHESTRATOR_AGENT_TYPES.join(', ')}`);

  console.log('\n🔍 Discovering available prompts...');
  const discovered = discoverAvailableAgents(promptsDir);

  console.log(`\n✅ Found ${discovered.subAgents.length} sub-agent prompts:`);
  discovered.subAgents.forEach(agent => {
    console.log(`  - ${agent}.md`);
  });

  console.log(`\n✅ Found ${discovered.orchestratorAgents.length} orchestrator prompts:`);
  discovered.orchestratorAgents.forEach(agent => {
    console.log(`  - ${agent}.md`);
  });

  if (discovered.unknown.length > 0) {
    console.log(`\n⚠️  Found ${discovered.unknown.length} unknown prompts:`);
    discovered.unknown.forEach(name => {
      console.log(`  - ${name}.md (not in AGENT_TYPES or ORCHESTRATOR_AGENT_TYPES)`);
    });
  }

  console.log('\n🔍 Validating type definitions...');
  const validation = validateAgentTypesSync(promptsDir);

  if (validation.valid) {
    console.log('\n✅ All agent types are in sync!');
    console.log('  - All AGENT_TYPES have corresponding .md files');
    console.log('  - All ORCHESTRATOR_AGENT_TYPES have corresponding .md files');
    console.log('  - All .md files are registered in type definitions');
  } else {
    console.log('\n❌ Validation failed:');
    validation.issues.forEach(issue => {
      console.log(`  - ${issue}`);
    });
    console.log('\n💡 Fix suggestions:');
    console.log('  1. Add missing prompt files to .orchestrator/prompts/');
    console.log('  2. Update AGENT_TYPES or ORCHESTRATOR_AGENT_TYPES in src/types/agent.ts');
    console.log('  3. Remove unused prompt files or add their types');
  }

  console.log('\n' + '='.repeat(60));
  console.log(validation.valid ? '✅ Test passed!' : '❌ Test failed!');
  console.log('='.repeat(60) + '\n');

  process.exit(validation.valid ? 0 : 1);
}

if (require.main === module) {
  testAgentTypesValidation();
}