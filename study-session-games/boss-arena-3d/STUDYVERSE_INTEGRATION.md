# StudyVerse integration plan

**Status:** Proposed host enhancement; no host source changed by this folder.  
**Inspected baseline:** [studyverse-offline 4fd2ef1](https://github.com/georgekarlr/studyverse-offline/commit/4fd2ef1184623341c51e3dcb1e015404b4a058c3). Recheck exact current main before implementing.

## Existing capabilities and blockers

- [Session framework policy](https://github.com/georgekarlr/studyverse-offline/blob/4fd2ef1184623341c51e3dcb1e015404b4a058c3/src/engine/runtime/sessionFrameworkPolicy.ts) offers vanilla, React, Canvas 2D and Web Components. Vanilla uses a persistent renderSession(ctx) entry. [Source validation](https://github.com/georgekarlr/studyverse-offline/blob/4fd2ef1184623341c51e3dcb1e015404b4a058c3/src/engine/runtime/sessionSourceValidation.ts) permits one local engine configuration with vanilla; [launch view](https://github.com/georgekarlr/studyverse-offline/blob/4fd2ef1184623341c51e3dcb1e015404b4a058c3/src/components/player/SessionGamePracticeView.tsx) prepares local engine bundles for editable source. Reuse these routes and verify Babylon rendering, glTF loader availability and sandbox behavior rather than invent a second engine framework. This is source inspection, not a successful GPU test.
- [Session eligibility](https://github.com/georgekarlr/studyverse-offline/blob/4fd2ef1184623341c51e3dcb1e015404b4a058c3/src/engine/runtime/sessionEligibility.ts) rejects asset-bearing Session Games and Paper Mode. Source file policy is JS/JSX, CSS and JSON, not GLB/textures/audio. Native binary support for another category does not automatically apply here.
- [Session controller](https://github.com/georgekarlr/studyverse-offline/blob/4fd2ef1184623341c51e3dcb1e015404b4a058c3/src/engine/runtime/sessionController.ts) owns fixed original queue, revision-bound response acceptance, evaluator, deadline and feedback. Current guest state includes only current public item, answer, progress and permitted feedback; current protocol v1 has no mastery scheduler or protected-victory authorization.
- Current Repeat Incorrect option starts a new SessionGameRound after saving the previous round; that remounts the game. Boss Arena needs a negotiated in-session policy to preserve world state.
- Current Show Correct Answer option is already applied to host feedback projection. Keep it; correctness-only output must not contain the expected answer, explanation or detailed solution highlights.

## Proposed capability/configuration

Add a declarative, bounded, versioned game capability/configuration schema that distinguishes ordinary v1 Session Games from this opt-in continuous mastery encounter. Validate at source authoring, compile/import, installation, backup restoration and launch. Do not globally change old session semantics or accept arbitrary guest configuration code. Proposed fields (names provisional): inSessionReview, victoryMode (completion/mastery), requiresImmediateFeedback, hitsPerQuestion (fixed 3 for first release), repeatIncorrect, graphicsPreset and relaxedGameHealth. Host owns study-related values; graphics and local game preferences may stay guest-local. The existing showCorrectAnswer flag controls feedback. Fail closed on unsupported combinations. Require one-item-at-a-time layout and explicit immediate checking for reward-dependent play.

Support all seven active item types: flashcard, multiple_choice, multiple_select, fill_blank, short_answer, matching and ordering. Build accessible input from the public item shape and normalize exactly to the existing learner answer contracts. Advertise only types that pass actual acceptance tests; do not silently omit unsupported queue items.

## General and specific logic

1. Create trusted original-item ledger keyed by host-only identity, immutable first accepted outcome and latest accepted outcome. Keep original progress distinct from number of attempts.
2. Extend controller with bounded delayed-review scheduling and one accepted response per active attempt revision. Do not let guest request arbitrary future items or fabricate correctness.
3. Project an opaque current attempt identity, revision, public item, original progress, allowed feedback and study eligibility for the selected mode. Only publish correctness-derived values when immediate grading is enabled. No private IDs, future items, answer keys or hidden correct answers.
4. Send an explicit accepted-outcome event/snapshot that distinguishes a new submission from timer ticks, navigation or reopening. Game consumes it once; timer-only updates must not reset forms or grant repeated benefits. Rejection leaves current question active.
5. Preserve world instance while changing current study item and repeat pass. Distinguish host review eligibility from guest game health and presentation. Guest proposes victory/finish; host recomputes required study completion/mastery and may reject premature victory. Do not treat untrusted in-game hit counts or animations as proof of study accuracy.
6. Normal finish and early finish are separate user-facing outcomes. Timer expiry and confirmed exit must still work even if mastery is not achieved. Host alone records official attempts with the existing trusted recorder; decide bounded repeat history representation and transactional idempotency before implementation. Preserve initial and latest results for first-pass/mastery and avoid counting replayed messages as new study attempts. Recover from save error without duplicate records.

## Security and lifecycle

Retain opaque iframe with allow-scripts only, source/origin/token/version and exact message schema gates, revision checks, size bounds and cancellation. Version negotiation must not break existing v1 games. Never add same-origin permission, arbitrary network fetch, database access, raw filesystem access or arbitrary parent messages. Local engine/assets are authorized only for the installed exact revision; recheck revision after async preparation. Guest must not persist official scores or grading keys. No independent game privileges or adventure reward receipts. Do not treat a sandbox as a guarantee of GPU availability.

```mermaid
sequenceDiagram
  participant G as Persistent game
  participant H as Trusted host controller
  participant Q as Original/repeat scheduler
  participant E as Evaluator
  G->>H: Submit current answer and revision
  H->>E: Validate and grade
  E-->>H: Trusted result
  H->>Q: Update first/latest result and review schedule
  H-->>G: Accepted outcome and permitted public feedback
  G->>H: Request next item
  H-->>G: Current public item and new revision
  G->>H: Request encounter victory
  H->>Q: Recompute victory eligibility
  H-->>G: Authorized or rejected
  H->>H: Confirm and record official completion
```

## Large offline asset integration

Implement a separately versioned, category-scoped asset package/manifest using existing validated asset infrastructure where practical. Include logical asset identifiers, media type, byte length and SHA-256, per-asset/aggregate limits, revision and license metadata; reject malformed or dangerous paths, unsupported types, corrupt data, remote glTF dependencies and unsafe archives. Support self-contained GLB, approved textures/audio and approved local decoders/loaders only. Inspect container metadata, decoded dimensions and buffer counts before allocating. Do not enable arbitrary remote URLs or use base64 source inflation to bypass limits.

Stage downloads/imports, verify hashes and sizes, commit asset revision atomically, support cancellation, quota errors and cleanup. Offer explicit required storage and installation progress. Lazy-load only on game launch, using bounded local asset handles and restricted transfer to the sandbox. Revoke URLs and dispose GPU resources on cleanup. Existing app shell cache readiness is distinct from the game asset installation state. Test installed game offline restart without network access and keep previous valid version if an update fails.

Update source/runnable import/export, catalog install/uninstall/delete, IDE diagnostics, library backup/restore and storage accounting to support the new category explicitly. Existing standard/adventure/independent behavior, account isolation and retention rules must remain intact. Decide backup format version and actual measured limits before raising any cap. Large optional asset packs may need a separate explicit backup flow; do not silently omit them. No host change is authorized by this document alone.

## User workflow and compatibility

Use existing Configure Study Session UI with game-specific validated options and compatibility explanations. Include only a supported installed revision; never mark the game ready if assets or capabilities are missing. Reuse host menu/fullscreen and confirm/save paths. Update both user manuals only once behavior is implemented. Preserve retired GitHub CI and empty application roadmap files; use existing npm checks and explicitly agreed release verification. See [implementation](IMPLEMENTATION_PLAN.md) and [verification](VERIFICATION_PLAN.md).
