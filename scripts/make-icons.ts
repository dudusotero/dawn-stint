// Renders the home-screen icons (spec 040 FR-005) from the favicon's art, once, with the Playwright
// Chromium the repo already has: `node scripts/make-icons.ts`. The PNGs are committed; neither CI
// nor the build runs this. Each icon is `#1d2550` filling the square, with the sun over the road
// clipped to the centre circle of 80 % of the side, so a round or any other mask cuts nothing.
import { chromium } from '@playwright/test';

const SIZES = [180, 192, 512];

const art = (
  size: number,
): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 16 16">
  <defs><clipPath id="c"><circle cx="8" cy="8" r="6.4"/></clipPath></defs>
  <rect width="16" height="16" fill="#1d2550"/>
  <g clip-path="url(#c)" transform="translate(1.6 1.6) scale(0.8)">
    <rect width="16" height="16" fill="#1d2550"/>
    <circle cx="8" cy="9" r="4" fill="#ffb347"/>
    <rect y="9" width="16" height="7" fill="#14161c"/>
    <path d="M6.5 16 7.5 9h1l1 7z" fill="#8a8f9c"/>
  </g>
</svg>`;

const browser = await chromium.launch();
try {
  for (const size of SIZES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<html><body style="margin:0">${art(size)}</body></html>`);
    await page.locator('svg').screenshot({ path: `public/icons/icon-${size}.png` });
    await page.close();
  }
} finally {
  await browser.close();
}
