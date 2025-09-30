import * as fs from 'fs';
import * as path from 'path';
import { AGENT_TYPES, ORCHESTRATOR_AGENT_TYPES } from '../src/types/agent';
import { discoverAvailableAgents } from '../src/utils/agent-utils';

function analyzeNewPrompts() {
  console.log('='.repeat(60));
  console.log('New Prompts Analysis');
  console.log('='.repeat(60));

  const promptsDir = path.join(process.cwd(), '.orchestrator', 'prompts');
  const discovered = discoverAvailableAgents(promptsDir);

  console.log('\n📁 Current Type Definitions:');
  console.log('─'.repeat(40));
  console.log(`AGENT_TYPES (${AGENT_TYPES.length}):`, AGENT_TYPES.join(', '));
  console.log(`ORCHESTRATOR_AGENT_TYPES (${ORCHESTRATOR_AGENT_TYPES.length}):`, ORCHESTRATOR_AGENT_TYPES.join(', '));

  console.log('\n📁 Discovered Prompt Files:');
  console.log('─'.repeat(40));
  console.log(`Sub-agents (${discovered.subAgents.length}):`, discovered.subAgents.join(', '));
  console.log(`Orchestrator (${discovered.orchestratorAgents.length}):`, discovered.orchestratorAgents.join(', '));
  console.log(`Unknown (${discovered.unknown.length}):`, discovered.unknown.join(', '));

  console.log('\n🔍 Detailed Analysis:');
  console.log('─'.repeat(40));

  // Categorize unknown files
  const newAgentTypes: string[] = [];
  const newOrchestratorTypes: string[] = [];
  const trueUnknown: string[] = [];

  discovered.unknown.forEach(name => {
    // Skip non-markdown files
    if (name === 'test-output' || name === 'type-guardian') {
      trueUnknown.push(name + ' (non-markdown file)');
      return;
    }

    // Analyze naming patterns to categorize
    if (name.endsWith('-agent')) {
      newAgentTypes.push(name);
    } else if (name === 'failure-analysis') {
      newOrchestratorTypes.push(name);
    } else {
      // Check file content for hints about agent type
      const filePath = path.join(promptsDir, `${name}.md`);
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf-8');

        // Look for orchestrator patterns
        if (content.includes('orchestrat') || content.includes('master') || content.includes('coordinat')) {
          newOrchestratorTypes.push(name);
        } else {
          newAgentTypes.push(name);
        }
      }
    }
  });

  console.log('\n📊 Categorization Results:');
  console.log('─'.repeat(40));

  if (newAgentTypes.length > 0) {
    console.log(`\n🔧 New Sub-Agent Types (${newAgentTypes.length}):`);
    newAgentTypes.forEach(agent => {
      console.log(`  - ${agent}`);
    });
  }

  if (newOrchestratorTypes.length > 0) {
    console.log(`\n🎭 New Orchestrator Types (${newOrchestratorTypes.length}):`);
    newOrchestratorTypes.forEach(agent => {
      console.log(`  - ${agent}`);
    });
  }

  if (trueUnknown.length > 0) {
    console.log(`\n❓ Non-Agent Files (${trueUnknown.length}):`);
    trueUnknown.forEach(file => {
      console.log(`  - ${file}`);
    });
  }

  // Generate type definitions
  console.log('\n📝 Suggested Type Updates:');
  console.log('─'.repeat(40));

  if (newAgentTypes.length > 0) {
    const updatedAgentTypes = [...AGENT_TYPES, ...newAgentTypes].sort();
    console.log('\nUpdated AGENT_TYPES:');
    console.log('export const AGENT_TYPES = [');
    updatedAgentTypes.forEach(type => {
      console.log(`  '${type}',`);
    });
    console.log('] as const;');
  }

  if (newOrchestratorTypes.length > 0) {
    const updatedOrchestratorTypes = [...ORCHESTRATOR_AGENT_TYPES, ...newOrchestratorTypes].sort();
    console.log('\nUpdated ORCHESTRATOR_AGENT_TYPES:');
    console.log('export const ORCHESTRATOR_AGENT_TYPES = [');
    updatedOrchestratorTypes.forEach(type => {
      console.log(`  '${type}',`);
    });
    console.log('] as const;');
  }

  // Agent roles analysis
  console.log('\n🎯 Agent Role Analysis:');
  console.log('─'.repeat(40));

  const agentRoles = {
    'Analysis Agents': ['architect', 'type-guardian', 'test-engineer', 'security', 'db-schema', 'perf-tuner'],
    'Implementation Agents': ['docs-agent', 'refactor-agent', 'scaffold-agent', 'sec-agent', 'test-agent', 'spec-agent'],
    'Orchestration': ['master', 'failure-analyzer', 'failure-analysis'],
    'Domain Specific': ['docs-wiki', 'rust-bridge']
  };

  Object.entries(agentRoles).forEach(([category, agents]) => {
    console.log(`\n${category}:`);
    agents.forEach(agent => {
      const exists = fs.existsSync(path.join(promptsDir, `${agent}.md`));
      console.log(`  ${exists ? '✅' : '❌'} ${agent}`);
    });
  });

  console.log('\n' + '='.repeat(60));
  console.log('Summary:');
  console.log(`- Found ${discovered.subAgents.length + discovered.orchestratorAgents.length + discovered.unknown.length} total prompts`);
  console.log(`- ${newAgentTypes.length} new sub-agent types identified`);
  console.log(`- ${newOrchestratorTypes.length} new orchestrator types identified`);
  console.log(`- ${trueUnknown.length} non-agent files to ignore`);
  console.log('='.repeat(60) + '\n');
}

if (require.main === module) {
  analyzeNewPrompts();
}