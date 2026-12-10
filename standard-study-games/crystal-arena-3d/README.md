# Crystal Arena 3D

A self-contained Standard Study game for **Multiple Select** items with 2–100 distinct answer options. Collect the lettered crystals that represent your chosen answers, deposit them at the selection core, and explicitly confirm your selection. StudyVerse alone determines correctness and records progress.

## Import and launch

- In the Standard Study game IDE, use Import from GitHub, select the StudyVerse Games repository and branch `stage-1`, then choose the complete Crystal Arena 3D folder inside Standard Study Games.
- Alternatively extract the repository and drop the complete game folder into the IDE. Keep its root metadata, HTML, source directories and all offline assets together.
- Save using the existing module workflow. Select the game for a Multiple Select study item. Do not import repository-level development tools or documentation in place of the game folder.
- A compatible WebGL 2 device and all four graphics assets are required. There is no alternate renderer. The fifth binary resource contains optional sound effects. No CDN, external models, installation of a game engine or build step is needed in the host. A standalone local HTTP server can serve the sample without grades; opening the HTML as a local file is not the supported standalone workflow.

## How to play

1. Read the initial paused question and its lettered options. Enter the arena when ready.
2. Move toward a chosen crystal within the purple collection region. Use Select (or F) when the crystal letter is highlighted. Select remains available while playing and tells you to move closer if no crystal is within reach. A short press grace prevents a small movement from cancelling the intended pickup.
3. Carry it to the central core and use Select to deposit. Its letter appears in the top-right HUD. Only deposited crystals are included in the answer.
4. Repeat for all chosen answers. To change your selection, stand near the core with empty hands, open the selected-letter strip and withdraw an answer. Select away from the core to place it down.
5. Open Review & Confirm to see the question and deposited answers. Confirm once when ready; StudyVerse handles the result. A carried crystal is excluded and the review warns about it.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD / arrows | Bottom-left joystick |
| Dash | Shift | Dash |
| Blink | 1 / E | Blink |
| Collect, deposit or place down | F | Select |
| Read question | I | Question |
| Review and submit | Focus and activate Review & Confirm | Review & Confirm |

Dash and Blink follow the input direction or facing and have 3-second and 8-second cooldowns. Question, selected crystals, Settings and Review pause the encounter. The top-left HUD displays the wave and Wraith state; top-right shows selected letters, Question and Settings. The bottom-right contains action controls and Review & Confirm.

## Magical arena

The wave expands across the crystal region on a 6-second simulation cycle, and the guardian generates warned magical fireballs on a 3-second cycle. A wave hit drops the carried crystal at the impact location (or nearest legal collection ground) and immediately returns the avatar to the marked START outside the wave region. The avatar returns even if not carrying a crystal. Movement input is cleared and one second of recovery protection applies. Fireball and Wraith contact retain the existing in-place drop/recovery. Dash and Blink provide brief protection. These effects do not change deposited answers or grading.

The Rift Wraith alternates eight simulation seconds active and eight hidden, starting active. It can relocate loose crystals or take a dropped crystal after a warned magical pulse. It may take a deposited crystal only when no loose or carried crystal exists. A wave can displace the Wraith and release its held crystal. Any crystal still held at disappearance is released safely. Crystals remain recoverable inside the collection region. There is no health-based failure or automatic submission.

## Settings

- Graphics: Auto (default), Low, Medium, High and Ultra. Auto uses sampled active frame pacing; Low disables dynamic shadows, Medium uses a 512-square map every other rendered frame, High uses 1024-square shadows, Ultra uses 1536-square shadows. All remain native WebGL 2. Lower-detail models and resolution scaling affect visuals only.
- Camera & motion: Follow, Wide, Overhead, adjustable camera distance and reduced motion.
- Interface: Compact, Standard or Large touch controls, larger reading text and optional high-contrast labels/HUD.
- Sound: original offline effects, enabled on user interaction, with toggle and volume. Audio pauses with the encounter; missing audio does not prevent study.
- Performance diagnostics: last sampled FPS estimate, optional GPU time, CPU submission time, draw calls, triangles, culling and tracked buffer/texture memory, not total device GPU memory. Refresh in Settings to see the latest sample.

Preferences are session-local. Use Settings to exit to Study Standard in hosted mode. Graphics interruption pauses the round; restoration uses the same WebGL 2 engine. If graphics cannot initialize or recover, the round status identifies the failing stage (question, offline graphics delivery, model/material validation, shader setup, shadow framebuffer or graphics operation). Error 1282 means an invalid graphics operation; 1285 means a memory allocation failure. Re-import the complete folder for missing or invalid graphics, or return to Study Standard if WebGL 2 cannot initialize. The game does not display asset filenames or raw errors. If reporting a problem, include the exact round status and any numeric graphics code.

## Integration status

The source contract, asset formats, repository packaging and documented import limits have been reviewed against the host source. This is not an end-to-end import or browser verification. No tests, CI or benchmarks were added or run; visual quality, gameplay balance and performance remain unverified on devices.
