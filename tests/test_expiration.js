const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const element = {addEventListener() {}};
const context = {document: {querySelector() { return element; }, documentElement: {style: {setProperty() {}}}}, window: {location: {search: ''}}, URLSearchParams, Date};
vm.createContext(context);
vm.runInContext(fs.readFileSync('static/app.js', 'utf8'), context);
const state = (expiry, year, month, day) => context.expirationState(expiry, new Date(year, month - 1, day));
assert.equal(state('2026-12-09', 2026, 12, 9), 'current');
assert.equal(state('2026-12-09', 2026, 12, 10), 'grace');
assert.equal(state('2026-12-09', 2028, 12, 8), 'grace');
assert.equal(state('2026-12-09', 2028, 12, 9), 'beyond');
assert.equal(state('2024-02-29', 2026, 2, 27), 'grace');
assert.equal(state('2024-02-29', 2026, 2, 28), 'beyond');
// AK1U is reported active by OpenCallbook despite a past expiration date.
assert.equal(state('2024-12-07', 2025, 12, 9), 'grace');
assert.equal(state('2024-12-07', 2026, 12, 9), 'beyond');
const today = new Date(2026, 11, 9);
assert.equal(context.displayStatus('active', '2026-12-10', today), 'active');
assert.equal(context.displayStatus('active', '2026-12-09', today), 'expiring');
assert.equal(context.displayStatus('active', '2024-12-07', today), 'expiring');
assert.equal(context.displayStatus('expired', '2024-12-07', today), 'expired');
assert.equal(context.displayStatus('active', null, today), 'active');
