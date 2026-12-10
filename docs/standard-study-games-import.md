# Import a Standard Study 3D game

The games are separate Standard Study modules. Choose Car Parking 3D or Maze Quest 3D for Multiple Choice, or Cargo Crane 3D for Matching.

## GitHub
1. In the Standard Study game IDE, choose Import from GitHub.
2. Enter `https://github.com/georgekarlr/studyverse-games` and branch `stage-1`.
3. Open `standard-study-games`, then choose one complete game folder.
4. Load that folder into the IDE. Retain its source and binary resources and use the existing Save Module workflow.

## Local folder or package
Extract the repository first and drop only the complete desired game folder, including its root metadata and assets directory. For a saved quota-backed asset project, use Export Package / Import Package to transfer it to another compatible StudyVerse installation. Do not double-click a package as a standalone HTML game. No CDN or external game assets are required after import.

## Graphics
Open Question (Parking), Manifest or Map (Cargo), or Q&A (Maze). Choose Auto, Low, Medium, High or Ultra. Resume play to apply changes. Graphics diagnostics are estimates from the last rendered frames; GPU time is unavailable on devices without the timing extension. If the host cannot supply binary assets or GPU rendering, the game uses its original procedural or software fallback. Preferences apply to the current game instance only.

## Compatibility status
The repository contents and host source contracts were reviewed. No end-to-end import, runtime or performance verification has been performed. The 2D games are unchanged.
