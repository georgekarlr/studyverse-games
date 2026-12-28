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
import { createBridge, key } from '../study-session-games/breakwater-rush-3d-playcanvas/src/session.js';
import { assets, steps } from '../study-session-games/breakwater-rush-3d-playcanvas/src/catalog.js';
import {
  routeFor,
  distance,
  progressOf,
} from '../study-session-games/breakwater-rush-3d-playcanvas/src/course.js';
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
    // All color maps must travel inside the model, including low-tier scenery.
    if (id !== 'courier') assert.ok(doc.images.length > 0);
    for (const image of doc.images || []) {
      assert.equal(image.uri, undefined);
      assert.equal(image.mimeType, 'image/jpeg');
      const view = doc.bufferViews[image.bufferView];
      const offset = 28 + bytes.readUInt32LE(12) + view.byteOffset;
      assert.equal(bytes.readUInt16BE(offset), 0xffd8);
      assert.equal(bytes.readUInt16BE(offset + view.byteLength - 2), 0xffd9);
    }
    for (const mesh of doc.meshes) {
      const { attributes, material } = mesh.primitives[0];
      const map = doc.materials[material].pbrMetallicRoughness?.baseColorTexture;
      if (!map) continue;
      assert.ok(doc.images[doc.textures[map.index].source]);
      assert.equal(doc.accessors[attributes.TEXCOORD_0].count, doc.accessors[attributes.POSITION].count);
    }
    for (const clip of doc.animations || []) {
      const hip = clip.channels.find((c) => c.target.path === 'translation');
      assert.equal(doc.nodes[hip.target.node].name, 'Pelvis');
      for (const { input, output } of clip.samplers) {
        assert.equal(doc.accessors[input].count, doc.accessors[output].count);
      }
    }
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
      for (let i = 0; i < 8; i++) assert.ok(Math.abs(tip - 6.4) * Math.abs(Math.cos(angle(i * 0.6))) < 0.02);
    }
  }
});

// Look for a clear window by waiting at each safe dock. Never change the runner
// during a replay. Only the same stick, jump and idle inputs as a player are used.
const marks = [[], [2.99, 8.12, 13.52, 17.84], [10], [3.08, 10.1, 17.1], [], [15.32]];
function pilot(p) {
  const result = [];
  for (let slot = 0; slot < p.route.order.length; slot++) {
    const marksHere = marks[p.section];
    let found = false;
    for (let wait = 0; wait <= 420; wait += 3) {
      const q = { ...p },
        actions = [];
      for (let i = 0; i < wait; i++) {
        step(q, 0, 0, false);
        actions.push(0);
      }
      let m = 0,
        hit = false;
      for (let i = 0; i < 330 && q.slot === slot && !q.outcome; i++) {
        const jump = q.s >= marksHere[m] && !!q.deck;
        if (jump) m++;
        const steer =
          q.s >= 20 && q.deck === 2 && Math.abs(q.x + q.vx * 0.075) > 0.06
            ? -Math.sign(q.x + q.vx * 0.075)
            : 0;
        step(q, steer, 1, jump);
        actions.push(steer > 0 ? 3 : steer < 0 ? 4 : jump ? 2 : 1);
        if (q.event === 'hit') {
          hit = true;
          break;
        }
      }
      if (!hit && (q.outcome === 'clear' || q.slot > slot)) {
        Object.assign(p, q);
        result.push(...actions);
        found = true;
        break;
      }
    }
    if (!found) throw Error(JSON.stringify([p.section, p.slot, p.s, p.x, p.clock, p.route]));
  }
  return result;
}
function solo(section) {
  return runner({ order: [section], speed: 1, phase: 0 });
}
test('every order has a timed route at full speed', () => {
  const seen = new Set();
  for (let i = 0; i < 120; i++) {
    const route = routeFor(i);
    assert.deepEqual([...route.order].sort(), [1, 2, 3, 4, 5]);
    assert.notEqual(route.order[0], routeFor(i + 1).order[0]);
    assert.ok(route.speed >= 1.25 && route.speed <= 1.45);
    seen.add(route.order.join());
    const p = runner(route);
    pilot(p);
    assert.equal(p.slot, 4);
    assert.equal(p.outcome, 'clear');
    assert.equal(progressOf(p), 1);
  }
  assert.equal(seen.size, 120);
});
test('one uninterrupted course reaches four checkpoints before the only finish', () => {
  const route = routeFor(2, 13);
  const reference = runner(route);
  const actions = pilot(reference);
  for (const hz of [30, 60, 90, 120]) {
    const p = runner(route);
    let credit = 0,
      checkpoints = 0;
    while (p.tick < actions.length) {
      credit += 60;
      while (credit >= hz && p.tick < actions.length) {
        const a = actions[p.tick],
          before = distance(p);
        assert.equal(p.outcome, '');
        step(p, a === 3 ? 1 : a === 4 ? -1 : 0, a ? 1 : 0, a === 2);
        if (p.event === 'checkpoint') {
          checkpoints++;
          assert.equal(p.slot, checkpoints);
          assert.ok(Math.abs(distance(p) - before) < 0.1);
          assert.ok(p.v > 0);
          assert.equal(p.section, route.order[checkpoints]);
          const retry = runner(p.route, p.slot);
          assert.equal(retry.section, p.section);
          assert.equal(retry.slot, p.slot);
          assert.equal(retry.s, 2);
          assert.equal(retry.route, p.route);
        }
        credit -= hz;
      }
    }
    assert.equal(checkpoints, 4);
    assert.deepEqual(p, reference);
  }
});
test('the sliding hurdle and the finish bar are independent meshes', () => {
  assert.ok(assets.section5.nodes.includes('Hurdle'));
  for (let i = 1; i <= 5; i++) assert.ok(assets['section' + i].nodes.includes('Finish'));
});
test('retries retain full obstacle speed at every checkpoint', () => {
  for (let round = 0; round < 5; round++) {
    const route = routeFor(round);
    for (let slot = 0; slot < 5; slot++) {
      const p = runner(route, slot);
      for (let i = 0; i < 60; i++) step(p, 0, 0, false);
      assert.equal(p.slot, slot);
      assert.ok(Math.abs(p.clock - route.phase - route.speed) < 1e-8);
    }
  }
});
test('a splash freezes the simulation and retry starts on a dry dock', () => {
  const p = solo(1);
  for (let i = 0; i < 100; i++) step(p, 0, 1, false);
  assert.equal(p.outcome, 'fall');
  const tick = p.tick;
  step(p, 0, 1, true);
  assert.equal(p.tick, tick);
  assert.equal(solo(1).s, 2);
});
// Two approach ticks put the runner's toes over the first board at touchdown,
// while the center is still 9 cm short at the end of the physics step.
function firstJump(approach) {
  const p = solo(1);
  for (let i = 0; i < approach; i++) step(p, 0, 1, false);
  for (let i = 0; i < 45; i++) step(p, 0, 1, i === 0);
  return p;
}
test('a toe landing from a running jump stays on the first pontoon', () => {
  const p = firstJump(2);
  assert.equal(p.event, 'land');
  assert.equal(p.deck, 3);
  assert.equal(p.y, 0);
  assert.ok(p.s < steps[0][1]);
  for (let i = 0; i < 60; i++) step(p, 0, 0, false);
  assert.equal(p.deck, 3);
  step(p, 0, 1, true);
  assert.equal(p.event, 'jump');
});
test('a short jump falls in the gap instead of passing through the pontoon', () => {
  const p = firstJump(1);
  assert.ok(p.y < 0);
  for (let i = 0; i < 30 && !p.outcome; i++) {
    step(p, 0, 1, false);
    assert.equal(p.deck, 0);
    assert.equal(support(1, p.x, p.s, p.clock), 0);
  }
  assert.equal(p.outcome, 'fall');
  assert.ok(p.s < steps[0][1]);
});
test('both sides of every staggered deck and the exit accept a partly planted foot', () => {
  for (const [x, start, end, width, deck] of [
    ...steps.map(([x, start, end], i) => [x, start, end, 2.2, i + 3]),
    [0, 20, 24, 3, 2],
  ]) {
    for (const side of [-1, 1]) {
      const p = Object.assign(solo(1), {
        deck: 0,
        coyote: 0,
        x: x + side * (width + 0.1),
        s: (start + end) / 2,
        y: 0.03,
        vy: -6,
      });
      step(p, 0, 0, false);
      assert.equal(p.deck, deck);
      assert.equal(p.event, 'land');
      assert.equal(support(1, x + side * (width + 0.25), p.s, 0), 0);
    }
    assert.equal(support(1, x, start - 0.13, 0), deck);
    assert.equal(support(1, x + width + 0.15, start - 0.15, 0), 0);
  }
});
test('a glancing touchdown uses the contact position before the next tick clears the edge', () => {
  const p = Object.assign(solo(1), {
    deck: 0,
    coyote: 0,
    s: 8,
    x: 1.74,
    vx: 5.4,
    y: 0.02,
    vy: -6,
  });
  step(p, 0, 0, false);
  assert.equal(p.event, 'land');
  assert.equal(p.deck, 3);
  assert.equal(support(1, p.x, p.s, p.clock), p.deck);
  for (let i = 0; i < 30; i++) step(p, 0, 0, false);
  assert.equal(p.deck, 3);
});
test('releasing forward on a late landing stops on the short last pontoon', () => {
  const p = Object.assign(solo(1), { s: 14.15, deck: 4, v: 5.4 });
  for (let i = 0; i < 45; i++) step(p, 0, 1, i === 0);
  assert.equal(p.event, 'land');
  assert.equal(p.deck, 5);
  const landing = p.s;
  for (let i = 0; i < 60; i++) step(p, 0, 0, false);
  assert.equal(p.s, landing);
  assert.equal(p.deck, 5);
  for (let i = 0; i < 60; i++) step(p, 0, 1, false);
  assert.equal(p.outcome, 'fall');
});
test('every dock and fixed obstacle supports edge landings and stops drift on release', () => {
  const decks = [
    [2, 3, 6, 2.2],
    [4, 3, 11, 1.8],
    [5, 3, 6, 2.2],
    [5, 4, 14, 2.5],
  ];
  for (let n = 1; n <= 5; n++) decks.push([n, 1, 2, 3], [n, 2, 21, 3]);
  for (const [n, deck, s, width] of decks) {
    for (const side of [-1, 1]) {
      const p = Object.assign(solo(n), {
        deck: 0,
        coyote: 0,
        s,
        x: side * (width + 0.12),
        vx: side * 2,
        y: 0.03,
        vy: -6,
      });
      step(p, 0, 0, false);
      assert.equal(p.event, 'land');
      assert.equal(p.deck, deck);
      const x = p.x;
      for (let i = 0; i < 30; i++) step(p, 0, 0, false);
      assert.equal(p.x, x);
      assert.equal(p.deck, deck);
      assert.equal(support(n, side * (width + 0.25), s, p.clock), 0);
    }
  }
});
test('both ferries catch the foot at impact and carry it through reversals until takeoff', () => {
  for (const i of [0, 1]) {
    for (const direction of [-1, 1]) {
      // Start near the fastest point, moving away from the foot. At the end
      // of the tick the ferry has cleared the original landing position.
      const phase = (i ? 2.8 : 0.95) + (direction === (i ? -1 : 1) ? 0 : 2.4);
      const p = Object.assign(runner({ order: [3], speed: 1.45, phase }), {
        deck: 0,
        coyote: 0,
        s: 8.5 + 7 * i,
        x: -direction * 1.74,
        y: 0.02,
        vy: -6,
        v: 4,
      });
      const initial = p.x;
      step(p, 0, 0, false);
      assert.equal(support(3, initial, p.s, p.clock), 0);
      assert.equal(p.event, 'land');
      assert.equal(p.deck, i + 3);
      const offset = p.x - ferry(i, p.clock),
        landed = p.s;
      assert.ok(Math.abs(Math.abs(offset) - 1.751) < 0.001);
      for (let j = 0; j < 210; j++) {
        step(p, 0, 0, false);
        assert.equal(p.deck, i + 3);
        assert.equal(p.s, landed);
        assert.ok(Math.abs(p.x - ferry(i, p.clock) - offset) < 1e-8);
      }
      const takeoff = p.x;
      step(p, 0, 0, true);
      assert.equal(p.event, 'jump');
      for (let j = 0; j < 15; j++) step(p, 0, 0, false);
      assert.equal(p.x, takeoff);
    }
  }
});
test('falling below deck height blocks clipping even when the ferry moves into the runner', () => {
  for (const i of [0, 1]) {
    const phase = i ? 2.8 : 0.95;
    const p = Object.assign(runner({ order: [3], speed: 1.45, phase }), {
      deck: 0,
      coyote: 0,
      s: 8.5 + 7 * i,
      x: (i ? -1 : 1) * 1.8,
      y: -0.02,
      vy: -3,
    });
    for (let j = 0; j < 30 && !p.outcome; j++) {
      step(p, 0, 0, false);
      assert.equal(support(3, p.x, p.s, p.clock), 0);
      assert.equal(p.deck, 0);
      assert.ok(p.y < 0);
    }
    assert.equal(p.outcome, 'fall');
  }
});
test('stepping off a ferry still falls and missing the spring landing cannot enter the runway', () => {
  for (const [n, deck, s] of [
    [3, 3, 10.9],
    [3, 4, 17.9],
    [5, 3, 8.3],
  ]) {
    const p = Object.assign(solo(n), { deck, s, x: n === 3 ? ferry(deck - 3, 0) : 0, v: 5.4 });
    for (let j = 0; j < 50 && !p.outcome; j++) {
      step(p, 0, 1, false);
      if (p.y < 0) assert.equal(support(n, p.x, p.s, p.clock), 0);
    }
    assert.equal(p.outcome, 'fall');
  }
});
test('a running edge jump can ride both ferries through reversals and reach the dock', () => {
  const p = runner(routeFor(0, 48));
  assert.equal(p.section, 3);
  for (let j = 0; j < 25; j++) step(p, 0, 0, false);
  for (const [stripe, target, wait] of [
    [3.08, 3, 20],
    [10.1, 4, 37],
    [17.1, 2, 0],
  ]) {
    for (let j = 0; j < 80 && p.s < stripe; j++) step(p, 0, 1, false);
    step(p, 0, 1, true);
    assert.equal(p.event, 'jump');
    for (let j = 0; j < 60 && !p.deck; j++) step(p, 0, 1, false);
    assert.equal(p.deck, target);
    assert.equal(p.event, 'land');
    if (!wait) break;
    const i = target - 3;
    const offset = p.x - ferry(i, p.clock);
    if (i === 0) assert.ok(Math.abs(offset) > 1.6);
    const direction = () => Math.sign(ferry(i, p.clock + 0.001) - ferry(i, p.clock));
    const before = direction();
    for (let j = 0; j < wait; j++) step(p, 0, 0, false);
    assert.equal(direction(), -before);
    assert.equal(p.deck, target);
    assert.ok(Math.abs(p.x - ferry(i, p.clock) - offset) < 1e-8);
  }
  for (let j = 0; j < 60 && !p.slot; j++) step(p, 0, 1, false);
  assert.equal(p.slot, 1);
  assert.equal(p.event, 'checkpoint');
});
test('the spring and hurdle still work with one foot over the side', () => {
  const p = Object.assign(solo(5), { s: 7.49, v: 5.4, deck: 3, x: 2.3 });
  step(p, 0, 1, false);
  assert.equal(p.event, 'launch');
  for (let j = 0; j < 80 && !p.deck; j++) step(p, 0, 1, false);
  assert.equal(p.deck, 4);
  p.x = 2.6;
  for (let j = 0; j < 80 && !p.stun; j++) step(p, 0, 1, false);
  assert.equal(p.event, 'hit');
});
test('idle ferry support follows the deck until jump, with no mid-air carry', () => {
  const p = Object.assign(solo(3), { s: 8, x: ferry(0, 0), deck: 3 });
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
  const p = solo(2);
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
  const p = solo(5);
  let count = 0;
  while (!p.stun && p.tick < 300) {
    step(p, 0, 1, false);
    if (p.event === 'launch') count++;
  }
  assert.equal(count, 1);
  assert.ok(p.s > 16 && p.s < 18);
  assert.equal(p.stun, 18);
  let previous = Infinity;
  while (p.stun) {
    const before = p.s;
    step(p, 0, 1, true);
    const recoil = before - p.s;
    assert.ok(recoil > 0 && recoil < previous);
    assert.equal(p.deck, 4);
    previous = recoil;
  }
  assert.equal(p.s, 15);
  for (let i = 0; i < 120; i++) step(p, 0, 1, i === 5);
  assert.equal(p.outcome, 'clear');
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
