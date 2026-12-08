# Visual design, controls and graphics

**Goal:** A visually impressive original third-person fantasy action game with professional-quality character art, not a low-detail cube or lightweight procedural presentation. All art is proposed; no assets have been created.

## Art direction

Working concept: an ancient celestial temple, towering animated crystal guardian and an original heroic explorer with an ornate magical outfit, layered fabric, luminous accents and a recognizable silhouette. Use an expressive original rig, detailed textures, purposeful lighting, atmospheric architecture and polished transitions. Aim for a cinematic style inspired by the feel of large third-person games, without recreating protected characters or copying game assets. Keep interactions and magical effects stylized, age-appropriate and non-graphic.

| Asset | Target |
| --- | --- |
| Hero | Artist-created or properly licensed rigged GLB/glTF model; idle, walk, run, dodge, ability, recovery and victory animations; smooth blending |
| Guardian | Original large fantasy model with articulated joints, animated magical phases, clear readable visual cues and recovery animation |
| Arena | Original modular temple geometry, stone materials, environmental props, atmospheric depth and boundaries |
| Materials | PBR albedo/normal/roughness-metallic textures, authored emissive accents |
| Effects | Particles, glow, bloom, animated shields and controlled camera transitions; reduced-motion alternative |
| Sound | Licensed or original local ambience, interface cues and fantasy effects; volume/mute controls |

Asset licenses, author, origin, redistribution and modifications must be documented before inclusion. Do not assume access to commercial game assets. Build high-quality source art first, then export measured runtime variants. No final art may depend on an online service.

## General UI design

Reuse StudyVerse HoloSpace for launch configuration, host confirmations, grading/result panels, storage notices and error recovery. Create a distinct cinematic arena HUD in the game itself, using accessible text and consistent state colors; never show source filenames. Use existing app-wide fullscreen and immersive host integration when available. Respect device orientation and safe-area/system bars rather than attempting to suppress OS controls. Avoid browser gesture conflicts and selection only on interactive gameplay surfaces; study text remains selectable and scrollable.

### Proposed layout

```text
┌──────────────────────────────────────────────────┐
│ Hero health       Guardian health / protection   │
│ Power             Original progress / mastery    │
│                   Charge  [●][●][○]     Menu     │
│                                                  │
│                  3D world                       │
│             Hero and magical guardian            │
│                                                  │
│ Move joystick             Camera / Attack combo │
└──────────────────────────────────────────────────┘
```

Portrait: compress and wrap top HUD, place move and action controls below the scene where appropriate, adapt modal scrolling to short viewports. Landscape: keep controls in corners with a wider arena view; camera drag on unused space. Never crop question text or obstruct system exit gestures. No orientation lock. Resize the active renderer without remounting the study session.

## Specific screens and controls

- Launch configuration: victory requirement (Completion/Mastery), repeat preference where allowed, feedback option inherited from StudyVerse, graphics quality, relaxed health drain and control hints. Explain immediate-feedback requirement and timer behavior. Mastery repeat control is fixed on with explanatory text.
- Loading: verified installed asset readiness, actual loaded/total counts where known, indeterminate decode/shader phase, cancel/retry and understandable storage/unsupported-device messages. No fabricated percentages.
- HUD: current/max player health, guardian health/protection label, power, three-segment question charge, original answered/total, mastery achieved/graded total (only in immediate-feedback mode), pending repeats, pause and graphics menu. Use text/icons in addition to colors.
- Input: circular eight-direction/analog movement joystick, simultaneous independent pointer IDs for movement/camera/action, keyboard/mouse alternatives, remappable keys where feasible. Avoid accidental page scroll on gameplay controls, release input on pointercancel, blur, visibility change, modal open and disposal. Provide tap-based study access and no mandatory rapid tapping.
- Question modal: host-supplied current item only; familiar StudyVerse-style input for seven types, submit, validation, review feedback, and continue. Large targets, keyboard focus, screen-reader labels, no time pressure from game health. Correct-answer visibility follows host setting; no option highlights when disabled. Host/menu pause handshake must cover all modal paths.
- Results: distinguish victory/normal finish/timeout, show grade and study progress from trusted host, first-pass perfect bonus if earned, repeat review options if applicable, save/retry, return to library. No misleading claims of mastery.

## Rendering strategy and graphics configuration

Use Babylon.js local engine with WebGL 2 capability detection. Select verified loader support for local GLB/glTF, skeletal animation, PBR and local textures. Use LODs, instancing for repeated props, bounded particle emitters, texture compression where supported, shadow resolution controls, render-scale caps, shader warm-up and resource disposal. On context loss pause and restore the same game/study state or offer safe fallback. Do not load large assets when StudyVerse opens; prepare only on install/launch.

| Feature | Low | Medium | High | Ultra |
| --- | --- | --- | --- | --- |
| Render scale (starting point) | 60% | 80% | 100% | 100% |
| Texture variants | Reduced | Medium | High | Highest verified |
| Dynamic shadows | Off/baked | Reduced | High | Highest bounded |
| Postprocessing | Minimal | Selective | Bloom and tone mapping | Higher-quality supported effects |
| Particles/LOD | Reduced | Medium | High | Highest bounded |
| Motion | User preference at every level | Same | Same | Same |

Suggested targets, not promises: aim for stable 30 fps on a selected mid-range mobile test device at an appropriate profile and 60 fps on selected capable desktop hardware. Establish exact asset size, texture memory, draw-call, load-time and thermal budgets after profiling the vertical slice on named devices. Preserve quality options instead of imposing one artificial lightweight asset cap; never bypass host safety limits or silently allocate unbounded memory. See [verification](VERIFICATION_PLAN.md).

### Current procedural camera and animation changes

Start with the character in a clear lane; use the existing third-person orbit camera with adjusted framing, offset perimeter pillars, and suppress obstructing column groups in the camera sightline. Preserve the circular movement control and separate camera drag. Replace the Dodge control with unrestricted movement, and show Attack with a three-stage combo indicator. Existing HUD style and question overlay are retained. Render stylized swing trails, guardian walking poses, luminous orb warnings and floor markers for magical ground effects. Final premium model animations remain a separate milestone.

Keyboard refinement: show a compact desktop-only hint for WASD/arrows (movement), Space/F (Attack) and Q/E (camera). Keep the existing touch layout and native keyboard accessibility of focused buttons and study fields. Canvas and Attack expose accessible keyboard guidance. No new theme or visual redesign.

### Standard study panel

Adapt the Offline Standard Study card and ItemPlayer design inside the existing game overlay. Rounded Holo dark surface, type label/progress, indigo-to-sky primary action, subtle selectable rows, flashcard face, full-width short response and inline blank inputs, paired matching columns with connectors, numbered ordering with accessible arrows and drag. Keep the question and learner answer visible during host-confirmed feedback; semantic indigo/emerald/amber/rose status panels. The guest styles are scoped and self-contained; not a shared runtime React component, no inherited host theme or external fonts. Arena presentation is unaffected.

### Arena UX refinement

Use a two-meter HUD and centered objective card with a readable mode, public progress, mastery details and segmented charge. On short landscape screens arrange these in one row. Group the camera reset, Menu and variable actions in one responsive dock; retain the circular joystick. Menu pauses arena time and exposes graphics quality, relaxed mode, reduced motion, camera reset, control guide, Resume and Exit session. Show host-timer disclosure. Smooth the camera anchor without changing game input; reduced motion bypasses smoothing and decorative particles. Keep the existing Holo study panel, typography and feedback styling. Local settings persist only within the game instance.

### Celestial skill bar

Reuse the current Holo-compatible HUD, grouped right-hand dock and pause menu. Add compact touch buttons with glyph, name, key/remaining seconds and a recovery bar (rather than radial rings); Awakening displays energy percentage until ready. Show phase, difficulty, energy, active familiar count and guardian cooldown summary; hide the longer timer summary on short landscape viewports. Add local procedural blink/dash trails, barrier and shield rings, phase aura, portal-like warning rings and simple familiar geometry. Keep the Standard study panel and accessibility settings unchanged. Full rigged animation and original/licensed audio remain separate.

### Audio and completion presentation

Retain the existing game appearance and Standard Study overlay. Use a brief noninteractive phase label, soft panel entrance and limited decorative celestial rings; respect reduced motion. Add sound volume, mute and ambient toggles to the existing pause menu. At completion display the study mode and available public studied/mastered counts in a compact Holo summary with Finish & Review and Exit session. A request status explains the official host confirmation; do not display a fabricated saved result. Use original synthesized audio only, at conservative initial volume, with no external files or permissions. Premium rigged assets, recorded audio and physical-device review remain separate.

### Procedural art refinement

Preserve the existing blue/gold hero, mineral guardian and celestial temple identity. Add optional armor ornaments, layered metallic accents, inlaid floor compass motifs, pillar bases and metallic trim. Procedural mineral variation and subtle ambient lighting add surface detail without authored texture downloads. Graphics quality controls decorative complexity and particle count; essential indicators remain unchanged. Locomotion blends visually without altering the simulation. Reduced motion bypasses blending. These changes are not a professional skeletal rig or an authored texture pack.

### Articulated locomotion

Keep the hero and guardian silhouettes, armor palette and existing action animation timing. Add paired gait keyframes and nested rigid knee/elbow transforms; use small idle breathing and bob where reduced motion permits. Surface detail follows local character/prop geometry while the temple floor remains world-patterned. This is local procedural articulation rather than a skinned model or motion-captured animation. No HUD, menu, question layout or control changes.

### Original hard-surface mesh catalog

Replace selected generic primitives with custom beveled helmet, chest, shoulder and greave profiles, guardian crown and chest plate, temple plinth and crystal. Preserve existing blue/gold hero, stone/purple guardian, articulated rigid joints, scale and temple palette. Flat face normals define the low-poly hard-surface style. Source profiles are local and deterministic, not an imported skinned model, UV texture atlas or professional texture set. No HUD, controls or study interface change.
