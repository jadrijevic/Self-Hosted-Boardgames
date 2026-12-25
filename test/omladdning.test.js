import test from 'node:test';
import assert from 'node:assert/strict';

// Webbläsarens delar som common.js behöver, i enklaste form.
const sockets = [];
let reloads = 0;
const memory = new Map();
globalThis.localStorage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) };
globalThis.location = { protocol: 'http:', host: 'spel', reload: () => { reloads += 1; } };
globalThis.document = { hidden: false, addEventListener() {}, documentElement: { dataset: {} } };
globalThis.WebSocket = class { constructor() { this.readyState = 1; sockets.push(this); } send() {} close() { this.onclose(); } };
const { connect } = await import('../public/common.js');

test('en öppen sida laddar om sig när servern har fått en ny version, men inte av en vanlig omstart', () => {
  connect('player');
  const welcome = (build) => { const ws = sockets.at(-1); ws.onopen(); ws.onmessage({ data: JSON.stringify({ t: 'welcome', token: 'abc', build }) }); };
  welcome('v1');
  assert.equal(reloads, 0);
  welcome('v1');
  assert.equal(reloads, 0, 'samma version: sidan ligger kvar');
  welcome(undefined);
  assert.equal(reloads, 0, 'en äldre server utan version stör inte');
  welcome('v2');
  assert.equal(reloads, 1);
  assert.equal(memory.get('token'), 'abc', 'mobilen behåller sitt lag');
});
