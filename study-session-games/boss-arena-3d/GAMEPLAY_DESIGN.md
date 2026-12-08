# Gameplay and study progression

**Status:** Proposed, not implemented. All values are game-balance starting points and require playtesting.

## Core loop

Enter a third-person fantasy arena with an original animated guardian and hero. Navigate freely using the circular joystick or keyboard, rotate the camera separately, move around stylized magical effects, and trigger linked fictional magical swing animations. Show readable visual cues for the encounter rather than realistic injuries. Successful ability contacts register abstract hit events; no real-world combat or weapon simulation is required.

1. Begin with full game health, base power, a protected guardian and zero question charge.
2. Count distinct successful in-game hits. Missed, blocked or duplicate events do not count. After exactly three, pause game simulation and show the host-provided current item.
3. Submit a normalized response bound to that question revision. Wait for trusted acceptance. Invalid responses keep the question open; do not change any game stats or charge.
4. Show the configured feedback. Apply a game effect once per accepted outcome. Acknowledge it before resuming; do not force an answer countdown.
5. Ask the host for the next original item or eligible repeated item. Keep the same arena and character state. Resume with a fresh charge of zero.
6. When the host's study condition permits victory, remove the guardian's protection. A successful final in-game ability resolves the encounter. Perfect first-pass completion may unlock a cinematic finishing effect instead.
7. Request host completion and save official results. The host may also allow an explicitly confirmed early finish or exit; do not label those as a won encounter.

## Victory rules

| | Completion Mode | Mastery Mode |
| --- | --- | --- |
| Original items | All must be shown and accepted (proposed interpretation of "all rendered") | All must be shown and accepted |
| Full credit | Not required for protection to lift | Required for every graded item |
| Completion-only flashcards | Reviewed, not counted as correct/incorrect grades | Same |
| Repeat incorrect | Optional, default on as a proposed setting; if enabled, present at least one review opportunity before victory; remaining repeats voluntary | Mandatory delayed repeats until full credit or learner stops |
| Guardian health | Cannot reach zero until unlocked | Cannot reach zero until unlocked |
| Perfect finish | All original graded items correct on first accepted response | Same; corrected misses enable normal victory, not perfect-first-pass effect |

The host must explicitly choose semantics for Completion with optional repeats: suggested policy is offer one review pass before enabling the final encounter; allow skipping that pass with confirmation, retain misses for ordinary review. This preserves Completion's lack of a mastery requirement. Never hide a change in mode. If no graded items exist, completion cards can unlock normal victory but not a perfect-answer bonus.

## Health and power

Use independent game-only stats. Health and guardian protection must not alter study scores.

| Event | Example initial tuning (not final) |
| --- | --- |
| Valid full-credit response | Recover up to 15 health points, increase power by 10% of base, clamped at a defined maximum |
| Partial-credit response | Proportional small recovery; still a mastery miss |
| Incorrect response | Guardian recovers up to 10 health points, clamped to maximum; no learner score penalty beyond normal grading |
| Completion-only response | Small neutral progress benefit; never classified as an error |
| Active encounter time | Slow health drain only while actively playing |
| Question, pause, host modal, hidden tab | Freeze game simulation and health drain |
| Protected guardian | Clamp its game health above zero until trusted eligibility |
| Perfect first pass | Unlock one cinematic, non-graphic magical finishing effect after host eligibility |
| Player health reaches zero | Pause encounter, offer recover/assist or end; preserve accepted answers and allow continued study |

Tune caps and difficulty after observing real study sessions. Do not create pressure to rush reading or restart learning progress. Include a relaxed mode with health drain disabled and an accessible alternative way to reach question prompts if movement controls are difficult. No paid advantages, random paid rewards or leaderboard pressure.

## Queue and state

Maintain the original ordered set of question identities privately in the host. Every accepted response has a unique attempt identity. The first accepted result is immutable for perfect-first-pass eligibility; latest accepted grade determines mastery. Revisiting a question does not duplicate a reward. Initial pass visits each original item once, then missed valid graded items are scheduled in a delayed review pass. Retried questions must have fresh response UI and revisions, not saved answers. When only one item remains, allow that item again after a short neutral transition rather than deadlocking. Completion-only, full-credit, invalid and unsubmitted items are not put in a wrong-answer queue; required unsubmitted original items still prevent a normal victory.

In Mastery, a wrong or partially correct repeated response remains eligible for the next pass. Do not append duplicate entries within a pass. Continue until mastered or the learner explicitly finishes/exits/times out. Bound memory/attempt history; if a safety/resource cap is reached, offer graceful finish/continuation, never grant a false victory.

```mermaid
stateDiagram-v2
  [*] --> Loading
  Loading --> Arena
  Arena --> Question: Three registered hits
  Question --> Question: Invalid or rejected response
  Question --> Feedback: Accepted response
  Feedback --> Arena: Acknowledge and next item
  Arena --> Vulnerable: Host confirms required study complete
  Vulnerable --> Results: Encounter resolved and host confirms finish
  Arena --> Recovery: Game health exhausted
  Recovery --> Arena: Recover or assist
  Arena --> Paused: Pause or hidden
  Paused --> Arena: Resume
  Question --> Results: Host timeout or confirmed early finish
  Recovery --> Results: Confirmed early finish
  Arena --> Results: Confirmed early finish or timeout
```

Question timing and arena timing are distinct. A host deadline, if configured, remains authoritative and can finish even while the game is paused. Results distinguish victory, voluntary finish, timeout and exit. See [integration](STUDYVERSE_INTEGRATION.md) for trusted authority and [visual UI](VISUAL_UI_DESIGN.md) for controls.

### Current arena refinement

Directional movement replaces the dedicated backward-step Dodge action. The Attack action links up to three animated magical swings, each registering at most one abstract encounter event. The guardian moves within the arena and produces clearly signaled slow magical orbs and a marked ground effect. Existing question gates and host eligibility are unchanged. Clear transient effects when entering study or recovery; freeze movement and animation progression while the study interface or host pause is active. Retain Study assist in relaxed mode.

Guardian refinement: pursuit responds to the current avatar position while moving. The magical warning tracks visually before becoming a fixed marker; the orb remains non-homing after release. Existing ground warnings and recovery animations remain readable, allowing avoidance through ordinary movement. Preserve the existing study gate and accessibility behavior.

## Celestial abilities and difficulty — current implementation supersedes passive-drain rules

Passive vitality drain is removed. Existing explicitly triggered magical effects and recovery remain; no health loss from elapsed arena time. Hero cooldowns are Dash 3 s, Blink 8 s, Barrier 12 s, Heal 20 s, Awakening 60 s plus full trusted-feedback energy. Guardian base timers: orb 5, ground effect 8, step 12, shield 18, summon 25, storm 35 seconds. Difficulty presets affect only game-specific effects, cooldown interval and familiar cap; no official grading changes. Phases advance at the 70% and 40% guardian thresholds. Familiars have bounded lifetimes, simple distinct shapes/roaming and proximity cues. Awakening and guardian shield alter abstract arena meter effects but never question charge or trusted victory conditions. All new skill activity pauses during study. Existing relaxed accessibility toggle and host timer are unchanged. Values are initial balancing defaults, not validated on real devices.
