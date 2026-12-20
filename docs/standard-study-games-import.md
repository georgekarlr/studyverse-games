# Import a Standard Study 3D game

The games are separate Standard Study modules. Choose Car Parking 3D or Maze Quest 3D for Multiple Choice, Cargo Crane 3D for Matching, or Crystal Arena 3D for Multiple Select.

## GitHub
1. In the Standard Study game IDE, choose Import from GitHub.
2. Enter `https://github.com/georgekarlr/studyverse-games` and branch `main`.
3. Open `standard-study-games`, then choose one complete game folder.
4. Load that folder into the IDE. Retain its source and binary resources and use the existing Save Module workflow.

## Local folder or package
Extract the repository first and drop only the complete desired game folder, including its root metadata and assets directory. For a saved quota-backed asset project, use Export Package / Import Package to transfer it to another compatible StudyVerse installation. Do not double-click a package as a standalone HTML game. No CDN or external game assets are required after import.

Saved and published games keep their packaged code. To update, import the complete game again, save it and select that version in your study session. For a marketplace release, prepare the updated game, complete Live Test and publish a new version.

## StudyVerse graphics controls

When you choose a 3D game, open the graphics controls on the final step of **Configure Study Session**. During play, use the StudyVerse game menu to adjust the settings. Changes take effect when the game draws again.

- For slower devices, start at 30 FPS with dynamic resolution enabled and anti-aliasing off. The frame limit controls drawing. Movement, collision checks and study timing continue on their own schedule.
- Resolution scales the game scene within its pixel budget. Text and controls stay at screen resolution. The game’s own graphics preset still sets the base detail and resolution.
- Low and High anti-aliasing smooth visible edges using an extra rendering pass. Leave it off to save GPU time and memory. Both Crystal Arena editions also accept shadow settings. Boss Arena supports contact shadows.
- The 2D games use the browser’s layout and animation tools. These 3D controls also require the WebGL renderer in Maze Quest 3D.

## In-game graphics
Open Question and expand Graphics settings (Parking), Manifest or Map and expand Graphics settings (Cargo), Q&A (Maze), or Settings (Crystal Arena). Choose Auto, Low, Medium, High or Ultra. Resume play to apply changes. Graphics diagnostics are estimates from the last rendered frames; GPU time is unavailable on devices without the timing extension. Parking, Cargo and Crystal Arena require the updated shared Guest SDK, native WebGL 2 and their four required graphics assets, with no alternate renderer. Maze retains its original procedural/software fallback. Crystal Arena's original audio resource is optional. If Crystal Arena cannot initialize graphics, return to Study Standard. In-game presets apply to the current game instance. StudyVerse manages the platform preferences separately.

## Compatibility status
The repository contents and host source contracts were reviewed. No end-to-end import, runtime or performance verification has been performed. Crystal Arena opens its paused question before gameplay; see its folder guide for controls and selection rules.
