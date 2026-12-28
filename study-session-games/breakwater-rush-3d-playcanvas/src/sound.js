// Short one-shot cues. Generate the buffers once on an explicit audio gesture.
export function createSound() {
  let ctx = null,
    clips = null;
  function enable() {
    if (!window.AudioContext) return false;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        clips = {};
        for (const [id, f, seconds] of [
          ['jump', 490, 0.09],
          ['land', 130, 0.08],
          ['launch', 640, 0.26],
          ['hit', 90, 0.18],
          ['fall', 0, 0.35],
          ['checkpoint', 710, 0.15],
          ['clear', 880, 0.25],
          ['warn', 260, 0.12],
        ]) {
          const clip = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate),
            samples = clip.getChannelData(0);
          for (let i = 0; i < samples.length; i++) {
            const q = i / samples.length;
            samples[i] =
              (f
                ? Math.sin(((6.28318 * f * i) / ctx.sampleRate) * (1 + 0.16 * q))
                : Math.random() * 2 - 1) *
              0.12 *
              Math.sin(Math.PI * q) *
              (1 - q);
          }
          clips[id] = clip;
        }
      }
      ctx.resume().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }
  return {
    enable,
    play(id) {
      if (!ctx || !clips?.[id] || ctx.state !== 'running') return;
      const source = ctx.createBufferSource();
      source.buffer = clips[id];
      source.connect(ctx.destination);
      source.start();
    },
    dispose() {
      ctx?.close().catch(() => {});
      ctx = null;
      clips = null;
    },
  };
}
