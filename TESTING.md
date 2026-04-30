# CPMAI Game — Testing

## How to run

One command runs everything:

    node test.js

Exits 0 on pass, non-zero on any failure with a per-test breakdown.

Flags:

    node test.js --no-ui        # skip Playwright tier (fast, no browser)
    node test.js --ui-only      # only run Playwright tier

## First-time setup

    npm install
    npx playwright install chromium

The `npm install` is needed once (creates `node_modules/`). The `playwright install`
downloads a headless Chromium (~150 MB), used by Tier 6.

If Playwright or Chromium isn't installed, `test.js` automatically **skips** the
browser tier with a clear message. The Node-only tiers still run.

## What's covered

The suite runs in six tiers. Each tier surfaces a different class of bug.

### Tier 1 — Structural data integrity
Catches: malformed scenarios, missing trap labels, invalid domains, duplicate IDs,
chapter-decision options without a `best`, etc.

Examples:
- Every SCENARIO has exactly one `correct:true` choice.
- Every non-correct choice has a `trap` field whose value exists in `TRAP_LABEL`.
- Every campaign decision has exactly one `best` option per variant.
- 60 scenarios total, 10 per domain.
- `DOMAIN_EXAM_WEIGHT` keys match `DOMAINS`, sum to 1.0.

### Tier 2 — Logic invariants (with seeded RNG)
Catches: subtle math/logic regressions in core game logic.

Examples:
- `nextBossInterval()` always returns a value in `[5, 7]`.
- `shuffleChoicesWithAnswer()` is a valid permutation; correct answer remains
  findable post-shuffle.
- `pickScenario()` weights toward the weakest domain across 5,000 trials.
- Exam-sim returns exactly `EXAM_SIM.count` (50) scenarios with no duplicates.
- Domain distribution across 200 exam-sim runs matches `DOMAIN_EXAM_WEIGHT` within
  tolerance, with the documented small-pool fill behavior.

### Tier 3 — Save/load round-trip
Catches: persistence bugs that lose data on reload.

Synthesizes a state with non-default values everywhere, calls `saveState()`,
calls `loadState()`, and asserts every field round-trips bit-for-bit. Also
verifies a corrupt JSON blob falls back gracefully without throwing.

### Tier 4 — Content bias detection
Catches: scenarios where the right answer is pattern-matchable without
understanding the methodology. **This is the tier that catches "the correct
answer is always the longest."**

- **Verbosity bias** — median ratio of correct-answer length to mean distractor
  length. If correct answers are systematically much longer, learners pass by
  picking the long one.
- **Position bias** — over 4,000 trials, each post-shuffle position should
  receive ~25% of correct-answer placements.
- **Hedge-word leakage** — words like "validate", "document", "explicit",
  "stakeholder" appearing only in correct answers and never in distractors.
- **Strawman distractors** — distractors that are <40% the length of the correct
  answer are too obviously wrong.
- **Trap-type diversity** — every domain uses ≥2 different trap types.

### Tier 5 — Source-level drift detectors
Catches: regressions in DOM-coupled behavior that's hard to unit-test.

Regex checks against `cpmai.html` source for required patterns:
- Version badge format (`vX.Y`)
- `STORAGE_KEY` value pinned to `cpmai_game_v1`
- All user-facing scenario text rendered through `escapeHTML` (XSS guard)
- Exam timer uses `setInterval` and is cleared via `clearInterval`
- Boss interval reset code present
- Viewport meta tag and minimum tap-target heights

### Tier 6 — Browser/UI (Playwright)
Catches: layout, accessibility, and interaction bugs that only manifest in a
real browser.

- Page loads with no JS/console errors.
- Version badge visible and matches `vX.Y` format.
- No horizontal overflow at 375px width (iPhone SE).
- All home-screen buttons are ≥44px tall (tap-target standard).
- Clicking "Adaptive" reveals a question with 3–5 choices.
- Keyboard `A`/`B`/`C`/`D` selects a choice and shows feedback.
- After answering, choices are disabled (no double-click).
- `localStorage` round-trips a fixture state across page reload.
- Exam-sim timer ticks, and "End exam early" stops the timer and advances to
  the report screen.
- Campaign mode opens the campaign screen.

## Pre-release workflow

Every push must follow this checklist:

1. **Bump version.** Update the version badge in `cpmai.html` (line ~202) and the
   relevant entry in this file's version-history note. Convention: bump
   `MAJOR.MINOR` on every visible change. (Discussed: see auto-memory.)
2. **Run `node test.js`.** If anything fails, fix it before pushing — even tests
   that look stale. Decide whether the test or the code is wrong, and fix that.
3. **Sanity-load the HTML** in a real browser. Tier 6 covers most of this, but
   eyeball the home screen and one scenario.
4. **Push.**

## When tests find bugs in content (not code)

**Structural bugs** — invalid trap label, missing `correct:true`, malformed shape
— are auto-fixable and should be fixed in the same change as the code that
caught them.

**Methodology bugs** — the correct answer is the wrong CPMAI answer, the domain
label is wrong for the scenario, the "why" text contradicts the methodology —
must be flagged for Bill's review with citations to the reference PDFs in this
folder. Do not silently rewrite.

**Content-quality bugs** — verbosity bias, hedge-word leakage, strawman
distractors — require an editorial pass to lengthen distractors with plausible
detail while preserving each trap. This is methodology-adjacent: a careless
rewrite can accidentally make a distractor correct, or change which CPMAI
principle the trap teaches. Treat the rewrite as a deliberate content sprint,
not an automated fix.

## Adding a new test

Add it to the appropriate tier function in `test.js` (`tierStructural`,
`tierLogic`, `tierSaveLoad`, `tierBias`, `tierDrift`, or extend `test_ui.js`).

Use the harness:

    expect(actual, expected, 'name')                  // strict deep-equal
    expectTrue(condition, 'name', 'detail-on-fail')   // truthy
    expectClose(actual, expected, tolerance, 'name')  // ± tolerance

Each tier ends with the runner adding its results to the global summary.

## When tests fail in CI but pass locally

Tier 2 logic tests use a seeded RNG (xorshift32) to be deterministic. If a
distributional test (e.g., `pickScenario` weighting) fails with a borderline
number, do not increase the trial count to "fix it" — the tolerance is set
generously. A failure means the underlying logic shifted.
