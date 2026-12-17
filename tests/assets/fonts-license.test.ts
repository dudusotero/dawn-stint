import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The font's license beside the font files (CLAUDE.md, Assets) and the copy the game serves at
// `fonts/barlow-condensed/OFL.txt` (research R9): they must not drift apart.
const SOURCE = 'src/assets/fonts/barlow-condensed/OFL.txt';
const PUBLISHED = 'public/fonts/barlow-condensed/OFL.txt';

describe('the published font license', () => {
  it('is byte-identical to the license beside the fonts', () => {
    const source = readFileSync(SOURCE);
    const published = readFileSync(PUBLISHED);
    expect(source.length).toBeGreaterThan(0);
    expect(published.equals(source)).toBe(true);
  });
});
