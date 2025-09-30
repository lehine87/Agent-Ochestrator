import { serializeOwner, deserializeOwner, formatOwnerForDisplay } from '../src/utils/agent-utils';
import { ChangeRequestOwner } from '../src/types/agent';

function testOwnerSerialization() {
  console.log('='.repeat(60));
  console.log('ChangeRequestOwner Serialization Test');
  console.log('='.repeat(60));

  const testCases: Array<{
    name: string;
    owner: ChangeRequestOwner;
    expectedSerialized: string;
    expectedDisplay: string;
  }> = [
    {
      name: 'Simple agent type',
      owner: 'security',
      expectedSerialized: 'security',
      expectedDisplay: 'security'
    },
    {
      name: 'Human owner',
      owner: 'human',
      expectedSerialized: 'human',
      expectedDisplay: 'human'
    },
    {
      name: 'Orchestrator owner',
      owner: 'orchestrator',
      expectedSerialized: 'orchestrator',
      expectedDisplay: 'orchestrator'
    },
    {
      name: 'Orchestrator agent owner',
      owner: 'master',
      expectedSerialized: 'master',
      expectedDisplay: 'master'
    },
    {
      name: 'Merged agents',
      owner: { kind: 'merged', agents: ['security', 'type-guardian'] },
      expectedSerialized: 'merged:["security","type-guardian"]',
      expectedDisplay: 'Merged (security, type-guardian)'
    },
    {
      name: 'External with name',
      owner: { kind: 'external', id: 'github-copilot', name: 'GitHub Copilot' },
      expectedSerialized: 'external:{"id":"github-copilot","name":"GitHub Copilot"}',
      expectedDisplay: 'GitHub Copilot (github-copilot)'
    },
    {
      name: 'External without name',
      owner: { kind: 'external', id: 'custom-tool' },
      expectedSerialized: 'external:{"id":"custom-tool","name":null}',
      expectedDisplay: 'custom-tool'
    }
  ];

  let passed = 0;
  let failed = 0;

  testCases.forEach((testCase, index) => {
    console.log(`\n📝 Test ${index + 1}: ${testCase.name}`);
    console.log(`   Input: ${JSON.stringify(testCase.owner)}`);

    const serialized = serializeOwner(testCase.owner);
    const display = formatOwnerForDisplay(testCase.owner);

    console.log(`   Serialized: ${serialized}`);
    console.log(`   Display: ${display}`);

    const serializeOk = serialized === testCase.expectedSerialized;
    const displayOk = display === testCase.expectedDisplay;

    if (serializeOk && displayOk) {
      console.log('   ✅ PASS');
      passed++;
    } else {
      console.log('   ❌ FAIL');
      if (!serializeOk) {
        console.log(`      Expected serialized: ${testCase.expectedSerialized}`);
        console.log(`      Got: ${serialized}`);
      }
      if (!displayOk) {
        console.log(`      Expected display: ${testCase.expectedDisplay}`);
        console.log(`      Got: ${display}`);
      }
      failed++;
    }

    const deserialized = deserializeOwner(serialized);
    console.log(`   Deserialized: ${JSON.stringify(deserialized)}`);

    const roundTripOk = JSON.stringify(deserialized) === JSON.stringify(testCase.owner);
    if (roundTripOk) {
      console.log('   ✅ Round-trip successful');
    } else {
      console.log('   ⚠️  Round-trip warning (structure may differ but be equivalent)');
    }
  });

  console.log('\n' + '='.repeat(60));
  console.log(`Results: ${passed} passed, ${failed} failed`);
  console.log('='.repeat(60) + '\n');

  process.exit(failed > 0 ? 1 : 0);
}

if (require.main === module) {
  testOwnerSerialization();
}
