# Crystal Arena 3D implementation roadmap

## Goals and decisions
A standalone Standard Study Multiple Select action arena, retaining the Celestial Temple visual identity and improving usability over Boss Arena. Academic grading stays with StudyVerse. Use the full-screen scene and minimal four-corner HUD: wave/wraith status top left; selected crystal letters (no count), Question and Settings top right; joystick bottom left; Dash, Blink, Select and Review & Confirm bottom right. All dialogs pause simulation. Crystals spawn and relocate within the wave-swept region. No permanently lost or duplicated answer objects. Offline native WebGL2, authored assets and GPU-conscious rendering are targets, not verified performance.

## Architecture
StudyVerse module SDK -> study contract -> authoritative arena state / fixed simulation clock -> crystal ownership, movement, future hazard and thief modules -> read-only scene snapshots and HUD. Input routes through controller actions. Renderer cannot grade or submit. Snapshot selected IDs after pausing and send once. Assets are scoped to the game directory.

## Phase 1 (implemented on feature branch)
HTML entry, metadata, public item validation, one-owner crystal store, bounded circular layout, fixed-step movement, touch/keyboard input, provisional planar layout view, four-corner HUD and paused modal flow. The existing Boss Arena is untouched. This is a functional foundation, not final 3D art. Current 2–100 option bound and provisional view are chosen for the foundation. No asset files or GPU engine yet. No tests or CI.

## Phase 2 (implemented on feature branch)
Reused the original Boss Arena rigid mesh library, celestial material array and perspective math; authored a local temple mesh library and a dedicated instanced WebGL 2 scene for the new layout. All meshes and the texture atlas are mandatory. Removed the planar renderer completely at the user's direction; no Canvas2D fallback. Context loss pauses the same simulation and restoration rebuilds the same renderer; unrecoverable graphics errors stop play. Static temple transforms are uploaded once and dynamic instances use reusable buffers. Labels remain accessible through the question dialog and neutral world overlays. Camera is fixed perspective for now; follow/orbit and ability movement are Phase 3. Initial backing resolution capped at 2 million pixels. No benchmarks or runtime verification.

## Phase 3 (implemented on feature branch)
Composed movement and mobility controller: normalized analog and keyboard movement, acceleration/deceleration, smooth heading, bounded Dash (3-second cooldown) and Blink (8-second cooldown), simulation-time protection flag for upcoming hazards. Rigid articulated travel-driven poses, lightweight ring effects and three perspective camera modes. Camera settings and reduced motion are session-local. Ability cooldown rings and numeric countdowns remain in the bottom-right HUD; selected crystal letters and all four corner positions remain unchanged. No alternate renderer. Motion is a first-pass rigid pose system, not skeletal animation; hazard protection will be consumed in Phase 5. No tests, CI or runtime performance measurements.

## Phase 4 (implemented on feature branch)
Single authoritative crystal store now exposes copies rather than mutable ownership references. Contextual Select picks up, deposits, opens core management, or explicitly places a carried crystal down away from the core. Ground placement is bounded inside the energy-wave collection region, avoids the core and prefers separated positions; a 0.35-second simulation-time pickup protection prevents immediate recollection. Rendering consumes read-only interpolated ownership transitions, stable core slots, held/world labels, and neutral target rings. Top-right selected letters derive exclusively from deposited ownership. Review warns about an unselected carried crystal and freezes the authoritative selection. This phase adds voluntary drop as a necessary complement to withdrawing an unwanted answer. Hazard-driven drops can use the same API; thief ownership is deferred to Phase 6. No tests, CI or runtime measurements.

## Phase 5 (implemented on feature branch)
A fixed-clock fictional hazard module creates warned expanding energy waves covering the designated crystal region and bounded magical fireball effects. A shared recovery controller uses the existing safe crystal-drop API, grants one second of protection, and briefly interrupts avatar movement. Deposited answers are not changed by hazards. Dash/Blink protection is consumed by the recovery controller. Compact top-left wave status and meter, guardian warning effects, instanced magical rings and fireball meshes use the native 3D path; reduced motion limits trails. Initial balancing uses 6-second wave and 3-second fireball intervals, .85/.65-second warnings, 2.2-second wave sweep and .18-second movement recovery. Timers use simulation time only. The first wave warning begins after 2 seconds and the first orb warning after 3 seconds. No health failure, automatic grading or alternate renderer. The wraith remains Phase 6. No tests, CI, runtime measurements or gameplay balancing verification.

## Remaining phases
6. Rift Wraith: 8 seconds active / 8 seconds absent, relocates crystals inside the region, drops carried crystal on magical impact, safe despawn; proposed core theft remains subject to balance.
7. Detailed assets, materials, lighting and shadows.
8. Animated character/effect presentation and optional offline audio.
9. Responsive HUD refinements, accessibility and settings.
10. GPU batching, authored LOD, adaptive resolution, resource lifecycle and diagnostics.
11. Host integration review, independent packaging and user documentation.

## Invariants / causes and solutions
Single authoritative ownership prevents duplicate selection; safe bounded positions prevent lost crystals; pause before review prevents concurrent theft; single submission guard prevents accidental replay; fixed simulation steps prevent render-rate-dependent timers; local files prevent external dependencies. No gameplay status exposes filenames. No new host-level workflow is planned; host manual remains unchanged unless workflow changes.
