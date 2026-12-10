# Boss Arena 3D — GPU-first graphics

The existing Celestial Temple art direction, gameplay, controls, HUD and StudyVerse contracts are unchanged.

- **Auto:** adjusts rendering resolution in small steps and changes detail only after sustained performance changes. Uses asynchronous GPU timing when the WebGL extension is available; otherwise uses frame and CPU submission timing.
- **Low / Medium:** preserve the original presentation with lower detail and existing resolution presets.
- **High / Ultra:** add original medallions, crystal mounts, pillar filigree and optional mipmapped surface detail without changing actor collision shapes or arena layout.
- The Display menu includes a snapshot of the last rendered frame. GPU duration appears only when available; submitted triangles and draw calls are not hardware throughput measurements.
- Scenery bounds are conservatively culled; characters and study/gameplay cues remain submitted. Small ambient particles use simplified geometry.
- Layout cache limits are graphics-quality dependent (8–32 MiB); this is not the entire GPU working set. Context loss releases ownership and restoration rebuilds resources.
- Optional offline binary assets have a validated procedural fallback for geometry and original material fallback. The asset generator can rebuild the original binary content.
- Asset sizes on disk and runtime GPU memory budgets are separate. Existing StudyVerse import limits remain in force.

No automated tests or CI workflows are included. Performance is device-dependent; no benchmark claim is made.
