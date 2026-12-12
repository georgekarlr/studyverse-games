# Boss Arena 3D — Asset-first mobile GPU renderer

The continuous encounter, study grading, five-hit charge, Aegis, guardian phases, skills, and host authority remain unchanged. The existing interface layout and visual identity are retained; the movement response and graphics defaults have been updated.

## Offline loading

The game prepares five required resources before enabling gameplay: base and high-detail rigid GLB libraries, a five-layer material atlas (four grain layers and an authored floor grid), the control/icon sprite atlas, and the HUD art atlas. Generated scene instance data and packed animation tracks are shipped as modules. A progress notice and Exit session remain available during loading. Re-import the complete updated game if resources are missing or invalid; an older package does not contain the updated resources. No runtime geometry generation or legacy geometry fallback is accepted. All asset authoring is outside the game package. The GLB reader validates names, interleaved layout, finite positions, unit normals, and indices; arrays borrow validated source bytes.

## Controls and performance

High is the default graphics mode. The Low display option is removed; Auto selects Medium or High. At default joystick sensitivity, full input is reached at 34% of the control width; the inner 9% of that active radius is a smoothly remapped dead zone. Controller layout and sensitivity settings remain available. Maximum ordinary walking speed and ability rules are unchanged. Touch and keyboard input still move relative to the camera.

Presentation interpolates successive fixed 60 Hz positions, heading, and distance-driven gait together. Blinks and large discontinuities snap. Active presentation renders once per available browser animation callback, without a separate frame limiter or extra catch-up draws. A paused view renders at up to 8 Hz. Actual frame rate depends on the device. Follow-camera uses interpolated positions directly; other camera modes retain framing smoothing. The original walk curves are sampled offline into 96 intervals of packed gait channels. Runtime still computes dynamic joint transforms and blends adjacent samples.

The native WebGL 2 renderer loads 29 base meshes (including six consolidated rigid groups) and seven optional high-detail meshes. The 236 static environment instances and original walk/cast tracks are authored offline. Invariant local part matrices are authored offline; dynamic joint placement and effect state still use reusable matrix storage; no vertex geometry is generated in gameplay. Static group data is packed once per quality tier, and visible static lists are uploaded only when changed. Conservatively culled dynamic meshes, shared 80-byte instance records, triple-buffered dynamic/static streams with exact unchanged-batch reuse and full uploads only for changed dynamic batches, and bounded prewarmed allocations reduce transient CPU and GPU work. Mesh buffers are held until renderer disposal/context loss, instead of being repeatedly evicted and recreated. Optional high detail is not selected by Medium but successfully prewarmed resources remain resident; this trades bounded memory for reduced stalls. If optional high buffers fail, the packaged base mesh remains available.

Shield protection uses opaque violet guardian and cyan hero energy arcs from existing packaged meshes rather than translucent domes. Golden recharge crystals remain unchanged. No protection or timing rules change.

The control atlas supplies eleven skill/menu icons and four control surfaces. The HUD atlas supplies meter tracks/fills and charge artwork. Interactive HTML controls, cooldowns, vitality, progress and matching-question lines remain dynamic and accessible. Meter fills use transform updates rather than width-driven layout. No Canvas 2D renderer, remote artwork or alternate renderer.

## Graphics presets

| Preset | Maximum backing pixels | Resolution scale | Render cadence |
| --- | ---: | ---: | --- |
| Medium | 1,200,000 | 0.75 | Browser animation callbacks |
| High | 2,000,000 | 1 | Browser animation callbacks |
| Ultra | 2,500,000 | 1 | Browser animation callbacks |

DPR is capped at 1.6 and actual device limits apply. Native multisample antialiasing is disabled at all tiers to reduce bandwidth and compositing cost; edges may appear less smooth. Auto adjusts resolution and tier between Medium and High based on rendered frame timing, CPU submission and optional fresh GPU timing. Fixed simulation catch-up remains capped at six steps per callback, with up to 250 ms of accumulated work retained across callbacks. Excess time is measured as discarded. Simulation pauses during study and modal dialogs, and pending time is cleared on pause/resume. HUD updates at up to 10 Hz during active play; ability state and study feedback remain visible. Cooldown rings update in 5% increments. Boss Arena is silent: there is no audio playback, synthesized sound, ambient track, audio context or Sound settings category.

Menu → Display reports up to 600 recent rendered samples, FPS, p95/worst frame interval, count of frames at least 50 ms, worst renderer CPU submission, simulation and HUD CPU costs, browser callback gap, peak simulation backlog, discarded simulation milliseconds, draws, triangles, culls, and partial tracked mesh/instance/material memory, last-frame instance upload calls/bytes and skipped unchanged dynamic batches. GPU timing diagnostics is off by default; temporarily enable it in Display for optional GPU time if supported. Callback gaps include browser scheduling and are not direct GPU measurements. Changing graphics quality resets timing history. These local rolling measurements are not device VRAM or a guarantee of FPS. Compare the same quality, device, camera and encounter phase when testing.

Runtime integration requires the existing StudyVerse Guest SDK. The shared lifecycle and context recovery own each renderer generation; validated assets are reused on context restoration. Owned asset reads bypass the encoded guest cache. No change to host grading or progress persistence.

## Developer verification

Run `node --test tests/boss-arena-performance.test.mjs` with Node 22 or newer. Rebuild authored assets with `node tools/generate-boss-arena-assets.mjs` and check that generated resources are unchanged. Isolated Chromium WebGL2 smoke testing covers real resource loading, renderer startup, quality changes and session launch; physical mobile profiling is still required.

Phase 4 uses an authored mipmapped floor-grid tile (line width can differ slightly from the former procedural grid), opaque-only shading, and validated backface culling on closed meshes. Ambiguous/open meshes remain double-sided. Consolidated same-material pieces retain their geometry and color; minor local material-grain differences are possible.

## Applying settings

Open Menu to pause the encounter and freeze the last rendered arena frame. Display, difficulty and controller preferences are staged in the menu, without live canvas resizing or HUD layout changes. Select Resume to apply the final values together and prepare one frame while still paused; the arena resumes on subsequent browser callbacks with a reset simulation clock. The optional host study timer can continue. GPU timing is suspended while editing/preparing and restored according to the selected switch on resume. A host pause or graphics interruption holds the transition until it is safe to continue. Auto requires two pressure windows and at least 1.5 seconds between downgrades, and five stable seconds between upgrades, reducing repeated backing-size changes. High remains the default. Display reports the number of logical backing-size changes in the current renderer generation and the last settings-preparation CPU submission time; preparation time is excluded from active frame telemetry. Changed settings start a fresh timing history; opening and resuming without changes preserves history. Camera configuration retains its live preview, and the official StudyVerse host remains authoritative for questions and review. Settings preparation does not block on GPU completion, so device-specific compositor or driver delays may still occur.

Phase 6 restores seven ornamental pairs to shared facet batches to reduce draw calls, while retaining their authored local matrices (124 total). Static visibility uses an exact camera/actor key; unchanged dynamic records reuse their GPU slot. Changed batches upload once without a second dirty-range scan or a CPU shadow copy; two CPU arrays exchange ownership. Fixed diagonal local matrices use a specialized affine path. Display includes rolling worst scenery-visibility, character/effect-assembly, and batch upload/draw CPU times. The existing quality budgets and native callback cadence are retained; these stage times are CPU submission estimates, not GPU completion.
