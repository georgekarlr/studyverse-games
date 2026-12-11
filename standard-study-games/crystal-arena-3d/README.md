# Crystal Arena 3D

A self-contained Standard Study game for **Multiple Select** items with 2–100 distinct answer options. Collect the lettered crystals that represent your chosen answers, deposit them at the selection core, and explicitly confirm your selection. StudyVerse alone determines correctness and records progress.

## Import and launch

- In the Standard Study game IDE, use Import from GitHub, select the StudyVerse Games repository and branch `stage-1`, then choose the complete Crystal Arena 3D folder inside Standard Study Games.
- Alternatively extract the repository and drop the complete game folder into the IDE. Keep its root metadata, HTML, source directories and all offline assets together. Replace the old game as a complete import; the current model libraries intentionally do not accept the obsolete thief-era mesh set.
- Save using the existing module workflow. Select the game for a Multiple Select study item. Do not import repository-level development tools or documentation in place of the game folder.
- A compatible WebGL 2 device and all four graphics assets are required: two mesh libraries, the shared material array and the shared UI sprite atlas. There is no alternate renderer. A separate binary resource contains optional sound effects. No CDN, external models, installation of a game engine or build step is needed in the host. A standalone local HTTP server can serve the sample without grades; opening the HTML as a local file is not the supported standalone workflow.

## How to play

1. Read the initial paused question and its lettered options. Enter the arena when ready.
2. Approach a lettered passive golem in the purple collection region and use Attack (R). Five successful magical hits automatically collect the crystal when your hands are empty. While carrying, keep attacking; a zero-hit golem stays ready until you deposit the carried crystal and tap Attack near it. The label shows remaining hits; the targeted golem is highlighted. Attack uses a five-stage combo with a short input buffer; one crystal may be carried at a time.
3. Carry it to the central core and use Select to deposit. Its letter appears in the top-right HUD. Only deposited crystals are included in the answer.
4. Repeat for all chosen answers. To change your selection, stand near the core with empty hands, open the selected-letter strip and withdraw an answer. Open the selected-letter strip and choose Return carried crystal to reform it as a golem instead of leaving a loose crystal.
5. Open Review & Confirm to see the question and deposited answers. Confirm once when ready; StudyVerse handles the result. A carried crystal is excluded and the review warns about it.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD / arrows | Bottom-left joystick |
| Dash | Shift | Dash |
| Blink | 1 / E | Blink |
| Magical energy attack | R | Attack |
| Deposit / manage selection | F | Select |
| How to play | H | Information (ⓘ) |
| Read question | I | Question |
| Review and submit | Focus and activate Review & Confirm | Review & Confirm |

The joystick can be held while tapping Attack, Dash, Blink or Select with another finger. Dash and Blink follow the input direction or facing and have 3-second and 8-second cooldowns. Question, selected crystals, Settings and Review pause the encounter. The top-left HUD displays the central crystal wave and fireball tower countdowns; top-right shows selected letters, Question and Settings. The bottom-right contains Dash, Blink, Attack, Select and Review & Confirm. The top-right information icon opens a paused guide covering gameplay, controllers and rules.

## Magical arena

Each uncollected answer is a moving stone golem. Golems never attack; they patrol and flee from the player within the purple wave boundary, avoiding the core. Each starts with five hits remaining. The player uses a short-range magical energy pulse (3.4 arena units, 0.24–0.30-second combo intervals); the fifth hit collects the answer immediately if your hands are empty, otherwise the golem waits ready for collection. A target stays locked while in range, and an independent action pointer starts the cast immediately and one early tap may queue the next cast. The existing game meshes are reused for the animated stone constructs. The required assets are read once at startup with a progress notice; the validated GLB bytes are shared directly by vertex/index views rather than copied. The base library consolidates the former rig and temple libraries; the detail library is unchanged. The shared static UI atlas supplies control artwork. No Canvas 2D or procedural mesh fallback is used.

The central crystal emits an expanding wave every eight simulation seconds, and a stationary fireball tower launches warned magical fireballs every three seconds. An unprotected wave or fireball hit returns the avatar to START, clears movement and grants one second of recovery protection. A carried answer reforms into a five-hit golem at nearby legal ground and flees; no loose crystal is dropped. Dash and Blink provide brief protection. Deposited answers are unaffected by player recovery.

There is no thief or other attacking mobile enemy. Only the tower and central crystal create hazards. Deposited answers remain selected unless the player withdraws them. No loose pickups, health-based academic failure or automatic submission occur.

## Settings

- Graphics: Auto (default), Low, Medium, High and Ultra. Auto uses sampled active frame pacing; Low disables dynamic shadows, Medium uses a 512-square map every other rendered frame, High uses 1024-square shadows, Ultra uses 1536-square shadows. All remain native WebGL 2. Lower-detail models and resolution scaling affect visuals only.
- Camera & motion: Follow, Wide, Overhead, adjustable camera distance and reduced motion.
- Interface: Compact, Standard or Large touch controls, larger reading text and optional high-contrast labels/HUD.
- Sound: original offline effects, enabled on user interaction, with toggle and volume. Audio pauses with the encounter; missing audio does not prevent study.
- Performance diagnostics: last sampled FPS estimate, optional GPU time, CPU submission time, draw calls, triangles, culling and tracked buffer/texture memory, not total device GPU memory. Refresh in Settings to see the latest sample.

Preferences are session-local. Use Settings to exit to Study Standard in hosted mode. Graphics interruption pauses the round; restoration uses the same WebGL 2 engine. If graphics cannot initialize or recover, the round status identifies the failing stage (question, offline graphics delivery, model/material validation, shader setup, shadow framebuffer or graphics operation). Error 1282 means an invalid graphics operation; 1285 means a memory allocation failure. Re-import the complete folder for missing or invalid graphics, or return to Study Standard if WebGL 2 cannot initialize. The game does not display asset filenames or raw errors. If reporting a problem, include the exact round status and any numeric graphics code.

## Integration status

The source contract, asset formats, repository packaging and documented import limits have been reviewed against the host source. This is not an end-to-end import or browser verification. No tests, CI or benchmarks were added or run; visual quality, gameplay balance and performance remain unverified on devices.
