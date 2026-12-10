const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const script = fs.readFileSync('static/app.js', 'utf8');
function initialize(search) {
  let submissions = 0;
  const form = {addEventListener() {}, requestSubmit() { submissions++; }};
  const input = {value: '', addEventListener() {}};
  const result = {};
  const elements = {'#lookup': form, '#callsign': input, '#result': result};
  const context = {document: {querySelector(selector) { return elements[selector]; }}, window: {location: {search}}, URLSearchParams};
  vm.runInNewContext(script, context);
  return {value: input.value, submissions};
}
assert.deepEqual(initialize(''), {value: '', submissions: 0});
assert.deepEqual(initialize('?callsign=kr4ml'), {value: 'kr4ml', submissions: 1});
assert.deepEqual(initialize('?callsign=N3WLE&other=1'), {value: 'N3WLE', submissions: 1});
