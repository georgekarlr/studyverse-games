# Crystal Arena 3D WASM

A self-contained Standard Study game for **Multiple Select** items with 2–100 distinct answer options. Collect the lettered crystals that represent your chosen answers through five-hit automatic deposits, then review and explicitly submit your selection. StudyVerse alone determines correctness and records progress.

## Import and launch

- In the Standard Study game IDE, use Import from GitHub, select the StudyVerse Games repository and branch `main`, then choose the complete Crystal Arena 3D WASM folder inside Standard Study Games.
- Alternatively extract the repository and drop the complete game folder into the IDE. Keep its root metadata, HTML, source directories and all offline assets together. Create a separate game for this edition so your existing game stays available. The packaged WebAssembly module handles camera visibility and mesh detail selection.
- Save using the existing module workflow. Select the game for a Multiple Select study item. Do not import repository-level development tools or documentation in place of the game folder.
- A compatible WebGL 2 device and the complete current offline graphics package are required: thirty logical object/effect packages containing every authored quality, layout and motion variant, the shared material array and the UI artwork. Character and effect animations are stored with their owning objects; mandatory transport pages are not separate objects. Older graphics packages cannot run this version. There is no alternate renderer or legacy graphics path. A separate binary resource contains optional sound effects. No CDN, external models, installation of a game engine or build step is needed in the host. Use the updated StudyVerse IDE Live Test for sample questions without grades. The shared Guest SDK is required; raw source files served without the SDK are not supported.

## How to play

1. Read the initial paused question and its lettered options. Enter the arena when ready.
2. Approach a lettered passive golem in the purple collection region and use Attack (R). Five successful magical hits automatically deposit its crystal at CORE and select that answer. The label shows remaining hits and the targeted golem is highlighted.
3. Repeat for all chosen answers. The top-right read-only summary shows the selected letters. Avoid hazards to keep deposited answers. There is no manual removal.
4. Tap or click the selected crystals in the top-right HUD to review the question and all deposited answers. Continue playing to add more, or submit once when ready. StudyVerse handles grading.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD / arrows | Bottom-left joystick |
| Dash | Shift | Dash |
| Blink | 1 / E | Blink |
| Magical energy attack | R | Attack |
| How to play | H | Information (ⓘ) |
| Read question | I | Question |
| Review and submit | Focus the selected crystals and press Enter or Space | Tap the selected crystals |

The joystick can be held while tapping Attack, Dash or Blink with another finger. Dash and Blink follow the input direction or facing and have 3-second and 8-second cooldowns. Question, Information, Settings and Review pause the encounter. The top-left HUD displays the central crystal wave and fireball tower countdowns; top-right shows the clickable selected letters, Question and Settings. The selected-crystal control is disabled until at least one crystal is deposited and opens a paused review dialog, never an automatic submission. The bottom-right contains only Dash, Blink and Attack. The top-right information icon opens a paused guide covering gameplay, controllers and rules.

## Magical arena

Each uncollected answer is a moving stone golem. Golems never attack; they patrol and flee from the player within the purple wave boundary, avoiding the core. Each starts with five hits remaining. The player uses a short-range magical energy pulse (3.4 arena units, 0.24–0.30-second combo intervals); the fifth hit automatically deposits and selects the answer. A target stays locked while in range, and an independent action pointer starts the cast immediately and one early tap may queue the next cast. The hero and stone golems use complete indexed object assets and offline-baked body palettes. Golems share geometry and are instanced with independent animation states. Each altar, pillar, tower, platform and decorative object has complete offline-composed geometry; only its world placement changes with the question layout. Magical effect geometry and internal motion are authored offline. The required assets are read and validated at startup with a progress notice, and object geometry is uploaded before gameplay. The shared UI atlas supplies control artwork. No procedural body hierarchy, fixed-part assembly, Canvas 2D or legacy graphics fallback is used.

The central crystal emits an expanding wave every eight simulation seconds, and a stationary fireball tower launches warned magical fireballs every three seconds. An unprotected wave or fireball hit returns the avatar to START, clears movement and grants one second of recovery protection. Dash and Blink provide brief protection. All deposited crystals are removed from CORE and reform as five-hit golems at their original spawn slots. The selected-letter HUD clears immediately. Uncollected golems retain their remaining hits; queued attacks and stale attack notifications are cleared.

There is no thief or other attacking mobile enemy. Only the tower and central crystal create hazards. Deposited answers remain selected until submission or an unprotected hazard hit. No loose pickups, health-based academic failure or automatic submission occur.

## Settings

- Graphics: Auto (default), Low, Medium, High and Ultra. With the current StudyVerse player, use the final session setup step or the game menu to set the frame limit, resolution, dynamic resolution, anti-aliasing and shadow override. The scene scales within the preset’s pixel limit while controls and labels stay at native resolution. Without platform controls, Auto uses sampled active frame pacing. By default, Low disables dynamic shadows, Medium uses a 512-square map every other rendered frame, High uses 1024-square shadows, Ultra uses 1536-square shadows. All remain native WebGL 2. Lower-detail models and resolution scaling affect visuals only.
- Camera & motion: Follow, Wide, Overhead, adjustable camera distance and reduced motion.
- Interface: Compact, Standard or Large touch controls, larger reading text and optional high-contrast labels/HUD.
- Sound: original offline effects, enabled on user interaction, with toggle and volume. Audio pauses with the encounter; missing audio does not prevent study.
- Performance diagnostics: last sampled FPS estimate, optional GPU time, CPU submission time, draw calls, triangles, culling, uploaded bytes, unchanged-upload skips, rolling p95/worst frame intervals, simulation remainder/discarded time and tracked buffer/texture memory, not total device GPU memory. Refresh in Settings to see the latest sample.

The game’s own preferences are session-local. Use Settings to exit to Study Standard in hosted mode. Graphics interruption pauses the round; restoration uses the same WebGL 2 engine. If graphics cannot initialize or recover, the round status identifies the failing stage (question, offline graphics delivery, model/material validation, shader setup, vertex/index buffer upload, instance setup, animation palette allocation/upload, shadow framebuffer or graphics operation). Error 1281 means an invalid graphics parameter; 1282 means an invalid graphics operation; 1285 means a memory allocation failure. Re-import the complete folder for missing or invalid graphics, or return to Study Standard if WebGL 2 cannot initialize. The game does not display asset filenames or raw errors. If reporting a problem, include the exact round status and any numeric graphics code.

## Integration status

The source contract, asset formats, repository packaging and documented import limits have been reviewed against the host source. This is not an end-to-end import or browser verification. Offline asset structural checks are documented in the repository's Crystal Arena asset-first architecture guide. Visual quality, actual host integration and performance remain unverified on physical devices.

Runtime integration: the updated Guest SDK coordinates context recovery and graphics diagnostics. Game-owned buffers bypass duplicate encoded caching. IDE diagnostics reports partial GPU memory estimates, not actual device VRAM.
