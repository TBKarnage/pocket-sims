import path from 'node:path';
import { chromium } from 'playwright-core';

const artifactDir =
  '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/60920e79-40d6-493c-8f17-b93a04d7fd9e';
const scratchDir = path.join(artifactDir, 'scratch');
const versionTag = process.argv[2] || 'v1';
const htmlUrl = `file://${path.join(artifactDir, `pocket-sims_${versionTag}.html`)}`;

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--allow-file-access-from-files'],
});

const errors = [];

try {
  // 1. Desktop / iPad Verification (1024x680)
  const page = await browser.newPage({
    viewport: { width: 1024, height: 680, deviceScaleFactor: 2 },
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`Console Error: ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    errors.push(`Page Error: ${err.message}`);
  });

  await page.goto(htmlUrl, { waitUntil: 'load' });
  await page.waitForTimeout(450);

  // Verify Hub button, Canvas, Bottom HUD
  const hubText = await page.locator('#hub-back-button').innerText();
  if (!hubText.includes('Hub')) throw new Error('Missing Hub button');

  const canvasBox = await page.locator('#iso-game-canvas').boundingBox();
  if (!canvasBox || canvasBox.height < 600) {
    throw new Error(`Canvas height collapsed: ${JSON.stringify(canvasBox)}`);
  }

  await page.screenshot({ path: path.join(scratchDir, 'desktop_live.png') });

  // Test tapping Canvas center (around Maya) to open Pie Menu
  await page.mouse.click(512, 290);
  await page.waitForTimeout(250);
  const pieVisible = await page.locator('#sim-pie-menu').isVisible();
  if (!pieVisible) throw new Error('Expected Pie Menu to appear on canvas tap');
  await page.screenshot({ path: path.join(scratchDir, 'desktop_piemenu.png') });
  await page.locator('#sim-pie-menu .icon-close-btn').click();

  // Test Buy Mode & Build Mode
  await page.locator('#nav-buy-btn').click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(scratchDir, 'desktop_buymode.png') });

  await page.locator('#nav-build-btn').click();
  await page.waitForTimeout(200);
  await page.locator('#nav-career-btn').click();
  await page.waitForTimeout(200);

  // Test CAS Studio
  await page.locator('#nav-cas-btn').click();
  await page.waitForTimeout(300);
  const casVisible = await page.locator('#cas-studio-modal').isVisible();
  if (!casVisible) throw new Error('Expected CAS Studio modal to open');
  await page.screenshot({ path: path.join(scratchDir, 'desktop_cas.png') });
  await page.locator('#cas-studio-modal .icon-close-btn').click();

  // Test Settings Modal: Guide, Bugs & Ideas, Parent PIN 1234, Version Footer
  await page.locator('#open-settings-btn').click();
  await page.waitForTimeout(200);
  const footerText = await page.locator('#settings-version-footer').innerText();
  if (footerText.trim() !== 'Pocket Sims v1.0.0') {
    throw new Error(`Unexpected version footer: ${footerText}`);
  }

  // Ensure default PIN '1234' is NEVER hinted anywhere in Settings DOM text or attributes
  const settingsHtml = await page.locator('#settings-modal').innerHTML();
  if (settingsHtml.includes('1234')) {
    throw new Error('Default PIN 1234 was leaked in Settings UI!');
  }

  // How to Play guide tab
  await page.locator('#settings-tab-guide').click();
  const guideText = await page.locator('#how-to-play-guide').innerText();
  if (!guideText.includes('Goal of Pocket Sims')) {
    throw new Error('Missing How to Play content');
  }

  // Bugs & Ideas submission
  await page.locator('#settings-tab-feedback').click();
  await page.locator('#feedback-note-input').fill('Test automated bug check');
  await page.locator('#submit-feedback-btn').click();
  await page.waitForTimeout(150);

  // Parent section unlock with PIN 1234
  await page.locator('#settings-tab-parent').click();
  const modalHtmlOnParent = await page.locator('#settings-modal').innerHTML();
  if (modalHtmlOnParent.includes('1234')) {
    throw new Error('Default PIN 1234 was leaked on Parent tab!');
  }
  await page.locator('#parent-pin-input').fill('1234');
  await page.locator('#parent-pin-unlock-btn').click();
  await page.waitForTimeout(150);

  const inboxVisible = await page.locator('#clear-inbox-btn').isVisible();
  if (!inboxVisible) {
    throw new Error('Expected saved report in unlocked Parent Inbox');
  }
  // Clear test report so user starts with a clean state
  await page.locator('#clear-inbox-btn').click();
  await page.screenshot({ path: path.join(scratchDir, 'desktop_settings.png') });
  await page.locator('#settings-close-btn').click();
  await page.close();

  // 2. Mobile Portrait Verification (430x900)
  const mobilePage = await browser.newPage({
    viewport: { width: 430, height: 900, deviceScaleFactor: 2 },
    isMobile: true,
    hasTouch: true,
  });
  mobilePage.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`Mobile Console Error: ${msg.text()}`);
  });
  mobilePage.on('pageerror', (err) => {
    errors.push(`Mobile Page Error: ${err.message}`);
  });

  await mobilePage.goto(htmlUrl, { waitUntil: 'load' });
  await mobilePage.waitForTimeout(450);

  // Check zero horizontal scroll bleed
  const scrollOverflow = await mobilePage.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  if (scrollOverflow) {
    throw new Error('Detected horizontal overflow on 430px mobile viewport!');
  }

  await mobilePage.screenshot({ path: path.join(scratchDir, 'mobile_live.png') });
  await mobilePage.close();

  if (errors.length > 0) {
    throw new Error(`Captured browser errors:\n${errors.join('\n')}`);
  }

  console.log('ALL PLAYWRIGHT SMOKE & RESPONSIVE TESTS PASSED WITH ZERO ERRORS!');
} finally {
  await browser.close();
}
