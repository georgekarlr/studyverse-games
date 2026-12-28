# PlayCanvas games in StudyVerse Offline

Install each edition as a separate local game. Existing installations keep their own graphics and saves. These copies use PlayCanvas and JavaScript with local models, animation and artwork. They require no game WebAssembly modules.

## Choose your game

| Game and import folder | StudyVerse category | Session setup |
| --- | --- | --- |
| [Boss Arena 3D – PlayCanvas](../study-session-games/boss-arena-3d-playcanvas) | Study Session Games | Completion or Mastery with Check After Answering |
| [Breakwater Rush 3D](../study-session-games/breakwater-rush-3d-playcanvas) | Study Session Games | Completion or Mastery with Check After Answering |
| [Crystal Arena 3D – PlayCanvas](../standard-study-games/crystal-arena-3d-playcanvas) | Standard Study Games | Multiple Select |
| [Crystal Arena 3D Session – PlayCanvas](../study-session-games/crystal-arena-3d-playcanvas) | Study Session Games | Standard, Completion or Mastery |
| [Crystal Boss Arena 3D – PlayCanvas](../study-session-games/crystal-boss-arena-3d-playcanvas) | Study Session Games | Completion or Mastery with Check After Answering |

## Install and play

1. While connected, open **Games** in StudyVerse Offline and select the category in the table.
2. Create a new local project and choose **Import from GitHub**. Enter [StudyVerse Games](https://github.com/georgekarlr/studyverse-games) and select **main**. For a preview branch, follow the game-specific guide below.
3. Select the complete folder linked above. The two Crystal Arena folders share the same final name, so check the parent category. Save as a separate game and let StudyVerse prepare the PlayCanvas package and offline assets.
4. Choose **Breakwater Rush 3D** or the corresponding arena title ending in **PlayCanvas** when configuring study. Start with automatic graphics.

## How to play

**Breakwater Rush 3D** — Clear five obstacles in one run to unlock a question. After feedback, start the next shuffled course. See the [installation, course and controls guide](breakwater-rush-3d.md).

**Boss Arena** — Move with the stick, WASD or arrows. Use Attack, Space or F to strike. Watch the guardian's warnings, dodge its attacks and answer questions to progress. The camera menu offers Crystal follow, classic follow and other views. Use **Display → Frame stability by action** to inspect slow frames around skills, blink and summons.

**Crystal Arena, Standard** — Use the stick, WASD or arrows to approach a golem. Use Attack or R to land five hits and select its crystal. Open the selected crystals to review the answers and confirm submission. Use StudyVerse's own exit control if the in-game exit option is unavailable.

**Crystal Arena, Session** — Open the question, gather the matching crystals and follow the prompts for the active item type. Use the marked holders when shown. Interact with the central energy crystal to check your response or finish the session when eligible.

**Crystal Boss Arena** — See the [duel controls and study guide](crystal-boss-arena-playcanvas.md).

## Graphics and recovery

Graphics use WebGPU or WebGL 2 depending on the device. For slower devices try 30 FPS, lower resolution and shadows off. Anti-aliasing increases the number of rendered pixels up to each game's limit. Study text stays at screen resolution. Materials and lighting can look different from the original editions.

The three new arenas show CPU submission and frame timing in their graphics or display panels. GPU timing is unavailable in these editions. On a graphics interruption, allow the game to recover. If the recovery message persists, reopen the game with graphics acceleration enabled.
