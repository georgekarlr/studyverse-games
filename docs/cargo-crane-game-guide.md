# Cargo Crane — Car Parking-style Matching

## Goal and design decisions
One game mode only, no difficulty selector or difficulty levels. Match every cargo term to a delivery bay through a full-screen arcade yard. Adapt Car Parking's dark-blue design, continuous hold movement, braking and full-bay placement; retain Maze Quest's manifest/map. Use local static HTML and external JS/CSS, the same entry pattern as Car Parking. This is fictional arcade gameplay, not real-world crane operation. No answer key or self-grading.

## Before and after
| Before | After |
|---|---|
| Tile steps and framework entry | Continuous motion and local HTML Module SDK entry |
| Cell alignment | Position cargo within a bay before release; visible ready indicator |
| Framework-only matching | Matching through the companion Offline SDK bridge |
| One mode | One mode, no difficulty levels |

## General and specific logic
Randomize each side independently, retaining IDs and extra right entries as distractors. Continuous motion uses frame delta, capped speed, normalized diagonal controls, acceleration and brake; carrying cargo slows movement. Forklift collisions return only carried cargo and crane to their start; existing deliveries and academic progress remain. Modal and hidden-document pauses stop gameplay. Release checks full containment tolerance and snaps to a bay center, rejecting occupied destinations. Re-grab to revise. Submit once after all cargo is placed. The host evaluates matching IDs.

## General and specific UI
Full-bleed dark yard, cover-and-follow camera, floating translucent HUD, numbered cargo/bays, touch and keyboard arrows, Grab/Release, Brake, Reset, Submit, Manifest, Map, Exit. Green means aligned or occupied, not correct. I/M open overlays, B brakes, Space grabs/releases, R resets, Enter submits (unless focused on a button). No filenames in gameplay UI. Sample mode without SDK is ungraded.

## Architecture
```
Static HTML -> main wiring -> yard model + motion + camera + controls
                          -> manifest / map / placement state
            -> session adapter -> GameSDK.module.submitAnswer
            -> Offline local HTML SDK -> matching_pairs evaluator
```

## Specific cause and solution
Car Parking's HTML SDK originally supported Multiple Choice only. The merged Offline main branch adds complete validated Matching proposals and preserves Multiple Choice. Online installed portable/SDK release support is separate, not changed. No owner metadata is fabricated.

## Implementation and user manual
1. Use the updated StudyVerse Offline production build containing the Matching SDK compatibility changes.
2. Games & IDE -> Import from GitHub -> georgekarlr/studyverse-games, branch stage-1 (default), folder cargo-crane/source.
3. Set Cargo Crane, Vanilla JS, Matching; HTML entry is automatically detected. Save, Run, then install and assign matching items.
4. Manifest lists all labels. Track any bay. Hold arrows/WASD to move, align above cargo and Grab, transport it to a bay, Brake and Release. Re-grab any delivered cargo to revise. Reset only restarts the yard.
5. Submit the complete shipment to StudyVerse for grading. Exit returns to Study Standard.
6. Run node --test cargo-crane/tests/yard.test.mjs. Verify browser preview with the updated Offline build: keyboard/touch, portrait/landscape, full containment, extra bays, long labels, collision, modal pause, one submission and exit. Regression test Car Parking Multiple Choice.
7. Rollback by removing the local game or reverting the scoped commits. Existing games are not modified.

Continuous arcade movement is implemented; cargo rotation/swing are not. Full browser verification is required before merging.

## 2D yard readability and UX update

The yard now displays only short identifiers (C1, C2, Bay1, Bay2, etc.). Full academic terms remain in the Manifest, where each identifier is listed with its full text and current delivery state. Tap a destination in Manifest to track it; a gold direction indicator points toward the selected bay without validating correctness. The new high-contrast 2D yard uses distinct container colors, striped crossing lanes, crane alignment feedback, delivered progress, and a graphical overview map. Controls and status sit outside the moving yard so they cannot cover cargo or bays; the camera follows the crane with bounded tile sizes and centers a smaller world in a large stage. Existing keyboard and hold controls, arcade movement, collision, exact matching IDs, explicit shipment, and one-mode gameplay are unchanged. Teal/green means occupied or physically aligned, never academically correct. No source names appear in gameplay. Reimport or refresh the local game project to obtain these changes; the Offline application does not automatically replace previously imported source.
