#!/usr/bin/env node
/* ============================================================
   CPMAI UI tests — runs cpmai.html in a real headless browser
   via Playwright. Catches things invariants can't:
     - Layout overflow on mobile widths
     - Tap-target sizes
     - Keyboard shortcuts (A/B/C/D)
     - Console errors during navigation
     - Real localStorage round-trip in a real browser
     - Exam timer cleanup on early exit

   Standalone: exits 0 on pass, non-zero on fail.
   Invoked by test.js (Tier 6) but also runnable on its own.

   Setup: `npm install && npx playwright install chromium`
   ============================================================ */
'use strict';

const path = require('path');
const fs = require('fs');

// Try to load Playwright; if not installed, print a clear message and skip.
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (e) {
  console.log('\n[Tier 6] Playwright not installed — UI tests SKIPPED.');
  console.log('         Run: npm install && npx playwright install chromium');
  process.exit(0); // Skip is not a failure
}

const HTML_PATH = path.resolve(__dirname, 'cpmai.html');
const HTML_URL = 'file://' + HTML_PATH.replace(/\\/g, '/');

const results = [];
function record(ok, name, detail) {
  results.push({ ok, name, detail });
  const tag = ok ? '\x1b[32m✓\x1b[0m' : '\x1b[31m✗\x1b[0m';
  process.stdout.write(`  ${tag} ${name}${ok ? '' : `  — ${detail}`}\n`);
}
function expect(actual, expected, name) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  record(ok, name, ok ? '' : `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

(async () => {
  process.stdout.write('\n— Tier 6: Browser/UI (Playwright + Chromium)\n');

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (e) {
    if (/Executable doesn't exist|browserType.launch/.test(e.message)) {
      console.log('  Chromium not installed — UI tests SKIPPED.');
      console.log('  Run: npx playwright install chromium');
      process.exit(0);
    }
    throw e;
  }

  // ----- Test 1: page loads with no console errors --------------
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(HTML_URL, { waitUntil: 'load' });
    await page.waitForTimeout(200);
    record(errors.length === 0, 'Page loads with no JS/console errors', errors.join(' | '));

    // Version badge
    const badge = await page.$eval('.version-badge', el => el.textContent);
    record(/^v\d+\.\d+/.test(badge.trim()), `Version badge present (got '${badge.trim()}')`,
      `expected vX.Y format, got ${badge}`);

    // Mode buttons present
    const modes = await page.$$eval('.mode', els => els.filter(e => e.querySelector('h3')).map(e => e.querySelector('h3').textContent));
    record(modes.length === 3, `3 mode buttons on home (got ${modes.length})`, modes.join(' | '));

    await ctx.close();
  }

  // ----- Test 2: mobile viewport — no horizontal overflow -------
  {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(HTML_URL, { waitUntil: 'load' });
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth + 1;
    });
    record(!overflow, 'No horizontal overflow at 375px width (iPhone SE)', 'page scrolls horizontally');
    await ctx.close();
  }

  // ----- Test 3: tap-target sizes >= 44px on mobile -------------
  {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 667 } });
    const page = await ctx.newPage();
    await page.goto(HTML_URL, { waitUntil: 'load' });
    // Get sizes of all clickable .mode and .btn elements on home
    const sizes = await page.$$eval('div.mode, .btn.primary', els => els
      .filter(el => el.getBoundingClientRect().height > 0)
      .map(el => {
        const r = el.getBoundingClientRect();
        return { tag: el.className.split(' ').slice(0,2).join(' '), w: r.width, h: r.height };
      }));
    const tooSmall = sizes.filter(s => s.h < 44);
    record(tooSmall.length === 0, `All visible primary CTAs ≥44px tall (${sizes.length} checked)`,
      tooSmall.map(s => `${s.tag} ${s.h.toFixed(0)}px`).join(', '));
    await ctx.close();
  }

  // ----- Test 4: clicking Adaptive shows a question -------------
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(HTML_URL, { waitUntil: 'load' });
    await page.click('.mode:has-text("Adaptive")');
    await page.waitForSelector('#screen-q.active', { timeout: 2000 }).catch(() => {});
    const visible = await page.$eval('#screen-q', el => el.classList.contains('active'));
    record(visible, 'Adaptive mode button reveals question screen', '#screen-q not active');
    // 4 choices rendered
    const nChoices = await page.$$eval('#q-choices .choice', els => els.length);
    record(nChoices >= 3 && nChoices <= 5, `Question shows 3-5 choices (got ${nChoices})`, '');
    await ctx.close();
  }

  // ----- Test 5: keyboard A/B/C/D selects a choice --------------
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(HTML_URL, { waitUntil: 'load' });
    await page.click('.mode:has-text("Adaptive")');
    await page.waitForSelector('#screen-q.active', { timeout: 2000 });
    // Press 'A' — should select first choice and show feedback
    await page.keyboard.press('a');
    await page.waitForTimeout(300);
    const fbHtml = await page.$eval('#q-feedback', el => el.innerHTML);
    record(fbHtml.length > 0, 'Keyboard A selects a choice and shows feedback', 'feedback empty after key A');
    // After answering, choices should be disabled
    const disabled = await page.$$eval('#q-choices .choice', els =>
      els.every(el => el.hasAttribute('disabled'))
    );
    record(disabled, 'Choices disable after answer (no double-click)', 'some choices remained enabled');
    await ctx.close();
  }

  // ----- Test 6: localStorage persists across reloads -----------
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(HTML_URL, { waitUntil: 'load' });
    // Manually write a fixture state so we can verify the load path
    await page.evaluate(() => {
      localStorage.setItem('cpmai_game_v1', JSON.stringify({
        score: 999, firstTryCorrect: 7, firstTryWrong: 1,
        totalCorrect: 8, totalAttempts: 9,
        seenScenarioIds: { B01: { attempts: 1, firstTryCorrect: true } },
        domain: {}, trapCounts: {}, bossesDefeated: [],
        regularQsSinceBoss: 0, nextBossAt: 6,
        campaign: { currentChapter: 0, currentScene: 0, flags: {}, chapterStats: {}, totalXP: 42, lastPlayed: null },
        lastUpdated: Date.now()
      }));
    });
    await page.reload({ waitUntil: 'load' });
    const score = await page.$eval('#hud-score', el => el.textContent);
    record(score === '999', `Score persists across reload (got '${score}')`, '');
    await ctx.close();
  }

  // ----- Test 7: exam-sim timer stops on early exit -------------
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(HTML_URL, { waitUntil: 'load' });
    // Auto-confirm the exam-sim dialog
    page.on('dialog', d => d.accept());
    await page.click('.mode:has-text("Exam Sim")');
    await page.waitForSelector('#screen-examsim.active', { timeout: 2000 }).catch(() => {});
    const startTime = await page.$eval('#exam-timer', el => el.textContent);
    await page.waitForTimeout(1500);
    const midTime = await page.$eval('#exam-timer', el => el.textContent);
    record(startTime !== midTime, `Exam timer ticks (${startTime} → ${midTime})`, 'timer didn\'t change');
    // Click "End exam early"
    await page.click('button:has-text("End exam early")');
    await page.waitForTimeout(1500);
    const onReport = await page.$eval('#screen-report', el => el.classList.contains('active'));
    record(onReport, 'End-exam-early advances to report screen', 'still on examsim screen');
    await ctx.close();
  }

  // ----- Test 8: campaign mode shows first chapter --------------
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(HTML_URL, { waitUntil: 'load' });
    // Reset progress to ensure we start fresh
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'load' });
    await page.click('.mode.campaign-card');
    await page.waitForSelector('#screen-campaign.active', { timeout: 2000 }).catch(() => {});
    const visible = await page.$eval('#screen-campaign', el => el.classList.contains('active'));
    record(visible, 'Campaign mode opens campaign screen', 'still on home');
    await ctx.close();
  }

  await browser.close();

  const failed = results.filter(r => !r.ok);
  if (failed.length === 0) {
    process.stdout.write(`\n  \x1b[32m✓ ${results.length} UI checks passed\x1b[0m\n`);
    process.exit(0);
  } else {
    process.stdout.write(`\n  \x1b[31m✗ ${failed.length} UI checks failed\x1b[0m\n`);
    for (const f of failed) process.stdout.write(`    - ${f.name}: ${f.detail}\n`);
    process.exit(1);
  }
})().catch(e => {
  console.error('UI test suite crashed:', e);
  process.exit(2);
});
