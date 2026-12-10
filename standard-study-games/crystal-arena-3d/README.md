# Crystal Arena 3D — Phase 1 foundation

An independently importable Standard Study module for Multiple Select. Import this complete folder into the Standard Study IDE and save it with its declared HTML entry and supported type. The repository-level development tools are not required. Standalone HTML opens a sample without grading; hosted mode uses the public Module SDK.

Current foundation: a provisional planar arena view, keyboard/touch movement, one crystal per option (A–Z, AA onward), single-carried ownership, core deposit/withdrawal, selected letters only in the top-right HUD, paused question/collection/settings/review dialogs, explicit single-use Multiple Select submission. The purple collection region bounds initial spawns and drop positions. It is not yet an active wave. Dash/Blink buttons remain disabled; hazards, thief, native 3D assets, animation, camera, sound and GPU settings arrive in subsequent phases. There is no local grading.

Controls: WASD/arrows or touch joystick; F or Select to collect/deposit; I or Question to read. At the core, open selected letters to withdraw while empty-handed. Review & Confirm pauses the scene and submits only after confirmation. Settings provides exit in hosted mode. StudyVerse owns correctness, results and progress.

No tests, CI or benchmarks were added or run. Runtime import and behavior remain unverified. The current implementation supports 2–100 unique options; use Study Standard for other items. This conservative cap is a foundation design choice to bound layout and UI resources, not a host-imposed limit.
