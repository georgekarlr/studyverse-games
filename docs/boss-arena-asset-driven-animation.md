# Boss Arena — Asset-driven animation and presentation

Baseline: 677963f. Goal: one integrated character asset with compact embedded animation tracks, without replacing production artwork or adding a rendering engine.

## Goals and decisions
Preserve all geometry, topology, LODs, abilities, effects, study rules and High graphics default. Extend the existing SVCP format rather than switching to GLB. Factorize independently varying gait, action progress and periodic motion. Keep shared material textures and the existing accessible UI. Adapt the Display diagnostics rather than introduce a new design.

| Before | After |
|---|---|
| Separate generated animation data and scalar formulas | Seven existing packages embed bounded motion libraries |
| Guardian action formulas | Normalized sampled action tracks |
| Hero cast tracks in source | Authored cast tracks embedded in hero package |
| Familiar lifecycle formulas | Per-character gait, breath, hover, wing and lifecycle tracks |
| Teleport echo formulas | Shared effect track |
| Dynamic joint composition and material selection | Retained for live blends and world transforms |
| UI SVG atlases | Retained; dynamic controls remain interactive |

## Architecture
```text
Production geometry + offline motion author
 -> six character packages and shared effect package
 -> bounded metadata validation + resident typed tracks
 -> state-dependent track selection and interpolation
 -> existing rigid-skin palette renderer
 -> existing Display diagnostics
```

## Progress and implementation sequence
- [x] Per-kind track schema, bounded validation, interpolation and geometry-preserving optional fallback.
- [x] Hero gait, breath, nod, wing, dash/blink and five cast clips.
- [x] Guardian gait, breath, nine action tracks, two reduced-motion travel tracks, pulse and orbit channels.
- [x] All four familiars: gait, breath, hover, wing, appearance/disappearance.
- [x] Shared effect mobility echo track.
- [x] Resident sampling and reuse of scratch arrays; source fallback; existing Display and guide.
- [x] Seven packages updated with vertex/index payloads unchanged, no extra resource requests.
- [x] Source scalar fidelity checks: maximum absolute error Guardian 0.000099913, hero 0.000000167 across 1001 normal-motion samples per action/cast.
- [ ] Full browser, installed-host and physical-device acceptance.
- [x] Local skeletal gait and wing matrices, full named local skeletons, sampled stationary action/state clips and rotation bases for mixed poses.
- [x] Shared embedded material atlas and additional phase/effect curves; existing specialized shield pass plus optional composite effect shader.
- [ ] Fully baked whole-body/world-space palettes for every independent action combination, additional projectile effects and standard GLB exports (not required by the native renderer).
- [ ] Specialized magical effect/shield shaders and further UI animation consolidation if justified by performance and visual fidelity.

## Specific logic
1. Author the factorized tracks offline from the production formulas and existing authored gait/cast curves.
2. Append the motion extension to the existing geometry metadata. Keep the existing geometry version and separately version the animation library. Preserve the 256 KiB metadata and 4 MiB host file bounds.
3. Validate track names, sizes, scalar limits and key times; decode into resident typed arrays. Malformed optional extension falls back without discarding geometry.
4. Select clips using authoritative action state, sample normalized progress, and use original smoothstep interpolation for cast keys. Continue composing joint transforms and material palettes at runtime. Preserve all gameplay and host boundaries.
5. Add diagnostic counts and decoded memory to existing Display and update the guide.
6. Run deterministic regeneration, numerical fidelity, malformed metadata and existing WebGL regression checks. Compare on the same physical device before claiming improved FPS.

## Limits
Seven packages add 143,208 encoded bytes and 70,376 bytes of decoded track values/key times, excluding retained metadata and object overhead. Shared material textures and live rig transforms remain dependencies. These are integrated factorized animation libraries, not fully baked skeletal or GPU vertex animation assets. No guarantee of improved FPS. Browser regressions, actual installed-host acceptance and physical-device performance remain separate. No changes to StudyVerse Offline or gameplay.

## Optional local skeletal clips and effect curves
Quantized local joint matrices can be baked at gait and wing sample times. Twelve signed 16-bit components per matrix use scale 4096. The runtime samples into reusable storage and composes with the live parent. Fully moving legs, selected arms and independent wings use baked clips; mixed cast/mobility poses, breath, root and other joint transforms remain live. Missing or malformed optional clips preserve scalar tracks and geometry. Six shared effect curves cover phase, warning, shield, life and victory. Existing UI, GPU palette and shield shader remain unchanged. This is not whole-body baked playback; no tests or benchmarks were run.

## Shared embedded texture and effect shader
The environment composite optionally carries the existing 320 KiB material array as a binary trailer after the index payload. The loader tries it first and retains the standalone atlas as a compatibility fallback. The material data is shared across all six characters and effects rather than duplicated per body. The GPU uploads one texture array. The effect palette program specializes the existing opaque shader for non-ground effects; compilation failure falls back to the ordinary palette program. The existing dedicated transparent shield shader is retained. No UI redesign, tests, or performance claims.

## Factorized skeleton and stationary action playback

All six character packages now embed 48 named local joint bind translations in total, six 1024-interval periodic rotation bases and 27 action/state clips containing 186 local matrix tracks. Hero has five casts in normal and reduced-motion variants; Guardian has nine action clips plus two reduced-motion travel variants; the ground summons have rest/charge clips and both wisps have reduced-motion rest clips. The existing 30 gait/wing matrix tracks are retained. Action matrices use 32 intervals for hero/guardian and a single interval for static summon states, quantized as twelve signed 16-bit matrix components at scale 4096. The periodic rotation basis uses signed 16-bit sine samples. All authored metadata remains within the existing 256 KiB bound.

For stationary casts with no overlapping mobility, select the matching action clip. For stationary Guardian poses, select the action clip; for non-roaming summons, select their rest/charge clip. Independent normal-motion breath and nod remain live, and normal wisp wings use the prior gait/wing matrix tracks. During simultaneous movement/casts/mobility, use the original scalar blend and the embedded rotation basis with the named bind translations. This avoids enumerating a combinatorial set of full-body clips. The root position, heading, hierarchical matrix products, material decisions and final GPU palette uploads remain dynamic. Missing or malformed optional skeleton/action data retains the previous playback path. No geometry, controls, gameplay, UI layout or host protocol is intentionally changed. The asset authoring modules regenerate these extensions offline. Direct publication uses CI-skip commit messages; no tests, visual parity or device performance verification were performed for this phase.
