import test from 'node:test';
import assert from 'node:assert/strict';
import { PythonRunner } from '../python/pythonRunner.js';

test('a Step click made before the worker pauses advances exactly one wait', async () => {
  const runner = Object.create(PythonRunner.prototype);
  runner.state = 'paused';
  runner._stepQueued = false;
  runner._stepResolve = null;
  runner.step();
  assert.equal(runner._stepQueued, true);
  await runner._waitForStepOrResume();
  assert.equal(runner._stepQueued, false);
});
