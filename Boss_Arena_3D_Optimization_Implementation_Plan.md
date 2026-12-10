# Boss Arena 3D — asset-based optimization
## Implementation plan and living tracker

**Status:** B01–B10 source complete within documented native rigid-layout scope; device, browser import and deployment unverified  
**Progress:** 40 / 40 implementation tasks (100.0%)  
**Target:** `georgekarlr/studyverse-games/stage-1`, `study-session-games/boss-arena-3d`  
**Baseline:** [0bfec73](https://github.com/georgekarlr/studyverse-games/commit/0bfec7371c1107002477594b631078a10354713b)  
**Last updated:** 2026-12-10  
**Verification:** Source inspection and generated asset creation only; no tests, builds, CI, benchmarks or device runs. Production deployment and FPS improvement are unverified.

## 1. Goals and decisions

- Preserve the existing arena interior, dark exterior backdrop, hero and guardian silhouettes, armor colors, phase changes, familiars, magic presentation, camera behavior, controls, menus and study rules. Do not restore removed outside scenery.
- Reduce render submissions, GPU vertex work, temporary allocations and unnecessary frame rendering rather than merely replace procedural geometry with files.
- Keep native WebGL2 initially. Use original source-authored geometry, reusable rigid/skinned resources and existing shaders; consider a registered engine only when there is a concrete advantage. No Unity/Godot, additional runtime selector, CDN or network dependency.
- Use the StudyVerse Universal Runtime scoped asset broker for optional local binary resources. Preserve synchronous game entry and trusted host progression; async resource preparation and cleanup belong inside the existing lifecycle.
- Keep the existing Universal IDE and game UI. Functional extensions should use established styling, controls and layout, not redesign the application.
- Direct source commits to stage-1. No test/CI/manual build execution for this workflow. Mark source completion separately from measured performance.

## 2. Specific baseline audit

| Source area | Observed cause / current behavior | Proposed solution |
|---|---|---|
| `scene.js` | Mesh buffers uploaded once, material and VAO caches already present. Each articulated part submits a draw; static non-obstructing scenery already instanced. | Preserve useful caching; combine rigid geometry per material/joint or use instance buffers; retain order where overlap matters. |
| `arena-assets.js` | Eight original hard-surface profiles generate mesh vertices and normals once. | Bake original geometry to local GLB as reusable source assets, then consolidate into assembled character/environment meshes. Retain deterministic fallback. |
| `arena-rig.js`, `arena-combo.js`, `arena-art.js` | Locomotion and action poses interpolated each render; blend state depends on world time and movement. | Keep authoritative pose parameters and phase; sample precomputed visual tracks only where equivalent; use joint palette for GPU transforms. |
| `arena-character-style.js`, `arena-celestial-visuals.js` | Armor, mantle, phase details and magical accents have independent transforms/materials. | Preserve articulated and state-dependent layers; batch compatible rigid parts, leave changing visuals separate where necessary. |
| `scene.js` vertex shader | Inverse-transpose matrix computed per vertex; nonuniform transforms require correct normals. | Supply precomputed inverse-transpose matrices per draw/joint or mathematically equivalent instance attributes; preserve lighting under nonuniform scales. |
| Perimeter geometry | Camera-obstructing pillar pieces are individually submitted; visibility uses per-pillar hysteresis. | Batch visible pillar pieces by compatible shape/material/detail while retaining existing per-pillar obstruction decisions. |
| `main.js`, `arena-art.js` | Active RAF rendering; HUD updated each RAF; quality controls scale and particles; idle rendering limited to 125 ms; render size capped at 2.5M pixels. | Decouple simulation/HUD from present cadence; explicit frame budget and adaptive scale with cap-aware observation; never alter study/action timing. |
| Context loss | Current renderer rebuilds GPU resources; host state lives outside graphics. | Keep recovery and disposal; retain validated CPU assets or reread scoped bytes without losing study state. |

The existing source does not establish measured draw counts, GPU/CPU timing, memory usage or FPS on any device. Geometry files alone do not eliminate per-frame rendering or guarantee speedup.

## 3. Before / after design

| Component | Before | Intended after |
|---|---|---|
| Character geometry | Separate original rigid parts drawn individually | Reusable consolidated rigid/skinned character resources with state-dependent accents |
| Animation | Existing procedural interpolation and child-joint matrices | Baked or equivalent sampled pose tracks plus runtime blending; movement/skill timing unchanged |
| Environment | Static instances plus individual obstructing pieces | Consolidated/batched static geometry with identical camera occlusion |
| Materials | Original procedural mineral/metal shader | Shared material batches and equivalent normal transforms; texture maps only when needed |
| Frame loop | Active RAF render, per-RAF HUD | Independent simulation and render pacing, throttled unchanged HUD |
| Resource lifecycle | Native VAO/VBO/IBO ownership | Scoped async asset preparation, reusable buffers, abort/dispose and restore |
| UI | Current controls and menus | Existing graphics settings, same appearance and interaction; no new configuration wizard |

### General and specific logic

Game state and trusted StudyVerse acknowledgment remain authoritative. Presentation consumes snapshots, never mutates progression, encounter rules, or accepted study responses. Asset decoding is scoped to this project: no fetch of external URLs or model-dependent gameplay. Use original procedural geometry on missing or rejected optional visual assets; never silently drop essential UI, pose or progression.

Specific renderer path: prepare validated local resources → create immutable mesh geometry → evaluate existing pose state → upload joint/instance transforms and render batches → draw state-dependent effects → draw transparent domes in original back-to-front order. Preserve original local coordinates used by the shader's procedural grain. Do not merge distinct materials or transparencies when it would alter appearance.

### Architecture

```mermaid
flowchart TD
    Host[StudyVerse trusted Session host] --> Controller[Existing game controller and study flow]
    Input[Existing controls and settings] --> Controller
    Controller --> Snapshot[Presentation-only world snapshot]
    Assets[Project-local GLB resources] --> Loader[Scoped asset preparation]
    Original[Original mesh source fallback] --> Loader
    Loader --> GPU[Reusable WebGL2 buffers and joint palettes]
    Snapshot --> Pose[Character pose and camera]
    Pose --> Renderer[Opaque batches and original effect passes]
    GPU --> Renderer
    Renderer --> Canvas[Existing arena canvas]
    Controller --> HUD[Existing HUD and review flow]
```

### UI details

Maintain the existing HUD, joystick, camera menu, skill controls, guide, pause overlays and official finish/review handoff. Retain Auto/Low/Medium/High/Ultra and reduced motion. Implemented presentation targets: Low up to 30 FPS at 60% scale, Medium up to 60 FPS at 80%, High/Ultra up to 60 FPS at 100%. These are scheduling targets, not guaranteed achieved FPS on any device. Auto must consider deliberate frame caps so it does not degrade quality solely because of throttled rendering. Keep the current 2.5M pixel guard unless an explicitly justified replacement is made. If optional assets are absent, use the original renderer and preserve the existing graphics recovery notice. Update the in-game guide only for actual user-visible logic changes.

## 4. Implementation phases

Each phase has four source tasks. Check only completed source requirements; no device performance inference.

| Phase | Goal | Progress |
|---|---|---:|
| B01 | Source audit and invariants | 4/4 |
| B02 | Original character geometry extraction and consolidation | 4/4 |
| B03 | Reusable animation representation | 4/4 |
| B04 | Environment asset consolidation | 4/4 |
| B05 | Optimized asset-backed renderer | 4/4 |
| B06 | Lighting, effects and presentation batching | 4/4 |
| B07 | Adaptive frame pacing and quality | 4/4 |
| B08 | Resource ownership and pooling | 4/4 |
| B09 | Gameplay and study invariants | 4/4 |
| B10 | Documentation and source closure | 4/4 |

### B01 — Audit
- [x] B01.01 Inventory current mesh/shader/renderer and quality code.
- [x] B01.02 Inspect original character geometry, pose and material paths.
- [x] B01.03 Identify existing instancing, camera occlusion, frame-loop and lifecycle boundaries.
- [x] B01.04 Record visual/UI/study invariants and source-only baseline, without invented FPS.

### B02 — Geometry
- [x] B02.01 Extract character presentation from scene ownership; bake original eight rigid profiles into an uncompressed local GLB library.
- [x] B02.02 Build assembled hero/guardian rigid-joint mesh layout and material groups from original transforms, including detail/phase/ascension variants; preserve original local shading coordinates.
- [x] B02.03 Generate consolidated character assets with bounded vertices, indices, joints and GPU memory; record generation reproducibility and asset metadata.
- [x] B02.04 Integrate scoped async loader and exact source fallback for the new character data; keep unchanged behavior when asset loading fails.

### B03 — Animation
- [x] B03.01 Extract idle, locomotion, and existing action pose tracks; keep original durations and interpolation semantics.
- [x] B03.02 Represent visual joint animation through reusable clips/pose tables with bounded interpolation.
- [x] B03.03 Blend locomotion, transitions and special presentation states; preserve reduced-motion behavior.
- [x] B03.04 Bind render-only animation time to world snapshots; verify source boundaries against existing study and action contracts.

### B04 — Environment
- [x] B04.01 Extract arena floor, rings and perimeter prop definitions with original materials and placement.
- [x] B04.02 Consolidate compatible static mesh groups while retaining procedural grain coordinates.
- [x] B04.03 Batch obstruction-dependent pillars after existing camera visibility decisions.
- [x] B04.04 Preserve interior details, quality-specific geometry and the empty dark exterior.

### B05 — Rendering
- [x] B05.01 Implement native mesh/instance/joint rendering adapters with reusable GPU buffers.
- [x] B05.02 Integrate character and environment resources into existing scene lifecycle.
- [x] B05.03 Reduce opaque draw submissions; preserve depth, normals, material behavior and transparent ordering.
- [x] B05.04 Maintain source fallback and WebGL context restoration; avoid introducing engine overhead without evidence.

### B06 — Effects
- [x] B06.01 Reduce redundant normal-matrix work with equivalent transforms.
- [x] B06.02 Batch compatible decorative particles and project visuals.
- [x] B06.03 Reuse effects geometry and preserve all visual signals and transparency ordering.
- [x] B06.04 Retain current reduced-motion and graphics quality behavior; record source-level cost reductions.

### B07 — Frame pacing
- [x] B07.01 Decouple rendering cadence from existing simulation updates.
- [x] B07.02 Add frame-budget-aware quality adaptation and resolution bounds.
- [x] B07.03 Avoid redundant HUD writes and inactive frame work.
- [x] B07.04 Retain resize, orientation, focus/visibility, menus and camera controls.

### B08 — Resources
- [x] B08.01 Track asset, GPU, audio and listener ownership with composable lifecycle helpers.
- [x] B08.02 Reuse temporary allocations and bounded effect objects where useful.
- [x] B08.03 Abort pending reads, release guest URLs and dispose GPU objects on teardown.
- [x] B08.04 Recover context loss without resetting study or encounter state.

### B09 — Gameplay invariants
- [x] B09.01 Inspect unchanged movement, camera, input, action and cooldown call sites.
- [x] B09.02 Preserve all supported study item types, completion/mastery and after-answer checking.
- [x] B09.03 Preserve terminal review acknowledgment and accepted study responses.
- [x] B09.04 Reconcile all graphics quality options and fallback against existing controls/UI.

### B10 — Closure
- [x] B10.01 Update in-game guide for actual changed presentation behavior only.
- [x] B10.02 Document asset preparation, generated resources, import instructions and supported formats.
- [x] B10.03 Record source improvements and unresolved device/runtime limitations, without invented benchmarks.
- [x] B10.04 Reconcile tracker, direct commit links, changed paths and remaining work.

## 5. Initial extracted asset inventory

`assets/rig-mesh-library.glb`: 33,868 bytes (about 33.1 KiB), self-contained glTF 2.0 with interleaved position/normal data and uint16 indices, no external URIs, no textures, no animations, no skin. Contains original unit-coordinate mesh profiles; not yet assembled character models. The shader and state-dependent material palette are still in source.

| Mesh | Vertices | Triangles |
|---|---:|---:|
| helmet | 144 | 76 |
| chest | 144 | 76 |
| shoulder | 112 | 60 |
| greave | 112 | 60 |
| guardianCrown | 144 | 76 |
| guardianPlate | 144 | 76 |
| plinth | 112 | 60 |
| crystal | 144 | 76 |
| Total | 1,056 | 560 |

The optional GLB is now read through StudyVerseAssets.readArrayBuffer and a narrowly scoped reader. Its vertices, normals and indices must exactly equal the canonical procedural profiles. The original renderer starts immediately and remains the fallback; accepted data supplies future rigid layout construction and context restoration without a redundant initial GPU upload. Preserve assets when importing the complete game folder. No model skin or baked animation is present in this library.

### Runtime rigid batch architecture (B02.02 / B05.01)

The character adapter emits the existing ordered opaque draw commands, including contact shadows, quality branches, ascension/phase materials and current dynamic accents. A consolidated vertex/index layout retains each original local position/normal and adds a part index. The WebGL2 shader receives one std140 uniform block with 96 model matrices, two vec4 material arrays and 288 padded normal-matrix columns (13,824 bytes). This retains original shading and ordered primitive submission rather than changing material or pose semantics. A successful eligible batch uses one indexed draw per actor or visible perimeter pillar group; the original path remains available if shader setup, geometry bounds or batch creation fails. No measured draw counts or timing claims.

Layout bounds: 96 parts, 65,535 vertices, 16 cached layouts total and 8 MiB cached geometry, with LRU eviction. The bound is for new layout geometry only, not all GPU/JS memory. The original base meshes remain uploaded for scenery/effects/fallback, and the pose math still executes per rendered frame. Layout rebuild/upload on a cache miss and extra shader/UBO overhead may offset benefits on some devices. Source inspection only; WebGL behavior, allocation pressure and visual parity are unverified. Persisted native rigid-layout resources are described below; conventional skinned GLB rigs and skeletal animation clips are not claimed.

### Reusable pose clips, ordered scenery and normal transforms

- `arena-pose-clip.js` compiles immutable normalized scalar keyframe tracks once. Walking and the five original cast tracks now sample the same continuous smoothstep curve, retaining authored timings and channel values without quantizing frame time. The render-only blend state reuses a cast target object; the character renderer reuses the already evaluated left gait pose. Guardian action targets, mobility, reduced-motion adjustments, simulation and trusted study state remain unchanged. These are reusable source pose tracks, not baked glTF skeletal animation clips. Guardian phase and mobility curves still use their original procedural target formulas.
- `arena-environment.js` separates unchanged interior prop definitions. The three existing detail variants are precomputed; adjacent opaque parts of the same pillar use the ordered rigid batch path after the original camera obstruction/hysteresis decision. The prior static instances, material parameters, primitive order within each group, quality thresholds, and empty exterior are retained. Additional static consolidation was subsequently completed in B04.02.
- Batched normals use an inverse-transpose matrix prepared once per part on the CPU. The normal matrix columns are uploaded with the model/material block; the batched vertex shader no longer calculates a matrix inverse per vertex. Non-finite or singular transforms reject batching and use the previous draw path. The original single and static-instanced shader still computes its original inverse-transpose. The new uniform block is 13.5 KiB, below WebGL2's minimum 16 KiB block capacity; actual shader linking and numerical visual parity remain unverified.
- Cache entry count was expanded to 16 for the additional pillar layouts, while retaining the same 8 MiB geometry-byte limit. Ordered actor command array is reused; per-command allocations and full uniform block upload still occur. Per-pillar draw submissions and per-vertex inverses are reduced on the eligible batched path; no measured performance gain is claimed.

### Effect batching and presentation pacing (B06 / B07)

- The original opaque visual commands now use ordered batches for project visuals, warning and charging indicators, familiars and radiance effects. Batches split at 96 parts; unsupported layouts use the existing single-draw path. A reusable capture array and up to 192 pooled command records reduce allocation churn. Temporary transform arrays and cache misses remain. The two transparent domes retain their sorted, depth-write-disabled blend pass.
- Ambient particles retain the original ball geometry, positions, scale, material, animation and counts (High 19, Ultra 38; disabled for Low/Medium or reduced motion). An instanced draw streams only up to 2,432 bytes of matrix data for 38 particles; it does not duplicate sphere vertices in the consolidated cache. GPU objects are disposed by the existing renderer lifecycle.
- `arena-frame-pacing.js` provides presentation deadlines independent of the original RAF simulation updates and dt bound. Low targets 30 FPS; Medium/High/Ultra target 60 FPS; inactive visible views retain 125 ms cadence. Missed deadlines skip presentations instead of issuing catch-up renders. No rendering while document hidden. Visibility, quality change, reduced motion and graphics restoration invalidate presentation deadlines. Camera and viewport sizing retain existing behavior, with redraw on the next eligible presentation.
- Auto still observes RAF intervals rather than the intentionally capped presentation rate, adding a conservative CPU submission-duration heuristic. This is not GPU timing, and no actual FPS or battery benefit is established. The 2.5M-pixel cap and original resolution scales remain unchanged.
- Continuous HUD refresh is throttled to approximately 30 Hz, subject to display cadence; phase/blocking changes and existing explicit action/host callbacks update immediately. Hidden tabs skip periodic HUD writes. Simulation, host submission and handoff timing are unchanged. The in-game graphics guide reflects the implemented frame targets.
- Known limits: the opaque effect layout cache can churn for changing effect counts; WebGL allocation errors and device behavior have not been exercised; frame cadence may not achieve the target. Further static consolidation, persisted native layout generation and lifecycle ownership were subsequently implemented; actual performance remains unverified.

### Static geometry and lifecycle completion (B04, B05, B08)

- Adjacent static singleton props share an ordered consolidated layout when compatible. Existing instanced scenery remains instanced, and the original visible-pillar ordering and per-pillar visibility decision remain intact. Layouts retain original local coordinates for the shader's mineral pattern and world coordinates for ground shading.
- Immutable scenery command arrays now have lazily created static model/material/normal UBOs. Once created, these blocks avoid repetitive CPU inverse-transpose computations and uniform-buffer uploads on every presentation. At most 64 blocks of 13,824 bytes each (864 KiB additional GPU data) are retained, separate from the existing 8 MiB layout cache. Unavailable static blocks use the dynamic staging path. Character/effect palettes still update as needed.
- `arena-gpu-scope.js` owns renderer-generation buffers, VAOs and the original program, with separate rigid-batch ownership. Base allocations check creation and upload status; optional static instancing and particle allocations fall back to original draws. Partially built layouts release their handles; cache eviction and disposal use the same scope. Context loss abandons invalid GPU handles, and restoration creates a new generation from the retained validated CPU mesh data. No per-frame synchronization or forced GPU completion is added. Drivers may report draw-time failures outside the checked allocation paths; real browser recovery is unverified.
- `arena-lifetime.js` registers session audio, root removal, listeners, study flow, input, scene, host subscription and animation-frame cleanup in acquisition order. Teardown runs in reverse, isolating failing cleanup callbacks and preventing a new RAF after disposal. The scene aborts pending optional resource reads; it does not create object URLs. Partial initialization now enters the same lifetime cleanup path. Actual failures during construction of nested existing helpers remain unexercised.

### Source invariant reconciliation (B09)

Reviewed the branch comparison from baseline `0bfec73` through `2875684`. The game descriptor, input mappings, control settings, camera definitions, motion/cooldown/difficulty rules, encounter state, skill logic, question renderers, study flow and presentation handoff modules are unchanged. The original seven study item types, Continuous encounter, Completion/Mastery, and Check after answering remain in the descriptor and host gate. The existing victory eligibility/revision and defeat review confirmation callbacks are retained in the session controller. Source changes to the main loop affect presentation deadlines, periodic HUD work, visibility input release, and cleanup only; the active simulation call order and dt bound are retained. Graphics menu options, quality scales, reduced-motion controls, sorted transparent domes, original native WebGL2 fallback and context-recovery messaging are preserved in source. This is a source comparison, not an assertion of browser behavior or visual parity.

### Asset preparation and import (B10.02)

Import the complete Boss Arena project folder into the Study Session IDE using a resource-aware GitHub/folder import, retaining the existing game descriptor and relative source structure. Include the optional local GLB library under the assets directory. It is a 33,868-byte self-contained glTF 2.0 binary generated from the original numeric profiles and octagonal cross sections in `arena-assets.js`; the original generator defines the vertex order, normal calculations, and triangle indices. The narrow reader checks bounded structure, mesh names, exact vertex/normal/index equality and the original mesh validation before accepting bytes. The game starts from procedural fallback geometry, uses matching accepted data in future layouts/restoration, and requires no external decoder, CDN, texture, worker, or additional engine. Include the four BAR1 native binary layout files described below. They contain persisted consolidated geometry with rigid part indices; the runtime supplies live transforms and materials. The asset-backed renderer validates each matching layout before uploading it. These files are not standalone posed GLB models or skinned animation clips. Save/install the imported project through the existing Universal Runtime workflow; use the supported offline package path for distribution when resources are included. Actual IDE import and installation are unverified. No user-facing layout or manual change is necessary for these internal ownership and static batching changes.

### Persisted native character geometry and final closure (B02.03 / B10.04)

The final asset format intentionally matches the existing native WebGL2 renderer rather than introducing a general-purpose skinned-model loader. The four little-endian BAR1 v1 binary resources store preassembled ordered vertex/index layouts: interleaved float32 original local position, normal and rigid part index; uint16 triangle indices; and the exact ordered shape key. Model transforms and materials remain live in the uniform palette. This is persisted consolidated character geometry for the existing renderer, not a conventionally posed standalone model, a glTF skin, or baked skeletal animation.

| Asset | Layouts | Bytes | Max parts | Max vertices | Max triangles |
|---|---:|---:|---:|---:|---:|
| hero-rigid-layouts.bin | 6 | 1,947,324 | 70 | 10,599 | 14,032 |
| guardian-phase-1-layouts.bin | 6 | 1,413,416 | 41 | 6,935 | 10,472 |
| guardian-phase-2-layouts.bin | 6 | 1,555,336 | 49 | 7,907 | 11,088 |
| guardian-phase-3-layouts.bin | 6 | 1,619,328 | 52 | 8,320 | 11,432 |
| Total | 24 | 6,535,404 | — | — | — |

Hero variants cover normal/ascended at three detail levels. Each guardian phase covers protected/unprotected at three detail levels. Dynamic cast accents or other shape sequences without a matching record use the original runtime layout assembler. The native layout files are individually under the current 4 MiB GitHub binary import cap and use the registered application/octet-stream .bin asset format. Together with the earlier GLB component library they add 6,569,272 bytes of binary resources to the project.

`tools/generate-boss-arena-layouts.mjs` is the reproducible source generator: captures the current character adapter's ordered neutral draw shapes and packs the original procedural mesh geometry. Run from the repository root with Node.js 22+ using `node --experimental-default-type=module tools/generate-boss-arena-layouts.mjs` when regenerating assets. The committed asset bytes were generated from the corresponding source geometry formulas and manually enumerated shape layouts in the repository operation; the committed Node regeneration command was not run or compared byte-for-byte. Runtime verification rejects any mismatch, including invalid dimensions, key, part index or triangle index. Cross-engine float tolerance is 2e-7 per original position/normal component; it is not a cryptographic equivalence guarantee or a visual benchmark.

`arena-baked-layouts.js` reads scoped binary data, bounds headers/records/counts and checks canonical geometry before first use. It retains at most the hero file and current guardian phase file (maximum current committed payload 3,566,652 bytes, about 3.40 MiB; parser limit 4 MiB per file). It aborts and releases replaced phase reads and disposes the source at session teardown. Brief overlapping in-flight browser/broker allocations and existing geometry, uniform and framebuffer memory are additional. Missing/invalid files, absent matching keys, unsupported host APIs or pending asset loads retain the original rendering path. Successful eligible layout cache misses upload persisted buffers directly, without allocating and filling another consolidated vertex/index array. Canonical comparison still costs CPU on first use; GPU upload, dynamic transform evaluation and layout cache eviction remain. No measured performance improvement is implied.

**Final source decision:** native rigid layout assets and reusable source pose clips satisfy the optimized native renderer's assembly/animation requirements. No engine migration, standalone skinned GLB characters or animation baking is claimed. The 40-task tracker is complete for this bounded design; optional future enhancements and measured browser/device acceptance remain outside the completed source scope.

## 6. Progress ledger

| Date | Tasks | Commit | Status |
|---|---|---|---|
| 2026-12-10 | B01.01–B01.04 | [0bfec73](https://github.com/georgekarlr/studyverse-games/commit/0bfec7371c1107002477594b631078a10354713b) | Source baseline audited |
| 2026-12-10 | B02.01 | [285234d](https://github.com/georgekarlr/studyverse-games/commit/285234d30dc213775315894a0a1c39025d98f415) | Original character presentation extracted to `src/arena-characters.js`; eight source-derived profiles baked to GLB. Original rendering retained. |
| 2026-12-10 | B02.02, B02.04, B05.01 | [f82fbbef](https://github.com/georgekarlr/studyverse-games/commit/f82fbbefc8b5150fdaaea2859bb1073072d5a90a) | Narrow optional GLB reader with exact canonical profile verification and cancellable scoped load; ordered per-actor consolidated mesh layouts, rigid transform/material UBO, bounded cache, legacy draw fallback and restore/disposal wiring. Runtime unverified. |

| 2026-12-10 | B03.01–B03.04 | [469bb76](https://github.com/georgekarlr/studyverse-games/commit/469bb76a4af5c1d6ee9a986e1d76a93e0346490d) | Reusable original scalar pose clips, exact continuous interpolation, reusable cast target, immutable quality budgets and reused left gait samples. Existing guardian formulas and state blends retained. Source only. |
| 2026-12-10 | B04.01, B04.03, B04.04, B06.01 | [79db0db](https://github.com/georgekarlr/studyverse-games/commit/79db0db3b3e47208c94085e85017344e0c41caaa) | Extracted environment definitions, ordered visibility-filtered pillar batching, CPU inverse-transpose normal palette for rigid batches. Original fallback and existing static instances retained. Source only. |

| 2026-12-10 | B06.02–B06.04, B08.02 | [feeba88](https://github.com/georgekarlr/studyverse-games/commit/feeba886f93c7f8980b94df5e7c3a63f83a40a5f) | Ordered opaque effect batches, original-sphere particle instancing, bounded command reuse, unchanged transparent pass. Source only. |
| 2026-12-10 | B07.01–B07.04, B10.01 | [1cb06a7](https://github.com/georgekarlr/studyverse-games/commit/1cb06a752317ec5d3cd5147ff0c304a2f75ec6e2) | Independent frame pacing and HUD refresh, CPU submission heuristic, visibility/graphics reset and updated in-game graphics guide. Source only. |

| 2026-12-10 | B04.02, B05.02–B05.04, B08.03–B08.04 | [ed88ece](https://github.com/georgekarlr/studyverse-games/commit/ed88ecedc73ff2c8cd62d78f81a544fe2f19b63a) | Static consolidated layout/immutable UBO reuse, GPU allocation scope, partial-failure fallback, context generation cleanup. Source only. |
| 2026-12-10 | B08.01, B09.01–B09.04, B10.02–B10.03 | [2875684](https://github.com/georgekarlr/studyverse-games/commit/2875684d02211f9c486deaaf7fcafbb33abc8994) | Session lifetime ownership, baseline-to-head invariant review, current asset import and limitation documentation. Source only. |

| 2026-12-10 | B02.03 | [b6ed927](https://github.com/georgekarlr/studyverse-games/commit/b6ed927b1da5601bfba392288ed339720a850399) | Four persisted BAR1 binary files, 24 bounded native layouts and source regeneration tool. Generator rerun not performed. |
| 2026-12-10 | B02.03, B05 final integration | [3cbee00](https://github.com/georgekarlr/studyverse-games/commit/3cbee007ccdf5c88932cf9f23e7bac0c89905aba), [6f701b2](https://github.com/georgekarlr/studyverse-games/commit/6f701b269875e8e8dd5bc3c7b341a1a25fa7d364) | Scoped phase-aware binary reader, canonical comparison, direct layout upload, metadata error fallback and cancellation. |
| 2026-12-10 | B10.04 | This final tracker reconciliation | 40/40 source tasks; documented native format decision, actual asset inventory, verification limitations and commit references. |

## 7. Risks and open decisions

- Native narrow GLB reader, persisted native rigid layouts, reusable scalar pose tracks and GPU assembly are implemented. StudyVerse IDE import, strict GLB decoder compatibility, binary regeneration equivalence, shader compilation and visual equivalence are unverified. Conventional skinned GLB models and baked skeletal clips are not part of this native renderer design.
- Rig batching must preserve local shader coordinates, animation blend semantics, material differences and opaque/transparent ordering.
- Current runtime's scoped asset request, quota, editor and GLB decoder safety bounds apply. No compressed decoder is required for the initial uncompressed resources.
- An imported geometry file is not inherently faster than the already-uploaded procedural meshes. Performance improvement must come from reduced submissions, allocations, vertices, or present work.
- The production app's existing CAS ownership/GC concurrency limitations remain a separate maintenance concern; do not change app storage from this game project.
- Actual device FPS, memory pressure, browser import and deployment have not been measured. Keep original source and fallback.

**Closure:** All 40 scheduled source tasks are checked within the documented native rigid-layout design. Actual browser import/launch, shader compatibility, mobile FPS, visual equivalence, regeneration comparison and live deployment remain unverified. No tests, CI, builds or benchmarks were run. Keep StudyVerse storage-safety maintenance separate; any further model/engine changes should be driven by observed device needs.
