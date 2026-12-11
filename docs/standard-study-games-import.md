# Import a Standard Study 3D game

The games are separate Standard Study modules. Choose Car Parking 3D or Maze Quest 3D for Multiple Choice, Cargo Crane 3D for Matching, or Crystal Arena 3D for Multiple Select.

## GitHub
1. In the Standard Study game IDE, choose Import from GitHub.
2. Enter `https://github.com/georgekarlr/studyverse-games` and branch `stage-1`.
3. Open `standard-study-games`, then choose one complete game folder.
4. Load that folder into the IDE. Retain its source and binary resources and use the existing Save Module workflow.

## Local folder or package
Extract the repository first and drop only the complete desired game folder, including its root metadata and assets directory. For a saved quota-backed asset project, use Export Package / Import Package to transfer it to another compatible StudyVerse installation. Do not double-click a package as a standalone HTML game. No CDN or external game assets are required after import.

## Graphics
Open Question and expand Graphics settings (Parking), Manifest or Map and expand Graphics settings (Cargo), Q&A (Maze), or Settings (Crystal Arena). Choose Auto, Low, Medium, High or Ultra. Resume play to apply changes. Graphics diagnostics are estimates from the last rendered frames; GPU time is unavailable on devices without the timing extension. Parking, Cargo and Crystal Arena require the updated shared Guest SDK, native WebGL 2 and their four required graphics assets, with no alternate renderer. Maze retains its original procedural/software fallback. Crystal Arena's original audio resource is optional. If Crystal Arena cannot initialize graphics, return to Study Standard. Preferences apply to the current game instance only.

## Compatibility status
The repository contents and host source contracts were reviewed. No end-to-end import, runtime or performance verification has been performed. The 2D games are unchanged. Crystal Arena opens its paused question before gameplay; see its folder guide for controls and selection rules.
