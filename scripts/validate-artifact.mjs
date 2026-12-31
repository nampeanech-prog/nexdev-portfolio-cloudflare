import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
assert.equal(typeof worker.fetch,'function');
console.log('Built Worker exports default.fetch');
