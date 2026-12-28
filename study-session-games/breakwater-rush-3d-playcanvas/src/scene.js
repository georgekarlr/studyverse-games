import {
  Application,
  Entity,
  Color,
  Asset,
  createGraphicsDevice,
  DEVICETYPE_WEBGL2,
  DEVICETYPE_WEBGPU,
  RESOLUTION_FIXED,
} from 'playcanvas';
import {
  getPerformanceProfile,
  prewarmShaders,
  observeViewport,
  registerGraphicsEffects,
  reportGraphicsDiagnostic,
} from 'studyverse/sdk';
import { assets } from './catalog.js';
import { span, distance, courseSize } from './course.js';
import { angle, ferry, wind, support, hurdle } from './simulation.js';

// All source art is bundled. The container handler reads contents without an HTTP loader.
async function model(app, id, signal) {
  const api = window.StudyVerseAssets,
    def = assets[id];
  if (!api?.has(def.path)) throw Error('Incomplete course');
  const bytes = await api.readArrayBuffer(def.path, { signal });
  if (signal.aborted || bytes.byteLength !== def.bytes) throw Error('Course unavailable');
  const asset = new Asset(id, 'container', { url: def.path, filename: id + '.glb', contents: bytes });
  app.assets.add(asset);
  const remove = () => {
    app.assets.remove(asset);
    asset.unload();
  };
  try {
    await new Promise((resolve, reject) => {
      asset.once('load', resolve);
      asset.once('error', reject);
      app.assets.load(asset);
    });
    if (signal.aborted) throw Error('Cancelled');
    const resource = asset.resource;
    if (def.clips.some((name) => !resource.animations.some((clip) => clip.resource.name === name)))
      throw Error('Incomplete animations');
    for (const part of resource.materials) {
      const m = part.resource;
      m.useLighting = false;
      m.useSkybox = false;
      m.emissive.set(1, 1, 1);
      m.emissiveVertexColor = true;
      m.diffuseVertexColor = false;
      m.update();
    }
    const root = resource.instantiateRenderEntity({ castShadows: false, receiveShadows: false });
    const nodes = {};
    for (const name of def.nodes) {
      nodes[name] = root.findByName(name);
      if (!nodes[name]) {
        root.destroy();
        throw Error('Missing model part');
      }
    }
    app.root.addChild(root);
    return {
      root,
      nodes,
      resource,
      dispose() {
        root.destroy();
        remove();
      },
    };
  } catch (e) {
    if (!signal.aborted) remove();
    throw e;
  }
}
function particles(parent, item, count) {
  const group = [item];
  item.enabled = false;
  for (let j = 1; j < count; j++) {
    const copy = item.clone();
    parent.addChild(copy);
    group.push(copy);
  }
  return group;
}
function animate(actor) {
  actor.root.addComponent('anim', { activate: true });
  const anim = actor.root.anim;
  for (const clip of actor.resource.animations) anim.assignAnimation(clip.resource.name, clip.resource);
  let current = '';
  return (name) => {
    if (name === current) return;
    anim.baseLayer.transition(name, 0.075);
    current = name;
  };
}
export async function createScene(canvas, signal, onLost, invalidate) {
  const low = getPerformanceProfile().tier === 'low';
  const device = await createGraphicsDevice(canvas, {
    deviceTypes: low ? [DEVICETYPE_WEBGL2] : [DEVICETYPE_WEBGPU, DEVICETYPE_WEBGL2],
    antialias: false,
    alpha: false,
  });
  // The game owns this canvas. Release its WebGL slot on unmount even when
  // the browser defers collecting a detached canvas across repeated Live Tests.
  function releaseDevice(application) {
    const gl = device.deviceType === DEVICETYPE_WEBGL2 ? device.gl : null;
    const release = gl && !gl.isContextLost() && gl.getExtension('WEBGL_lose_context');
    if (application) application.destroy();
    else device.destroy();
    if (release && !gl.isContextLost()) release.loseContext();
  }
  if (signal.aborted) {
    releaseDevice(null);
    throw Error('Cancelled');
  }
  let app,
    observer,
    off,
    shared,
    actor,
    sections = [],
    pose,
    size,
    quality = 1,
    aa = 1,
    contacts = true,
    closed = false;
  let camX = 0,
    layout = null,
    dirty = true,
    activeDraw = false;
  const lost = () => {
    if (!closed) onLost();
  };
  function dispose() {
    if (closed) return;
    closed = true;
    device.off('devicelost', lost);
    observer?.dispose();
    off?.();
    for (const section of sections) section.dispose();
    actor?.dispose();
    shared?.dispose();
    releaseDevice(app);
  }
  signal.addEventListener('abort', dispose, { once: true });
  try {
    app = new Application(canvas, { graphicsDevice: device });
    app.autoRender = false;
    device.on('devicelost', lost);
    const camera = new Entity('Chase', app);
    camera.addComponent('camera', {
      clearColor: new Color(0.48, 0.825, 0.978),
      nearClip: 0.08,
      farClip: 160,
      fov: 56,
    });
    app.root.addChild(camera);
    observer = observeViewport(
      canvas,
      (metrics) => {
        size = metrics;
        dirty = true;
        invalidate();
      },
      { maxDpr: low ? 1 : 1.75, maxDimension: 4096 },
    );
    off = registerGraphicsEffects({
      shadows(level) {
        contacts = level !== 'off';
        invalidate();
      },
      antiAliasing(level) {
        aa = level === 'high' ? 1.25 : level === 'low' ? 1.1 : 1;
        dirty = true;
        invalidate();
      },
    });
    reportGraphicsDiagnostic({
      code: 'unknown_error',
      stage: 'init',
      severity: 'info',
      rendererKind: device.deviceType,
      rendererSupport: 'supported',
    });
    const harbor = low ? 'harbor-lite' : 'harbor';
    try {
      shared = await model(app, harbor, signal);
    } catch (err) {
      if (signal.aborted || !assets[harbor].fallback) throw err;
      shared = await model(app, assets[harbor].fallback, signal);
    }
    actor = await model(app, 'courier', signal);
    pose = animate(actor);
    const h = shared.nodes,
      drops = particles(shared.root, h.Drop, low ? 10 : 24),
      trail = particles(shared.root, h.Trail, low ? 4 : 12);
    function resize() {
      const w = Math.max(1, size?.backingWidth || canvas.clientWidth),
        h = Math.max(1, size?.backingHeight || canvas.clientHeight);
      const scale = Math.min(
        quality * aa,
        Math.sqrt((low ? 880000 : 2304000) / (w * h)),
        4096 / Math.max(w, h),
      );
      app.setCanvasResolution(
        RESOLUTION_FIXED,
        Math.max(1, Math.round(w * scale)),
        Math.max(1, Math.round(h * scale)),
      );
      dirty = false;
    }
    function animateSection(n, t, reduced, warm) {
      if (n.Hurdle) n.Hurdle.setLocalPosition(0, 0, 17.2 - hurdle(t));
      if (n.Spar) {
        n.Spar.setLocalPosition(-3.4, 0.48, -12);
        n.Spar.setLocalEulerAngles(0, (angle(t) * 180) / Math.PI, 0);
      }
      if (n.Ferry0) {
        n.Ferry0.setLocalPosition(ferry(0, t), 0, -8.5);
        n.Ferry1.setLocalPosition(ferry(1, t), 0, -15.5);
      }
      if (n.Wind0) {
        for (let i = 0; i < 2; i++) {
          const state = wind(i, t),
            dir = i ? -1 : 1,
            jet = i ? n.Wind1 : n.Wind0,
            flag = i ? n.Flag1 : n.Flag0;
          jet.enabled = state === 2 || warm;
          jet.setLocalPosition(0, 0, -8 - 6 * i + (reduced ? 0 : Math.sin(t * 15) * 0.65));
          flag.setLocalPosition(-2.25 * dir, 1.58, -8 - 6 * i);
          flag.setLocalEulerAngles(0, 0, state === 0 ? 86 : state === 1 ? 35 * dir : 0);
        }
      }
      if (n.Arrow0) {
        for (let i = 0; i < 2; i++) {
          const arrow = i ? n.Arrow1 : n.Arrow0;
          arrow.setLocalPosition(ferry(i, t), 0, -8.5 - 7 * i);
          arrow.setLocalEulerAngles(0, ferry(i, t + 0.01) > ferry(i, t) ? 0 : 180, 0);
        }
      }
    }
    function draw(p, dt, splash = -1, reduced = false, warm = false, mark = null) {
      if (closed || sections.length !== courseSize || device.contextLost) return;
      if (dirty) resize();
      const x = p.x,
        y = p.y,
        s = distance(p),
        t = p.clock,
        order = p.route.order;
      if (layout !== p.route) {
        layout = p.route;
        for (let i = 0; i < order.length; i++) {
          const model = sections[order[i] - 1];
          model.root.setPosition(0, 0, -span * i);
          model.nodes.Finish.enabled = i === order.length - 1;
        }
      }
      for (let i = 0; i < order.length; i++) {
        const model = sections[order[i] - 1];
        // Keep the previous apron in view while the camera crosses the seam.
        const visible = warm || i >= p.slot || (i === p.slot - 1 && p.s < 9);
        if (model.root.enabled !== visible) model.root.enabled = visible;
        if (!visible) continue;
        model.nodes.Beacon.enabled = warm || i < p.slot || p.outcome === 'clear';
        animateSection(model.nodes, t, reduced, warm);
      }
      const moving = Math.abs(p.vx) + Math.abs(p.v) > 0.15;
      pose(
        splash >= 0
          ? 'Rescue'
          : p.stun
            ? 'Stumble'
            : !p.deck
              ? p.vy > 4
                ? 'Takeoff'
                : 'Flight'
              : p.land
                ? 'Land'
                : moving
                  ? 'Run'
                  : 'Idle',
      );
      actor.root.setPosition(x, y, -s);
      if (moving) actor.root.setEulerAngles(0, (-Math.atan2(p.vx, p.v) * 180) / Math.PI, 0);
      else if (!p.tick) actor.root.setEulerAngles(0, 0, 0);
      if (mark) mark('animation');
      h.Ripple.setLocalPosition(reduced ? 0 : Math.sin(t * 1.8) * 0.52, 0, 0);
      h.Shadow.enabled = contacts && y >= 0 && !!support(p.section, x, p.s, t);
      h.Shadow.setLocalPosition(x, 0.063, -s);
      h.Guide.enabled = warm || (p.guided && y > 0);
      if (h.Guide.enabled) {
        const time = (p.vy + Math.sqrt(Math.max(0, p.vy * p.vy + 40 * y))) / 20;
        h.Guide.setLocalPosition(x + time * p.vx, 0.09, -s - time * p.v);
      }
      if (splash >= 0 || activeDraw) {
        for (let i = 0; i < drops.length; i++) {
          const drop = drops[i],
            q = splash / 0.45;
          drop.enabled = splash >= 0 && !reduced && q < 1;
          if (drop.enabled)
            drop.setPosition(
              x + Math.sin(i * 2.4) * q * 1.55,
              -1.4 + q * (1 - q) * (4 + (i % 5)),
              -s + Math.cos(i * 2.4) * q * 1.55,
            );
        }
        activeDraw = splash >= 0;
      }
      for (let i = 0; i < trail.length; i++) {
        const node = trail[i];
        node.enabled = warm || (!reduced && p.boost && p.y > 0.4 && i < p.y * 6);
        if (node.enabled)
          node.setPosition(x + Math.sin(i * 2.4) * 0.17, Math.max(0.12, y - i * 0.11), -s + 0.13 * i);
      }
      if (mark) mark('effects');
      const portrait = device.width < device.height,
        back = portrait ? 7.7 : 5.8;
      camX += (x - camX) * (dt > 0 ? 1 - Math.exp(-dt * 9) : 1);
      const lift = Math.max(0, y) * 0.25;
      camera.setPosition(camX, (portrait ? 4.4 : 3.8) + lift, back - s);
      camera.lookAt(camX * 0.62, 0.64 + lift, -s - 3.5);
      app.update(dt);
      app.render();
    }
    async function prepare(p) {
      // One resident set, composed at the dock. No asset reads during a race.
      for (let id = 1; id <= courseSize; id++) {
        if (closed) return;
        const part = await model(app, 'section' + id, signal);
        if (closed) return;
        sections.push(part);
      }
      draw(p, 0.016, 0.19, false, true);
      const warmed = prewarmShaders(app, app.scene);
      // The SDK waits for postrender when game-mode shader prewarming is on.
      draw(p, 0.016, 0.15, false, true);
      await warmed;
      if (closed) return;
      draw(p, 0.016);
    }
    return {
      draw,
      prepare,
      dispose,
      kind: device.deviceType,
      scale(v) {
        if (quality !== v) {
          quality = v;
          dirty = true;
        }
      },
    };
  } catch (e) {
    dispose();
    throw e;
  }
}
