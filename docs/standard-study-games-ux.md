# Standard Study Games — UI and UX, phase 1

The three 3D games remain standalone imports. Each retains its study contract, keyboard bindings, and underlying simulation. Phase 3 adds native WebGL 2 rendering with the previous Canvas2D renderer retained as fallback. Phase 2 adds optional game-specific controls and presentation animation. The 2D games are unchanged.

## Car Parking 3D
The driving dashboard now includes a simulated speed meter, gear, readiness state and an on-screen parking guidance panel. Question opens the existing question and answer-bay dialog. The Park button identifies the bay when parking is ready. Assistance never submits automatically. Existing joystick, brake and keyboard controls remain available. Wheel mode separates steering from hold-to-drive forward/reverse pedals; it uses the same arcade input commands. View switches between chase and overhead perspectives. The vehicle wheels, steering and brake/reverse lights reflect the simulated state.

## Cargo Crane 3D
The industrial dashboard shows delivery count, current load, tracked bay and lift/lower alignment. Manifest tracking does not validate a match. Lift/Lower retains the existing cargo action and Submit is available only after all cargo has been delivered. The existing directional and keyboard controls are retained. Lift/Lower now interpolates visual cargo height, with a crane spreader and cables; cargo locations and delivery state remain authoritative immediately.

## Maze Quest 3D
The explorer interface shows the tracked gate, approximate compass bearing, corridor step count, explored-area meter and gate readiness. Question choices track a destination without submitting; Enter gate is the explicit submission action. Map and movement retain the existing rules. The explorer now interpolates each adjacent grid step with walking limbs, camera following and animated portal details; reset and collision snap to the authoritative cell.

The visuals use separate game-specific overlay styles and a small self-contained HUD adapter. No external dependencies or binary assets are required for the current presentation and renderer. No browser verification or performance claim is made. Later phases can add offline assets without changing host-owned answer validation.

## Phase 2 — realistic presentation
All animation uses existing frame loops; pause/visibility and reset handling remain in place. Reduced-motion preference snaps camera and maze/hoist interpolation. The optional wheel is a digital arcade steering control, not a realistic vehicle physics or training simulator. No changes to answer validation, collision rules, or the 2D alternatives. No automated tests, CI, browser or device verification were performed.

## Phase 3 — GPU rendering foundation
The 3D games automatically prefer a native WebGL 2 canvas underneath their original software canvas. The original canvas keeps text and fallback drawing, so study controls and labels remain usable where the host does not expose WebGL. Car Parking uses perspective projection; Cargo Crane and Maze Quest preserve their orthographic projection and north-up movement. World-space boxes share one instanced unit mesh; ground and custom polygon geometry use reusable streamed buffers. Depth testing and simple directional lighting replace software face ordering in the GPU scene. Context loss switches to software while restoration attempts to rebuild GPU resources. The current phase uses procedural geometry, not imported GLB or textures. No new settings or user action are needed. No tests, CI, browser checks or GPU benchmarks were run.
