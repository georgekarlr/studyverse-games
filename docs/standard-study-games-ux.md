# Standard Study Games — UI and UX, phase 1

The three 3D games remain standalone imports. Each retains its current Canvas2D renderer, study contract, input bindings, and underlying simulation. The 2D games are unchanged.

## Car Parking 3D
The driving dashboard now includes a simulated speed meter, gear, readiness state and an on-screen parking guidance panel. Question opens the existing question and answer-bay dialog. The Park button identifies the bay when parking is ready. Assistance never submits automatically. Existing joystick, brake and keyboard controls remain available.

## Cargo Crane 3D
The industrial dashboard shows delivery count, current load, tracked bay and lift/lower alignment. Manifest tracking does not validate a match. Lift/Lower retains the existing cargo action and Submit is available only after all cargo has been delivered. The existing directional and keyboard controls are retained.

## Maze Quest 3D
The explorer interface shows the tracked gate, approximate compass bearing, corridor step count, explored-area meter and gate readiness. Question choices track a destination without submitting; Enter gate is the explicit submission action. Map and movement retain the existing rules.

The visuals use separate game-specific overlay styles and a small self-contained HUD adapter. No external dependencies, binary assets, GPU renderer changes, automated tests or CI workflows are included in this phase. No browser verification or performance claim is made. Later phases can add smooth presentation, new input modes, native WebGL and offline assets without changing host-owned answer validation.
