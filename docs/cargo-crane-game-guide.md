# Cargo Crane — local matching game

## Goals and decisions
Create an immersive top-down, arcade gantry-crane matching game that adapts Car Parking's full-viewport dark-blue overlays and Maze Quest's map, movement and explicit destination confirmation. Use the existing Offline Vanilla JS framework entry, not the Multiple Choice-only HTML/portable SDK. No answer key, network dependency, account binding, publication metadata, evaluator modification or automatic grading is included.

## Before and after
| Before | After |
| --- | --- |
| Study Standard matches labels using its standard UI | Optional Cargo Crane module transports each term to a matching bay |
| Existing immersive examples target Multiple Choice | This local framework module targets Matching |
| Existing trusted evaluator | Unchanged; receives one matching_pairs response |

## General and specific logic
Shuffle left and right entries independently; retain stable IDs. Generate a yard with separate pickup and delivery rows, a crossing lane and obstacles. Extra right entries become distractor bays. Move one grid tile at a time with a following camera. Grab while aligned above a container; release only in an unoccupied bay or its own pickup cell. A bay highlight means occupied or tracked, never correct. Re-grab delivered cargo to correct a proposed pair. A moving forklift crossing resets only the carried cargo and crane, not previously delivered cargo or academic progress. Freeze motion in the information dialog or hidden document. Require every cargo delivered, no cargo held, and one explicit Submit. Only the host evaluates the pairs.

## General and specific UI
Adapt the existing visual design: full-bleed dark industrial yard, floating translucent HUD, safe-area-aware directional buttons and action buttons. Manifest lists complete labels and lets the learner highlight any bay without guessing for them. Map shows the current yard. The host session menu provides exit, feedback and next-item navigation. Grid movement is intentionally arcade-style; continuous swing, rotation and multiple hazard difficulty levels are future improvements, not implemented in this first version.

## Architecture
```
StudyVerse Offline custom module host (Matching, Vanilla JS)
  -> renderGame(ctx) -> yard model (layout, movement, occupancy, collision)
                     -> camera / HUD / manifest / map / controls
  -> ctx.submit({kind:"matching_pairs", pairs:[{left,right},...]})
  -> existing trusted evaluator -> feedback and next item
```

## Specific cause and solution
The existing portable runner and local HTML Module SDK are Multiple Choice-only. Use the documented framework entry contract with ctx.item, ctx.container and ctx.submit instead of bypassing restrictions or fabricating project owner binding. Do not import this source as an installed portable game. A future trusted host/SDK change is needed for portable distribution.

## User manual and implementation/verification steps
1. In StudyVerse Offline, open Games & IDE and use Import from GitHub.
2. Enter https://github.com/georgekarlr/studyverse-games, branch feature/cargo-crane (or the merged branch later), and select cargo-crane/source. Review files before running.
3. Set the project name to Cargo Crane, framework to Vanilla JS and item type to Matching. Select main.js as the entry if not already selected. Save, Run, and test; install the local game only after preview works. Assign it to matching items in study setup.
4. Move via arrows/WASD or touch arrows. Space/Grab lifts a container. Move it to the chosen bay and press Release. No correct answer is revealed in the game. Re-grab to revise any placement.
5. I opens Manifest, M opens Map, R resets the yard, and Enter submits after all cargo is delivered (when not focused on a button). Use the host session menu for exit. Reset does not submit an answer.
6. Run node --test cargo-crane/tests/yard.test.mjs from the repository root. Test preview in portrait, landscape and desktop with several pair counts, distractors, long labels, touch hold, keyboard, collision, reset, modal pause, one complete submission, and host feedback.
7. Confirm correct and incorrect sample submissions are graded by StudyVerse, not by the module. Check offline use after the project has been saved locally.

## Rollback
Remove the optional local module or revert this isolated branch/commit. Existing games and Offline application files are untouched. The application-wide manual already describes local matching modules and GitHub importing; this module-specific guide adds the new controls.
