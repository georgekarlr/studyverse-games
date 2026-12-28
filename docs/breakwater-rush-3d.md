# Breakwater Rush 3D

Answer study questions between short runs across a harbor. Reach the striped finish gate on foot or take the rescue boat. Both routes keep your submitted answers and lead back to study.

![The courier jumping from the first white stripe toward the landing diamonds on Lantern Steps](breakwater-rush-3d.png)

## Install in StudyVerse Offline

1. While connected, open **Games → Study Session Games**. Create a separate local project and select **Import from GitHub**.
2. Enter [georgekarlr/studyverse-games](https://github.com/georgekarlr/studyverse-games). During review, choose `feature/breakwater-rush-3d`. Once merged, choose `main`.
3. Import the entire [Breakwater Rush 3D folder](../study-session-games/breakwater-rush-3d-playcanvas), including its assets. Allow StudyVerse to prepare PlayCanvas and the local models.
4. Run **Live Test** with at least five items to try the full course. Save and install the game. For offline use, verify that it opens after disconnecting.
5. When configuring study, select **Breakwater Rush 3D**, **Completion** or **Mastery**, and **Check After Answering**.

## Study at the dock

Select **Study**. For a flashcard, choose **Reveal** and then **Reviewed**. Choose one or several options for choice questions. Type your short answer or fill each blank. For matching, choose a different partner for each row. For ordering, use the up and down arrows. Open the StudyVerse session menu for referenced images.

Select **Submit answer** and read the feedback. StudyVerse controls the grade, review details and when you can finish. You can take a run even after a missed answer. During the first pass, each group of ten items offers runs after items 1, 3, 5, 7 and 9. Shorter groups spread up to five runs over the available items. Later Mastery passes go directly through study.

- **Run section** starts a countdown. Choose **Go now** to skip the countdown.
- **Guided run** slows obstacle motion and shows an estimated landing marker. After two falls this becomes the first choice.
- **Take rescue boat** skips the section, even while it loads. Choose **Next question** on the dock.
- **Finish & Review** is available as soon as StudyVerse allows it. You can finish during an offered run.

## Cross the harbor

Move with **WASD**, the **arrow keys** or the on-screen stick. Hold forward and press **Space** or tap **Jump** at a white stripe. Aim for the mint diamonds. Release and press again for the next jump. Keep going until you reach the gate.

| Section | How to clear it |
| --- | --- |
| Lantern Steps | Jump across three staggered pontoons and leap once more to reach the dock. |
| Signal Boom | Watch the striped arm sweep across the deck. Jump as it approaches. |
| Crosscurrent | Let each ferry carry you sideways. Line up with the next deck before jumping. |
| Wind Locks | Watch the flags and text cues. Wait for calm air or steer against the gust. The second vent blows the other way. |
| Beacon Leap | Run straight over the mint spring pad. It launches you automatically. Land, then jump the last striped hurdle. |

A clean first run without assistance earns a gold pennant. After a splash, **Retry** restarts the section. Your course awards have no effect on grades. They last for the current game only. If StudyVerse restores a session, you return to the dock with the answers it retained.

## Controls and recovery

Press **P** or choose **Pause** to resume, retry, change controls or take the boat. Open **Controls** to swap the stick and jump button with **Left-handed**, reduce motion, enable sound cues or lower the 3D resolution. Use the StudyVerse menu for session controls and graphics presets. A local pause stops the runner. StudyVerse owns any study timer.

If graphics are interrupted, wait for the course to reload and choose **Resume**. If it remains unavailable, use **Take rescue boat** and continue studying. Check graphics acceleration before trying another run.

## For maintainers

The installable folder contains prebuilt local GLBs. The courier has seven clips. Each section has its own mesh set. A shared harbor has full and light versions. The renderer keeps the courier and scenery resident, swaps course assets at the dock and rehearses effects before a run. The fixed 60 Hz movement step is independent of the display rate. The StudyVerse SDK controls adaptive resolution and frame scheduling. The simulation stops on study screens.

- From the repository root, run `node --test tests/breakwater-rush.test.mjs` with Node 22.7+ to check model metadata, routes, hazard contact, ferry carry, retries and the study bridge.
- To edit the original art, use [the offline builder](../tools/build-breakwater.py) with Python 3 and NumPy. Run `python tools/build-breakwater.py` from the repository root. Review the generated catalog and GLBs together, rerun tests and validate the import in StudyVerse.
- After a run, open **Controls** to inspect the renderer, average FPS, frame interval percentiles, worst interval and frames over 50 ms. The rolling report holds up to 8,192 frame intervals and 256 immediate jumps. Jump timing ends at render submission. It excludes jumps buffered until a later tick and cannot measure when the pixels become visible.
- Before release, repeat a 60-second route three times per device and backend. Include a cold launch, first jump, splash, at least 30 immediate jumps and a 15-minute sustained run. Compare the first and last three minutes. Check 20 course swaps, retries and mount/dispose cycles for resource growth. Test offline launch, graphics loss, recovery, one installed result and a Live Test without history. Keep device results separate from simulation replay results.
