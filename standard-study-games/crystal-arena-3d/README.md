# Crystal Arena 3D

A self-contained Standard Study game for **Multiple Select** items with 2–100 distinct answer options. Collect the lettered crystals that represent your chosen answers through five-hit automatic deposits, then review and explicitly submit your selection. StudyVerse alone determines correctness and records progress.

## Import and launch

- In the Standard Study game IDE, use Import from GitHub, select the StudyVerse Games repository and branch `stage-1`, then choose the complete Crystal Arena 3D folder inside Standard Study Games.
- Alternatively extract the repository and drop the complete game folder into the IDE. Keep its root metadata, HTML, source directories and all offline assets together. Replace the old game as a complete import; the current model libraries intentionally do not accept the obsolete thief-era mesh set.
- Save using the existing module workflow. Select the game for a Multiple Select study item. Do not import repository-level development tools or documentation in place of the game folder.
- A compatible WebGL 2 device and all four graphics assets are required: two mesh libraries, the shared material array and the shared UI sprite atlas. There is no alternate renderer. A separate binary resource contains optional sound effects. No CDN, external models, installation of a game engine or build step is needed in the host. Use the updated StudyVerse IDE Live Test for sample questions without grades. The shared Guest SDK is required; raw source files served without the SDK are not supported.

## How to play

1. Read the initial paused question and its lettered options. Enter the arena when ready.
2. Approach a lettered passive golem in the purple collection region and use Attack (R). Five successful magical hits automatically deposit its crystal at CORE and select that answer. The label shows remaining hits and the targeted golem is highlighted.
3. Repeat for all chosen answers. The top-right read-only summary shows the selected letters. Avoid hazards to keep deposited answers. There is no manual removal.
4. Open Review & Submit to see the question and deposited answers. Continue playing to add more, or submit once when ready. StudyVerse handles grading.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD / arrows | Bottom-left joystick |
| Dash | Shift | Dash |
| Blink | 1 / E | Blink |
| Magical energy attack | R | Attack |
| How to play | H | Information (ⓘ) |
| Read question | I | Question |
| Review and submit | Focus and activate Review & Submit | Review & Submit |

The joystick can be held while tapping Attack, Dash or Blink with another finger. Dash and Blink follow the input direction or facing and have 3-second and 8-second cooldowns. Question, Information, Settings and Review pause the encounter. The top-left HUD displays the central crystal wave and fireball tower countdowns; top-right shows selected letters, Question and Settings. The bottom-right contains Dash, Blink, Attack and Review & Submit. The top-right information icon opens a paused guide covering gameplay, controllers and rules.

## Magical arena

Each uncollected answer is a moving stone golem. Golems never attack; they patrol and flee from the player within the purple wave boundary, avoiding the core. Each starts with five hits remaining. The player uses a short-range magical energy pulse (3.4 arena units, 0.24–0.30-second combo intervals); the fifth hit automatically deposits and selects the answer. A target stays locked while in range, and an independent action pointer starts the cast immediately and one early tap may queue the next cast. The existing game meshes are reused for the animated stone constructs. The required assets are read once at startup with a progress notice; the validated GLB bytes are shared directly by vertex/index views rather than copied. The base library consolidates the former rig and temple libraries; the detail library is unchanged. The shared static UI atlas supplies control artwork. No Canvas 2D or procedural mesh fallback is used.

The central crystal emits an expanding wave every eight simulation seconds, and a stationary fireball tower launches warned magical fireballs every three seconds. An unprotected wave or fireball hit returns the avatar to START, clears movement and grants one second of recovery protection. Dash and Blink provide brief protection. All deposited crystals are removed from CORE and reform as five-hit golems at their original spawn slots. The selected-letter HUD clears immediately. Uncollected golems retain their remaining hits; queued attacks and stale attack notifications are cleared.

There is no thief or other attacking mobile enemy. Only the tower and central crystal create hazards. Deposited answers remain selected until submission or an unprotected hazard hit. No loose pickups, health-based academic failure or automatic submission occur.

## Settings

- Graphics: Auto (default), Low, Medium, High and Ultra. Auto uses sampled active frame pacing; Low disables dynamic shadows, Medium uses a 512-square map every other rendered frame, High uses 1024-square shadows, Ultra uses 1536-square shadows. All remain native WebGL 2. Lower-detail models and resolution scaling affect visuals only.
- Camera & motion: Follow, Wide, Overhead, adjustable camera distance and reduced motion.
- Interface: Compact, Standard or Large touch controls, larger reading text and optional high-contrast labels/HUD.
- Sound: original offline effects, enabled on user interaction, with toggle and volume. Audio pauses with the encounter; missing audio does not prevent study.
- Performance diagnostics: last sampled FPS estimate, optional GPU time, CPU submission time, draw calls, triangles, culling and tracked buffer/texture memory, not total device GPU memory. Refresh in Settings to see the latest sample.

Preferences are session-local. Use Settings to exit to Study Standard in hosted mode. Graphics interruption pauses the round; restoration uses the same WebGL 2 engine. If graphics cannot initialize or recover, the round status identifies the failing stage (question, offline graphics delivery, model/material validation, shader setup, shadow framebuffer or graphics operation). Error 1282 means an invalid graphics operation; 1285 means a memory allocation failure. Re-import the complete folder for missing or invalid graphics, or return to Study Standard if WebGL 2 cannot initialize. The game does not display asset filenames or raw errors. If reporting a problem, include the exact round status and any numeric graphics code.

## Integration status

The source contract, asset formats, repository packaging and documented import limits have been reviewed against the host source. This is not an end-to-end import or browser verification. No tests, CI or benchmarks were added or run; visual quality, gameplay balance and performance remain unverified on devices.

Runtime integration: the updated Guest SDK coordinates context recovery and graphics diagnostics. Game-owned buffers bypass duplicate encoded caching. IDE diagnostics reports partial GPU memory estimates, not actual device VRAM.

### Compatible WebGL 2 startup and final disposal
Requires the updated StudyVerse SDK. The actual game canvas attempts normal WebGL 2 initialization, then retries with antialiasing disabled and default/low-power preferences. A context creation failure is reported separately from missing browser support; neither retry provides a 2D or WebGL 1 substitute. Final game disposal releases the context lease; temporary context restoration reuses the same context and game state. Re-import the updated complete game after updating StudyVerse. No changes to game controls, questions, collision or grading.
