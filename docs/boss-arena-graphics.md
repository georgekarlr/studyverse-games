# Boss Arena 3D — Asset-first mobile GPU renderer

The continuous encounter, study grading, controls, five-hit charge, Aegis, guardian phases and abilities remain unchanged.

## Offline loading
The game prepares four required resources before enabling gameplay: base and high-detail rigid GLB libraries, a four-layer material atlas and a static UI sprite atlas. A progress notice and Exit session remain available during loading. Re-import the complete game if resources are missing or invalid. No old asset format or runtime geometry generation is accepted. All geometry generation lives in the repository's offline authoring tool, outside the game package. The GLB reader checks names, interleaved buffer layout, bounds, finite unit normals and indices; arrays borrow validated source bytes without reconstructing equivalent meshes.

## Presentation and performance
The same native WebGL 2 renderer uses shared 80-byte mesh instances, lazy GPU allocation, conservative scenery culling, 180-frame idle eviction, and an ordered transparent shield pass. The 23 base meshes include armor, temple, ornaments, effects and lower-detail shapes; seven separate higher-detail meshes share the same loader. Identical particle/facet geometry is shared. Each asset is read once per launch. High detail is kept in bounded CPU memory; at most two optional high meshes upload per frame and a downgrade releases their GPU buffers. Context restoration reuses the validated assets rather than rereading or regenerating them. High/Ultra enable layered materials; Low/Medium use the neutral sampler. Missing required packages stop startup; optional high-detail GPU allocation can use the existing packaged lower LOD.

The shared SVG atlas provides eleven skill/menu icons and four control surfaces. HTML controls, dynamic cooldown rings, vitality, study progress and the matching-question connection lines remain interactive. No Canvas 2D rendering, alternate renderer, remote assets or legacy geometry fallback.

## Graphics presets
| Preset | Maximum backing pixels | Resolution scale | Render cadence |
| --- | ---: | ---: | --- |
| Low | 700,000 | 0.55 | Up to 60 FPS |
| Medium | 1,200,000 | 0.75 | Up to 60 FPS |
| High | 2,000,000 | 1 | Up to 60 FPS |
| Ultra | 2,500,000 | 1 | Up to 60 FPS |

DPR capped at 1.6, actual device limits apply. Auto adjusts quality based on fresh timing and CPU submission cost. Fixed 60 Hz simulation, bounded catch-up, pauses during study and modal dialogs. Menu → Display reports partial tracked mesh, instance and material memory, not device VRAM. No automated tests, CI or benchmarks; actual startup time, browser appearance and FPS remain unverified.

Runtime integration: requires the updated StudyVerse Guest SDK. Shared lifecycle and context recovery replace the local lifecycle registry and context event handlers. Owned asset reads bypass the encoded guest cache. IDE diagnostics receives partial GPU allocation estimates and graphics error codes. Study flow and graphics presets are unchanged.

### Compatible WebGL 2 startup and final disposal
Requires the updated StudyVerse SDK. The actual game canvas attempts normal WebGL 2 initialization, then retries with antialiasing disabled and default/low-power preferences. A context creation failure is reported separately from missing browser support; neither retry provides a 2D or WebGL 1 substitute. Final game disposal releases the context lease; temporary context restoration reuses the same context and game state. Re-import the updated complete game after updating StudyVerse. No changes to game controls, questions, collision or grading.
