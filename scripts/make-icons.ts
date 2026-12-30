// Renders the home-screen icons (spec 040 FR-005) once, with the Playwright Chromium the repo already
// has: `node scripts/make-icons.ts`. The PNGs are committed; neither CI nor the build runs this. The
// picture is the game's own dawn (sky, sun, mountains, road and the car from behind), drawn to the
// edges of the square, with the sun and the car inside the centre circle of 80 % of the side, so a
// round or any other mask cuts only sky, grass and road.
import { chromium } from '@playwright/test';

const SIZES = [180, 192, 512];

const art = (
  size: number,
): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="262">
      <stop offset="0" stop-color="#2b3170"/>
      <stop offset="0.45" stop-color="#8a5a80"/>
      <stop offset="0.8" stop-color="#f0935c"/>
      <stop offset="1" stop-color="#ffb067"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <circle cx="256" cy="214" r="92" fill="#ffe2ae"/>
  <path d="M0 262V222L58 192L118 228L170 204L214 240L256 230L298 242L354 190L418 230L466 204L512 226V262Z" fill="#563f72"/>
  <rect y="262" width="512" height="250" fill="#34452a"/>
  <path d="M226 262H286L458 512H54Z" fill="#23242f"/>
  <path d="M226 262H231.5L76 512H54ZM286 262H280.5L436 512H458Z" fill="#f2f3f5"/>
  <path d="M254.5 266H257.5L258.5 278H253.5ZM253 286H259L260 302H252Z" fill="#f2f3f5"/>
  <g transform="translate(25.6 20) scale(0.9)">
    <path d="M166 460H346L360 478H152Z" fill="#14161c" opacity="0.55"/>
    <path d="M172 424H210V470H172ZM302 424H340V470H302Z" fill="#14161c"/>
    <path d="M200 390L221 328H291L312 390Z" fill="#e8552f"/>
    <path d="M213 384L229 338H283L299 384Z" fill="#cfd3e6"/>
    <path d="M162 404L182 386H330L350 404V450H162Z" fill="#e8552f"/>
    <path d="M162 428H350V450H162Z" fill="#b93d20"/>
    <path d="M170 404H342V422H170Z" fill="#3a1620"/>
    <path d="M170 404H212V422H170ZM300 404H342V422H300Z" fill="#ff4a45"/>
    <path d="M178 450H334V461H178Z" fill="#8a8f9c"/>
    <path d="M226 430H286V444H226Z" fill="#f2f3f5"/>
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
