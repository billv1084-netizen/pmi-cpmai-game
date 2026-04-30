#!/usr/bin/env node
/* ============================================================
   CPMAI: Signal in the Dark — Test Suite
   Single command: `node test.js`

   Five test tiers (run in order):
     1. Structural data integrity   — scenarios/bosses/campaign shape
     2. Logic invariants            — RNG-driven, deterministic via seeded RNG
     3. Save/load round-trip        — localStorage shim
     4. Content bias detection      — verbosity, position, hedge words, traps
     5. Source-level drift          — regex against cpmai.html

   Optional sixth tier (Playwright, separate file):
     6. Browser/UI tests            — `node test.js --ui` runs `test_ui.js`

   Exit 0 on full pass. Non-zero with a per-failure breakdown otherwise.
   ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

const HTML_PATH = path.join(__dirname, 'cpmai.html');
const HTML = fs.readFileSync(HTML_PATH, 'utf8');

// =============================================================
// Test harness: expect / expectTrue / section / summary
// =============================================================
const results = [];
let currentSection = null;

function section(name) {
  currentSection = name;
  process.stdout.write(`\n— ${name}\n`);
}

function record(ok, name, detail) {
  results.push({ section: currentSection, name, ok, detail });
  const tag = ok ? '\x1b[32m✓\x1b[0m' : '\x1b[31m✗\x1b[0m';
  process.stdout.write(`  ${tag} ${name}${ok ? '' : `  — ${detail}`}\n`);
}

function expect(actual, expected, name) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  record(a === e, name, `expected ${e}, got ${a}`);
}

function expectTrue(cond, name, detail) {
  record(!!cond, name, detail || 'condition was false');
}

function expectClose(actual, expected, tolerance, name) {
  const ok = Math.abs(actual - expected) <= tolerance;
  record(ok, name, `expected ${expected} ± ${tolerance}, got ${actual}`);
}

// =============================================================
// localStorage + minimal DOM shim (so cpmai.html JS evaluates)
// =============================================================
function makeShim() {
  const storage = {};
  const localStorage = {
    getItem: k => (k in storage ? storage[k] : null),
    setItem: (k, v) => { storage[k] = String(v); },
    removeItem: k => { delete storage[k]; },
    clear: () => { for (const k in storage) delete storage[k]; },
  };
  // Stub document — every getElementById returns a chainable no-op element.
  const noopEl = new Proxy(function () {}, {
    get(t, p) {
      if (p === 'classList') return { add() {}, remove() {}, contains: () => false, toggle() {} };
      if (p === 'style') return new Proxy({}, { get() { return ''; }, set() { return true; } });
      if (p === 'dataset') return new Proxy({}, { get() { return ''; }, set() { return true; } });
      if (p === 'innerHTML' || p === 'textContent' || p === 'value' || p === 'tagName' || p === 'href') return '';
      if (p === 'children' || p === 'childNodes') return [];
      if (p === 'appendChild' || p === 'removeChild' || p === 'insertBefore' || p === 'replaceChild') return () => noopEl;
      if (p === 'setAttribute' || p === 'removeAttribute') return () => {};
      if (p === 'getAttribute') return () => '';
      if (p === 'addEventListener' || p === 'removeEventListener') return () => {};
      if (p === 'click' || p === 'focus' || p === 'blur') return () => {};
      if (p === 'querySelector') return () => noopEl;
      if (p === 'querySelectorAll') return () => [];
      if (p === 'getBoundingClientRect') return () => ({ top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0 });
      if (p === Symbol.toPrimitive) return () => '';
      return () => noopEl;
    },
    set() { return true; },
    apply() { return noopEl; },
  });
  const document = new Proxy({
    getElementById: () => noopEl,
    querySelector: () => noopEl,
    querySelectorAll: () => [],
    createElement: () => noopEl,
    createTextNode: () => noopEl,
    body: noopEl,
    documentElement: noopEl,
    addEventListener: () => {},
    removeEventListener: () => {},
  }, {
    get(t, p) { return p in t ? t[p] : (() => noopEl); },
  });
  const window = new Proxy({
    document,
    localStorage,
    scrollTo: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    location: { href: '', hash: '', search: '' },
    navigator: { userAgent: 'node-test' },
    innerWidth: 1024,
    innerHeight: 768,
  }, {
    get(t, p) { return p in t ? t[p] : (() => {}); },
  });
  return { localStorage, document, window, alert: () => {}, confirm: () => true };
}

// =============================================================
// Extract <script> body from cpmai.html and load constants/funcs.
// We rewrite a couple of constructs that don't survive cleanly in
// Node (export-blob URL, FileReader, etc.) by shadowing globals
// rather than rewriting source.
// =============================================================
function extractScript(html) {
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('No <script> block found in cpmai.html');
  return m[1];
}

function loadApp(seed) {
  const shim = makeShim();
  // Build a Math that has all original methods. We can't Object.assign Math
  // because its members are non-enumerable; we create a derived object whose
  // prototype is Math, then override .random when seeded.
  const SandboxMath = Object.create(Math);
  if (seed !== undefined) {
    let s = (seed >>> 0) || 1;
    SandboxMath.random = function () {
      // xorshift32
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return (s >>> 0) / 0xFFFFFFFF;
    };
  }
  const sandbox = Object.assign({
    console,
    setInterval: () => 0,
    clearInterval: () => {},
    setTimeout: () => 0,
    clearTimeout: () => {},
    Date,
    Math: SandboxMath,
    URL: { createObjectURL: () => 'blob:test' },
    Blob: function () {},
    FileReader: function () {},
    Object, Array, String, Number, Boolean, JSON, Error, RegExp, Symbol, Promise, Set, Map,
  }, shim);
  vm.createContext(sandbox);
  // Wrap the script so we can grab references to its top-level consts/lets.
  // The script declares with const/let, which don't leak to the sandbox.
  // We append an export object that pulls everything we need out.
  const src = extractScript(HTML) + `
;__exports = {
  DOMAINS, DOMAIN_LABEL, DOMAIN_EXAM_WEIGHT, TRAP_LABEL, SCORING, EXAM_SIM,
  SCENARIOS, BOSSES, CHAPTERS, CAMPAIGN_XP, TRAP_EXPLAINERS,
  STORAGE_KEY,
  defaultState, loadState, saveState,
  pickScenario, nextBossInterval, shuffleChoicesWithAnswer, shuffle, sampleN,
  firstTryPct, overallAccuracyPct, weakestDomainLabel, domainFirstTry,
  startExamSim, examAnswer, endExam,
  state: typeof state !== 'undefined' ? state : null,
  __setState: function(s){ state = s; },
  __getState: function(){ return state; },
  __examOrder: function(){ return typeof examOrder !== 'undefined' ? examOrder : []; }
};`;
  sandbox.__exports = null;
  vm.runInContext(src, sandbox, { filename: 'cpmai.html<script>' });
  return { exports: sandbox.__exports, sandbox };
}

// =============================================================
// Tier 1 — Structural data integrity
// =============================================================
function tierStructural(app) {
  section('Tier 1: Structural data integrity');
  const {
    DOMAINS, DOMAIN_LABEL, DOMAIN_EXAM_WEIGHT, TRAP_LABEL, SCORING, EXAM_SIM,
    SCENARIOS, BOSSES, CHAPTERS,
  } = app;

  // Constants
  expect(DOMAINS.length, 6, 'DOMAINS has 6 entries (internal taxonomy)');
  expect(Object.keys(DOMAIN_LABEL).sort(), [...DOMAINS].sort(), 'DOMAIN_LABEL keys match DOMAINS');
  expect(Object.keys(DOMAIN_EXAM_WEIGHT).sort(), [...DOMAINS].sort(), 'DOMAIN_EXAM_WEIGHT keys match DOMAINS');
  const wsum = Object.values(DOMAIN_EXAM_WEIGHT).reduce((a, b) => a + b, 0);
  expectClose(wsum, 1.0, 0.001, 'DOMAIN_EXAM_WEIGHT sums to 1.0');
  expect(EXAM_SIM.count, 50, 'EXAM_SIM.count is 50');
  expect(EXAM_SIM.minutes, 90, 'EXAM_SIM.minutes is 90');
  for (const k of ['firstTry', 'afterRetry', 'wrongAttempt', 'trapPenalty', 'bossWinBonus']) {
    expectTrue(typeof SCORING[k] === 'number', `SCORING.${k} is a number`);
  }

  // SCENARIOS — count, ids, shape
  expect(SCENARIOS.length, 60, 'SCENARIOS has 60 entries');
  const seenIds = new Set();
  let sceneIssues = 0;
  for (const s of SCENARIOS) {
    if (seenIds.has(s.id)) { record(false, `Duplicate scenario id ${s.id}`, s.id); sceneIssues++; continue; }
    seenIds.add(s.id);
    if (!DOMAINS.includes(s.domain)) { record(false, `Scenario ${s.id} has invalid domain`, s.domain); sceneIssues++; }
    if (![1, 2, 3].includes(s.difficulty)) { record(false, `Scenario ${s.id} difficulty out of [1..3]`, s.difficulty); sceneIssues++; }
    if (typeof s.narr !== 'string' || !s.narr.trim()) { record(false, `Scenario ${s.id} empty narr`, ''); sceneIssues++; }
    if (typeof s.q !== 'string' || !s.q.trim()) { record(false, `Scenario ${s.id} empty q`, ''); sceneIssues++; }
    if (!Array.isArray(s.choices) || s.choices.length < 3 || s.choices.length > 5) {
      record(false, `Scenario ${s.id} choices length`, `got ${s.choices && s.choices.length}`);
      sceneIssues++; continue;
    }
    const correctChoices = s.choices.filter(c => c.correct);
    if (correctChoices.length !== 1) { record(false, `Scenario ${s.id} must have exactly 1 correct`, `got ${correctChoices.length}`); sceneIssues++; }
    // First choice must be the correct one (the app relies on this convention)
    if (!s.choices[0] || !s.choices[0].correct) { record(false, `Scenario ${s.id} choices[0] is not the correct answer`, ''); sceneIssues++; }
    for (const c of s.choices) {
      if (typeof c.text !== 'string' || !c.text.trim()) { record(false, `Scenario ${s.id} choice empty text`, ''); sceneIssues++; }
      if (typeof c.why !== 'string' || !c.why.trim()) { record(false, `Scenario ${s.id} choice empty why`, ''); sceneIssues++; }
      if (!c.correct) {
        if (!c.trap) { record(false, `Scenario ${s.id} non-correct choice missing trap`, c.text.slice(0, 40)); sceneIssues++; }
        else if (!(c.trap in TRAP_LABEL)) { record(false, `Scenario ${s.id} unknown trap '${c.trap}'`, c.text.slice(0, 40)); sceneIssues++; }
      }
    }
  }
  if (sceneIssues === 0) record(true, 'All 60 scenarios pass structural checks', '');

  // 10 per domain
  for (const d of DOMAINS) {
    const n = SCENARIOS.filter(s => s.domain === d).length;
    expect(n, 10, `Domain ${d} has 10 scenarios`);
  }

  // BOSSES
  expectTrue(Array.isArray(BOSSES) && BOSSES.length >= 1, 'BOSSES is non-empty array');
  let bossIssues = 0;
  const bossIds = new Set();
  for (const b of BOSSES) {
    if (bossIds.has(b.id)) { record(false, `Duplicate boss id ${b.id}`, b.id); bossIssues++; continue; }
    bossIds.add(b.id);
    if (typeof b.title !== 'string' || !b.title.trim()) { record(false, `Boss ${b.id} empty title`, ''); bossIssues++; }
    if (!Array.isArray(b.steps) || b.steps.length < 3) { record(false, `Boss ${b.id} too few steps`, b.steps && b.steps.length); bossIssues++; continue; }
    for (let i = 0; i < b.steps.length; i++) {
      const st = b.steps[i];
      if (!DOMAINS.includes(st.phase)) { record(false, `Boss ${b.id} step ${i} invalid phase`, st.phase); bossIssues++; }
      const correct = st.choices.filter(c => c.correct);
      if (correct.length !== 1) { record(false, `Boss ${b.id} step ${i} must have 1 correct`, `got ${correct.length}`); bossIssues++; }
      for (const c of st.choices) {
        if (!c.correct) {
          if (!c.trap) { record(false, `Boss ${b.id} step ${i} non-correct missing trap`, c.text.slice(0, 40)); bossIssues++; }
          else if (!(c.trap in TRAP_LABEL)) { record(false, `Boss ${b.id} step ${i} unknown trap '${c.trap}'`, c.text.slice(0, 40)); bossIssues++; }
        }
      }
    }
  }
  if (bossIssues === 0) record(true, `All ${BOSSES.length} bosses pass structural checks`, '');

  // CHAPTERS — campaign decision options
  let campIssues = 0;
  const decIds = new Set();
  for (let chIdx = 0; chIdx < CHAPTERS.length; chIdx++) {
    const ch = CHAPTERS[chIdx];
    if (!Array.isArray(ch.scenes)) { record(false, `Chapter ${chIdx} missing scenes`, ''); campIssues++; continue; }
    for (let sIdx = 0; sIdx < ch.scenes.length; sIdx++) {
      const sc = ch.scenes[sIdx];
      if (sc.type !== 'dec') continue;
      if (decIds.has(sc.id)) { record(false, `Duplicate decision id ${sc.id}`, ''); campIssues++; }
      decIds.add(sc.id);
      if (!Array.isArray(sc.variants) || sc.variants.length === 0) { record(false, `Decision ${sc.id} no variants`, ''); campIssues++; continue; }
      for (let vIdx = 0; vIdx < sc.variants.length; vIdx++) {
        const v = sc.variants[vIdx];
        const opts = v.options;
        if (!Array.isArray(opts) || opts.length < 2) { record(false, `Decision ${sc.id} variant ${vIdx} <2 options`, ''); campIssues++; continue; }
        const bestCount = opts.filter(o => o.tag === 'best').length;
        if (bestCount !== 1) { record(false, `Decision ${sc.id}/v${vIdx} must have exactly 1 'best'`, `got ${bestCount}`); campIssues++; }
        for (const o of opts) {
          if (!['best', 'ok', 'trap'].includes(o.tag)) { record(false, `Decision ${sc.id}/v${vIdx} bad tag '${o.tag}'`, ''); campIssues++; }
          if (o.tag === 'trap' && !(o.trapType in TRAP_LABEL)) {
            record(false, `Decision ${sc.id}/v${vIdx} unknown trapType '${o.trapType}'`, o.label && o.label.slice(0, 40));
            campIssues++;
          }
          if (typeof o.label !== 'string' || !o.label.trim()) { record(false, `Decision ${sc.id}/v${vIdx} empty label`, ''); campIssues++; }
          if (typeof o.consequence !== 'string' || !o.consequence.trim()) { record(false, `Decision ${sc.id}/v${vIdx} empty consequence`, o.label.slice(0, 40)); campIssues++; }
        }
      }
    }
  }
  if (campIssues === 0) record(true, `All ${decIds.size} campaign decisions pass structural checks`, '');
}

// =============================================================
// Tier 2 — Logic invariants (deterministic via seeded RNG)
// =============================================================
function tierLogic() {
  section('Tier 2: Logic invariants');

  // nextBossInterval bounds — sample 1000 with default RNG
  {
    const app = loadApp();
    const vals = new Set();
    for (let i = 0; i < 1000; i++) vals.add(app.exports.nextBossInterval());
    const arr = [...vals];
    expectTrue(arr.every(v => v >= 5 && v <= 7), 'nextBossInterval ∈ [5,7]', `got ${arr.sort()}`);
    expectTrue(arr.includes(5) && arr.includes(6) && arr.includes(7), 'nextBossInterval covers {5,6,7}', `got ${arr.sort()}`);
  }

  // shuffleChoicesWithAnswer: returns a permutation of indices, every index present once
  {
    const app = loadApp(42);
    const choices = [{ correct: true }, {}, {}, {}];
    let allOk = true;
    for (let i = 0; i < 200; i++) {
      const { order } = app.exports.shuffleChoicesWithAnswer(choices);
      const sorted = [...order].sort();
      if (sorted.join() !== '0,1,2,3') { allOk = false; break; }
    }
    expectTrue(allOk, 'shuffleChoicesWithAnswer is a valid permutation', '');
    // Round-trip: index 0 (correct) is reachable by reverse lookup
    const { order } = app.exports.shuffleChoicesWithAnswer(choices);
    const correctPos = order.indexOf(0);
    expectTrue(correctPos >= 0 && correctPos < choices.length, 'correct answer findable after shuffle', '');
  }

  // pickScenario weights toward weakest domain.
  // Build a synthetic state where 'data' is at 0% accuracy (weakest),
  // others at 100%. Across many trials, 'data' should be picked
  // disproportionately often.
  {
    const app = loadApp(123);
    const state = app.exports.__getState();
    for (const d of app.exports.DOMAINS) {
      state.domain[d].seen = 10;
      state.domain[d].firstTryCorrect = d === 'data' ? 0 : 10;
    }
    state.seenScenarioIds = {};
    app.exports.__setState(state);
    const counts = {};
    for (const d of app.exports.DOMAINS) counts[d] = 0;
    for (let i = 0; i < 5000; i++) {
      const s = app.exports.pickScenario();
      counts[s.domain]++;
    }
    const dataShare = counts.data / 5000;
    const expectedUniform = 1 / app.exports.DOMAINS.length;
    expectTrue(
      dataShare > expectedUniform * 1.4,
      `pickScenario weights toward weakest domain (data picked ${(dataShare * 100).toFixed(1)}% > uniform ${(expectedUniform * 100).toFixed(1)}%)`,
      JSON.stringify(counts)
    );
  }

  // Exam-sim distribution: build the list directly using the known logic.
  // We can't easily call startExamSim() (it touches DOM/timers), so
  // re-implement the core sampling math against the same data structures
  // and confirm it matches the official weights within tolerance.
  {
    const app = loadApp(7);
    const { DOMAINS, SCENARIOS, EXAM_SIM, DOMAIN_EXAM_WEIGHT, shuffle, sampleN } = app.exports;
    // Reproduce the exam-sim distribution code (must stay in sync)
    function buildExam() {
      const targetRaw = DOMAINS.map(d => ({ d, target: EXAM_SIM.count * DOMAIN_EXAM_WEIGHT[d] }));
      let counts = targetRaw.map(x => ({ d: x.d, n: Math.floor(x.target), frac: x.target - Math.floor(x.target) }));
      let assigned = counts.reduce((a, b) => a + b.n, 0);
      counts.sort((a, b) => b.frac - a.frac);
      let i = 0;
      while (assigned < EXAM_SIM.count) { counts[i % counts.length].n++; assigned++; i++; }
      let list = [];
      counts.forEach(c => {
        const pool = SCENARIOS.filter(s => s.domain === c.d);
        if (pool.length < c.n) list = list.concat(shuffle(pool));
        else list = list.concat(sampleN(pool, c.n));
      });
      while (list.length < EXAM_SIM.count) {
        const pickedIds = new Set(list.map(s => s.id));
        const remaining = SCENARIOS.filter(s => !pickedIds.has(s.id));
        if (remaining.length === 0) break;
        list.push(remaining[Math.floor(Math.random() * remaining.length)]);
      }
      return shuffle(list);
    }
    const list = buildExam();
    expect(list.length, EXAM_SIM.count, 'Exam-sim returns exactly EXAM_SIM.count questions');
    const ids = new Set(list.map(s => s.id));
    expect(ids.size, list.length, 'Exam-sim has no duplicate scenario ids in one run');
    // All ids must be valid SCENARIOS
    expectTrue(list.every(s => SCENARIOS.some(x => x.id === s.id)), 'All exam-sim ids are valid SCENARIOS', '');

    // Distributional check across many runs to absorb pool-shortage fill
    const runCount = 200;
    const domainTotals = {};
    for (const d of DOMAINS) domainTotals[d] = 0;
    for (let r = 0; r < runCount; r++) {
      const lst = buildExam();
      for (const s of lst) domainTotals[s.domain]++;
    }
    const totalDraws = runCount * EXAM_SIM.count;
    for (const d of DOMAINS) {
      const observed = domainTotals[d] / totalDraws;
      const target = DOMAIN_EXAM_WEIGHT[d];
      const pool = SCENARIOS.filter(s => s.domain === d).length;
      const targetPerRun = EXAM_SIM.count * target;
      // If pool < targetPerRun, exam-sim takes the entire pool; observed will floor at pool/EXAM_SIM.count.
      const minObserved = Math.min(target, pool / EXAM_SIM.count);
      expectTrue(
        observed >= minObserved - 0.02,
        `Exam-sim domain ${d} share ≥ ${(minObserved * 100).toFixed(1)}% (observed ${(observed * 100).toFixed(1)}%)`,
        ''
      );
    }
  }

  // Score math from SCORING constants
  {
    const app = loadApp();
    const { SCORING } = app.exports;
    expectTrue(SCORING.firstTry > SCORING.afterRetry, 'firstTry > afterRetry');
    expectTrue(SCORING.wrongAttempt < 0, 'wrongAttempt is negative');
    expectTrue(SCORING.trapPenalty < 0, 'trapPenalty is negative');
    expectTrue(SCORING.bossWinBonus > SCORING.firstTry, 'bossWinBonus > firstTry');
  }
}

// =============================================================
// Tier 3 — Save/load round-trip
// =============================================================
function tierSaveLoad() {
  section('Tier 3: Save/load round-trip');
  const app = loadApp();
  const { defaultState, saveState, loadState, __getState, __setState, STORAGE_KEY, DOMAINS } = app.exports;

  // Synthesize a state with non-default values everywhere
  const fixture = defaultState();
  fixture.score = 142;
  fixture.firstTryCorrect = 9;
  fixture.firstTryWrong = 4;
  fixture.totalCorrect = 11;
  fixture.totalAttempts = 17;
  fixture.seenScenarioIds = { B01: { attempts: 2, firstTryCorrect: false }, D01: { attempts: 1, firstTryCorrect: true } };
  for (const d of DOMAINS) fixture.domain[d] = { seen: 3 + DOMAINS.indexOf(d), firstTryCorrect: 1, wrong: 2 };
  fixture.trapCounts = { wrong_phase: 3, data_feasibility: 2, metric_misuse: 1, governance_skipped: 4, conceptual: 5 };
  fixture.bossesDefeated = ['BOSS1'];
  fixture.regularQsSinceBoss = 4;
  fixture.nextBossAt = 6;
  fixture.campaign.totalXP = 87;
  fixture.campaign.currentChapter = 1;

  __setState(fixture);
  saveState(); // writes to localStorage

  const reloaded = loadState();
  expect(reloaded.score, fixture.score, 'score round-trips');
  expect(reloaded.firstTryCorrect, fixture.firstTryCorrect, 'firstTryCorrect round-trips');
  expect(reloaded.firstTryWrong, fixture.firstTryWrong, 'firstTryWrong round-trips');
  expect(reloaded.totalCorrect, fixture.totalCorrect, 'totalCorrect round-trips');
  expect(reloaded.totalAttempts, fixture.totalAttempts, 'totalAttempts round-trips');
  expect(reloaded.seenScenarioIds, fixture.seenScenarioIds, 'seenScenarioIds round-trips');
  for (const d of DOMAINS) {
    expect(reloaded.domain[d], fixture.domain[d], `domain.${d} round-trips`);
  }
  expect(reloaded.trapCounts, fixture.trapCounts, 'trapCounts round-trips');
  expect(reloaded.bossesDefeated, fixture.bossesDefeated, 'bossesDefeated round-trips');
  expect(reloaded.regularQsSinceBoss, fixture.regularQsSinceBoss, 'regularQsSinceBoss round-trips');
  expect(reloaded.campaign.totalXP, fixture.campaign.totalXP, 'campaign.totalXP round-trips');
  expect(reloaded.campaign.currentChapter, fixture.campaign.currentChapter, 'campaign.currentChapter round-trips');

  // Corrupt blob — should fall back to defaults, not throw
  {
    const app2 = loadApp();
    app2.sandbox.localStorage.setItem(STORAGE_KEY, '{not valid json');
    let threw = false;
    let s2;
    try { s2 = app2.exports.loadState(); } catch (e) { threw = true; }
    expectTrue(!threw, 'loadState handles corrupt JSON without throwing', '');
    expectTrue(s2 && typeof s2 === 'object' && s2.score === 0, 'loadState falls back to default on corrupt blob', '');
  }

  // STORAGE_KEY must be a non-empty string and consistent
  expectTrue(typeof STORAGE_KEY === 'string' && STORAGE_KEY.length > 0, 'STORAGE_KEY is non-empty', STORAGE_KEY);
}

// =============================================================
// Tier 4 — Content bias detection
// =============================================================
function tierBias(app) {
  section('Tier 4: Content bias detection');
  const { SCENARIOS, BOSSES, DOMAINS } = app.exports;

  // Collect (correctText, distractorTexts) pairs across SCENARIOS + BOSSES
  const items = [];
  for (const s of SCENARIOS) items.push({
    id: s.id,
    correct: s.choices.find(c => c.correct).text,
    distractors: s.choices.filter(c => !c.correct).map(c => c.text),
  });
  for (const b of BOSSES) for (let i = 0; i < b.steps.length; i++) {
    const st = b.steps[i];
    items.push({
      id: `${b.id}.s${i}`,
      correct: st.choices.find(c => c.correct).text,
      distractors: st.choices.filter(c => !c.correct).map(c => c.text),
    });
  }

  // 4a: Verbosity bias — across the pool, correct answers should not be
  // systematically longer than distractors. We allow correct to be longer
  // (real best answers often are), but cap the median ratio at 1.6.
  {
    const ratios = items.map(it => {
      const distAvg = it.distractors.reduce((a, b) => a + b.length, 0) / it.distractors.length;
      return it.correct.length / Math.max(1, distAvg);
    });
    ratios.sort((a, b) => a - b);
    const median = ratios[Math.floor(ratios.length / 2)];
    const meanRatio = ratios.reduce((a, b) => a + b, 0) / ratios.length;
    // Count items where correct is >2x the longest distractor — those are
    // basically signposts saying "pick the long one."
    const egregious = items.filter(it => {
      const maxDist = Math.max(...it.distractors.map(d => d.length));
      return it.correct.length > maxDist * 2;
    });
    expectTrue(median <= 1.6, `Verbosity bias: median ratio ≤ 1.6 (got ${median.toFixed(2)})`, '');
    expectTrue(meanRatio <= 1.8, `Verbosity bias: mean ratio ≤ 1.8 (got ${meanRatio.toFixed(2)})`, '');
    expectTrue(
      egregious.length <= Math.ceil(items.length * 0.15),
      `Verbosity bias: ≤15% of items have correct >2× longest distractor (got ${egregious.length}/${items.length})`,
      egregious.slice(0, 5).map(e => e.id).join(', ')
    );
  }

  // 4b: Position bias — choices[0] is always the correct one PRE-shuffle
  // (this is by design: shuffleChoicesWithAnswer randomizes display).
  // Confirm post-shuffle the correct position is uniform across positions.
  {
    const app2 = loadApp(99);
    const counts = [0, 0, 0, 0];
    let total = 0;
    for (let i = 0; i < 4000; i++) {
      const choices = [{ correct: true }, {}, {}, {}];
      const { order } = app2.exports.shuffleChoicesWithAnswer(choices);
      const pos = order.indexOf(0);
      counts[pos]++; total++;
    }
    // Each position should be ≈25%; allow ±4% tolerance over 4000 trials
    for (let p = 0; p < 4; p++) {
      const share = counts[p] / total;
      expectTrue(
        Math.abs(share - 0.25) < 0.04,
        `Post-shuffle position ${p} share ≈ 25% (got ${(share * 100).toFixed(1)}%)`,
        ''
      );
    }
  }

  // 4c: Hedge-word leakage — words that signal "exam-correct" patterns
  // should not appear disproportionately in correct answers vs distractors.
  // A small lift is fine; >2.5x is a tell.
  {
    const HEDGE = ['validate', 'establish', 'document', 'explicit', 'before any', 'human-in-the-loop', 'governance', 'stakeholder', 'baseline'];
    const cTokens = items.map(i => i.correct.toLowerCase()).join(' ');
    const dTokens = items.flatMap(i => i.distractors).map(s => s.toLowerCase()).join(' ');
    const cWords = cTokens.split(/\s+/).length;
    const dWords = dTokens.split(/\s+/).length;
    const offenders = [];
    for (const w of HEDGE) {
      const cHits = (cTokens.match(new RegExp(w, 'g')) || []).length;
      const dHits = (dTokens.match(new RegExp(w, 'g')) || []).length;
      const cRate = cHits / cWords;
      const dRate = dHits / Math.max(1, dWords);
      const lift = cRate / Math.max(1e-9, dRate);
      // If a hedge word appears 5+ times in correct answers and 0 times in
      // distractors, the lift is "infinity" — we just report the asymmetry.
      if (cHits >= 5 && dHits === 0) offenders.push(`'${w}' appears ${cHits}× in correct, 0× in distractors`);
      else if (cHits >= 5 && lift > 4.0) offenders.push(`'${w}' lift=${lift.toFixed(1)} (correct:${cHits} / distractor:${dHits})`);
    }
    expectTrue(
      offenders.length === 0,
      'Hedge-word leakage: no word with >4× rate in correct vs distractors',
      offenders.join('; ')
    );
  }

  // 4d: Strawman distractors — a distractor that's <40% the length of the
  // correct answer is suspiciously easy. Flag if many items have one.
  {
    const tooShort = items.filter(it => {
      return it.distractors.some(d => d.length < it.correct.length * 0.4);
    });
    expectTrue(
      tooShort.length <= Math.ceil(items.length * 0.20),
      `Strawman distractors: ≤20% of items have a distractor <40% of correct length (got ${tooShort.length}/${items.length})`,
      tooShort.slice(0, 5).map(e => e.id).join(', ')
    );
  }

  // 4e: Trap-type distribution per domain — every domain should use
  // at least 2 different trap types across its scenarios. A domain
  // that uses only one trap type teaches a single pattern.
  {
    const offenders = [];
    for (const d of DOMAINS) {
      const traps = new Set();
      SCENARIOS.filter(s => s.domain === d).forEach(s =>
        s.choices.forEach(c => { if (c.trap) traps.add(c.trap); })
      );
      if (traps.size < 2) offenders.push(`${d}: ${[...traps].join(',') || '<none>'}`);
    }
    expectTrue(
      offenders.length === 0,
      'Trap-type diversity: every domain uses ≥2 trap types',
      offenders.join('; ')
    );
  }
}

// =============================================================
// Tier 5 — Source-level drift detectors
// =============================================================
function tierDrift() {
  section('Tier 5: Source-level drift detectors');
  const src = HTML;
  const checks = [
    [/version-badge[^>]*>v\d+\.\d+/, 'Version badge present in header'],
    [/STORAGE_KEY\s*=\s*'cpmai_game_v1'/, 'STORAGE_KEY constant pinned'],
    [/escapeHTML\s*\(\s*c\.text\s*\)/, 'Choice text rendered through escapeHTML (XSS guard)'],
    [/escapeHTML\s*\(\s*correctC\.text\s*\)/, 'Correct-answer feedback rendered through escapeHTML'],
    [/escapeKeepBreaks\s*\(\s*s\.narr\s*\)/, 'Scenario narrative rendered through escapeKeepBreaks'],
    [/examTimerHandle\s*=\s*setInterval/, 'Exam timer uses setInterval'],
    [/clearInterval\(\s*examTimerHandle\s*\)/, 'Exam timer is cleared via clearInterval'],
    [/state\.regularQsSinceBoss\s*\+\+/, 'Regular-question counter increments toward boss'],
    [/state\.nextBossAt\s*=\s*nextBossInterval\(\)/, 'Boss interval reset via nextBossInterval()'],
    [/min-height\s*:\s*60px|min-height\s*:\s*48px|min-height\s*:\s*44px/, 'Minimum tap-target height defined'],
    [/<meta name="viewport"/, 'Viewport meta tag for mobile rendering'],
  ];
  for (const [rx, name] of checks) {
    expectTrue(rx.test(src), name, rx.toString());
  }
}

// =============================================================
// Main
// =============================================================
(function main() {
  const onlyUI = process.argv.includes('--ui-only');
  const skipUI = process.argv.includes('--no-ui');
  process.stdout.write('CPMAI test suite\n================\n');

  if (!onlyUI) {
    let app;
    try { app = loadApp().exports; }
    catch (e) {
      process.stdout.write(`\n\x1b[31mFATAL:\x1b[0m could not load cpmai.html script: ${e.message}\n`);
      process.exit(2);
    }
    try { tierStructural(app); } catch (e) { record(false, 'Tier 1 crashed', e.message); }
    try { tierLogic(); } catch (e) { record(false, 'Tier 2 crashed', e.message); }
    try { tierSaveLoad(); } catch (e) { record(false, 'Tier 3 crashed', e.message); }
    try { tierBias({ exports: app }); } catch (e) { record(false, 'Tier 4 crashed', e.message); }
    try { tierDrift(); } catch (e) { record(false, 'Tier 5 crashed', e.message); }
  }

  let uiOk = true;
  if (!skipUI) {
    section('Tier 6: Browser/UI tests (Playwright)');
    const uiPath = path.join(__dirname, 'test_ui.js');
    if (!fs.existsSync(uiPath)) {
      record(false, 'test_ui.js missing', 'create it or run with --no-ui');
      uiOk = false;
    } else {
      const r = spawnSync(process.execPath, [uiPath], { stdio: 'inherit' });
      if (r.status !== 0) { record(false, 'Playwright UI tests failed', `exit ${r.status}`); uiOk = false; }
      else record(true, 'Playwright UI tests passed', '');
    }
  }

  // Final summary
  const failed = results.filter(r => !r.ok);
  const total = results.length;
  process.stdout.write('\n================\n');
  if (failed.length === 0 && uiOk) {
    process.stdout.write("\x1b[32mPASSED " + total + " / " + total + " TOTAL\x1b[0m\n");
    process.exit(0);
  } else {
    process.stdout.write(`\x1b[31mFAILED ${failed.length} / ${total} TOTAL\x1b[0m\n`);
    for (const f of failed) {
      process.stdout.write(`  - [${f.section}] ${f.name}\n      ${f.detail}\n`);
    }
    process.exit(1);
  }
})();
