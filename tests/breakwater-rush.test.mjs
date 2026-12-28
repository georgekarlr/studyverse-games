import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  runner,
  step,
  support,
  angle,
  ferry,
  wind,
} from '../study-session-games/breakwater-rush-3d-playcanvas/src/simulation.js';
import {
  sectionFor,
  createBridge,
  key,
} from '../study-session-games/breakwater-rush-3d-playcanvas/src/session.js';
import { assets } from '../study-session-games/breakwater-rush-3d-playcanvas/src/catalog.js';
const base = new URL('../study-session-games/breakwater-rush-3d-playcanvas/', import.meta.url);

test('all assets are local GLBs, with named nodes and one animated rig', () => {
  const meta = JSON.parse(readFileSync(new URL('studyverse.game.json', base)));
  assert.equal(meta.supported_types.length, 7);
  assert.equal(meta.session_requirements.requiredCheckMode, 'after_answering');
  for (const [id, entry] of Object.entries(assets)) {
    const bytes = readFileSync(new URL(entry.path, base));
    assert.equal(bytes.byteLength, entry.bytes);
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    assert.deepEqual(
      doc.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name),
      entry.nodes,
    );
    assert.equal(doc.buffers[0].uri, undefined);
    assert.equal(doc.buffers[0].byteLength, entry.bufferBytes);
    assert.deepEqual(
      (doc.animations || []).map((clip) => clip.name),
      entry.clips,
    );
    assert.equal(doc.materials[0].name, entry.material);
    for (const node of doc.nodes.filter((n) => n.mesh !== undefined)) {
      const pos = doc.accessors[doc.meshes[node.mesh].primitives[0].attributes.POSITION];
      assert.deepEqual([pos.min, pos.max], entry.bounds[node.name]);
      assert.deepEqual(node.translation || [0, 0, 0], entry.localPivot);
    }
    if (entry.fallback) assert.deepEqual(assets[entry.fallback].nodes, entry.nodes);
    if (id === 'section3') {
      for (const name of ['Ferry0', 'Ferry1']) {
        const [a, b] = entry.bounds[name];
        // The edge trim overhangs each end of the deck by 17.5 mm.
        assert.ok(Math.abs(a[2] + 2.5) < 0.02);
        assert.ok(Math.abs(b[2] - 2.5) < 0.02);
      }
    }
    if (id === 'courier') {
      assert.equal(doc.skins[0].joints.length, 11);
      assert.deepEqual(
        doc.animations.map((a) => a.name),
        ['Idle', 'Run', 'Takeoff', 'Flight', 'Land', 'Stumble', 'Rescue'],
      );
    }
    if (id === 'section2') {
      const mesh = doc.meshes[doc.nodes.find((n) => n.name === 'Spar').mesh];
      const tip = doc.accessors[mesh.primitives[0].attributes.POSITION].max[0];
      for (let i = 0; i < 8; i++)
        assert.ok(Math.abs(tip - 6.4) * Math.abs(Math.cos(angle(i * 0.6))) < 0.02);
    }
  }
});
const commands = [[15, 72, 132, 180], [100], [16, 94, 172], [], [152]];
function trace(section, hz = 60, guided = false) {
  const player = runner(section, guided);
  let credit = 0;
  for (let i = 0; i < 8 * hz && !player.outcome; i++) {
    credit += 60;
    while (credit >= hz) {
      step(player, 0, 1, commands[section - 1].includes(player.tick));
      credit -= hz;
    }
  }
  return player;
}
for (let n = 1; n <= 5; n++)
  test('section ' + n + ' has a repeatable clear path across display cadences', () => {
    const ref = trace(n);
    assert.equal(ref.outcome, 'clear');
    for (const rate of [30, 60, 90, 120]) assert.deepEqual(trace(n, rate), ref);
    assert.equal(trace(n, 60, true).outcome, 'clear');
  });
test('a splash freezes the simulation and retry starts on a dry dock', () => {
  const p = runner(1);
  for (let i = 0; i < 100; i++) step(p, 0, 1, false);
  assert.equal(p.outcome, 'fall');
  const tick = p.tick;
  step(p, 0, 1, true);
  assert.equal(p.tick, tick);
  assert.equal(runner(1).s, 2);
});
test('idle ferry support follows the deck until jump, with no mid-air carry', () => {
  const p = Object.assign(runner(3), { s: 8, x: ferry(0, 0), deck: 3 });
  for (let i = 0; i < 288; i++) {
    step(p, 0, 0, false);
    assert.ok(Math.abs(p.x - ferry(0, p.clock)) < 1e-6);
  }
  step(p, 0, 0, true);
  const x = p.x;
  step(p, 0, 0, false);
  assert.equal(p.x, x);
  assert.equal(support(3, 0, 12, 0), 0);
});
test('spar does not repeatedly strike during overlap and wind signals precede bursts', () => {
  const p = runner(2);
  let hits = 0;
  for (let i = 0; i < 190; i++) {
    step(p, 0, 1, false);
    if (p.event === 'hit') hits++;
  }
  assert.equal(hits, 1);
  assert.deepEqual(
    [0.4, 2, 3].map((t) => wind(0, t)),
    [0, 1, 2],
  );
});
test('spring launches once and a missed hurdle is recoverable on the apron', () => {
  const p = runner(5);
  let count = 0;
  while (!p.stun && p.tick < 300) {
    step(p, 0, 1, false);
    if (p.event === 'launch') count++;
  }
  assert.equal(count, 1);
  assert.equal(p.s, 15);
  while (p.stun) step(p, 0, 0, false);
  for (let i = 0; i < 120; i++) step(p, 0, 1, i === 5);
  assert.equal(p.outcome, 'clear');
});
test('the offer schedule handles short, partial and repeated blocks', () => {
  for (let n = 1; n <= 100; n++) {
    const offers = [];
    for (let i = 1; i <= n; i++) {
      const id = sectionFor(i, n, 1);
      if (id) offers.push([i, id]);
      assert.equal(sectionFor(i, n, 2), 0);
    }
    assert.equal(offers.length, Math.floor(n / 10) * 5 + Math.min(5, n % 10));
    if (n === 12)
      assert.deepEqual(
        offers.map((x) => x[0]),
        [1, 3, 5, 7, 9, 11, 12],
      );
  }
});
test('rejected, duplicate, stale and delayed requests do not move the queue twice', () => {
  let state = { index: 0, revision: 0, answer: null, encounter: { pass: 1, canAdvance: false } },
    sent = 0,
    errors = 0;
  const ctx = {
    getState: () => state,
    submit() {
      return ++sent !== 1;
    },
    next: () => true,
  };
  const b = createBridge(
    ctx,
    () => {},
    () => errors++,
  );
  b.receive(state);
  assert.equal(b.issue('submit', {}), false);
  assert.equal(errors, 1);
  assert.equal(b.issue('submit', {}), true);
  assert.equal(b.issue('submit', {}), false);
  b.receive({ ...state, revision: -1 });
  assert.ok(b.busy());
  state = { ...state, revision: 1, answer: {}, feedback: {}, encounter: { pass: 1, canAdvance: true } };
  b.receive(state);
  b.receive(state);
  assert.ok(!b.busy());
  assert.equal(b.issue('submit', {}), false);
  assert.equal(b.issue('finish'), false);
  assert.equal(b.issue('next'), true);
  const next = { index: 0, revision: 2, answer: null, encounter: { pass: 2 } };
  assert.notEqual(key(state), key(next));
  b.receive(next);
  assert.ok(!b.busy());
  assert.equal(sent, 2);
  b.dispose();
});

test('paused time is excluded from the bounded interval report', async () => {
  const { createTimings } = await import(
    '../study-session-games/breakwater-rush-3d-playcanvas/src/timing.js'
  );
  const timings = createTimings();
  timings.sample(1);
  timings.sample(17);
  timings.resetClock();
  timings.sample(90000);
  timings.sample(90016);
  assert.match(timings.summary(), /2 frames/);
  assert.match(timings.summary(), /Worst +16.0 ms/);
});
