import './theme.css';
import { guidance } from './cues.js';
import { createLoop } from 'studyverse/sdk';
import { accepted, createBridge, key, sectionFor } from './session.js';
import { runner, step, dt, names, tips, wind, clamp } from './simulation.js';
import { createScene } from './scene.js';
import { el, button, studyForm } from './study.js';
import { controls } from './input.js';
import { createTimings } from './timing.js';
import { createSound } from './sound.js';

export function renderSession(ctx) {
  const root = el('section', 'br'),
    life = new AbortController(),
    signal = life.signal;
  root.tabIndex = -1;
  ctx.container.append(root);
  const sceneRoot = el('div', 'sea'),
    top = el('div', 'status'),
    progress = el('strong'),
    course = el('span'),
    bar = el('div', 'track'),
    fill = el('i');
  const overlay = el('div', 'veil'),
    card = el('div', 'card'),
    message = el('div', 'notice'),
    tip = el('p', 'tip'),
    count = el('div', 'count');
  const skip = button(
      'Go now',
      () => {
        if (screen === 'count' && !blocked()) go('run');
      },
      'pause',
    ),
    pauseBtn = button('Pause', pause, 'pause'),
    finishBtn = button('Finish & Review', () => issue('finish'), 'finish');
  const sound = createSound(),
    timings = createTimings();
  let host,
    screen = 'welcome',
    back = 'welcome',
    form,
    restored = false,
    savedOffer = 0,
    offer = 0,
    falls = 0,
    cleared = 0,
    gold = 0,
    skipped = 0,
    clean = true;
  let guided = false,
    left = false,
    quiet = true,
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches,
    light = false;
  let p = runner(1),
    scene = null,
    ready = 0,
    wanted = 1,
    sceneLife,
    busy = false,
    failed = false,
    dirty = false,
    recoveries = 0;
  let seconds = 0,
    acc = 0,
    pausedHost = false,
    warning = '',
    beforeResume = '',
    closed = false,
    lastTip = '',
    lastWind = 0,
    lastProgress = -1;
  const view = { ...p },
    pose = { ...p };
  const bridge = createBridge(ctx, receive, () => {
    warning = 'StudyVerse has not confirmed this action. Check your input and try again.';
    sync();
  });
  const loop = createLoop(frame, { profile: true, maxDt: 0.05 });
  const input = controls(root, signal, () => screen === 'run' && !blocked(), pause);
  const header = el('div', 'info');
  header.append(course, progress);
  top.append(header, skip, finishBtn, pauseBtn);
  bar.append(fill);
  card.tabIndex = -1;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  message.setAttribute('role', 'status');
  tip.setAttribute('aria-live', 'polite');
  overlay.append(card);
  root.append(sceneRoot, bar, top, tip, count, overlay, message);
  const live = () => screen === 'run' || screen === 'count' || screen === 'splash';
  function blocked() {
    return (
      !host ||
      pausedHost ||
      document.hidden ||
      bridge.busy() ||
      host.remainingSeconds === 0 ||
      host.encounter.defeatPending
    );
  }
  function play(name) {
    if (!quiet) sound.play(name);
  }
  function go(next) {
    input.reset();
    timings.resetClock();
    loop.stop();
    acc = 0;
    screen = next;
    view.x = p.x;
    view.y = p.y;
    view.s = p.s;
    view.clock = p.clock;
    warning = '';
    render();
    sync();
  }
  function issue(type, answer) {
    if (blocked()) return;
    warning = '';
    bridge.issue(type, answer);
    sync();
  }
  function receive(s, prev) {
    if (closed) return;
    host = s;
    pausedHost = !!s.encounter.paused;
    if (
      s.encounter.defeatPending ||
      s.remainingSeconds === 0 ||
      (s.encounter.limitReached && !s.encounter.eligible && !accepted(s))
    ) {
      go('terminal');
      return;
    }
    const changed = !prev || key(s) !== key(prev);
    if (changed) {
      restored = !prev && s.answeredCount > 0;
      form = null;
      offer = 0;
      savedOffer = 0;
      falls = 0;
      clean = true;
    }
    if (accepted(s) && (changed || !accepted(prev))) {
      // A restored accepted answer is settled. Only a live acceptance earns a new break.
      savedOffer = prev && !changed ? sectionFor(s.answeredCount, s.total, s.encounter.pass) : 0;
      if (s.encounter.limitReached && !s.encounter.eligible) savedOffer = 0;
      offer = savedOffer;
      if (offer) {
        p = runner(offer, guided);
        prepare(offer);
      }
      go('feedback');
      return;
    }
    if (changed) {
      go(!prev && s.answeredCount === 0 ? 'welcome' : 'question');
      return;
    }
    if (pausedHost && live()) pause();
    if (!pausedHost && prev?.encounter.paused && live()) pause();
    sync();
  }
  function pause() {
    if (!live()) return;
    beforeResume = screen;
    go('pause');
  }
  function resume() {
    if (ready !== offer || blocked()) return;
    if (beforeResume === 'splash') {
      go('splash');
      return;
    }
    seconds = 0.85;
    go('count');
  }
  function start(assist) {
    if (!offer || ready !== offer || blocked()) return;
    guided = assist;
    p = runner(offer, guided);
    seconds = 2.25;
    lastWind = 0;
    lastTip = '';
    go('count');
  }
  function settle(boat) {
    if (!offer) return;
    if (boat) skipped++;
    else {
      cleared++;
      if (clean && !guided) gold++;
      play('clear');
    }
    offer = 0;
    go(boat ? 'rescued' : 'arrived');
  }
  function openSettings() {
    back = screen;
    go('settings');
  }
  function action(label, fn, style = '') {
    return button(label, fn, style);
  }
  function showTitle(label) {
    const h = el('h2', '', label);
    card.append(h);
  }
  function render() {
    const active = live(),
      e = host.encounter;
    root.dataset.phase = screen;
    root.classList.toggle('left', left);
    root.classList.toggle('reduced', reduced);
    overlay.hidden = active;
    top.hidden = !active;
    tip.hidden = screen !== 'run';
    count.hidden = screen !== 'count';
    skip.hidden = screen !== 'count';
    input.zone.hidden = screen !== 'run';
    bar.hidden = !active;
    finishBtn.hidden = !e.eligible;
    const info = 'Item ' + (host.index + 1) + ' / ' + host.total + '   ·   Pass ' + e.pass;
    course.textContent = String(p.section).padStart(2, '0') + '   /   ' + names[p.section - 1];
    progress.textContent = info + (p.guided ? '   ·   Guided' : '');
    if (active) {
      if (screen === 'run') {
        tip.textContent = tips[p.section - 1];
        lastTip = '';
      }
      root.focus({ preventScroll: true });
      fill.style.transform = 'scaleX(' + clamp((p.s - 2) / 20, 0, 1) + ')';
      return;
    }
    card.replaceChildren();
    card.scrollTop = 0;
    card.className =
      'card' + (screen === 'welcome' ? ' welcome' : '') + (screen === 'question' ? ' form' : '');
    const tag = el('div', 'tag', screen === 'welcome' ? 'STUDYVERSE   /   HARBOR SERIES' : info);
    card.append(tag);
    if (restored) hint('Back on the dock. StudyVerse restored your session. Course awards have reset.');
    const actions = el('div', 'actions');
    function add(label, fn, style = '') {
      actions.append(action(label, fn, style));
    }
    function finish() {
      if (e.eligible) add('Finish & Review', () => issue('finish'), 'finish');
    }
    function options() {
      add('Take rescue boat', () => settle(true));
      finish();
    }
    function hint(text) {
      card.append(el('p', 'copy', text));
    }
    function next() {
      if (e.eligible) finish();
      else if (e.canAdvance) add('Next question', () => issue('next'), 'primary');
      else hint('Use Finish & Review in the StudyVerse menu.');
    }
    function runButtons() {
      const option = guided || falls >= 2;
      add(option ? 'Guided run' : falls ? 'Retry' : 'Run section', () => start(option), 'primary needs');
      add(option ? (falls ? 'Retry' : 'Run section') : 'Guided run', () => start(!option), 'needs');
      options();
    }
    if (screen === 'welcome') {
      const heading = el('h1', '', 'Breakwater');
      heading.append(el('span', '', 'Rush 3D'));
      card.append(heading);
      hint('Light the harbor. Answer a question, then leap across the water.');
      const route = el('div', 'route');
      for (let i = 1; i <= 5; i++) route.append(el('span', '', String(i)));
      card.append(route);
      add('Study   →', () => go('question'), 'primary');
      add('Controls', openSettings);
    } else if (screen === 'question') {
      if (!form) form = studyForm(host.item, (a) => issue('submit', a));
      card.append(form);
    } else if (screen === 'feedback') {
      const f = host.feedback;
      showTitle(f.isCompletionOnly ? 'Reviewed' : f.isCorrect ? 'Correct' : 'Answer checked');
      if (f.feedback) hint(f.feedback);
      if (f.correctAnswerDisplay && !f.isCompletionOnly) hint('Answer   ' + f.correctAnswerDisplay);
      if (f.explanation) hint(f.explanation);
      if (offer) {
        card.append(el('div', 'tag section', names[offer - 1]));
        hint(tips[offer - 1]);
        runButtons();
      } else next();
    } else if (screen === 'fall') {
      showTitle('Splashdown!');
      hint(tips[offer - 1] + ' Your answer is safe.');
      if (falls >= 2) hint('Guided run slows the hazards and shows your landing.');
      runButtons();
    } else if (screen === 'arrived' || screen === 'rescued') {
      showTitle(
        screen === 'rescued'
          ? 'Back on the dock'
          : clean && !guided
            ? 'Gold pennant!'
            : 'Section clear!',
      );
      hint(
        names[savedOffer - 1] +
          '   ·   ' +
          cleared +
          ' cleared   ·   ' +
          gold +
          ' gold   ·   ' +
          skipped +
          ' rescued',
      );
      next();
    } else if (screen === 'pause') {
      showTitle('Run paused');
      hint(tips[offer - 1]);
      add('Resume', resume, 'primary needs');
      add(
        'Retry section',
        () => {
          clean = false;
          start(guided);
        },
        'needs',
      );
      add('Controls', openSettings);
      options();
    } else if (screen === 'settings') {
      showTitle('Run controls');
      hint(
        'WASD or arrows to move. Space to jump. P to pause. On touch, move the stick and tap Jump. Follow the white stripes. The rescue boat skips a run without affecting your answers.',
      );
      function toggle(label, state, set) {
        const b = action(
          label,
          () => {
            set(!state());
            b.setAttribute('aria-pressed', String(state()));
            root.classList.toggle('left', left);
            root.classList.toggle('reduced', reduced);
          },
          'setting',
        );
        b.setAttribute('aria-label', label);
        b.setAttribute('aria-pressed', String(state()));
        card.append(b);
      }
      toggle(
        'Left-handed',
        () => left,
        (v) => (left = v),
      );
      toggle(
        'Reduce motion',
        () => reduced,
        (v) => (reduced = v),
      );
      toggle(
        'Sound',
        () => !quiet,
        (v) => (quiet = !(v && sound.enable())),
      );
      toggle(
        'Lower resolution',
        () => light,
        (v) => {
          light = v;
          scene?.scale(v ? 0.7 : 1);
          invalidate();
        },
      );
      const summary = timings.summary();
      if (summary && scene) hint(scene.kind.toUpperCase() + '   ·   ' + summary);
      add('Back', () => go(back), 'primary');
      finish();
    } else {
      showTitle('Session closed');
      hint('Continue in StudyVerse.');
    }
    if (
      screen !== 'question' &&
      screen !== 'welcome' &&
      screen !== 'terminal' &&
      screen !== 'pause' &&
      screen !== 'settings'
    )
      add('Controls', openSettings, 'plain');
    card.append(actions);
    card.setAttribute('aria-label', card.querySelector('h1,h2')?.textContent || 'Study');
    card.focus({ preventScroll: true });
  }
  function sync() {
    if (closed || !host) return;
    const locked = blocked();
    card.inert = !!locked;
    top.inert = !!locked;
    for (const b of card.querySelectorAll('.needs')) b.disabled = ready !== offer;
    message.textContent =
      warning ||
      (bridge.busy()
        ? 'Waiting for StudyVerse…'
        : failed && offer
          ? 'Course unavailable. Continue studying or take the rescue boat.'
          : offer && ready !== offer
            ? 'Preparing course…'
            : '');
    message.hidden = !message.textContent;
    if (locked || !live() || !scene || ready !== offer) {
      loop.stop();
      timings.resetClock();
      input.reset();
      acc = 0;
    } else loop.start();
  }
  function invalidate() {
    if (closed || dirty) return;
    dirty = true;
    queueMicrotask(() => {
      dirty = false;
      if (!closed && scene && ready && !live()) {
        try {
          scene.draw(p, 0, -1, reduced);
        } catch {
          unavailable();
        }
      }
    });
  }
  function unavailable() {
    if (closed) return;
    ready = 0;
    busy = false;
    failed = true;
    if (live()) pause();
    sceneLife?.abort();
    scene = null;
    sync();
  }
  function lost() {
    if (closed) return;
    unavailable();
    if (recoveries++ < 1) prepare(wanted);
  }
  async function prepare(id) {
    wanted = id;
    if (busy || ready === id || closed) return;
    ready = 0;
    busy = true;
    failed = false;
    if (!scene) {
      sceneLife = new AbortController();
      const canvas = el('canvas');
      sceneRoot.replaceChildren(canvas);
    }
    const token = sceneLife.signal;
    try {
      if (!scene) {
        const created = await createScene(sceneRoot.firstChild, token, lost, invalidate);
        if (token.aborted) return;
        scene = created;
        scene.scale(light ? 0.7 : 1);
      }
      while (!token.aborted) {
        const section = wanted;
        await scene.prepare(section);
        if (token.aborted) return;
        if (section === wanted) {
          ready = section;
          break;
        }
      }
      if (token.aborted) return;
      busy = false;
      invalidate();
      sync();
    } catch {
      if (!token.aborted) unavailable();
    }
  }
  function frame(delta, elapsed, mark) {
    if (closed || blocked() || !live()) return;
    if (!root.isConnected) {
      dispose();
      return;
    }
    try {
      const r = clamp(delta, 0, 0.05);
      if (screen === 'count') {
        seconds -= r;
        const label = String(Math.ceil(seconds / 0.75));
        if (count.textContent !== label) count.textContent = label;
        if (seconds <= 0) {
          go('run');
          return;
        }
      } else if (screen === 'splash') {
        timings.sample(performance.now());
        seconds += r;
        if (seconds >= 0.45) {
          p = runner(offer, guided);
          go('fall');
          invalidate();
          return;
        }
      } else {
        timings.sample(performance.now());
        acc += r;
        while (acc >= dt) {
          view.x = p.x;
          view.s = p.s;
          view.y = p.y;
          view.clock = p.clock;
          const pressed = input.jump();
          step(p, input.readX(), input.readF(), !!pressed);
          if (pressed && p.event === 'jump') timings.jump(pressed);
          acc -= dt;
          if (p.event) {
            play(p.event);
            if (p.event === 'hit') clean = false;
          }
          if (p.outcome === 'clear') {
            scene.draw(p, 0);
            settle(false);
            return;
          }
          if (p.outcome === 'fall') {
            clean = false;
            falls++;
            play('fall');
            seconds = 0;
            go('splash');
            return;
          }
        }
        if (p.tick !== lastProgress && p.tick % 3 === 0) {
          lastProgress = p.tick;
          fill.style.transform = 'scaleX(' + clamp((p.s - 2) / 20, 0, 1) + ')';
        }
        if (p.section === 4) {
          const state = wind(p.s >= 12 ? 1 : 0, p.clock);
          if (state === 1 && state !== lastWind) play('warn');
          lastWind = state;
        }
        const label = guidance(p);
        if (lastTip !== label) {
          tip.textContent = label;
          lastTip = label;
        }
      }
      mark('physics');
      // Interpolate between fixed ticks on fast displays. Show jump and impact immediately.
      let framePose = p;
      if (screen === 'run' && p.tick > 0 && !p.stun && !p.event) {
        const alpha = acc / dt;
        Object.assign(pose, p);
        pose.x = view.x + (p.x - view.x) * alpha;
        pose.y = view.y + (p.y - view.y) * alpha;
        pose.s = view.s + (p.s - view.s) * alpha;
        pose.clock = view.clock + (p.clock - view.clock) * alpha;
        framePose = pose;
      }
      scene.draw(framePose, r, screen === 'splash' ? seconds : -1, reduced, false, mark);
      mark('render');
      timings.submitted();
    } catch {
      unavailable();
    }
  }
  window.addEventListener('blur', pause, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) pause();
      sync();
    },
    { signal },
  );
  card.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') {
        if (screen === 'settings') go(back);
        return;
      }
      if (e.key !== 'Tab') return;
      const items = card.querySelectorAll('button:not(:disabled), input, select, summary');
      const first = items[0],
        last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === card)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    },
    { signal },
  );
  const unsubscribe = ctx.subscribe(bridge.receive);
  if (!host) bridge.receive(ctx.getState());
  prepare(wanted);
  function dispose() {
    if (closed) return;
    closed = true;
    unsubscribe?.();
    bridge.dispose();
    life.abort();
    input.reset();
    loop.dispose();
    sceneLife?.abort();
    sound.dispose();
    root.remove();
  }
  return dispose;
}
