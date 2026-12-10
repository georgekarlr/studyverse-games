# Boss Arena 3D — GPU-first graphics

The existing Celestial Temple art direction, gameplay, controls, HUD and StudyVerse contracts are unchanged.

- **Auto:** adjusts rendering resolution in small steps and changes detail only after sustained performance changes. Uses asynchronous GPU timing when the WebGL extension is available; otherwise uses frame and CPU submission timing.
- **Low / Medium:** preserve the original presentation with lower detail and existing resolution presets.
- **High / Ultra:** add original medallions, crystal mounts, pillar filigree, detailed rigid armor GLB variants and a four-layer mipmapped material array without changing actor collision shapes or arena layout.
- **Model detail:** projected screen coverage selects simplified, original or detailed geometry with hysteresis. Low uses reduced sphere and ring tessellation; distant actors use the same lower geometry, while close actors on High/Ultra can use the optional detailed profiles. Existing animation transforms remain authoritative.
- **Asset residency:** detailed GLB reads are deferred and cancellable. Low/Medium release high-detail GPU buffers, related cached rigid layouts and full material textures. The original assets are retained as fallback.
- **Temple:** four pre-baked pillar layouts cover original detail levels and alternating pillar decorations; existing validated procedural geometry handles missing layouts.
- The Display menu includes a snapshot of the last rendered frame. GPU duration appears only when available; submitted triangles and draw calls are not hardware throughput measurements.
- Scenery bounds are conservatively culled; characters and study/gameplay cues remain submitted. Small ambient particles use simplified geometry.
- Layout cache limits are graphics-quality dependent (8–32 MiB); this is not the entire GPU working set. Context loss releases ownership and restoration rebuilds resources.
- Optional offline binary assets have a validated procedural fallback for geometry and original material fallback. The asset generators can rebuild original binary content. The new GLB is a library of seven rigid component meshes, not a new skeletal character rig.
- Asset sizes on disk and runtime GPU memory budgets are separate. Existing StudyVerse import limits remain in force.

The graphics controls and gameplay UI remain unchanged except for the updated Display explanation.

No automated tests or CI workflows are included. Performance is device-dependent; no benchmark claim is made.
