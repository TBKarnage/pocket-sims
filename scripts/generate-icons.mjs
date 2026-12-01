import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const rootDir = path.resolve(import.meta.dirname, '..');
const svgPath = path.join(rootDir, 'public/icons/icon.svg');
const svgContent = fs.readFileSync(svgPath, 'utf8');

const sizes = [
  { name: 'apple-touch-icon.png', size: 180 },
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
];

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

try {
  for (const { name, size } of sizes) {
    const page = await browser.newPage({
      viewport: { width: size, height: size, deviceScaleFactor: 1 },
    });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;padding:0;background:transparent;overflow:hidden;width:${size}px;height:${size}px">${svgContent.replace(
        /width="512"\s+height="512"/,
        `width="${size}" height="${size}"`
      )}</body></html>`
    );
    const outPath = path.join(rootDir, 'public/icons', name);
    await page.screenshot({ path: outPath, omitBackground: true });
    await page.close();
    console.log(`Generated ${outPath}`);
  }
} finally {
  await browser.close();
}
