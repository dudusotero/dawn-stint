import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { blockInstallPrompt } from '../../src/ui/full-screen-dom';

const read = (path: string): Buffer => readFileSync(new URL(`../../${path}`, import.meta.url));

/** A PNG's width and height from its IHDR chunk. */
function pngSize(path: string): [number, number] {
  const data = read(path);
  expect(data.subarray(1, 4).toString('latin1')).toBe('PNG');
  return [data.readUInt32BE(16), data.readUInt32BE(20)];
}

interface Manifest {
  name: string;
  display: string;
  start_url: string;
  scope: string;
  theme_color: string;
  background_color: string;
  orientation?: string;
  icons: { src: string; sizes: string; type: string }[];
}

describe('the web manifest and the icons (spec 040 FR-005, SC-003)', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest').toString('utf8')) as Manifest;
  const html = read('index.html').toString('utf8');

  it('names the game, its colours and the whole screen, with no orientation', () => {
    expect(manifest.name).toBe('Dawn Stint');
    expect(manifest.display).toBe('fullscreen');
    expect(manifest.theme_color).toBe('#1d2550');
    expect(manifest.background_color).toBe('#1d2550');
    expect(manifest.orientation).toBeUndefined();
  });

  it('opens the page of its own directory at a domain root and at a preview root', () => {
    for (const root of ['https://example.com/', 'https://pr-12-dawn-stint.example.workers.dev/']) {
      const at = new URL('manifest.webmanifest', root);
      expect(new URL(manifest.start_url, at).href).toBe(root);
      expect(new URL(manifest.scope, at).href).toBe(root);
    }
  });

  it('declares icons that exist at exactly their size', () => {
    expect(manifest.icons.length).toBeGreaterThan(0);
    for (const icon of manifest.icons) {
      const [width, height] = pngSize(`public/${icon.src}`);
      expect(`${width}x${height}`).toBe(icon.sizes);
      expect(icon.type).toBe('image/png');
    }
    expect(pngSize('public/icons/icon-180.png')).toEqual([180, 180]);
  });

  it('links the manifest and carries the tags Safari reads', () => {
    expect(html).toContain('<link rel="manifest" href="./manifest.webmanifest" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="./icons/icon-180.png" />');
    expect(html).toContain('<meta name="apple-mobile-web-app-capable" content="yes" />');
    expect(html).toContain(
      '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
    );
    expect(html).toContain('<meta name="apple-mobile-web-app-title" content="Dawn Stint" />');
  });

  it('cancels the browser automatic install bar', () => {
    const target = new EventTarget();
    blockInstallPrompt(target);
    const event = new Event('beforeinstallprompt', { cancelable: true });
    target.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});
