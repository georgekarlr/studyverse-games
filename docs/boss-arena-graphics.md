# Boss Arena 3D — Asset-first mobile GPU renderer

The continuous encounter, study grading, five-hit charge, Aegis, guardian phases, skills, and host authority remain unchanged. The existing interface layout and visual identity are retained; the movement response and graphics defaults have been updated.

## Offline loading

The game prepares five required resources before enabling gameplay: base and high-detail rigid GLB libraries, a four-layer material atlas, the control/icon sprite atlas, and the HUD art atlas. Generated scene instance data and packed animation tracks are shipped as modules. A progress notice and Exit session remain available during loading. Re-import the complete updated game if resources are missing or invalid; an older package does not contain the updated resources. No runtime geometry generation or legacy geometry fallback is accepted. All asset authoring is outside the game package. The GLB reader validates names, interleaved layout, finite positions, unit normals, and indices; arrays borrow validated source bytes.

## Controls and performance

Auto is the default graphics mode. At default joystick sensitivity, full input is reached at 34% of the control width; the inner 9% of that active radius is a smoothly remapped dead zone. Controller layout and sensitivity settings remain available. Maximum ordinary walking speed and ability rules are unchanged. Touch and keyboard input still move relative to the camera.

Presentation interpolates successive fixed 60 Hz simulation positions, while instantaneous blinks and large discontinuities snap. A refresh-aware scheduler does not run GPU catch-up draws: at a stable 60/90/120 Hz callback cadence it targets 60/45/60 displayed frames per second, respectively. The 90 Hz choice avoids alternating 11 and 22 ms display intervals. Actual cadence depends on device performance; isolated missed callbacks do not reset a stable display divisor. A paused view renders at up to 8 Hz. Camera and pose smoothing use elapsed presentation time rather than simulation catch-up time.

The native WebGL 2 renderer loads 29 base meshes (including six consolidated rigid groups) and seven optional high-detail meshes. The 236 static environment instances and original walk/cast tracks are authored offline. Rigid joint placement and dynamic effect state are still evaluated at runtime using reusable matrix storage; no vertex geometry is generated in gameplay. Static group data is packed once per quality tier, and visible static lists are uploaded only when changed. Conservatively culled dynamic meshes, shared 80-byte instance records, triple-buffered dynamic/static/transparent streams, and bounded prewarmed allocations reduce transient CPU and GPU work. Mesh buffers are held until renderer disposal/context loss, instead of being repeatedly evicted and recreated. Optional high detail is not selected by Low/Medium but successfully prewarmed resources remain resident; this trades bounded memory for reduced stalls. If optional high buffers fail, the packaged base mesh remains available.

The control atlas supplies eleven skill/menu icons and four control surfaces. The HUD atlas supplies meter tracks/fills and charge artwork. Interactive HTML controls, cooldowns, vitality, progress and matching-question lines remain dynamic and accessible. Meter fills use transform updates rather than width-driven layout. No Canvas 2D renderer, remote artwork or alternate renderer.

## Graphics presets

| Preset | Maximum backing pixels | Resolution scale | Render cadence |
| --- | ---: | ---: | --- |
| Low | 700,000 | 0.55 | Display-aware, up to ~60 FPS |
| Medium | 1,200,000 | 0.75 | Display-aware, up to ~60 FPS |
| High | 2,000,000 | 1 | Display-aware, up to ~60 FPS |
| Ultra | 2,500,000 | 1 | Display-aware, up to ~60 FPS |

DPR is capped at 1.6 and actual device limits apply. Native multisample antialiasing is disabled at all tiers to reduce bandwidth and compositing cost; edges may appear less smooth. Low also simplifies lighting while retaining packaged models and colored cues. Auto adjusts resolution and tier based on rendered frame timing, CPU submission and optional fresh GPU timing. Fixed simulation catch-up remains capped at six steps per callback, with up to 250 ms of accumulated work retained across callbacks. Excess time is measured as discarded. Simulation pauses during study and modal dialogs, and pending time is cleared on pause/resume. HUD updates at up to 10 Hz during active play; ability state and study feedback remain visible. Cooldown rings update in 5% increments. Boss Arena is silent: there is no audio playback, synthesized sound, ambient track, audio context or Sound settings category.

Menu → Display reports up to 600 recent rendered samples, FPS, p95/worst frame interval, count of frames at least 50 ms, worst renderer CPU submission, simulation and HUD CPU costs, browser callback gap, peak simulation backlog, discarded simulation milliseconds, draws, triangles, culls, and partial tracked mesh/instance/material memory. GPU timing diagnostics is off by default; temporarily enable it in Display for optional GPU time if supported. Callback gaps include browser scheduling and are not direct GPU measurements. Changing graphics quality resets timing history. These local rolling measurements are not device VRAM or a guarantee of FPS. Compare the same quality, device, camera and encounter phase when testing.

Runtime integration requires the existing StudyVerse Guest SDK. The shared lifecycle and context recovery own each renderer generation; validated assets are reused on context restoration. Owned asset reads bypass the encoded guest cache. No change to host grading or progress persistence.

## Developer verification

Run `node --test tests/boss-arena-performance.test.mjs` with Node 22 or newer. Rebuild authored assets with `node tools/generate-boss-arena-assets.mjs` and check that generated resources are unchanged. Isolated Chromium WebGL2 smoke testing covers real resource loading, renderer startup, quality changes and session launch; physical mobile profiling is still required.
