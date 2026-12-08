# Boss Arena 3D — Implementation plan

**Status:** Initial source and companion host implementation underway; final release milestones remain open. See [implementation progress](IMPLEMENTATION_PROGRESS.md) for exact delivered scope and deviations.  
**Scope:** One premium-quality fantasy guardian encounter, continuous across an entire Study Session Game. Add host functionality only through a separately authorized StudyVerse Offline enhancement. The original planning commit contained only documentation; the initial source implementation and host enhancement are tracked in the progress document.

## Goals and decisions

- Deliver a high-quality third-person 3D arena with an original rigged player and guardian, movement and dodge animation, expressive magical effects, dynamic lighting, audio and responsive camera. Prioritize visual quality; lower presets are compatibility options, not the primary artistic target.
- Make questions affect game progression directly. Each set of three successful registered in-game hits triggers one question; correctness affects health/power. No forced early victory.
- Provide Completion and Mastery victory modes, optional repeat in Completion and mandatory repetition in Mastery. Maintain the same arena, character, guardian and power state throughout in-session review.
- Preserve StudyVerse as the sole authority for question selection, evaluation, answer reveal, timing, and official records. Never ship grading keys into the guest.
- Fully offline gameplay after game assets are installed and verified; no CDN, remote models, telemetry, or remote runtime fetches.
- Keep modules composable. Reuse the existing HoloSpace setup, feedback, confirmation, accessibility and results patterns; design a new cinematic game HUD inside the sandbox. Do not display implementation filenames in the user interface.

### Decisions proposed for owner review

| Topic | Proposed decision |
| --- | --- |
| Engine | Babylon.js using the existing local-engine route; WebGL 2 preferred |
| First release | One original hero, one guardian, one premium arena; later variants optional |
| Question gate | Three distinct successful in-game hit events, not three button presses |
| Completion eligibility | Every original item presented and a valid response accepted; completion cards reviewed. This is stricter than merely rendering the item; owner may explicitly choose presentation-only instead before implementation. |
| Mastery eligibility | Full credit on every graded item and reviewed completion-only cards |
| Perfect finish | First valid response to each graded item has full credit, all completion cards reviewed, at least one graded item |
| Study checking | Require explicit Check after answering for this game. Review at End cannot reveal answer-dependent rewards or mastery during the session; show incompatibility and allow another game or explicit setting change. |
| Repeats | In-session delayed review queue; no fresh arena for each round. Completion can repeat misses when selected; Mastery requires retries. |
| Timer | Game health drain pauses while studying, menus or document hidden. Existing optional host study deadline continues unless separately redesigned; disclose before start. |
| Recovery | Non-punitive retry/assist preserves accepted study progress; offer pause and early exit; no loss of recorded achievements or real-world stakes. |
| Graphics | High default on capable devices; automatic capability recommendation and explicit Low/Medium/High/Ultra quality selection |
| Persistence | Installed assets and official results persist; no cross-restart arena save in first release |
| Continuous play | One encounter per session; continue until victory, timeout or voluntary finish/exit. An endless new-boss mode is a future option, not first release. |

## Before and after

| Existing baseline | Target |
| --- | --- |
| Standard Study Games can restart per item | A persistent Session Game instance across the original queue and repeats |
| Existing session controller has fixed unique queue, revision-bound responses, host grading and manual finish | Opt-in host-controlled review scheduling, original-item mastery and gated victory request |
| Existing repeat incorrect option creates fresh SessionGameRound after saved results | Boss Arena uses an in-session review policy instead; other games keep current behavior |
| Local engine source preparation exists, but asset-bearing Session Games are ineligible | Category-scoped validated local model/texture/audio storage and loading |
| Correct-answer reveal setting already projects host feedback | Reuse it; no correct answers or explanations when disabled, no pre-submission key disclosure |
| Existing setup and results are HoloSpace UI | Reuse host UI; add game-specific setup choices and a new responsive 3D HUD |

## Causes and solutions

1. **Fixed queue and reset between reviews:** preserve original queue identities, add host-owned per-attempt revisions and a bounded repeat scheduler. Do not remount the renderer on question/round changes.
2. **Correctness rewards conflict with hidden grading:** declare an immediate-feedback requirement at capability/eligibility boundary. No silent downgrade from Review at End.
3. **High-quality binary assets currently excluded:** implement a separate reviewed asset-capable Session Game package/loader path, integrity checks, limits, cancellation and atomic install. No embedding huge base64 assets in JavaScript as a workaround.
4. **Potential early victory/duplicate rewards:** host computes study eligibility from accepted results; guest displays abstract encounter state. Idempotent accepted-result events; reject stale submissions and premature victory requests. No claim that untrusted guest visuals certify official grades.
5. **Large rendering workload:** separate asset preparation, scene/render lifecycle, quality profiles, controls and study UI; measure performance on real target devices.
6. **Study interruptions and recovery:** suspend game clock/input during modal study and host overlays; keep accepted history and offer calm recovery. Separate game-health state from study timer and grade.

## Architecture

```mermaid
flowchart TD
  A[StudyVerse configuration and eligibility] --> B[Trusted session controller]
  B --> C[Original queue and repeat scheduler]
  C --> D[Evaluator and mastery ledger]
  D --> E[Redacted current-item snapshot and accepted outcome]
  E --> F[Revision-bound sandbox adapter]
  G[Validated local asset store] --> H[Restricted asset loader]
  H --> F
  F --> I[Persistent Babylon scene]
  I --> J[Input camera animation and visual effects]
  I --> K[Game health power and question charge]
  K --> L[Question panel]
  L --> F
  F --> B
  D --> M[Host study victory eligibility]
  M --> N[Confirmed completion and official recording]
  N --> O[Existing results UI]
```

Arrows crossing the opaque sandbox boundary are schema-validated messages or restricted asset transfers. Game-specific health, movement and visual effects are local; official correctness/credit and finish decisions belong to the host. Details: [integration](STUDYVERSE_INTEGRATION.md), [gameplay](GAMEPLAY_DESIGN.md), [visual UI](VISUAL_UI_DESIGN.md).

## Step-by-step implementation

| Phase | Work | Exit criteria |
| --- | --- | --- |
| BA00 | Confirm victory semantics, repeat priority, timer behavior, art direction, intended devices and asset budget; inspect exact current host revision | Decisions recorded; no promises of universal hardware support |
| BA01 | Build disposable game-independent study-policy tests; implement opt-in host queue, first-pass ledger, repeat and finish authorization; capability negotiation | Both modes, repeated attempts and hidden-feedback restrictions pass; existing session SDK behavior unchanged |
| BA02 | Design asset-bearing session package revision, install validation, revision checks, local engine preparation, import/export and backup handling | Real GLB/textures/audio can be securely installed, verified, opened offline and removed without corrupting existing projects |
| BA03 | Create persistent 3D vertical slice with placeholder art only for testing; scene lifecycle, camera, input, question panel, abstract encounter state and recovery | Same scene instance across multiple questions/repeats; no placeholder-only release |
| BA04 | Produce/license original hero and guardian models, skeletons, animations, arena, materials, audio and VFX; integrate high-quality scene | Premium visual review, asset inventory and license checks complete |
| BA05 | Integrate all seven study types, host-backed feedback, completion/mastery gates, perfect finish, pause/resume, results and retry saving | Full session tests including invalid and partial answers, repeat cycles and timeout |
| BA06 | Finish responsive HUD, multitouch, camera, keyboard, accessible question controls, graphics profiles and context-loss recovery | Portrait/landscape and physical-device usability, reduced motion, quality comparisons |
| BA07 | Validate build/import/export/offline restart/storage failure, compatibility regression and exact release evidence; document changed workflow | [Verification plan](VERIFICATION_PLAN.md) passes or explicitly accepted deferrals recorded |

## Future project layout (proposed)

```text
boss-arena-3d/
  src/
    main.js
    game/
      encounter-state.js
      question-flow.js
      input.js
      camera.js
    rendering/
      scene.js
      characters.js
      animation.js
      quality.js
      effects.js
    ui/
      hud.js
      question-panel.js
      settings.js
    integration/
      session-adapter.js
      asset-loader.js
  assets/
    characters/
    arena/
    textures/
    audio/
  tests/
```

Exact entry/package layout must conform to the verified host contract. Store art source separately if necessary; don't ship development caches or raw export intermediates. User manuals will be updated when the real user workflow changes, not for this documentation-only proposal. Retain existing build/typecheck/tests; do not restore retired CI or overwrite the main application's empty plans.

## Corrective compatibility increment (G01–G04)

This increment is scoped exclusively to the game repository, separate from the Offline application roadmap. Cause: native HTML form submission is blocked in the host's opaque script-only iframe; the source lacked declared continuous requirements, and delayed acknowledgements could strand feedback. Solution: direct JS actions, manifest-based configuration and one composable revision-aware guest study-flow module. Adapt the existing game question panel and feedback controls; no visual redesign or new dependency. Before: native submit, manual settings, fragile next acknowledgement. After: direct click/text Enter, Completion-first metadata, host-acknowledged feedback and retryable requests. Preserve host grading and sandbox.

1. G01 — replace all native submission actions and validate seven answer shapes.
2. G02 — declare current Offline manifest metadata (Completion default, Mastery allowed, immediate checking).
3. G03 — isolate pending answer/next lifecycle, preserve input, clear timers, verify paused/late acknowledgement and duplicate protection.
4. G04 — manually run the isolated browser fixture and verify actual Offline import/install/session behavior when available; no CI. See progress for exact evidence and remaining real-platform gate. Existing premium-art milestones are not replaced by this correction.

```mermaid
flowchart TD
  A[Question controls] --> B[Direct button or text Enter]
  B --> C[Revision-bound study flow]
  C --> D[Host ctx.submit / ctx.next]
  D --> E[Trusted host response]
  E --> C
  C --> F[Feedback or next question]
  C --> G[Bounded retry and disposal]
```

## Arena refinement — camera, movement and animation

Goals: fix initial foreground scenery obstruction, remove the dedicated backward-step Dodge action, support circular directional movement, and add animated linked fantasy swings and a moving guardian with readable magical effects. Adapt existing game HUD, controls, WebGL renderer and Holo-compatible study panel; no new visual system or engine. Before: initial camera intersected columns, action was a radial pulse and dodge was a discrete step, guardian remained stationary. After: clear spawn/framing and camera sightline culling, joystick-based movement, three-part animated swing sequence, guardian locomotion and slow warned effects. Specific implementation order: (1) extract pure arena motion and visibility helpers; (2) update control mapping and main loop, preserve study gates and freeze/cleanup; (3) adjust renderer camera, scenery and articulated procedural poses; (4) add manual motion regression and rerun prior study-flow browser fixture; (5) update changed controls/help and record remaining physical-device acceptance. Scope game-only; no CI or host changes.

```mermaid
flowchart LR
  A[Joystick / keyboard / Attack] --> B[Game arena motion]
  B --> C[Existing encounter state]
  B --> D[Animation and camera renderer]
  C --> E[Existing study flow]
  E <--> F[Trusted Studyverse host]
```

Status: implemented and isolated regression verified; installed platform and final visual/device acceptance remain open. See progress log.

## Study Standard interface adaptation

Goal: align the guest study overlay with the existing platform ItemPlayer/Standard study card without copying its private evaluator. Cause: separate game question styles and simplified matching/blank controls. Before: generic dark game modal and dropdown matching; after: Holo study card with familiar type layouts, hint, progress and feedback; keep arena HUD, game pause/recovery menus and the study session protocol unchanged. Use dark local tokens because the sandbox does not inherit host theme. General logic: current public item -> type renderer -> learner response -> existing revision-bound host submission -> trusted feedback. Specific logic: unique matching connections and reset, inline blank placeholders, flashcard reveal/review, ordering drag/buttons, preserve selections and disable inputs on acknowledgement, clear temporary status, observer cleanup. Do not use local grading, native form submission, new dependencies, or filename labels. Steps: (1) inspect Standard source and styles; (2) adapt composable question controls and scoped styles; (3) connect existing flow and presentation cleanup; (4) add manual design regression and rerun all fixtures; (5) document and verify real platform/device behavior separately.

```mermaid
flowchart LR
  A[Public study item] --> B[Standard-style guest renderer]
  B --> C[Existing study flow]
  C <--> D[Trusted Offline host]
  D --> E[Projected feedback]
  E --> B
  C --> F[Existing arena continuation]
```

## Arena experience polish increment

Goal: clearer presentation, accessible settings and comfortable camera behavior using existing arena visual identity and Standard-style study UI. Before: crowded statistics and settings, abrupt camera follow and limited control guidance. After: separated accessible meters and study objective, grouped controls, pause menu with graphics/relaxed/reduced-motion settings, reset and help, smooth camera anchor with a reduced-motion bypass. Specific cause: state, menu and presentation were combined in the game entry; controls were positioned independently. Solution: composable HUD/camera presentation helpers and measured grouped dock, preserving trusted study state and existing gameplay. Architecture: public encounter state -> HUD; user input -> existing controls; camera position -> smooth anchor -> renderer; menu -> local settings only. Steps: (1) separate presentation helpers; (2) adapt HUD and menu; (3) integrate responsive controls and camera; (4) verify narrow HUD containment and actual-entry menu lifecycle plus all prior regressions; (5) update user-facing guide. No new theme, external assets or CI. Manual visual/device testing and premium asset work remain separate future gates.

## Celestial abilities and summoning increment

Goals: richer fictional RPG abilities and difficulty without passive vitality drain or alteration of trusted study logic. Before: basic combo and two guardian effects with no exposed independent skill timers; time alone drained vitality. After: shared cooldown engine, five hero special abilities, six guardian skill timers, later-phase familiar summons and visual warnings, four difficulty presets, responsive keyboard/touch skill bar, explicit-effect-only vitality. Reuse current game HUD, menu, procedural renderer and Standard study overlay. General logic: tick arena-only timers, accept ready skill input, clamp movement/effects and caps; trusted accepted feedback adds awakening energy. Specific: pause all new skill timers and summons during blocked state, preserve question charge and host eligibility even with shield/awakening game modifiers, clear transient effects at recovery/victory. No new runtime dependency or CI.

```mermaid
flowchart LR
 A[Keyboard and skill bar] --> B[Ability and cooldown state]
 C[Public study feedback] --> B
 D[Difficulty and phase] --> B
 B --> E[Existing arena motion and encounter]
 B --> F[HUD and procedural renderer]
 E --> G[Existing study flow]
 G <--> H[Trusted host]
```

| Phase | Scope | Status |
|---|---|---|
| P01 | Shared ability/cooldown state | Implemented |
| P02 | Dash, Blink, Barrier, Heal, Awakening | Implemented |
| P03 | Guardian orb/ground/step/shield/summon/storm timers and warnings | Implemented at procedural scope |
| P04 | Bounded smaller familiars | Implemented at procedural scope |
| P05 | Difficulty and three phase states | Implemented; balance testing pending |
| P06 | Remove passive drain; retain explicit effects and recovery | Implemented |
| P07 | Touch skill bar, keyboard actions and menu | Implemented |
| P08 | Visuals, animations and audio | Partial: local effects and simple creatures; premium animation/audio open |
| P09 | Regression and documentation | Isolated 238 checks passed; installed-platform/device gate open |

Step order: (1) shared timers and definitions; (2) abilities and guarded input; (3) guardian and familiar state; (4) difficulty and vitality model; (5) HUD/menu and renderer; (6) regression and guide; (7) separately validate installed platform and balance, then art/audio. See progress for exact evidence and limitations.

### P08 continuation: audio and presentation

Goals: improve readability and atmosphere without changing gameplay or study policy. Before: silent arena, no phase labels and a basic completion notice. After: optional original synthesized ambience and UI cues, local sound controls, simulation-time phase announcements, subtle reduced-motion-aware visual transitions and a public-state completion summary. Use the existing HUD, pause menu, procedural renderer and Holo question design. Specific solution: separate audio lifecycle and presentation helpers from the entry; lazily initialize audio on trusted user interaction, stop ambient sound on pause/visibility loss, dispose all sound resources, bound voices and volume. Preserve existing trusted finish request and cancellation retry. Architecture: user gesture/settings -> local audio controller; current public study/arena state -> presentation; completion button -> existing trusted host request. Steps: (1) implement local audio and settings, (2) implement phase/summary presentation and reduced-motion handling, (3) connect existing lifecycle and disposal, (4) verify audio with simulated context and actual game entry with synthetic host, (5) document limitations. P08 is not a premium rigged-art release; actual speaker, visual/device and installed-host validation remain open. No CI.

### P08 continuation: procedural art and render efficiency

Goal: richer existing celestial appearance with predictable graphics detail and smoother locomotion, without external assets or gameplay changes. Before: identical armor and scenery detail across quality presets, abrupt locomotion amplitude transitions and multiple intermediate matrix allocations. After: tiered ornaments and inlays, procedural surface variation, render-only pose blending, equivalent direct transform math and explicit detail/particle budgets. Reuse existing WebGL engine, palette, camera, settings and study panel rather than introduce a new engine or art style. General logic: public game state -> render-only pose blend -> existing character renderer; quality -> resolution/detail budget -> scenery and characters; transform parameters -> equivalent direct matrix. Specific: reduced motion bypasses blending, retain camera occlusion groups and all essential indicators, preserve resolution cap. Steps: (1) add pure rendering helpers, (2) adapt characters/scenery/materials, (3) optimize and compare transform math, (4) exercise all quality settings and both study modes, (5) document remaining visual and device acceptance. No CI. Premium rigged assets and measured device performance remain separate gates.

### P08 continuation: articulated character motion

Goals: give the existing procedural hero and guardian a more coherent walking silhouette and stable materials without changing gameplay. Before: rigid whole-limb sway and world-space surface grain. After: reusable looping walk keyframes, smooth interpolation, distinct nested knees and elbows, idle motion and object-local grain on character surfaces. Existing art direction, WebGL engine, quality menu, accessibility and Study Standard presentation retained. Cause: lower limb pieces previously shared a single parent and world-coordinate materials could slide across moving surfaces. Solution: composable rigid joint hierarchy and local surface varying; preserve existing game-controlled magical action timing. Architecture: arena simulation time + blended locomotion state -> keyframe sampler -> parent/child transforms -> existing renderer; local mesh coordinates -> material shader. Steps: (1) implement pose sampler and joint helper; (2) attach hero and guardian lower limbs; (3) adapt surface coordinates; (4) verify loop, matrix and frozen-time behavior; (5) exercise actual entry and graphics presets, record evidence. No external dependency/CI. Imported skinned character models and authored art assets remain a separate deliverable, not simulated by declaring these rigid pieces a professional rig.

### P08 continuation: source-authored asset registry and explicit binary-asset dependency

Goal: replace selected generic primitives with original hard-surface geometry using the current offline-compatible source import. Before: spherical/faceted armor primitives and open-ended pillar geometry. After: eight named, validated, closed beveled-profile meshes integrated into the existing rigid joint hierarchy and temple scene. Reuse the current celestial palette, renderer, lighting, animation, quality and study UI; no new design or engine. Specific cause: Offline main f8470419e91853efd87dafd30728ab43013f43a5 explicitly sets Session Game binaryAssets to false in src/engine/gameIdePolicy.ts, and folder import filters allowed source paths. Solution for this increment: small original source profiles and deterministic mesh validation, not binary-in-source workarounds.

```mermaid
flowchart LR
 A[Original source profiles] --> B[Closed mesh builder]
 B --> C[Geometry validation]
 C --> D[Existing GPU mesh registry]
 E[Existing joint and scene transforms] --> D
 D --> F[WebGL renderer]
```

Steps: (1) verify host policy; (2) author compact profile catalog; (3) build and validate finite closed meshes; (4) integrate selected rigid pieces; (5) verify all graphics presets and current study modes; (6) document boundaries. No grading or gameplay change. The next substantive premium milestone requires separate owner authorization to change the Offline asset policy, implement validated category-scoped binary import/storage/transfer/runtime handling and offline export, and select original or appropriately licensed skinned assets with authored animations and textures. Preserve isolation, quotas, integrity, rollback and compatibility. Do not declare premium models complete from rigid profiles, or enable arbitrary remote fetch. Real installed-host and physical-device acceptance remain required before closing the release gate.
