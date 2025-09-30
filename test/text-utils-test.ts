import { stripAnsi, findLastJsonObject } from '../src/utils/text';

function testStripAnsi() {
  const input = '\x1B[31mError\x1B[0m';
  const expected = 'Error';
  const result = stripAnsi(input);
  if (result !== expected) {
    throw new Error(`stripAnsi failed: expected '${expected}', got '${result}'`);
  }
}

function testFindLastJsonObject() {
  const cases: Array<{ input: string; expected: string | null; name: string }> = [
    {
      name: 'Simple JSON',
      input: '{"a":1}',
      expected: '{"a":1}'
    },
    {
      name: 'Text before JSON',
      input: 'log line\n{"a":1}',
      expected: '{"a":1}'
    },
    {
      name: 'Multiple JSON objects',
      input: '{"first":1} some text {"second":2}',
      expected: '{"second":2}'
    },
    {
      name: 'Nested JSON',
      input: '{"outer":{"inner":true}} trailing text',
      expected: '{"outer":{"inner":true}}'
    },
    {
      name: 'JSON with braces in strings',
      input: '{"value":"{not brace}"} noise {"final":true}',
      expected: '{"final":true}'
    },
    {
      name: 'No JSON present',
      input: 'just text',
      expected: null
    }
  ];

  cases.forEach(({ input, expected, name }) => {
    const result = findLastJsonObject(input);
    const normalizedResult = result?.replace(/\s+/g, ' ').trim() ?? null;
    const normalizedExpected = expected?.replace(/\s+/g, ' ').trim() ?? null;

    if (normalizedResult !== normalizedExpected) {
      throw new Error(`${name} failed: expected '${expected}', got '${result}'`);
    }
  });
}

function run() {
  console.log('Running text utils tests...');
  testStripAnsi();
  testFindLastJsonObject();
  console.log('All text utils tests passed.');
}

if (require.main === module) {
  run();
}

export { testStripAnsi, testFindLastJsonObject };
