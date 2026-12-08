import test from 'node:test';
import assert from 'node:assert/strict';
import {runArenaMotionChecks} from './arena-motion.checks.mjs';
test('camera visibility, free movement, combos, guardian effects and study boundary',()=>{assert.ok(runArenaMotionChecks().checks>=18);});
