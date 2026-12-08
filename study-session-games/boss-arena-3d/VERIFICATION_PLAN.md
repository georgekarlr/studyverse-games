# Verification and release acceptance

**Status:** Initial game source and corrective isolated browser checks executed; release acceptance remains open. See implementation progress for exact candidate and limitations. The remaining checks must be verified on the exact future release revision.

## Study policy and game-state regression matrix

| ID | Scenario | Required result |
| --- | --- | --- |
| ST01 | Two successful hits, then a third; misses/duplicate callbacks | Exactly one question at three distinct successful game hit events |
| ST02 | Invalid response, stale revision, duplicate message | No grade, reward, health change or next-item transition |
| ST03 | Correct/partial/incorrect/flashcard response | Correct bounded game effect once; completion cards do not become misses |
| ST04 | Completion with unseen or unsubmitted original item | Guardian remains protected; early finish distinguishable from victory |
| ST05 | Completion with all originals accepted and some wrong | Normal victory available under chosen optional-repeat policy |
| ST06 | Mastery with partial or incorrect item | Protected; repeated item reappears in a later pass; no duplicate queue entries |
| ST07 | Repeat finally answered correctly | Mastery updates; same renderer/arena, fresh answer UI, correct item removed from review queue |
| ST08 | All original graded items correct first try, cards reviewed | Perfect finish unlocks once; no unlock for all-card session |
| ST09 | First response wrong, later correct | Normal victory only; first-pass record immutable |
| ST10 | Answer reveal off/on | Off: no solution text, explanation or correct-option highlight in feedback; on: permitted solution only after acceptance |
| ST11 | Review at End chosen | Explicit incompatibility with immediate-reward game; no silent switch or correctness leak |
| ST12 | Seven item types, mixed queue, Paper Mode | Valid normalized responses for advertised types; unsupported combinations blocked before launch |
| ST13 | Pause/question/host modal/hidden, recovery, timeout | Game health freezes; no stuck input; trusted configured deadline remains authoritative; accepted answers preserved |
| ST14 | Finish twice, save failure then retry | At most one official completion record per accepted completion snapshot |
| ST15 | Guest requests premature victory or forged grade | Host denies study victory/forged result; confirmed early exit/finish remains possible |
| ST16 | Single remaining miss, many repeats, cap reached | No deadlock or unbounded memory; graceful finish/continuation without false mastery |
| ST17 | Existing v1 Session Games, Standard, Adventure, Independent | Existing grading, repeats, records, launch and compatibility remain unchanged |

## Asset and offline tests

- Valid GLB, rig/animation, texture and local audio packages; reject corrupt or unsupported assets, remote references, path traversal, oversized data and malformed metadata before execution.
- Install cancellation, storage quota denial, partial update failure, stale revision, uninstall/delete and backup round trip; no corrupt published revision, leaked temporary data or cross-account access.
- Run installed exact revision offline after restart. No network calls for engine/model/audio/decoder or study content. Verify app-shell readiness and game-specific readiness independently.
- Test unsupported WebGL, context loss/restoration, missing asset, decode failure and failed shader compilation; recover or offer ordinary study without losing accepted responses.
- Verify sandbox source/token/revision isolation; no private grading keys, other questions, storage or unrelated host data; no arbitrary network privileges.

## Browser, device and accessibility acceptance

Use actual named devices and browser/OS versions, not just viewport emulation. Test desktop keyboard/mouse and multitouch Android/iOS/iPad where engine support permits; no claims of universal fullscreen or system-bar hiding. Test portrait/landscape rotation while moving and while question open, viewport resize, safe-area and on-screen keyboard, touch cancellation, blur, foreground/background, fullscreen entry/exit and scrollable question panels. Verify 44 CSS-pixel recommended interactive targets, keyboard navigation, focus return, accessible labels, readable contrast, reduced motion, optional relaxed health drain and accessible study access. Test all seven input types and long prompt/answer text.

## Quality and performance evidence

Measure asset bytes by class, compressed/decoded texture memory estimates, first launch and subsequent launch times, frame-time median/p95, memory growth over repeated questions, GPU/context failures and thermal behavior during a longer session. Compare Low/Medium/High/Ultra on recorded hardware and quality settings. Proposed targets: stable 30 fps on a named mid-range phone at suitable quality; 60 fps on a named capable desktop. Select and record actual budgets in BA00/BA03; targets are not verified claims. Assess visual quality with hero/guardian animation, camera smoothness, materials, lighting, arena readability, UI and non-graphic effects. Verify every shipped model, texture and sound's redistribution license.

## Release gate

- All BA00–BA07 implementation criteria completed or explicitly deferred with scope and rationale.
- Exact game source/package revision and compatible StudyVerse host revision recorded.
- Existing host typecheck, automated tests and production build successful; no test bypass or restored retired CI without owner authorization.
- Import/install, offline opening, actual browser/session test, victory modes, repeat behavior, accessible controls and final results saving verified on selected target devices.
- Both host manuals updated for implemented behavior; game-facing help accurate. No source filenames in normal game UI.
- Record test counts, device/browser versions, asset hashes/size, measured performance, screenshots and remaining limitations. Do not call the release complete on planning or mock evidence alone.

## Manual corrective regression

`tests/study-flow.browser.mjs` exports `runStudyFlowBrowserTests()`. Run the authored modules and fixture in an opaque `allow-scripts` iframe (inline bundled scripts and styles, no native forms, no network, no real study data). The fixture checks seven item payloads, incomplete responses, flashcard flip, text Enter/IME, retry, duplicate prevention, delayed/paused host acknowledgements, feedback and real game entry in both modes with WebGL2. Its host is synthetic, not the official evaluator. `node --test tests/encounter.test.mjs tests/compatibility.test.mjs` is the manual Node regression command from this folder; no CI required. The actual imported/installed Offline workflow, official recording, physical devices and offline restart remain separate release gates.

### Arena motion manual checks

Run tests/arena-motion.test.mjs with Node 22+ or invoke runArenaMotionChecks from tests/arena-motion.checks.mjs in the isolated browser fixture. Check camera sightline geometry, free movement, bounded arena, distinct linked swing registration, guardian movement, warning effects and transient cleanup. Rerun existing study-flow fixture for all seven item types and both modes. Manually inspect initial view and camera rotation on desktop and portrait/mobile, actual joystick circular motion, animation readability and game feel; then verify the installed Offline integration. Automated geometry checks do not replace visual/device acceptance.

### Keyboard manual regression

Execute `runKeyboardChecks()` from `tests/keyboard.browser.mjs` in the isolated browser harness. Verify direction mapping for both keyboard layouts, diagonal normalization, Space/F, repeat suppression, focus on arena buttons, native Space activation, select/text editing, modifier shortcuts, Q/E, pause/resume, blur and disposal. Rerun arena motion and study-flow fixtures. Separately check physical keys in the installed IDE and real study session, including iframe focus and question transitions. No CI required.

Guardian refinement regression: verify renewed pursuit, early warning marker movement, fixed marker after warning transition, stationary-avatar effect, ordinary-movement avoidance and return to pursuit. Run the existing arena-motion, keyboard and study-flow fixtures. Manual visual/game-feel checks on the installed application remain separate from synthetic state tests.

### Study Standard presentation regression

Execute runStudyStandardDesignChecks from tests/study-standard.browser.mjs inside the opaque browser harness with both local style sheets. Confirm public progress, type label, hint toggle, selected-row computed style, answer payloads, flip/review, inline blanks, matching uniqueness and reset/lines, ordering buttons, lock/feedback/cleanup and no fabricated expected answer or explanation. Rerun study-flow, keyboard and arena-motion checks. Separately compare real installed Study Standard and Boss Arena panels visually on desktop and mobile and verify signed-in study persistence, offline export and repeat behavior.

### Arena UX manual regression

Run runArenaUxChecks from tests/arena-ux.browser.mjs, using all three game style sheets, then the existing study-design, motion, keyboard and study-flow fixtures. Verify actual-entry pause menu via P/Menu, graphics preference retention, reduced motion, camera reset and focus restoration in Completion and Mastery. Check HUD accessible meters, charge, objective, public progress and narrow-width containment. Separately perform hands-on portrait/landscape desktop/mobile visual checks, full menu and dock readability, reduced-motion experience, camera feel and real Offline session recording; do not infer FPS or commercial-quality art from DOM assertions.

### Celestial ability manual regression

Execute runSkillChecks from tests/skills.checks.mjs with the isolated game browser harness and rerun all existing fixtures. Verify simulation-time cooldowns, independent guardian timers, dash/blink bounds, no passive vitality loss, barrier/healing, study energy gate, phase and difficulty, familiar cap and cleanup, question progression with shield, skill activation/resume and pause. Separately verify physical keyboard/touch skill inputs, responsive bar, long mixed-item real Offline sessions, summoned creature visual warnings and balance in all four presets, audio/art acceptance and actual official recording. No CI required. Existing Node encounter test now also asserts no passive vitality drain; run separately when Node environment is available.

### Audio and completion regression

Run runPresentationChecks from tests/presentation.browser.mjs in the isolated browser harness and rerun the existing fixtures. Verify lazy audio context, mute/volume/ambient settings, pause/resume/dispose, unsupported audio fallback, phase labels, public completion data and request status. The expanded study-flow fixture exercises actual entry settings and completion confirmation in both modes with a synthetic host. Separately verify trusted user gesture audio unlock, physical speaker output, visibility/host pause behavior, visual transitions, actual official review/recording and device performance in installed Offline. No CI required.

### Procedural art and render regression

Run runArenaArtChecks from tests/arena-art.checks.mjs to compare expanded transform math against the original composition, test render-only movement blend and quality budgets. Run the actual game-entry study-flow fixture in Completion and Mastery. Exercise createScene.render on all four graphics presets and both reduced-motion settings and check gl.getError. Separately verify visual quality, actual FPS, thermal/device behavior, camera visibility during play, physical input and official installed-host acceptance; do not infer performance improvement from operation-count reductions or a headless rendering pass. No CI required.

### Articulated locomotion regression

Run runRigChecks from tests/arena-rig.checks.mjs for cyclic finite keyframes, alternating gait, reduced-motion behavior, nested transform inheritance and simulation-time determinism. Run the existing actual-entry study-flow browser fixture; render idle and moving character poses in Low, Medium, High and Ultra with reduced motion on/off and check gl.getError. Visually inspect gait, limb attachment, floor contact and material stability on actual devices. Physical-device FPS, screenshot acceptance, imported asset quality and authenticated platform recording remain separate gates. No CI required.

### Source-authored mesh regression

Run runAssetChecks from tests/arena-assets.checks.mjs: verify all eight profiles, valid finite indexed geometry, closed manifold edges, bounded vertex count, invalid-profile rejection and deterministic data. Exercise direct WebGL rendering in all four presets with reduced motion on/off and idle/moving poses; check gl.getError. Run the current actual-entry study-flow fixture. Separately inspect silhouette, joint seams, actual physical-device rendering and real installed host. Binary asset integration is not covered: Session Game binaryAssets remains false in inspected Offline revision. Verify a separately authorized import/storage/export/runtime pipeline and suitable asset licenses before claiming imported rigged-model or texture readiness. No CI required.
