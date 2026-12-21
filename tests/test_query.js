const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const script = fs.readFileSync('static/app.js', 'utf8');
function initialize(search) {
  let submissions = 0;
  const form = {addEventListener() {}, requestSubmit() { submissions++; }};
  const input = {value: '', addEventListener() {}};
  const result = {};
  const colors = {};
  const elements = {'#lookup': form, '#callsign': input, '#result': result};
  const context = {document: {querySelector(selector) { return elements[selector]; }, documentElement: {style: {setProperty(name, value) { colors[name] = value; }}}}, window: {location: {search}}, URLSearchParams};
  vm.runInNewContext(script, context);
  return {value: input.value, submissions, colors};
}
assert.deepEqual(initialize(''), {value: '', submissions: 0, colors: {}});
assert.deepEqual(initialize('?callsign=kr4ml'), {value: 'kr4ml', submissions: 1, colors: {}});
assert.deepEqual(initialize('?callsign=N3WLE&other=1'), {value: 'N3WLE', submissions: 1, colors: {}});
assert.deepEqual(initialize('?callsign=KR4ML&background=FAf4e8&text=332d25&accent=87421f'), {value: 'KR4ML', submissions: 1, colors: {'--background': '#FAf4e8', '--text': '#332d25', '--accent': '#87421f'}});
assert.deepEqual(initialize('?background=fff&text=%23abcdef&accent=notcolor'), {value: '', submissions: 0, colors: {}});
